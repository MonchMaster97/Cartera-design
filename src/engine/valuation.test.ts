import { describe, expect, it } from "vitest";
import { discountedOwnerEarnings, ownerEarnings } from "./valuation";
import type { AnnualFinancials } from "./types";

const base: AnnualFinancials = {
  year: 2025, revenue: 1000, grossProfit: 400, ebit: 200, ebitda: 260,
  pretaxIncome: 180, incomeTaxExpense: 45, netIncome: 135, eps: 1.35,
  depreciationAmortization: 60, capex: 80, operatingCashFlow: 170, freeCashFlow: 90,
  totalAssets: 1500, totalLiabilities: 700, totalEquity: 800, retainedEarnings: 400,
  totalDebt: 400, longTermDebt: 330, cash: 120, currentAssets: 420,
  currentLiabilities: 260, inventory: 110, interestExpense: 20,
  sharesDiluted: 100, dividendsPaid: 40,
};

describe("owner earnings", () => {
  it("resta amortización como capex de mantenimiento cuando el capex la supera", () => {
    // capex 80 > amortización 60 → mantenimiento = 60 → OE = beneficio neto.
    expect(ownerEarnings(base)).toBe(135);
  });

  it("cuando se invierte menos que la amortización, el exceso es caja del dueño", () => {
    expect(ownerEarnings({ ...base, capex: 25 })).toBe(135 + 60 - 25);
  });
});

describe("descuento de owner earnings", () => {
  it("un crecimiento mayor da un valor mayor", () => {
    const lento = discountedOwnerEarnings({ ownerEarnings: 100, growth: 0.02, terminalGrowth: 0.025, discountRate: 0.09 })!;
    const rapido = discountedOwnerEarnings({ ownerEarnings: 100, growth: 0.08, terminalGrowth: 0.025, discountRate: 0.09 })!;
    expect(rapido.intrinsicValue).toBeGreaterThan(lento.intrinsicValue);
  });

  it("una tasa de descuento mayor da un valor menor", () => {
    const barato = discountedOwnerEarnings({ ownerEarnings: 100, growth: 0.05, terminalGrowth: 0.025, discountRate: 0.07 })!;
    const caro = discountedOwnerEarnings({ ownerEarnings: 100, growth: 0.05, terminalGrowth: 0.025, discountRate: 0.12 })!;
    expect(caro.intrinsicValue).toBeLessThan(barato.intrinsicValue);
  });

  it("se niega a descontar si el crecimiento terminal alcanza a la tasa: la perpetuidad explota", () => {
    expect(discountedOwnerEarnings({ ownerEarnings: 100, growth: 0.03, terminalGrowth: 0.09, discountRate: 0.09 })).toBeNull();
    expect(discountedOwnerEarnings({ ownerEarnings: 100, growth: 0.03, terminalGrowth: 0.11, discountRate: 0.09 })).toBeNull();
  });

  it("se niega a descontar owner earnings no positivos, en vez de inventar un valor", () => {
    expect(discountedOwnerEarnings({ ownerEarnings: 0, growth: 0.03, terminalGrowth: 0.025, discountRate: 0.09 })).toBeNull();
    expect(discountedOwnerEarnings({ ownerEarnings: -50, growth: 0.03, terminalGrowth: 0.025, discountRate: 0.09 })).toBeNull();
  });

  it("informa de cuánto del valor cuelga del valor terminal", () => {
    const r = discountedOwnerEarnings({ ownerEarnings: 100, growth: 0.06, terminalGrowth: 0.025, discountRate: 0.09 })!;
    expect(r.terminalShare).toBeGreaterThan(0);
    expect(r.terminalShare).toBeLessThan(1);
    expect(r.presentValueExplicit + r.presentValueTerminal).toBeCloseTo(r.intrinsicValue, 6);
  });
});
