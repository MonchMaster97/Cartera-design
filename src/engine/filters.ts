import type { ScoredSecurity } from "./types";

export interface ScreenFilters {
  sectors: string[];
  countries: string[];
  /** Capitalización mínima, en la divisa base. */
  minMarketCap: number;
  maxMarketCap: number | null;
  /** Volumen medio diario mínimo en importe: el filtro que evita lo intocable. */
  minAvgDailyValue: number;
  minYearsOfHistory: number;
  minDataQuality: number;
  excludeFinancials: boolean;
  excludeReits: boolean;
  excludeLossMaking: boolean;
  /** Nº mínimo de asesores que deben seleccionar el valor. */
  minAdvisorConsensus: number;
  /** Tickers vetados a mano o ya en cartera. */
  excludeTickers: string[];
}

export const DEFAULT_FILTERS: ScreenFilters = {
  sectors: [],
  countries: [],
  minMarketCap: 300e6,
  maxMarketCap: null,
  minAvgDailyValue: 1e6,
  minYearsOfHistory: 7,
  minDataQuality: 0.8,
  excludeFinancials: false,
  excludeReits: false,
  excludeLossMaking: true,
  minAdvisorConsensus: 1,
  excludeTickers: [],
};

export interface FilterReason {
  id: string;
  label: string;
  removed: number;
}

export function applyFilters(
  rows: ScoredSecurity[],
  filters: ScreenFilters,
  consensus?: Map<string, number>,
): { rows: ScoredSecurity[]; reasons: FilterReason[] } {
  const reasons: FilterReason[] = [];
  const excluded = new Set(filters.excludeTickers.map((t) => t.toUpperCase()));

  const checks: { id: string; label: string; keep: (r: ScoredSecurity) => boolean }[] = [
    {
      id: "sector",
      label: "Sector",
      keep: (r) => filters.sectors.length === 0 || filters.sectors.includes(r.security.company.sector),
    },
    {
      id: "country",
      label: "País",
      keep: (r) => filters.countries.length === 0 || filters.countries.includes(r.security.company.country),
    },
    { id: "minCap", label: "Capitalización mínima", keep: (r) => r.metrics.marketCap >= filters.minMarketCap },
    {
      id: "maxCap",
      label: "Capitalización máxima",
      keep: (r) => filters.maxMarketCap === null || r.metrics.marketCap <= filters.maxMarketCap,
    },
    { id: "liquidity", label: "Liquidez", keep: (r) => r.metrics.avgDailyValue >= filters.minAvgDailyValue },
    { id: "history", label: "Histórico mínimo", keep: (r) => r.metrics.yearsOfHistory >= filters.minYearsOfHistory },
    { id: "quality", label: "Calidad del dato", keep: (r) => r.dataQuality >= filters.minDataQuality },
    { id: "financials", label: "Financieras", keep: (r) => !filters.excludeFinancials || !r.security.company.isFinancial },
    { id: "reits", label: "REITs", keep: (r) => !filters.excludeReits || !r.security.company.isReit },
    {
      id: "loss",
      label: "En pérdidas",
      keep: (r) => !filters.excludeLossMaking || (r.security.annuals[0]?.netIncome ?? 0) > 0,
    },
    { id: "blacklist", label: "Excluidos a mano", keep: (r) => !excluded.has(r.security.company.ticker.toUpperCase()) },
    {
      id: "consensus",
      label: "Consenso entre asesores",
      keep: (r) =>
        filters.minAdvisorConsensus <= 1 ||
        (consensus?.get(r.security.company.ticker) ?? 0) >= filters.minAdvisorConsensus,
    },
  ];

  let current = rows;
  for (const check of checks) {
    const next = current.filter(check.keep);
    // Contamos las bajas en cascada: refleja lo que el usuario ve al ir
    // encadenando filtros, no un recuento aislado por criterio.
    if (next.length !== current.length) {
      reasons.push({ id: check.id, label: check.label, removed: current.length - next.length });
    }
    current = next;
  }

  return { rows: current, reasons };
}
