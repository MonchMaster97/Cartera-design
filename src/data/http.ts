import type { FmpConfig } from "./fmpConfig";
import { ProviderError } from "./provider";
import { RateLimiter, sleep } from "./rateLimiter";

/** Techo del backoff, para que un `Retry-After` enorme no cuelgue el proceso. */
const MAX_RETRY_DELAY_MS = 30_000;

/** La clave viaja en la query: no puede acabar en un mensaje ni en un log. */
export function redactApiKey(text: string): string {
  return text.replace(/(apikey=)[^&\s"']+/gi, "$1***");
}

export interface TransportDeps {
  /** Inyectable en tests. Por defecto, el `fetch` global. */
  fetch?: typeof globalThis.fetch;
  rateLimiter?: RateLimiter;
}

/**
 * GET con JSON, reintentos y control de caudal, compartido por todas las
 * llamadas de un proveedor.
 *
 * Reintenta 429, 5xx, fallos de red y timeouts con backoff exponencial y
 * jitter; 401/403/404 se propagan al primer intento porque reintentarlos solo
 * gasta cuota. Todo sale como `ProviderError`, que es lo que entiende el resto
 * de la aplicación.
 */
export class HttpTransport {
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly limiter: RateLimiter;

  constructor(
    private readonly config: FmpConfig,
    private readonly provider: string,
    deps: TransportDeps = {},
  ) {
    this.fetchImpl = deps.fetch ?? globalThis.fetch;
    this.limiter = deps.rateLimiter ?? new RateLimiter(config.requestsPerMinute);
  }

  /**
   * @param url  URL completa, con la clave ya incluida.
   * @param label  Ruta sin query, para los mensajes de error.
   */
  async getJson<T>(url: string, label: string, signal?: AbortSignal): Promise<T> {
    let last: ProviderError | undefined;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt += 1) {
      signal?.throwIfAborted();
      await this.limiter.acquire(signal);

      try {
        return await this.attempt<T>(url, label, signal);
      } catch (error) {
        if (!(error instanceof ProviderError) || !error.retryable) throw error;

        last = error;
        if (attempt === this.config.maxRetries) break;
        await sleep(this.retryDelayMs(attempt, error), signal);
      }
    }

    throw last;
  }

  private async attempt<T>(url: string, label: string, signal?: AbortSignal): Promise<T> {
    const timeout = AbortSignal.timeout(this.config.timeoutMs);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

    let res: Response;
    try {
      res = await this.fetchImpl(url, { headers: { accept: "application/json" }, signal: combined });
    } catch (error) {
      // Cancelación del llamante: se propaga tal cual, no es un fallo del proveedor.
      if (signal?.aborted) throw signal.reason;
      if (timeout.aborted) {
        throw new ProviderError(
          `${this.provider} no respondió en ${this.config.timeoutMs} ms en ${label}`,
          this.provider,
          { retryable: true, cause: error },
        );
      }
      throw new ProviderError(`No se pudo conectar con ${this.provider} en ${label}`, this.provider, {
        hint: "Comprueba tu conexión o vuelve a intentarlo en unos minutos.",
        retryable: true,
        cause: error,
      });
    }

    if (!res.ok) throw this.httpError(res, label);

    const body = await res.text();
    let parsed: unknown;
    try {
      parsed = body === "" ? null : JSON.parse(body);
    } catch (error) {
      throw new ProviderError(`${this.provider} devolvió algo que no es JSON en ${label}`, this.provider, {
        status: res.status,
        cause: error,
      });
    }

    // FMP devuelve parte de sus errores con estado 200 y {"Error Message": ...}.
    const message = apiErrorMessage(parsed);
    if (message !== undefined) {
      throw new ProviderError(`${this.provider} rechazó ${label}: ${redactApiKey(message)}`, this.provider, {
        status: res.status,
        hint: /api key/i.test(message)
          ? "La clave no es válida o el endpoint no está en tu plan."
          : undefined,
      });
    }

    return parsed as T;
  }

  private httpError(res: Response, label: string): ProviderError {
    const base = `${this.provider} respondió ${res.status} en ${label}`;

    if (res.status === 429) {
      return new ProviderError(base, this.provider, {
        status: 429,
        retryable: true,
        retryAfterMs: parseRetryAfter(res.headers.get("retry-after")),
        hint: "Has agotado el límite de llamadas del plan. Baja FMP_REQUESTS_PER_MINUTE; la caché en disco reduce la frecuencia.",
      });
    }
    if (res.status === 401 || res.status === 403) {
      return new ProviderError(base, this.provider, {
        status: res.status,
        hint: "La clave no es válida o el endpoint no está en tu plan.",
      });
    }
    return new ProviderError(base, this.provider, {
      status: res.status,
      retryable: res.status >= 500,
    });
  }

  private retryDelayMs(attempt: number, error: ProviderError): number {
    const backoff = this.config.retryBaseDelayMs * 2 ** attempt;
    const retryAfter = error.status === 429 ? (error.retryAfterMs ?? 0) : 0;
    const ceiling = Math.min(Math.max(backoff, retryAfter), MAX_RETRY_DELAY_MS);
    // Full jitter: evita que varias peticiones reintenten a la vez.
    return Math.round(Math.random() * ceiling);
  }
}

/** `Retry-After` viene en segundos o como fecha HTTP; admitimos ambas. */
function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) return undefined;

  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;

  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

function apiErrorMessage(parsed: unknown): string | undefined {
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return undefined;
  const record = parsed as Record<string, unknown>;
  const message = record["Error Message"] ?? record["error"] ?? record["message"];
  return typeof message === "string" ? message : undefined;
}
