import type { AnnualFinancials, Metrics, SecurityData } from "./types";
import { cagr, coefficientOfVariation, median, safeDiv } from "./stats";
import { marginOfSafety } from "./valuation";

const TAX_FALLBACK = 0.25;

function effectiveTaxRate(a: AnnualFinancials): number {
  const r = safeDiv(a.incomeTaxExpense, a.pretaxIncome);
  if (r === null || r < 0 || r > 0.6) return TAX_FALLBACK;
  return r;
}

function enterpriseValue(sec: SecurityData, a: AnnualFinancials): number | null {
  const mc = sec.quote.marketCap;
  if (!Number.isFinite(mc) || mc <= 0) return null;
  // En financieras la deuda es materia prima, no apalancamiento: el EV no significa lo mismo.
  if (sec.company.isFinancial) return null;
  return mc + a.totalDebt - a.cash;
}

function roicOf(a: AnnualFinancials): number | null {
  const investedCapital = a.totalDebt + a.totalEquity - a.cash;
  if (investedCapital <= 0) return null;
  const nopat = a.ebit * (1 - effectiveTaxRate(a));
  return nopat / investedCapital;
}

/** F-Score de Piotroski: nueve señales binarias de mejora fundamental año contra año. */
export function piotroskiScore(annuals: AnnualFinancials[]): number | null {
  const cur = annuals[0];
  const prev = annuals[1];
  if (!cur || !prev) return null;

  const roa = safeDiv(cur.netIncome, cur.totalAssets);
  const roaPrev = safeDiv(prev.netIncome, prev.totalAssets);
  const cr = safeDiv(cur.currentAssets, cur.currentLiabilities);
  const crPrev = safeDiv(prev.currentAssets, prev.currentLiabilities);
  const ltdRatio = safeDiv(cur.longTermDebt, cur.totalAssets);
  const ltdRatioPrev = safeDiv(prev.longTermDebt, prev.totalAssets);
  const gm = safeDiv(cur.grossProfit, cur.revenue);
  const gmPrev = safeDiv(prev.grossProfit, prev.revenue);
  const turnover = safeDiv(cur.revenue, cur.totalAssets);
  const turnoverPrev = safeDiv(prev.revenue, prev.totalAssets);

  const signals: (boolean | null)[] = [
    roa === null ? null : roa > 0,
    cur.operatingCashFlow > 0,
    roa === null || roaPrev === null ? null : roa > roaPrev,
    cur.operatingCashFlow > cur.netIncome,
    ltdRatio === null || ltdRatioPrev === null ? null : ltdRatio < ltdRatioPrev,
    cr === null || crPrev === null ? null : cr > crPrev,
    cur.sharesDiluted <= prev.sharesDiluted * 1.001,
    gm === null || gmPrev === null ? null : gm > gmPrev,
    turnover === null || turnoverPrev === null ? null : turnover > turnoverPrev,
  ];

  if (signals.some((s) => s === null)) return null;
  return signals.filter(Boolean).length;
}

/** Altman Z para cotizadas. Bajo 1,81 = zona de dificultades; sobre 2,99 = zona segura. */
export function altmanZ(sec: SecurityData, a: AnnualFinancials): number | null {
  if (sec.company.isFinancial) return null;
  const ta = a.totalAssets;
  if (!Number.isFinite(ta) || ta <= 0) return null;
  const workingCapital = a.currentAssets - a.currentLiabilities;
  const mc = sec.quote.marketCap;
  if (!Number.isFinite(mc) || mc <= 0 || a.totalLiabilities <= 0) return null;

  return (
    1.2 * (workingCapital / ta) +
    1.4 * (a.retainedEarnings / ta) +
    3.3 * (a.ebit / ta) +
    0.6 * (mc / a.totalLiabilities) +
    1.0 * (a.revenue / ta)
  );
}

