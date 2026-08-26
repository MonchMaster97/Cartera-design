import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FmpProvider } from "./fmp";
import { loadFmpConfig, type FmpConfig } from "./fmpConfig";
import { ProviderError } from "./provider";

let cacheDir: string;
const previousCacheDir = process.env.CARTERA_CACHE_DIR;

beforeEach(async () => {
  // Caché aislada por test: si no, un test contamina al siguiente.
  cacheDir = await mkdtemp(path.join(tmpdir(), "cartera-cache-"));
  process.env.CARTERA_CACHE_DIR = cacheDir;
});

afterEach(async () => {
  // Asignar undefined a process.env deja la cadena "undefined", no lo borra.
  if (previousCacheDir === undefined) delete process.env.CARTERA_CACHE_DIR;
  else process.env.CARTERA_CACHE_DIR = previousCacheDir;
  await rm(cacheDir, { recursive: true, force: true });
});

function config(): FmpConfig {
  return { ...loadFmpConfig({ FMP_API_KEY: "clave-secreta" }), retryBaseDelayMs: 0 };
}

/** Responde por endpoint, con lo justo para que `getSecurity` no se caiga. */
function fakeApi(overrides: Record<string, () => Response> = {}) {
  return vi.fn().mockImplementation(async (url: string) => {
    for (const [fragment, make] of Object.entries(overrides)) {
      if (url.includes(fragment)) return make();
    }
    const json = (body: unknown) => new Response(JSON.stringify(body));

    if (url.includes("/stock-screener")) {
      return json([{ symbol: "AAPL", companyName: "Apple", sector: "Technology", currency: "USD" }]);
    }
    if (url.includes("/profile/")) {
      return json([{ symbol: "AAPL", companyName: "Apple", sector: "Technology", currency: "USD" }]);
    }
    if (url.includes("/quote/")) {
      return json([{ symbol: "AAPL", price: 100, marketCap: 1e12, avgVolume: 1e6, timestamp: 0 }]);
    }
    return json([]);
  });
}

function provider(fetchImpl: ReturnType<typeof vi.fn>) {
  return new FmpProvider({ config: config(), transport: { fetch: fetchImpl as never } });
}

describe("FmpProvider", () => {
  it("no vuelve a la red cuando la respuesta está en caché", async () => {
    const fetchMock = fakeApi();
    const fmp = provider(fetchMock);

    await fmp.listUniverse();
    await fmp.listUniverse();

    // El acierto de caché no llega al transporte, así que tampoco gasta cupo.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("corta el recorrido del universo si el cupo se agota", async () => {
    const fetchMock = fakeApi({ "/profile/": () => new Response("limit", { status: 429 }) });

    const error = await provider(fetchMock)
      .getSecurities(["AAPL", "MSFT"])
      .catch((e: unknown) => e as ProviderError);

    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).status).toBe(429);
  });

  it("un valor sin datos no tumba el universo entero", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("/profile/ROTO")) return new Response("nope", { status: 404 });
      return fakeApi()(url);
    });

    const rows = await provider(fetchMock).getSecurities(["ROTO", "AAPL"]);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.company.ticker).toBe("AAPL");
  });

  it("no construye el proveedor si falta la clave", () => {
    const previous = process.env.FMP_API_KEY;
    delete process.env.FMP_API_KEY;
    try {
      expect(() => new FmpProvider()).toThrow(ProviderError);
    } finally {
      if (previous !== undefined) process.env.FMP_API_KEY = previous;
    }
  });
});
