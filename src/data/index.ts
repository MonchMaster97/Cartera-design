import { FmpProvider } from "./fmp";
import { MockProvider } from "./mock";
import type { MarketDataProvider } from "./provider";

let instance: MarketDataProvider | null = null;

/**
 * Resuelve el proveedor a partir del entorno. Por defecto, simulado: arrancar
 * la aplicación no debe requerir una clave ni salida a internet.
 */
export function getProvider(): MarketDataProvider {
  if (instance) return instance;

  const kind = (process.env.CARTERA_PROVIDER || "mock").toLowerCase();
  if (kind === "fmp") {
    // FmpProvider lee y valida su configuración del entorno por sí mismo.
    instance = new FmpProvider();
  } else {
    instance = new MockProvider();
  }
  return instance;
}

export * from "./provider";
export { MockProvider } from "./mock";
export { FmpProvider } from "./fmp";
