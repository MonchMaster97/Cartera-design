import type { MetricKey, Pillar } from "./types";

export interface FactorDef {
  key: MetricKey;
  label: string;
  pillar: Pillar;
  /** +1 = más alto es mejor · -1 = más bajo es mejor. */
  direction: 1 | -1;
  /** Peso dentro de su pilar, antes del énfasis del asesor. */
  weight: number;
  format: "x" | "pct" | "num" | "years";
  hint?: string;
}

/**
 * El registro de factores. Añadir un factor es añadir una línea aquí: el
 * pipeline lo recoge, lo normaliza dentro de su sector y lo agrega a su pilar.
 */
export const FACTORS: FactorDef[] = [
  // ── Valoración ────────────────────────────────────────────────────────────
  { key: "pe", label: "PER", pillar: "valuation", direction: -1, weight: 1.0, format: "x" },
  { key: "peNorm3y", label: "PER normalizado 3a", pillar: "valuation", direction: -1, weight: 1.0, format: "x", hint: "Precio sobre BPA medio de tres años, como propone Graham" },
  { key: "evEbit", label: "EV/EBIT", pillar: "valuation", direction: -1, weight: 1.2, format: "x" },
  { key: "evEbitda", label: "EV/EBITDA", pillar: "valuation", direction: -1, weight: 0.8, format: "x" },
  { key: "pb", label: "P/VC", pillar: "valuation", direction: -1, weight: 0.8, format: "x" },
  { key: "pfcf", label: "P/FCF", pillar: "valuation", direction: -1, weight: 1.0, format: "x" },
  { key: "fcfYield", label: "Rentabilidad del FCF", pillar: "valuation", direction: 1, weight: 1.2, format: "pct" },
  { key: "evSales", label: "EV/Ventas", pillar: "valuation", direction: -1, weight: 0.5, format: "x" },
  { key: "earningsYield", label: "EBIT/EV", pillar: "valuation", direction: 1, weight: 1.2, format: "pct", hint: "La «rentabilidad del beneficio» de Greenblatt" },
  { key: "peg", label: "PEG", pillar: "valuation", direction: -1, weight: 0.8, format: "x" },

  // ── Calidad ───────────────────────────────────────────────────────────────
  { key: "roe", label: "ROE", pillar: "quality", direction: 1, weight: 1.0, format: "pct" },
  { key: "roic", label: "ROIC", pillar: "quality", direction: 1, weight: 1.4, format: "pct" },
  { key: "roce", label: "ROCE", pillar: "quality", direction: 1, weight: 1.2, format: "pct" },
  { key: "grossMargin", label: "Margen bruto", pillar: "quality", direction: 1, weight: 0.9, format: "pct" },
  { key: "operatingMargin", label: "Margen operativo", pillar: "quality", direction: 1, weight: 1.0, format: "pct" },
  { key: "cashConversion", label: "Conversión a caja", pillar: "quality", direction: 1, weight: 1.1, format: "pct", hint: "FCF sobre beneficio neto: cuánto del beneficio contable es dinero" },
  { key: "piotroski", label: "F-Score Piotroski", pillar: "quality", direction: 1, weight: 0.9, format: "num" },
  { key: "marginStability", label: "Estabilidad de márgenes", pillar: "quality", direction: 1, weight: 0.7, format: "num" },

  // ── Solidez ───────────────────────────────────────────────────────────────
  { key: "netDebtToEbitda", label: "Deuda neta / EBITDA", pillar: "solvency", direction: -1, weight: 1.4, format: "x" },
  { key: "interestCoverage", label: "Cobertura de intereses", pillar: "solvency", direction: 1, weight: 1.2, format: "x" },
  { key: "currentRatio", label: "Current ratio", pillar: "solvency", direction: 1, weight: 0.9, format: "x" },
  { key: "ltDebtToWorkingCapital", label: "Deuda LP / fondo de maniobra", pillar: "solvency", direction: -1, weight: 0.8, format: "x" },
  { key: "altmanZ", label: "Altman Z", pillar: "solvency", direction: 1, weight: 1.0, format: "num" },
  { key: "shareDilution5y", label: "Dilución anual 5a", pillar: "solvency", direction: -1, weight: 0.7, format: "pct" },

  // ── Crecimiento ───────────────────────────────────────────────────────────
  { key: "revenueCagr3", label: "CAGR ventas 3a", pillar: "growth", direction: 1, weight: 0.9, format: "pct" },
  { key: "revenueCagr5", label: "CAGR ventas 5a", pillar: "growth", direction: 1, weight: 1.0, format: "pct" },
  { key: "epsCagr5", label: "CAGR BPA 5a", pillar: "growth", direction: 1, weight: 1.2, format: "pct" },
  { key: "fcfCagr5", label: "CAGR FCF 5a", pillar: "growth", direction: 1, weight: 1.2, format: "pct" },
  { key: "growthStability", label: "Estabilidad del crecimiento", pillar: "growth", direction: 1, weight: 0.8, format: "num" },
  { key: "epsRevision3m", label: "Revisión BPA 3m", pillar: "growth", direction: 1, weight: 0.7, format: "pct" },
  { key: "reinvestmentRate", label: "Tasa de reinversión", pillar: "growth", direction: 1, weight: 0.9, format: "pct", hint: "ROIC × beneficio retenido: el motor del interés compuesto" },

  // ── Retorno al accionista ─────────────────────────────────────────────────
  { key: "dividendYield", label: "Rentabilidad por dividendo", pillar: "shareholder", direction: 1, weight: 1.0, format: "pct" },
  { key: "payoutRatio", label: "Payout", pillar: "shareholder", direction: -1, weight: 0.6, format: "pct", hint: "Un payout muy alto deja poco margen para reinvertir o para un mal año" },
  { key: "buybackYield", label: "Rentabilidad por recompra", pillar: "shareholder", direction: 1, weight: 0.9, format: "pct" },
  { key: "shareholderYield", label: "Retorno total al accionista", pillar: "shareholder", direction: 1, weight: 1.1, format: "pct" },
  { key: "dividendStreakYears", label: "Años de dividendo seguidos", pillar: "shareholder", direction: 1, weight: 0.7, format: "years" },
];

export const FACTOR_BY_KEY = new Map(FACTORS.map((f) => [f.key, f]));

export const FACTORS_BY_PILLAR = FACTORS.reduce<Record<Pillar, FactorDef[]>>(
  (acc, f) => {
    (acc[f.pillar] ||= []).push(f);
    return acc;
  },
  { valuation: [], quality: [], solvency: [], growth: [], shareholder: [] },
);

export function formatMetric(value: number | null, format: FactorDef["format"]): string {
  if (value === null || !Number.isFinite(value)) return "—";
  switch (format) {
    case "pct":
      return `${(value * 100).toFixed(1)} %`;
    case "x":
      return `${value.toFixed(1)}×`;
    case "years":
      return `${Math.round(value)} a`;
    default:
      return value.toFixed(2);
  }
}
