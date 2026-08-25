import { DEFAULT_FILTERS, type ScreenFilters } from "@/engine/filters";
import {
  DEFAULT_CONSTRAINTS,
  type PortfolioConstraints,
  type WeightingMethod,
} from "@/engine/portfolio";

export type Search = Record<string, string | string[] | undefined>;

function one(sp: Search, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

function list(sp: Search, key: string): string[] {
  const v = one(sp, key);
  if (!v) return [];
  return v.split(",").map((s) => s.trim()).filter(Boolean);
}

function number(sp: Search, key: string, fallback: number): number {
  const v = one(sp, key);
  if (v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function bool(sp: Search, key: string, fallback: boolean): boolean {
  const v = one(sp, key);
  if (v === undefined) return fallback;
  return v === "1" || v === "true" || v === "on";
}

/**
 * Los filtros viven en la URL, no en estado de cliente: así una pantalla
 * concreta se puede compartir, marcar y volver a ella sin perder nada.
 */
export function parseFilters(sp: Search): ScreenFilters {
  return {
    sectors: list(sp, "sector"),
    countries: list(sp, "pais"),
    // En la URL los importes van en millones: es lo que se lee y se teclea.
    minMarketCap: number(sp, "capMin", DEFAULT_FILTERS.minMarketCap / 1e6) * 1e6,
    maxMarketCap: one(sp, "capMax") ? number(sp, "capMax", 0) * 1e6 : null,
    minAvgDailyValue: number(sp, "liquidez", DEFAULT_FILTERS.minAvgDailyValue / 1e6) * 1e6,
    minYearsOfHistory: number(sp, "historico", DEFAULT_FILTERS.minYearsOfHistory),
    minDataQuality: number(sp, "calidad", DEFAULT_FILTERS.minDataQuality),
    // Una casilla desmarcada no viaja en un GET. El formulario manda un
    // testigo oculto para poder distinguir «desmarcada» de «nunca enviada»;
    // así un enlace con solo ?sector=Energía conserva los valores por defecto.
    excludeFinancials: bool(sp, "sinFinancieras", submitted(sp) ? false : DEFAULT_FILTERS.excludeFinancials),
    excludeReits: bool(sp, "sinReits", submitted(sp) ? false : DEFAULT_FILTERS.excludeReits),
    excludeLossMaking: bool(sp, "sinPerdidas", submitted(sp) ? false : DEFAULT_FILTERS.excludeLossMaking),
    minAdvisorConsensus: number(sp, "consenso", DEFAULT_FILTERS.minAdvisorConsensus),
    excludeTickers: list(sp, "excluir"),
  };
}

function submitted(sp: Search): boolean {
  return one(sp, "f") === "1";
}

export function parseConstraints(sp: Search): PortfolioConstraints {
  const method = one(sp, "pesos");
  const valid: WeightingMethod[] = ["equal", "score", "inverseVol", "conviction"];
  return {
    positions: Math.max(1, Math.round(number(sp, "posiciones", DEFAULT_CONSTRAINTS.positions))),
    maxPositionWeight: number(sp, "topePos", DEFAULT_CONSTRAINTS.maxPositionWeight),
    maxSectorWeight: number(sp, "topeSector", DEFAULT_CONSTRAINTS.maxSectorWeight),
    method: valid.includes(method as WeightingMethod)
      ? (method as WeightingMethod)
      : DEFAULT_CONSTRAINTS.method,
  };
}

export function parseStrictness(sp: Search): number {
  const v = number(sp, "rigor", 1);
  return Math.max(0, Math.min(2, v));
}
