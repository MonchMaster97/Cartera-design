import { describe, expect, it, vi } from "vitest";
import { HttpTransport, redactApiKey } from "./http";
import { loadFmpConfig, type FmpConfig } from "./fmpConfig";
import { ProviderError } from "./provider";
import { RateLimiter } from "./rateLimiter";

function config(overrides: Partial<FmpConfig> = {}): FmpConfig {
  return {
    ...loadFmpConfig({ FMP_API_KEY: "clave-secreta" }),
    // Sin espera entre reintentos: los tests no deben depender del reloj.
    retryBaseDelayMs: 0,
    ...overrides,
  };
}

function transport(fetchImpl: typeof globalThis.fetch, overrides: Partial<FmpConfig> = {}) {
  const cfg = config(overrides);
  return new HttpTransport(cfg, "FMP", {
    fetch: fetchImpl,
    rateLimiter: new RateLimiter(cfg.requestsPerMinute),
  });
}

/** Un `Response` nuevo por llamada: el cuerpo solo se puede leer una vez. */
function replies(body: unknown, init: ResponseInit = {}) {
  return vi
    .fn()
    .mockImplementation(async () => new Response(JSON.stringify(body), { status: 200, ...init }));
}

/** `fetch` que nunca responde pero respeta el AbortSignal, como el real. */
function hangs() {
  return vi.fn().mockImplementation(
    (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        if (init.signal?.aborted) {
          reject(init.signal.reason);
          return;
        }
        init.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
      }),
  );
}

const URL_CON_CLAVE = "https://financialmodelingprep.com/api/v3/quote/AAPL?apikey=clave-secreta";

describe("redactApiKey", () => {
  it("enmascara la clave allí donde aparezca", () => {
    expect(redactApiKey(URL_CON_CLAVE)).toBe(
      "https://financialmodelingprep.com/api/v3/quote/AAPL?apikey=***",
    );
  });
});

describe("HttpTransport.getJson", () => {
  it("devuelve el JSON parseado", async () => {
    const fetchMock = replies([{ symbol: "AAPL", price: 100 }]);

    await expect(
      transport(fetchMock as never).getJson(URL_CON_CLAVE, "/v3/quote/AAPL"),
    ).resolves.toEqual([{ symbol: "AAPL", price: 100 }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reintenta ante un 500 y acaba devolviendo el resultado", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => new Response("boom", { status: 500 }))
      .mockImplementationOnce(async () => new Response(JSON.stringify([{ symbol: "AAPL" }])));

    await expect(
      transport(fetchMock as never).getJson(URL_CON_CLAVE, "/v3/quote/AAPL"),
    ).resolves.toEqual([{ symbol: "AAPL" }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reintenta el 429 y lo marca como tal al agotarse los intentos", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response("limit", { status: 429 }));

    const error = await transport(fetchMock as never, { maxRetries: 2 })
      .getJson(URL_CON_CLAVE, "/v3/quote/AAPL")
      .catch((e: unknown) => e as ProviderError);

    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).status).toBe(429);
    expect((error as ProviderError).hint).toMatch(/FMP_REQUESTS_PER_MINUTE/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("no reintenta un 401 y explica que la clave o el plan no valen", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response("bad", { status: 401 }));

    const error = await transport(fetchMock as never)
      .getJson(URL_CON_CLAVE, "/v3/quote/AAPL")
      .catch((e: unknown) => e as ProviderError);

    expect((error as ProviderError).status).toBe(401);
    expect((error as ProviderError).retryable).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("no reintenta un 404", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response("nope", { status: 404 }));

    await expect(
      transport(fetchMock as never).getJson(URL_CON_CLAVE, "/v3/quote/AAPL"),
    ).rejects.toBeInstanceOf(ProviderError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reintenta los fallos de red", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => {
        throw new TypeError("fetch failed");
      })
      .mockImplementationOnce(async () => new Response(JSON.stringify([])));

    await expect(
      transport(fetchMock as never).getJson(URL_CON_CLAVE, "/v3/quote/AAPL"),
    ).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("convierte un timeout en un ProviderError reintentable", async () => {
    const error = await transport(hangs() as never, { timeoutMs: 1_000, maxRetries: 0 })
      .getJson(URL_CON_CLAVE, "/v3/quote/AAPL")
      .catch((e: unknown) => e as ProviderError);

    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).message).toMatch(/no respondió en 1000 ms/);
    expect((error as ProviderError).retryable).toBe(true);
  });

  it("trata como error lo que FMP devuelve con estado 200", async () => {
    const fetchMock = replies({ "Error Message": "Invalid API KEY." });

    const error = await transport(fetchMock as never, { maxRetries: 0 })
      .getJson(URL_CON_CLAVE, "/v3/quote/AAPL")
      .catch((e: unknown) => e as ProviderError);

    expect((error as ProviderError).message).toMatch(/Invalid API KEY/);
    expect((error as ProviderError).hint).toMatch(/no es válida o el endpoint/);
  });

  it("nunca filtra la clave en los mensajes de error", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response("nope", { status: 404 }));

    const error = await transport(fetchMock as never)
      .getJson(URL_CON_CLAVE, "/v3/quote/AAPL")
      .catch((e: unknown) => e as ProviderError);

    expect((error as ProviderError).message).not.toContain("clave-secreta");
  });

  it("propaga la cancelación del llamante sin reintentar", async () => {
    const controller = new AbortController();
    const fetchMock = hangs();

    const promise = transport(fetchMock as never).getJson(
      URL_CON_CLAVE,
      "/v3/quote/AAPL",
      controller.signal,
    );
    controller.abort(new Error("cancelado por el usuario"));

    await expect(promise).rejects.toThrow("cancelado por el usuario");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
