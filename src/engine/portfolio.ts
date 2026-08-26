import type { ScoredSecurity } from "./types";

export type WeightingMethod = "equal" | "score" | "inverseVol" | "conviction";

export const WEIGHTING_LABEL: Record<WeightingMethod, string> = {
  equal: "Equiponderado",
  score: "Proporcional al score",
  inverseVol: "Inversa de la volatilidad",
  conviction: "Por convicción",
};

export interface PortfolioConstraints {
  positions: number;
  maxPositionWeight: number;
  maxSectorWeight: number;
  method: WeightingMethod;
}

export const DEFAULT_CONSTRAINTS: PortfolioConstraints = {
  positions: 12,
  maxPositionWeight: 0.15,
  maxSectorWeight: 0.3,
  method: "equal",
};

export interface Position {
  scored: ScoredSecurity;
  weight: number;
  /** true si un tope de posición o de sector recortó su peso natural. */
  capped: boolean;
}

export interface Portfolio {
  positions: Position[];
  sectorWeights: { sector: string; weight: number }[];
  /** Avisos honestos: qué no se pudo cumplir y por qué. */
  warnings: string[];
}

function rawWeights(picks: ScoredSecurity[], method: WeightingMethod): number[] {
  const n = picks.length;
  if (n === 0) return [];

  switch (method) {
    case "equal":
      return new Array(n).fill(1 / n);

    case "score": {
      const s = picks.map((p) => Math.max(p.score, 1));
      const total = s.reduce((a, b) => a + b, 0);
      return s.map((x) => x / total);
    }

    case "inverseVol": {
      // Proxy de volatilidad sin serie diaria: la variabilidad del ROIC.
      // Es una aproximación, y la interfaz lo dice.
      const inv = picks.map((p) => 1 / Math.max(0.05, p.metrics.roicVolatility ?? 0.3));
      const total = inv.reduce((a, b) => a + b, 0);
      return inv.map((x) => x / total);
    }

    case "conviction": {
      const c = picks.map((p) => {
        const mos = p.metrics.marginOfSafety ?? 0;
        return Math.max(p.score, 1) * (1 + Math.max(0, Math.min(1, mos)));
      });
      const total = c.reduce((a, b) => a + b, 0);
      return c.map((x) => x / total);
    }
  }
}

/**
 * Aplica los topes de posición y de sector, y reparte el exceso recortado entre
 * las posiciones que aún tienen holgura.
 *
 * El detalle que importa: la holgura de una posición no es solo lo que le falta
 * para su propio tope, sino también lo que le queda a su sector. Sin eso, el
 * exceso que se recorta a un sector saturado se le devuelve a ese mismo sector
 * en el reparto y el tope no llega a cumplirse nunca.
 */
