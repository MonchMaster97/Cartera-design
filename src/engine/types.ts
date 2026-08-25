/**
 * Tipos del dominio. Todo el motor trabaja sobre estas estructuras, nunca
 * sobre la forma que devuelve un proveedor concreto: los adaptadores traducen.
 */

export type Pillar = "valuation" | "quality" | "solvency" | "growth" | "shareholder";

export const PILLARS: Pillar[] = ["valuation", "quality", "solvency", "growth", "shareholder"];

export const PILLAR_LABEL: Record<Pillar, string> = {
  valuation: "Valoración",
  quality: "Calidad",
  solvency: "Solidez",
  growth: "Crecimiento",
  shareholder: "Retorno",
};

/** Un ejercicio anual, en la divisa de reporte de la empresa. */
export interface AnnualFinancials {
  year: number;
  revenue: number;
  grossProfit: number;
  ebit: number;
  ebitda: number;
  pretaxIncome: number;
  incomeTaxExpense: number;
  netIncome: number;
  eps: number;
  depreciationAmortization: number;
  capex: number; // positivo = desembolso
  operatingCashFlow: number;
  freeCashFlow: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  retainedEarnings: number;
  totalDebt: number;
  longTermDebt: number;
  cash: number;
  currentAssets: number;
  currentLiabilities: number;
  inventory: number;
  interestExpense: number;
  sharesDiluted: number;
  dividendsPaid: number; // positivo = repartido
}

export interface Quote {
  price: number;
  currency: string;
  marketCap: number;
  /** Volumen medio diario en importe, no en títulos: es lo que limita tu orden. */
  avgDailyValue: number;
  return6m: number | null;
  return12m: number | null;
  asOf: string;
}

export interface Company {
  ticker: string;
  name: string;
  exchange: string;
  country: string;
  currency: string;
  sector: string;
  industry: string;
  /** Balances no comparables: EV, deuda neta y fondo de maniobra significan otra cosa. */
  isFinancial: boolean;
  isReit: boolean;
  isUtility: boolean;
  firstFiscalYear: number;
}

export interface SecurityData {
  company: Company;
  quote: Quote;
  /** Ejercicios del más reciente al más antiguo. */
  annuals: AnnualFinancials[];
  /** Crecimiento de BPA estimado a largo plazo, en %. Necesario para el PEG de Lynch. */
  epsGrowthEstimate: number | null;
  /** Revisión de estimaciones de BPA a 3 meses, en %. */
  epsRevision3m: number | null;
  dividendStreakYears: number | null;
  fetchedAt: string;
}

/** Métricas derivadas. `null` significa «no calculable», nunca 0. */
export type Metrics = {
  // Valoración
  pe: number | null;
  peNorm3y: number | null;
  evEbit: number | null;
  evEbitda: number | null;
  pb: number | null;
  pfcf: number | null;
  fcfYield: number | null;
  evSales: number | null;
  earningsYield: number | null;
  peg: number | null;
  // Calidad
  roe: number | null;
  roic: number | null;
  roce: number | null;
  grossMargin: number | null;
  operatingMargin: number | null;
  cashConversion: number | null;
  piotroski: number | null;
  marginStability: number | null;
  // Solidez
  netDebtToEbitda: number | null;
  interestCoverage: number | null;
  currentRatio: number | null;
  ltDebtToWorkingCapital: number | null;
  altmanZ: number | null;
  shareDilution5y: number | null;
  // Crecimiento
  revenueCagr3: number | null;
  revenueCagr5: number | null;
  epsCagr5: number | null;
  fcfCagr5: number | null;
  growthStability: number | null;
  epsRevision3m: number | null;
  reinvestmentRate: number | null;
  // Retorno al accionista
  dividendYield: number | null;
  payoutRatio: number | null;
  buybackYield: number | null;
  shareholderYield: number | null;
  dividendStreakYears: number | null;
  // Margen de seguridad y contexto
  marginOfSafety: number | null;
  intrinsicValue: number | null;
  marketCap: number;
  avgDailyValue: number;
  yearsOfHistory: number;
  positiveEpsYears: number;
  positiveFcfYears10: number;
  roicVolatility: number | null;
  inventoryVsRevenue: number | null;
};

export type MetricKey = keyof Metrics;

export interface Gate {
  id: string;
  label: string;
  metric: MetricKey;
  op: "lt" | "lte" | "gt" | "gte" | "between" | "eq";
  threshold: number;
  threshold2?: number;
  /** Holgura relativa admitida en modo blando. 0.15 = se perdona un 15 % de desvío. */
  tolerance?: number;
  /** Penalización máxima al score cuando se roza el umbral. */
  penalty?: number;
  /** De dónde sale el criterio. Se muestra en la interfaz. */
  source?: string;
}

export interface GateResult {
  gate: Gate;
  value: number | null;
  /** true si cumple estrictamente. */
  pass: boolean;
  /** Desvío relativo cuando falla (0.033 = incumple por un 3,3 %). */
  miss: number;
  /** Fallo fuera de tolerancia: elimina incluso en modo blando. */
  eliminated: boolean;
  /** Penalización aplicada al score (0–1). */
  penalty: number;
  /** Sin dato para evaluar la puerta. */
  unknown: boolean;
}

export interface Playbook {
  id: string;
  name: string;
  tagline: string;
  era: string;
  doctrine: { quote: string; source: string }[];
  /** Nota honesta sobre qué es interpretación nuestra y qué es criterio publicado. */
  interpretation: string;
  gates: Gate[];
  weights: Partial<Record<Pillar, number>>;
  /** Peso del margen de seguridad como término propio. */
  mosWeight: number;
  /** Factores enfatizados dentro de cada pilar para este asesor. */
  factorEmphasis?: Partial<Record<MetricKey, number>>;
  excludeFinancials: boolean;
  excludeUtilities: boolean;
  excludeReits: boolean;
  /** Nº de posiciones que el propio inversor considera razonable. */
  suggestedPositions: number;
  accent: "graham" | "buffett" | "lynch" | "greenblatt" | "smith";
}

export interface FactorScore {
  key: MetricKey;
  label: string;
  pillar: Pillar;
  value: number | null;
  z: number | null;
  /** Percentil dentro del sector, 0–100. Más alto siempre es mejor. */
  sectorPercentile: number | null;
}

export interface ScoredSecurity {
  security: SecurityData;
  metrics: Metrics;
  factors: FactorScore[];
  pillarZ: Record<Pillar, number | null>;
  gates: GateResult[];
  raw: number;
  /** 0–100 tras percentilar entre supervivientes. */
  base: number;
  dataQuality: number; // Q
  gatePenalty: number; // P
  consistency: number; // C
  score: number;
  eliminated: boolean;
  eliminatedBy: string[];
}

export interface ScoreOptions {
  /** 0 = puertas duras · 1 = tolerancias por defecto · 2 = el doble de holgura. */
  strictness: number;
  /** Tamaño mínimo de sector para usar sus medianas; por debajo cae al universo. */
  minSectorSize: number;
  discountRate: number;
  terminalGrowth: number;
  maxGrowth: number;
}

export const DEFAULT_SCORE_OPTIONS: ScoreOptions = {
  strictness: 1,
  minSectorSize: 6,
  discountRate: 0.09,
  terminalGrowth: 0.025,
  maxGrowth: 0.1,
};
