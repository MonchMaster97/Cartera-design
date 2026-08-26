import type { Company, SecurityData } from "@/engine/types";

export interface SectorHistoryPoint {
  year: number;
  evEbit: number;
  pfcf: number;
  /** En financieras el EV no significa nada: ahí el múltiplo de referencia es el PER. */
  pe: number;
}

export interface SectorHistory {
  sector: string;
  /** Del año más antiguo al más reciente. */
  points: SectorHistoryPoint[];
}

/**
 * Todo el resto de la aplicación habla con esta interfaz y nunca con la forma
 * concreta que devuelve un proveedor. Cambiar de FMP a EODHD debe ser escribir
 * un adaptador, no tocar el motor ni la interfaz.
 */
export interface MarketDataProvider {
  readonly id: string;
  readonly label: string;
  /** true cuando los datos son generados, no de mercado. La interfaz lo anuncia. */
  readonly isSimulated: boolean;
  listUniverse(): Promise<Company[]>;
  getSecurities(tickers?: string[]): Promise<SecurityData[]>;
  getSectorHistory(): Promise<SectorHistory[]>;
}

export interface ProviderErrorOptions {
  /** Qué puede hacer quien lo lee para desatascarse. */
  hint?: string;
  /** Código HTTP, cuando el fallo viene de una respuesta del proveedor. */
  status?: number;
  /** true si volver a intentarlo puede funcionar (429, 5xx, red, timeout). */
  retryable?: boolean;
  /** Espera pedida por la cabecera `Retry-After`, en ms, si venía. */
  retryAfterMs?: number;
  cause?: unknown;
}

export class ProviderError extends Error {
  readonly hint: string | undefined;
  readonly status: number | undefined;
  readonly retryable: boolean;
  readonly retryAfterMs: number | undefined;

  constructor(
    message: string,
    readonly provider: string,
    hintOrOptions?: string | ProviderErrorOptions,
  ) {
    const options: ProviderErrorOptions =
      typeof hintOrOptions === "string" ? { hint: hintOrOptions } : (hintOrOptions ?? {});
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "ProviderError";
    this.hint = options.hint;
    this.status = options.status;
    this.retryable = options.retryable ?? false;
    this.retryAfterMs = options.retryAfterMs;
  }
}