function applyCaps(
  weights: number[],
  maxWeight: number,
  sectors: string[],
  maxSectorWeight: number,
): { weights: number[]; capped: boolean[]; warnings: string[] } {
  const n = weights.length;
  const w = [...weights];
  const capped = new Array<boolean>(n).fill(false);
  const warnings: string[] = [];

  if (n === 0) return { weights: w, capped, warnings };

  const distinctSectors = new Set(sectors).size;
  const countBySector = new Map<string, number>();
  for (const s of sectors) countBySector.set(s, (countBySector.get(s) ?? 0) + 1);

  // Capacidad máxima real: cada sector no puede llevar más que su propio tope,
  // ni más que el nº de sus posiciones por el tope de posición.
  const capacity = [...countBySector.entries()].reduce(
    (sum, [, count]) => sum + Math.min(maxSectorWeight, count * maxWeight),
    0,
  );

  if (capacity < 1 - 1e-9) {
    const neededSectors = Math.ceil(1 / maxSectorWeight);
    warnings.push(
      `Los topes no dejan colocar todo el capital: ${n} posiciones repartidas en ` +
        `${distinctSectors} sector${distinctSectors === 1 ? "" : "es"} solo admiten el ` +
        `${(capacity * 100).toFixed(0)} %. Sube el tope por sector, o amplía el universo hasta ` +
        `tener al menos ${neededSectors} sectores. Mientras tanto los pesos van a partes iguales.`,
    );
    return { weights: new Array(n).fill(1 / n), capped: new Array(n).fill(true), warnings };
  }

  for (let iter = 0; iter < 60; iter++) {
    let excess = 0;

    for (let i = 0; i < n; i++) {
      if (w[i]! > maxWeight + 1e-12) {
        excess += w[i]! - maxWeight;
        w[i] = maxWeight;
        capped[i] = true;
      }
    }

    const sectorTotals = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      sectorTotals.set(sectors[i]!, (sectorTotals.get(sectors[i]!) ?? 0) + w[i]!);
    }
    for (const [sector, total] of sectorTotals) {
      if (total <= maxSectorWeight + 1e-12) continue;
      const scale = maxSectorWeight / total;
      for (let i = 0; i < n; i++) {
        if (sectors[i] !== sector) continue;
        excess += w[i]! * (1 - scale);
        w[i] = w[i]! * scale;
        capped[i] = true;
      }
      sectorTotals.set(sector, maxSectorWeight);
    }

    if (excess < 1e-12) break;

    // Holgura de cada posición: lo que le falta para su tope y, repartido entre
    // las suyas, lo que le queda a su sector.
    const headroom = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      const sector = sectors[i]!;
      const sectorRoom = maxSectorWeight - (sectorTotals.get(sector) ?? 0);
      const perPosition = sectorRoom / (countBySector.get(sector) ?? 1);
      headroom[i] = Math.max(0, Math.min(maxWeight - w[i]!, perPosition));
    }

    const totalRoom = headroom.reduce((a, b) => a + b, 0);
    if (totalRoom < 1e-12) {
      warnings.push(
        "Los topes de concentración no dejan repartir todo el capital; los pesos se han renormalizado.",
      );
      break;
    }

    const distribute = Math.min(excess, totalRoom);
    for (let i = 0; i < n; i++) {
      w[i] = w[i]! + distribute * (headroom[i]! / totalRoom);
    }
  }

  const total = w.reduce((a, b) => a + b, 0);
  if (total > 1e-12 && Math.abs(total - 1) > 1e-9) {
    for (let i = 0; i < n; i++) w[i] = w[i]! / total;
  }

  return { weights: w, capped, warnings };
}

export function buildPortfolio(
  candidates: ScoredSecurity[],
  constraints: PortfolioConstraints = DEFAULT_CONSTRAINTS,
): Portfolio {
  const warnings: string[] = [];
  const picks = candidates.filter((c) => !c.eliminated).slice(0, constraints.positions);

  if (picks.length === 0) {
    return {
      positions: [],
      sectorWeights: [],
      warnings: ["Ningún valor pasa los criterios con los filtros actuales."],
    };
  }
  if (picks.length < constraints.positions) {
    warnings.push(
      `Solo ${picks.length} de los ${constraints.positions} valores pedidos pasan los criterios y los filtros.`,
    );
  }

  const sectors = picks.map((p) => p.security.company.sector);
  const raw = rawWeights(picks, constraints.method);
  const capped = applyCaps(raw, constraints.maxPositionWeight, sectors, constraints.maxSectorWeight);
  warnings.push(...capped.warnings);

  const positions: Position[] = picks.map((scored, i) => ({
    scored,
    weight: capped.weights[i] ?? 0,
    capped: capped.capped[i] ?? false,
  }));

  const sectorMap = new Map<string, number>();
  for (const p of positions) {
    const s = p.scored.security.company.sector;
    sectorMap.set(s, (sectorMap.get(s) ?? 0) + p.weight);
  }

  return {
    positions,
    sectorWeights: [...sectorMap.entries()]
      .map(([sector, weight]) => ({ sector, weight }))
      .sort((a, b) => b.weight - a.weight),
    warnings,
  };
}
