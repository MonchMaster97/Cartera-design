import type { AnnualFinancials } from "@/engine/types";

/**
 * Tipos de cambio a euro. En producción esto es una llamada a una API de
 * divisas cacheada a un día; aquí son constantes para que el universo
 * simulado sea determinista.
 */
export const FX_TO_EUR: Record<string, number> = {
  EUR: 1,
  USD: 0.92,
  GBP: 1.17,
  SEK: 0.088,
  CHF: 1.06,
  DKK: 0.134,
  NOK: 0.086,
};

export function fxToEur(currency: string): number {
  return FX_TO_EUR[currency.toUpperCase()] ?? 1;
}

/**
 * Convierte un ejercicio completo a euros.
 *
 * Es imprescindible que TODO viaje en la misma divisa antes de llegar al
 * motor. Mezclar una capitalización en euros con un beneficio en coronas
 * suecas no da un número algo impreciso: da un margen de seguridad once veces
 * mayor del real, y ese valor acaba el primero del ranking. El número de
 * acciones, obviamente, no se convierte.
 */
export function convertAnnualToEur(a: AnnualFinancials, fx: number): AnnualFinancials {
  if (fx === 1) return a;
  return {
    year: a.year,
    revenue: a.revenue * fx,
    grossProfit: a.grossProfit * fx,
    ebit: a.ebit * fx,
    ebitda: a.ebitda * fx,
    pretaxIncome: a.pretaxIncome * fx,
    incomeTaxExpense: a.incomeTaxExpense * fx,
    netIncome: a.netIncome * fx,
    eps: a.eps * fx,
    depreciationAmortization: a.depreciationAmortization * fx,
    capex: a.capex * fx,
    operatingCashFlow: a.operatingCashFlow * fx,
    freeCashFlow: a.freeCashFlow * fx,
    totalAssets: a.totalAssets * fx,
    totalLiabilities: a.totalLiabilities * fx,
    totalEquity: a.totalEquity * fx,
    retainedEarnings: a.retainedEarnings * fx,
    totalDebt: a.totalDebt * fx,
    longTermDebt: a.longTermDebt * fx,
    cash: a.cash * fx,
    currentAssets: a.currentAssets * fx,
    currentLiabilities: a.currentLiabilities * fx,
    inventory: a.inventory * fx,
    interestExpense: a.interestExpense * fx,
    sharesDiluted: a.sharesDiluted,
    dividendsPaid: a.dividendsPaid * fx,
  };
}