export function computeMetrics(
  sec: SecurityData,
  opts: { discountRate: number; terminalGrowth: number; maxGrowth: number },
): Metrics {
  const a = sec.annuals;
  const cur = a[0];
  const price = sec.quote.price;
  const mc = sec.quote.marketCap;

  if (!cur) {
    return emptyMetrics(sec);
  }

  const ev = enterpriseValue(sec, cur);
  const epsList = a.map((x) => x.eps);
  const eps3 = a.slice(0, 3).map((x) => x.eps);
  const avgEps3 = eps3.length === 3 ? eps3.reduce((s, x) => s + x, 0) / 3 : null;

  const bookValue = cur.totalEquity;
  const fcf = cur.freeCashFlow;
  const span5 = Math.min(5, a.length - 1);
  const span3 = Math.min(3, a.length - 1);
  const old5 = a[span5];
  const old3 = a[span3];

  const roicSeries = a
    .slice(0, 5)
    .map(roicOf)
    .filter((x): x is number => x !== null);

  const revenueGrowths: number[] = [];
  for (let i = 0; i + 1 < Math.min(a.length, 6); i++) {
    const g = safeDiv(a[i]!.revenue - a[i + 1]!.revenue, Math.abs(a[i + 1]!.revenue));
    if (g !== null) revenueGrowths.push(g);
  }

  const marginSeries = a
    .slice(0, 5)
    .map((x) => safeDiv(x.ebit, x.revenue))
    .filter((x): x is number => x !== null);

  const mos = marginOfSafety(sec, opts);
  const epsGrowthPct = sec.epsGrowthEstimate;
  const pe = safeDiv(price, cur.eps);

  const netDebt = cur.totalDebt - cur.cash;
  const workingCapital = cur.currentAssets - cur.currentLiabilities;

  const buyback =
    old5 && old5.sharesDiluted > 0 && span5 > 0
      ? -((cur.sharesDiluted / old5.sharesDiluted) ** (1 / span5) - 1)
      : null;

  const dividendYield = safeDiv(cur.dividendsPaid, mc);

  return {
    // Valoración — todo lo que compara precio contra negocio
    pe: pe !== null && pe > 0 ? pe : null,
    peNorm3y: avgEps3 !== null && avgEps3 > 0 ? price / avgEps3 : null,
    evEbit: ev !== null && cur.ebit > 0 ? ev / cur.ebit : null,
    evEbitda: ev !== null && cur.ebitda > 0 ? ev / cur.ebitda : null,
    pb: bookValue > 0 ? mc / bookValue : null,
    pfcf: fcf > 0 ? mc / fcf : null,
    fcfYield: safeDiv(fcf, mc),
    evSales: ev !== null ? safeDiv(ev, cur.revenue) : null,
    earningsYield: ev !== null && ev > 0 ? cur.ebit / ev : null,
    peg:
      pe !== null && pe > 0 && epsGrowthPct !== null && epsGrowthPct > 0
        ? pe / epsGrowthPct
        : null,

    // Calidad — cuánto rinde el capital que emplea
    roe: cur.totalEquity > 0 ? safeDiv(cur.netIncome, cur.totalEquity) : null,
    roic: roicOf(cur),
    roce: safeDiv(cur.ebit, cur.totalAssets - cur.currentLiabilities),
    grossMargin: safeDiv(cur.grossProfit, cur.revenue),
    operatingMargin: safeDiv(cur.ebit, cur.revenue),
    cashConversion: cur.netIncome > 0 ? safeDiv(cur.freeCashFlow, cur.netIncome) : null,
    piotroski: piotroskiScore(a),
    // Invertimos el coeficiente de variación: más alto = márgenes más estables.
    marginStability: (() => {
      const cv = coefficientOfVariation(marginSeries);
      return cv === null ? null : 1 / (1 + cv);
    })(),

    // Solidez — si aguanta un mal año
    netDebtToEbitda: cur.ebitda > 0 ? netDebt / cur.ebitda : null,
    interestCoverage:
      Math.abs(cur.interestExpense) > 1e-9 ? cur.ebit / Math.abs(cur.interestExpense) : null,
    currentRatio: safeDiv(cur.currentAssets, cur.currentLiabilities),
    ltDebtToWorkingCapital: workingCapital > 0 ? cur.longTermDebt / workingCapital : null,
    altmanZ: altmanZ(sec, cur),
    shareDilution5y:
      old5 && old5.sharesDiluted > 0 && span5 > 0
        ? (cur.sharesDiluted / old5.sharesDiluted) ** (1 / span5) - 1
        : null,

    // Crecimiento
    revenueCagr3: old3 ? cagr(old3.revenue, cur.revenue, span3) : null,
    revenueCagr5: old5 ? cagr(old5.revenue, cur.revenue, span5) : null,
    epsCagr5: old5 ? cagr(old5.eps, cur.eps, span5) : null,
    fcfCagr5: old5 ? cagr(old5.freeCashFlow, cur.freeCashFlow, span5) : null,
    growthStability: (() => {
      const cv = coefficientOfVariation(revenueGrowths);
      return cv === null ? null : 1 / (1 + cv);
    })(),
    epsRevision3m: sec.epsRevision3m,
    // Reinversión a la tasa a la que rinde el capital: el motor del interés compuesto.
    reinvestmentRate: (() => {
      const roic = roicOf(cur);
      const payout = safeDiv(cur.dividendsPaid, cur.netIncome);
      if (roic === null || payout === null) return null;
      return roic * Math.max(0, 1 - payout);
    })(),

    // Retorno al accionista
    dividendYield,
    payoutRatio: cur.netIncome > 0 ? safeDiv(cur.dividendsPaid, cur.netIncome) : null,
    buybackYield: buyback,
    shareholderYield:
      dividendYield !== null || buyback !== null
        ? (dividendYield ?? 0) + (buyback ?? 0)
        : null,
    dividendStreakYears: sec.dividendStreakYears,

    // Contexto
    marginOfSafety: mos?.mos ?? null,
    intrinsicValue: mos?.intrinsicValue ?? null,
    marketCap: mc,
    avgDailyValue: sec.quote.avgDailyValue,
    yearsOfHistory: a.length,
    positiveEpsYears: epsList.filter((e) => e > 0).length,
    positiveFcfYears10: a.slice(0, 10).filter((x) => x.freeCashFlow > 0).length,
    roicVolatility: coefficientOfVariation(roicSeries),
    inventoryVsRevenue: (() => {
      if (!a[1]) return null;
      const invG = safeDiv(cur.inventory - a[1]!.inventory, Math.abs(a[1]!.inventory));
      const revG = safeDiv(cur.revenue - a[1]!.revenue, Math.abs(a[1]!.revenue));
      if (invG === null || revG === null) return null;
      // Positivo = las ventas crecen más que el inventario. Señal de Lynch.
      return revG - invG;
    })(),
  };
}

