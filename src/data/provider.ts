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

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly provider: string,
    readonly hint?: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
