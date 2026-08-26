import { describe, expect, it } from "vitest";
import { cagr, clip, coefficientOfVariation, mad, median, percentileRanks, robustZ, safeDiv } from "./stats";

describe("median y MAD", () => {
  it("aguanta un outlier que destrozaría la media", () => {
    const sector = [10, 11, 12, 13, 14, 900];
    expect(median(sector)).toBe(12.5);
    // La media sería 160: la razón entera de usar mediana en el motor.
    const scale = mad(sector)!;
    expect(scale).toBeGreaterThan(0);
    expect(scale).toBeLessThan(10);
  });

  it("devuelve null sin datos", () => {
    expect(median([])).toBeNull();
    expect(mad([])).toBeNull();
  });
});

describe("robustZ", () => {
  it("invierte el signo cuando más bajo es mejor", () => {
    const barato = robustZ(8, 15, 4, -1);
    const caro = robustZ(30, 15, 4, -1);
    expect(barato).toBeGreaterThan(0);
    expect(caro).toBeLessThan(0);
  });

  it("recorta a ±3 para que un extremo no domine la suma", () => {
    expect(robustZ(1000, 15, 4, 1)).toBe(3);
    expect(robustZ(-1000, 15, 4, 1)).toBe(-3);
  });

  it("devuelve 0 cuando el sector entero tiene el mismo valor", () => {
    expect(robustZ(15, 15, 0, 1)).toBe(0);
  });
});

describe("percentileRanks", () => {
  it("va de 0 a 100 y respeta el orden", () => {
    const r = percentileRanks([5, 1, 3]);
    expect(r[1]).toBe(0);
    expect(r[2]).toBe(50);
    expect(r[0]).toBe(100);
  });

  it("da el mismo percentil a los empatados", () => {
    const r = percentileRanks([2, 2, 8]);
    expect(r[0]).toBe(r[1]);
  });

  it("no rompe con uno o ningún elemento", () => {
    expect(percentileRanks([])).toEqual([]);
    expect(percentileRanks([7])).toEqual([100]);
  });
});

describe("cagr", () => {
  it("calcula la tasa compuesta", () => {
    expect(cagr(100, 200, 5)!).toBeCloseTo(0.1487, 3);
  });

  it("devuelve null con base no positiva, donde no tiene sentido económico", () => {
    expect(cagr(-10, 200, 5)).toBeNull();
    expect(cagr(100, 0, 5)).toBeNull();
  });
});

describe("utilidades", () => {
  it("safeDiv protege del divisor cero", () => {
    expect(safeDiv(10, 0)).toBeNull();
    expect(safeDiv(null, 5)).toBeNull();
    expect(safeDiv(10, 4)).toBe(2.5);
  });

  it("clip acota", () => {
    expect(clip(9, 0, 5)).toBe(5);
    expect(clip(-9, 0, 5)).toBe(0);
  });

  it("el coeficiente de variación necesita al menos tres observaciones", () => {
    expect(coefficientOfVariation([1, 2])).toBeNull();
    expect(coefficientOfVariation([10, 10, 10])).toBe(0);
  });
});
