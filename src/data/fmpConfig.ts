import { ProviderError } from "./provider";

/**
 * Configuración del adaptador de FMP, leída del entorno y validada una sola
 * vez al construir el proveedor. Un valor mal puesto debe fallar al arrancar
 * con un mensaje que diga qué corregir, no a mitad de recorrer el universo.
 */
export interface FmpConfig {
  apiKey: string;
  /** Raíz de la API, sin barra final. Las rutas ya incluyen /v3 o /v4. */
  baseUrl: string;
  /** Tiempo máximo por petición, en ms. */
  timeoutMs: number;
  /** Reintentos ante 429, 5xx, red y timeout, además del intento inicial. */
  maxRetries: number;
  /** Retardo base del backoff exponencial, en ms. */
  retryBaseDelayMs: number;
  /** Techo de peticiones por minuto. Debe reflejar el plan contratado. */
  requestsPerMinute: number;
}

export const FMP_DEFAULTS = {
  baseUrl: "https://financialmodelingprep.com/api",
  timeoutMs: 15_000,
  maxRetries: 3,
  retryBaseDelayMs: 600,
  // Conservador a propósito: los planes de entrada de FMP cortan enseguida y
  // recorrer el universo son cinco llamadas por valor. Súbelo si tu plan da más.
  requestsPerMinute: 60,
} as const;

type Env = Record<string, string | undefined>;

function readString(env: Env, name: string): string | undefined {
  const raw = env[name];
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  return trimmed === "" ? undefined : trimmed;
}

function readInt(env: Env, name: string, fallback: number, min: number, max: number): number {
  const raw = readString(env, name);
  if (raw === undefined) return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value)) {
    throw new ProviderError(`${name} debe ser un número entero, se recibió "${raw}".`, "fmp", {
      hint: `Corrígelo en tu .env.local o quítalo para usar el valor por defecto (${fallback}).`,
    });
  }
  if (value < min || value > max) {
    throw new ProviderError(`${name} debe estar entre ${min} y ${max}, se recibió ${value}.`, "fmp", {
      hint: `Corrígelo en tu .env.local o quítalo para usar el valor por defecto (${fallback}).`,
    });
  }
  return value;
}

function readBaseUrl(env: Env): string {
  const raw = readString(env, "FMP_BASE_URL") ?? FMP_DEFAULTS.baseUrl;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new ProviderError(`FMP_BASE_URL no es una URL válida: "${raw}".`, "fmp", {
      hint: "Déjalo sin definir salvo que apuntes a un proxy o a un mock local.",
    });
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ProviderError(
      `FMP_BASE_URL debe usar http o https, se recibió "${parsed.protocol}".`,
      "fmp",
    );
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export function loadFmpConfig(env: Env = process.env): FmpConfig {
  const apiKey = readString(env, "FMP_API_KEY");
  if (apiKey === undefined) {
    throw new ProviderError("Falta la clave de Financial Modeling Prep.", "fmp", {
      hint: "Añade FMP_API_KEY a tu .env.local, o usa CARTERA_PROVIDER=mock para trabajar sin red.",
    });
  }

  return {
    apiKey,
    baseUrl: readBaseUrl(env),
    timeoutMs: readInt(env, "FMP_TIMEOUT_MS", FMP_DEFAULTS.timeoutMs, 1_000, 120_000),
    maxRetries: readInt(env, "FMP_MAX_RETRIES", FMP_DEFAULTS.maxRetries, 0, 10),
    retryBaseDelayMs: readInt(
      env,
      "FMP_RETRY_BASE_DELAY_MS",
      FMP_DEFAULTS.retryBaseDelayMs,
      0,
      60_000,
    ),
    requestsPerMinute: readInt(
      env,
      "FMP_REQUESTS_PER_MINUTE",
      FMP_DEFAULTS.requestsPerMinute,
      1,
      10_000,
    ),
  };
}
