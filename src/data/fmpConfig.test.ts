import { describe, expect, it } from "vitest";
import { FMP_DEFAULTS, loadFmpConfig } from "./fmpConfig";
import { ProviderError } from "./provider";

const base = { FMP_API_KEY: "clave-de-prueba" };

describe("loadFmpConfig", () => {
  it("aplica los valores por defecto cuando solo hay clave", () => {
    const config = loadFmpConfig(base);

    expect(config.apiKey).toBe("clave-de-prueba");
    expect(config.baseUrl).toBe(FMP_DEFAULTS.baseUrl);
    expect(config.timeoutMs).toBe(FMP_DEFAULTS.timeoutMs);
    expect(config.maxRetries).toBe(FMP_DEFAULTS.maxRetries);
    expect(config.requestsPerMinute).toBe(FMP_DEFAULTS.requestsPerMinute);
  });

  it("falla sin clave y explica cómo trabajar sin red", () => {
    expect(() => loadFmpConfig({})).toThrow(ProviderError);
    try {
      loadFmpConfig({});
    } catch (err) {
      expect((err as ProviderError).hint).toMatch(/CARTERA_PROVIDER=mock/);
    }
  });

  it("trata una clave en blanco como ausente y recorta espacios", () => {
    expect(() => loadFmpConfig({ FMP_API_KEY: "   " })).toThrow(ProviderError);
    expect(loadFmpConfig({ FMP_API_KEY: "  abc  " }).apiKey).toBe("abc");
  });

  it("acepta valores numéricos válidos", () => {
    const config = loadFmpConfig({
      ...base,
      FMP_TIMEOUT_MS: "5000",
      FMP_MAX_RETRIES: "0",
      FMP_REQUESTS_PER_MINUTE: "5",
    });

    expect(config.timeoutMs).toBe(5000);
    expect(config.maxRetries).toBe(0);
    expect(config.requestsPerMinute).toBe(5);
  });

  it("rechaza números no enteros o fuera de rango", () => {
    expect(() => loadFmpConfig({ ...base, FMP_TIMEOUT_MS: "abc" })).toThrow(/entero/);
    expect(() => loadFmpConfig({ ...base, FMP_TIMEOUT_MS: "10.5" })).toThrow(/entero/);
    expect(() => loadFmpConfig({ ...base, FMP_MAX_RETRIES: "99" })).toThrow(/entre 0 y 10/);
    expect(() => loadFmpConfig({ ...base, FMP_REQUESTS_PER_MINUTE: "0" })).toThrow(/entre 1/);
  });

  it("normaliza FMP_BASE_URL y rechaza URLs inválidas", () => {
    expect(loadFmpConfig({ ...base, FMP_BASE_URL: "https://proxy.local/api/" }).baseUrl).toBe(
      "https://proxy.local/api",
    );
    expect(() => loadFmpConfig({ ...base, FMP_BASE_URL: "no-es-url" })).toThrow(/URL válida/);
    expect(() => loadFmpConfig({ ...base, FMP_BASE_URL: "ftp://x.com" })).toThrow(/http/);
  });
});