function emptyMetrics(sec: SecurityData): Metrics {
  const base = {
    marketCap: sec.quote.marketCap,
    avgDailyValue: sec.quote.avgDailyValue,
    yearsOfHistory: 0,
    positiveEpsYears: 0,
    positiveFcfYears10: 0,
  };
  const keys: (keyof Metrics)[] = [
    "pe", "peNorm3y", "evEbit", "evEbitda", "pb", "pfcf", "fcfYield", "evSales",
    "earningsYield", "peg", "roe", "roic", "roce", "grossMargin", "operatingMargin",
    "cashConversion", "piotroski", "marginStability", "netDebtToEbitda",
    "interestCoverage", "currentRatio", "ltDebtToWorkingCapital", "altmanZ",
    "shareDilution5y", "revenueCagr3", "revenueCagr5", "epsCagr5", "fcfCagr5",
    "growthStability", "epsRevision3m", "reinvestmentRate", "dividendYield",
    "payoutRatio", "buybackYield", "shareholderYield", "dividendStreakYears",
    "marginOfSafety", "intrinsicValue", "roicVolatility", "inventoryVsRevenue",
  ];
  const nulls = Object.fromEntries(keys.map((k) => [k, null]));
  return { ...nulls, ...base } as Metrics;
}

export { roicOf, enterpriseValue };
