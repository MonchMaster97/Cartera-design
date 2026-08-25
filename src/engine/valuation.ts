import type { AnnualFinancials, SecurityData } from "./types";
import { cagr, median } from "./stats";

/**
 * Owner earnings, tal como Buffett los define en la carta a los accionistas
 * de Berkshire de 1986: beneficio declarado, más amortizaciones y cargos no
 * monetarios, menos el capex de mantenimiento medio que el negocio necesita
 * para sostener su posición competitiva.
 *
 * El capex de mantenimiento no se publica. La aproximación habitual —y la que
 * usamos— es la amortización del ejercicio, acotada por el capex real: una
 * empresa que invierte menos que su amortización no está manteniéndose.
 */
export function ownerEarnings(a: AnnualFinancials): number | null {
  if (!Number.isFinite(a.netIncome)) return null;
  const maintenanceCapex = Math.min(Math.abs(a.capex), Math.abs(a.depreciationAmortization));
  return a.netIncome + a.depreciationAmortization - maintenanceCapex;
}

export interface DcfInput {
  ownerEarnings: number;
  growth: number;
  terminalGrowth: number;
  discountRate: number;
  years?: number;
}

export interface DcfResult {
  intrinsicValue: number;
  presentValueExplicit: number;
  presentValueTerminal: number;
  /** Cuánto del valor depende del valor terminal. Por encima de 0.75, el DCF dice poco. */
  terminalShare: number;
}

export function discountedOwnerEarnings(input: DcfInput): DcfResult | null {
  const { ownerEarnings: oe, growth, terminalGrowth, discountRate, years = 10 } = input;
  if (!Number.isFinite(oe) || oe <= 0) return null;
  // Sin esta condición la fórmula de perpetuidad devuelve un valor negativo o infinito.
  if (discountRate <= terminalGrowth) return null;

  let explicit = 0;
  let last = oe;
  for (let t = 1; t <= years; t++) {
    last = oe * (1 + growth) ** t;
    explicit += last / (1 + discountRate) ** t;
  }
  const terminal = (last * (1 + terminalGrowth)) / (discountRate - terminalGrowth);
  const pvTerminal = terminal / (1 + discountRate) ** years;
  const intrinsicValue = explicit + pvTerminal;

  return {
    intrinsicValue,
    presentValueExplicit: explicit,
    presentValueTerminal: pvTerminal,
    terminalShare: intrinsicValue > 0 ? pvTerminal / intrinsicValue : 1,
  };
}

/**
 * Crecimiento a usar en el descuento. Tomamos la mediana entre el CAGR de FCF
 * y el de beneficio a 5 años, y le ponemos un techo deliberado: nadie compone
 * al 25 % durante una década, y proyectarlo convierte el DCF en ficción.
 */
export function conservativeGrowth(sec: SecurityData, maxGrowth: number): number {
  const a = sec.annuals;
  if (a.length < 4) return 0.02;
  const span = Math.min(5, a.length - 1);
  const recent = a[0]!;
  const old = a[span]!;
  const candidates = [
    cagr(old.freeCashFlow, recent.freeCashFlow, span),
    cagr(old.netIncome, recent.netIncome, span),
    cagr(old.revenue, recent.revenue, span),
  ].filter((x): x is number => x !== null);
  const g = median(candidates);
  if (g === null) return 0.02;
  return Math.max(-0.02, Math.min(maxGrowth, g));
}

export interface MarginOfSafety {
  intrinsicValue: number;
  marketCap: number;
  /** (VI − capitalización) / VI. Positivo = cotiza por debajo del valor estimado. */
  mos: number;
  growth: number;
  discountRate: number;
  terminalShare: number;
}

export function marginOfSafety(
  sec: SecurityData,
  opts: { discountRate: number; terminalGrowth: number; maxGrowth: number },
): MarginOfSafety | null {
  const latest = sec.annuals[0];
  if (!latest) return null;
  const oe = ownerEarnings(latest);
  if (oe === null || oe <= 0) return null;

  const growth = conservativeGrowth(sec, opts.maxGrowth);
  const dcf = discountedOwnerEarnings({
    ownerEarnings: oe,
    growth,
    terminalGrowth: opts.terminalGrowth,
    discountRate: opts.discountRate,
  });
  if (!dcf) return null;

  const marketCap = sec.quote.marketCap;
  if (!Number.isFinite(marketCap) || marketCap <= 0) return null;

  return {
    intrinsicValue: dcf.intrinsicValue,
    marketCap,
    mos: (dcf.intrinsicValue - marketCap) / dcf.intrinsicValue,
    growth,
    discountRate: opts.discountRate,
    terminalShare: dcf.terminalShare,
  };
}

/**
 * Un DCF es una opinión disfrazada de aritmética. La ficha del activo no
 * enseña un número: enseña esta rejilla, para que se vea de un vistazo si la
 * tesis aguanta o si depende de que todo salga bien.
 */
export function sensitivityGrid(
  sec: SecurityData,
  opts: { discountRate: number; terminalGrowth: number; maxGrowth: number },
): { rates: number[]; growths: number[]; mos: (number | null)[][] } | null {
  const latest = sec.annuals[0];
  if (!latest) return null;
  const oe = ownerEarnings(latest);
  if (oe === null || oe <= 0) return null;
  const marketCap = sec.quote.marketCap;
  if (!Number.isFinite(marketCap) || marketCap <= 0) return null;

  const base = conservativeGrowth(sec, opts.maxGrowth);
  const rates = [-0.02, -0.01, 0, 0.01, 0.02].map((d) => opts.discountRate + d);
  const growths = [-0.04, -0.02, 0, 0.02, 0.04].map((d) =>
    Math.max(-0.02, Math.min(opts.maxGrowth + 0.04, base + d)),
  );

  const mos = rates.map((r) =>
    growths.map((g) => {
      const dcf = discountedOwnerEarnings({
        ownerEarnings: oe,
        growth: g,
        terminalGrowth: opts.terminalGrowth,
        discountRate: r,
      });
      if (!dcf) return null;
      return (dcf.intrinsicValue - marketCap) / dcf.intrinsicValue;
    }),
  );

  return { rates, growths, mos };
}
