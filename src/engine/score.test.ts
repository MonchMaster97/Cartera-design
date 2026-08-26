import { describe, expect, it } from "vitest";
import { MockProvider } from "@/data/mock";
import { scoreUniverse } from "./score";
import { scoreSectors } from "./sectorScore";
import { computeMetrics } from "./metrics";
import { applyFilters, DEFAULT_FILTERS } from "./filters";
import { PLAYBOOKS, buffett, graham } from "@/playbooks";
import { DEFAULT_SCORE_OPTIONS } from "./types";

const provider = new MockProvider();
const universe = await provider.getSecurities();

describe("universo simulado", () => {
  it("genera un universo con profundidad suficiente para los criterios", () => {
    expect(universe.length).toBeGreaterThan(200);
    for (const s of universe) {
      expect(s.annuals.length).toBeGreaterThanOrEqual(10);
      expect(s.quote.marketCap).toBeGreaterThan(0);
    }
  });

  it("todo viaja en euros: la capitalización y los estados financieros son comparables", () => {
    // Sin esto, un valor sueco tendría un margen de seguridad once veces mayor
    // del real y encabezaría cualquier ranking.
    for (const s of universe) expect(s.quote.currency).toBe("EUR");
    const conPrecio = universe.filter((s) => s.annuals[0]!.eps > 0);
    for (const s of conPrecio.slice(0, 50)) {
      const per = s.quote.price / s.annuals[0]!.eps;
      const perPorCapitalizacion = s.quote.marketCap / s.annuals[0]!.netIncome;
      expect(per).toBeCloseTo(perPorCapitalizacion, 4);
    }
  });
});

describe("pipeline de puntuación", () => {
  it("puntúa de 0 a 100 y ordena de mayor a menor", () => {
    const r = scoreUniverse(universe, buffett);
    expect(r.survivors.length).toBeGreaterThan(0);
    for (const s of r.scored) {
      expect(s.score).toBeGreaterThanOrEqual(0);
      expect(s.score).toBeLessThanOrEqual(100);
    }
    for (let i = 1; i < r.scored.length; i++) {
      expect(r.scored[i - 1]!.score).toBeGreaterThanOrEqual(r.scored[i]!.score);
    }
  });

  it("los eliminados puntúan cero y dicen qué puerta los tumbó", () => {
    const r = scoreUniverse(universe, buffett);
    for (const s of r.scored.filter((x) => x.eliminated)) {
      expect(s.score).toBe(0);
      expect(s.eliminatedBy.length).toBeGreaterThan(0);
    }
  });

  it("más rigor nunca deja pasar a más valores", () => {
    for (const playbook of PLAYBOOKS) {
      const duro = scoreUniverse(universe, playbook, { strictness: 0 }).survivors.length;
      const blando = scoreUniverse(universe, playbook, { strictness: 1 }).survivors.length;
      const muyBlando = scoreUniverse(universe, playbook, { strictness: 2 }).survivors.length;
      expect(duro).toBeLessThanOrEqual(blando);
      expect(blando).toBeLessThanOrEqual(muyBlando);
    }
  });

  it("respeta las exclusiones estructurales de cada asesor", () => {
    const r = scoreUniverse(universe, graham);
    for (const s of r.scored) {
      expect(s.security.company.isFinancial).toBe(false);
      expect(s.security.company.isReit).toBe(false);
    }
  });

  it("es determinista", () => {
    const a = scoreUniverse(universe, buffett).scored.map((s) => s.security.company.ticker);
    const b = scoreUniverse(universe, buffett).scored.map((s) => s.security.company.ticker);
    expect(a).toEqual(b);
  });

  it("el factor de calidad de dato nunca baja del suelo ni supera 1", () => {
    for (const s of scoreUniverse(universe, buffett).scored) {
      expect(s.dataQuality).toBeGreaterThanOrEqual(0.6);
      expect(s.dataQuality).toBeLessThanOrEqual(1);
    }
  });

  it("normaliza dentro del sector: el mejor de un sector caro puede batir al peor de uno barato", () => {
    const r = scoreUniverse(universe, buffett);
    const sectores = new Set(r.survivors.map((s) => s.security.company.sector));
    // Si la normalización fuese global, un solo sector barato coparía el ranking.
    const top20 = r.survivors.slice(0, 20).map((s) => s.security.company.sector);
    expect(new Set(top20).size).toBeGreaterThan(1);
    expect(sectores.size).toBeGreaterThan(1);
  });
});

describe("métricas", () => {
  it("deja en null lo que no puede calcular, en lugar de poner cero", () => {
    const financiera = universe.find((s) => s.company.isFinancial)!;
    const m = computeMetrics(financiera, DEFAULT_SCORE_OPTIONS);
    // En financieras el EV no es interpretable y el motor no lo finge.
    expect(m.evEbit).toBeNull();
    expect(m.altmanZ).toBeNull();
  });

  it("el F-Score de Piotroski vive entre 0 y 9", () => {
    for (const s of universe.slice(0, 60)) {
      const p = computeMetrics(s, DEFAULT_SCORE_OPTIONS).piotroski;
      if (p !== null) {
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(9);
      }
    }
  });
});

describe("filtros", () => {
  it("el filtro sectorial deja solo ese sector y lo contabiliza", () => {
    const r = scoreUniverse(universe, buffett);
    const { rows, reasons } = applyFilters(r.survivors, { ...DEFAULT_FILTERS, sectors: ["Energía"] });
    for (const row of rows) expect(row.security.company.sector).toBe("Energía");
    expect(reasons.some((x) => x.id === "sector")).toBe(true);
  });

  it("el filtro de liquidez descarta lo que no se puede comprar", () => {
    const r = scoreUniverse(universe, buffett);
    const { rows } = applyFilters(r.survivors, { ...DEFAULT_FILTERS, minAvgDailyValue: 5e6 });
    for (const row of rows) expect(row.metrics.avgDailyValue).toBeGreaterThanOrEqual(5e6);
  });
});

describe("research sectorial", () => {
  it("puntúa los once sectores y ordena por oportunidad", async () => {
    const sectors = scoreSectors(universe, await provider.getSectorHistory());
    expect(sectors.length).toBe(11);
    for (let i = 1; i < sectors.length; i++) {
      expect(sectors[i - 1]!.sos).toBeGreaterThanOrEqual(sectors[i]!.sos);
    }
    for (const s of sectors) {
      expect(s.sos).toBeGreaterThanOrEqual(0);
      expect(s.sos).toBeLessThanOrEqual(100);
      expect(s.plotX).toBeGreaterThanOrEqual(0);
      expect(s.plotX).toBeLessThanOrEqual(100);
    }
  });

  it("el componente de narrativa se queda sin puntuación en vez de inventarse una", async () => {
    const sectors = scoreSectors(universe, await provider.getSectorHistory());
    for (const s of sectors) {
      expect(s.components.find((c) => c.key === "narrative")!.score).toBeNull();
    }
  });

  it("una trampa de valor exige deterioro real, no solo estar por debajo de la mediana", async () => {
    const sectors = scoreSectors(universe, await provider.getSectorHistory());
    for (const s of sectors.filter((x) => x.valueTrap)) {
      expect(s.medianMarginDelta).toBeLessThan(0);
      expect(s.x).toBeGreaterThan(65);
    }
  });

  it("las financieras se valoran por PER, no por un EV que no significa nada", async () => {
    const sectors = scoreSectors(universe, await provider.getSectorHistory());
    expect(sectors.find((s) => s.sector === "Financiero")!.multipleLabel).toBe("PER");
  });
});
