import { describe, expect, it } from "vitest";
import { buildPortfolio } from "./portfolio";
import type { ScoredSecurity } from "./types";

function stub(ticker: string, sector: string, score: number): ScoredSecurity {
  return {
    security: {
      company: { ticker, name: ticker, sector, exchange: "X", country: "España", currency: "EUR", industry: "", isFinancial: false, isReit: false, isUtility: false, firstFiscalYear: 2014 },
      quote: { price: 10, currency: "EUR", marketCap: 1e9, avgDailyValue: 5e6, return6m: null, return12m: null, asOf: "2026-08-25" },
      annuals: [], epsGrowthEstimate: null, epsRevision3m: null, dividendStreakYears: null, fetchedAt: "",
    },
    metrics: { roicVolatility: 0.3, marginOfSafety: 0.1 } as never,
    factors: [], pillarZ: {} as never, gates: [],
    raw: 0, base: score, dataQuality: 1, gatePenalty: 0, consistency: 1,
    score, eliminated: false, eliminatedBy: [],
  };
}

const sumOf = (ws: number[]) => ws.reduce((a, b) => a + b, 0);

describe("construcción de cartera", () => {
  it("los pesos suman 1 con cualquier método", () => {
    const candidates = Array.from({ length: 12 }, (_, i) => stub(`T${i}`, `S${i % 4}`, 100 - i * 3));
    for (const method of ["equal", "score", "inverseVol", "conviction"] as const) {
      const p = buildPortfolio(candidates, { positions: 10, maxPositionWeight: 0.15, maxSectorWeight: 0.3, method });
      expect(sumOf(p.positions.map((x) => x.weight))).toBeCloseTo(1, 6);
    }
  });

  it("respeta el tope por posición", () => {
    // Scores muy desiguales: sin tope, el primero se llevaría casi todo.
    const candidates = [stub("A", "S1", 100), ...Array.from({ length: 9 }, (_, i) => stub(`B${i}`, `S${i % 5}`, 2))];
    const p = buildPortfolio(candidates, { positions: 10, maxPositionWeight: 0.15, maxSectorWeight: 0.5, method: "score" });
    for (const pos of p.positions) expect(pos.weight).toBeLessThanOrEqual(0.15 + 1e-9);
  });

  it("respeta el tope por sector recortando el sector saturado", () => {
    // Seis en Energía y dos en cada uno de otros tres sectores: el tope del 30 %
    // es alcanzable, así que debe cumplirse en lugar de avisar.
    const candidates = [
      ...Array.from({ length: 6 }, (_, i) => stub(`E${i}`, "Energía", 90 - i)),
      ...Array.from({ length: 6 }, (_, i) => stub(`O${i}`, ["Salud", "Industrial", "Materiales"][i % 3]!, 80 - i)),
    ];
    const p = buildPortfolio(candidates, { positions: 12, maxPositionWeight: 0.2, maxSectorWeight: 0.3, method: "equal" });
    expect(p.warnings).toHaveLength(0);
    for (const s of p.sectorWeights) expect(s.weight).toBeLessThanOrEqual(0.3 + 1e-6);
    expect(sumOf(p.positions.map((x) => x.weight))).toBeCloseTo(1, 6);
  });

  it("el exceso recortado no vuelve al sector del que salió", () => {
    const candidates = [
      ...Array.from({ length: 4 }, (_, i) => stub(`E${i}`, "Energía", 99 - i)),
      ...Array.from({ length: 8 }, (_, i) => stub(`O${i}`, ["Salud", "Industrial", "Materiales", "Tecnología"][i % 4]!, 10)),
    ];
    const p = buildPortfolio(candidates, { positions: 12, maxPositionWeight: 0.25, maxSectorWeight: 0.3, method: "score" });
    const energia = p.sectorWeights.find((s) => s.sector === "Energía")!;
    expect(energia.weight).toBeLessThanOrEqual(0.3 + 1e-6);
    expect(sumOf(p.positions.map((x) => x.weight))).toBeCloseTo(1, 6);
  });

  it("avisa cuando los sectores presentes no dan capacidad para todo el capital", () => {
    // Dos sectores con tope del 30 % solo admiten el 60 %: es imposible.
    const candidates = Array.from({ length: 10 }, (_, i) => stub(`T${i}`, i < 6 ? "Energía" : "Salud", 90 - i));
    const p = buildPortfolio(candidates, { positions: 10, maxPositionWeight: 0.2, maxSectorWeight: 0.3, method: "equal" });
    expect(p.warnings.join(" ")).toContain("60 %");
    expect(sumOf(p.positions.map((x) => x.weight))).toBeCloseTo(1, 6);
  });

  it("avisa, en vez de mentir, cuando el tope es imposible de cumplir", () => {
    const candidates = Array.from({ length: 4 }, (_, i) => stub(`T${i}`, "Salud", 80));
    const p = buildPortfolio(candidates, { positions: 4, maxPositionWeight: 0.1, maxSectorWeight: 1, method: "equal" });
    expect(p.warnings.join(" ")).toContain("no dejan colocar");
    expect(sumOf(p.positions.map((x) => x.weight))).toBeCloseTo(1, 6);
  });

  it("avisa cuando no hay suficientes valores para las posiciones pedidas", () => {
    const p = buildPortfolio([stub("A", "S", 50)], { positions: 12, maxPositionWeight: 1, maxSectorWeight: 1, method: "equal" });
    expect(p.positions).toHaveLength(1);
    expect(p.warnings.join(" ")).toContain("Solo 1");
  });

  it("con la lista vacía devuelve cartera vacía y lo dice", () => {
    const p = buildPortfolio([], { positions: 10, maxPositionWeight: 0.15, maxSectorWeight: 0.3, method: "equal" });
    expect(p.positions).toHaveLength(0);
    expect(p.warnings).toHaveLength(1);
  });
});
