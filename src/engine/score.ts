import { FACTORS, FACTOR_BY_KEY } from "./factors";
import { evaluateGates } from "./gates";
import { computeMetrics } from "./metrics";
import { clip, mad, median, percentileRanks, robustZ } from "./stats";
import {
  DEFAULT_SCORE_OPTIONS,
  PILLARS,
  type FactorScore,
  type Metrics,
  type Pillar,
  type Playbook,
  type ScoreOptions,
  type ScoredSecurity,
  type SecurityData,
} from "./types";

const Q_FLOOR = 0.6;
const MOS_KEY = "marginOfSafety" as const;

interface SectorStat {
  center: number;
  scale: number;
  values: number[];
}

/**
 * Medianas y MAD por sector para cada factor. Un PER de 12 no significa lo
 * mismo en software que en utilities, así que cada valor se juzga contra su
 * propio sector; cuando el sector es demasiado pequeño para tener estadística
 * fiable, cae al universo entero.
 */
function buildSectorStats(
  rows: { sector: string; metrics: Metrics }[],
  minSectorSize: number,
): Map<string, Map<string, SectorStat>> {
  const bySector = new Map<string, { sector: string; metrics: Metrics }[]>();
  for (const r of rows) {
    const list = bySector.get(r.sector) ?? [];
    list.push(r);
    bySector.set(r.sector, list);
  }

  const stats = new Map<string, Map<string, SectorStat>>();

  // El margen de seguridad se normaliza como un factor más aunque no esté en
  // el registro: entra en la mezcla con peso propio, no dentro de un pilar.
  const statKeys: (keyof Metrics)[] = [...FACTORS.map((f) => f.key), MOS_KEY];

  const statFor = (subset: { metrics: Metrics }[]) => {
    const m = new Map<string, SectorStat>();
    for (const key of statKeys) {
      const values = subset
        .map((r) => r.metrics[key] as number | null)
        .filter((v): v is number => v !== null && Number.isFinite(v));
      const center = median(values);
      const scale = mad(values);
      if (center === null) continue;
      m.set(key, { center, scale: scale ?? 0, values });
    }
    return m;
  };

  const universeStats = statFor(rows);
  stats.set("__universe__", universeStats);

  for (const [sector, subset] of bySector) {
    stats.set(sector, subset.length >= minSectorSize ? statFor(subset) : universeStats);
  }

  return stats;
}

function pillarWeightsFor(playbook: Playbook): Record<Pillar, number> {
  const raw = PILLARS.map((p) => [p, playbook.weights[p] ?? 0] as const);
  const total = raw.reduce((s, [, w]) => s + w, 0);
  const out = {} as Record<Pillar, number>;
  for (const [p, w] of raw) out[p] = total > 0 ? w / total : 0;
  return out;
}

export interface ScoreResult {
  scored: ScoredSecurity[];
  survivors: ScoredSecurity[];
  universeSize: number;
  options: ScoreOptions;
}

export function scoreUniverse(
  universe: SecurityData[],
  playbook: Playbook,
  optionsIn: Partial<ScoreOptions> = {},
): ScoreResult {
  const options: ScoreOptions = { ...DEFAULT_SCORE_OPTIONS, ...optionsIn };

  // Exclusiones estructurales del asesor: no es que puntúen mal, es que sus
  // estados financieros no son comparables con los del resto.
  const eligible = universe.filter((s) => {
    if (playbook.excludeFinancials && s.company.isFinancial) return false;
    if (playbook.excludeUtilities && s.company.isUtility) return false;
    if (playbook.excludeReits && s.company.isReit) return false;
    return true;
  });

  const rows = eligible.map((security) => ({
    security,
    sector: security.company.sector,
    metrics: computeMetrics(security, options),
  }));

  const stats = buildSectorStats(rows, options.minSectorSize);
  const weights = pillarWeightsFor(playbook);
  const emphasis = playbook.factorEmphasis ?? {};
  const activePillars = PILLARS.filter((p) => weights[p] > 0);

  // Los factores que este asesor realmente mira: es sobre ellos, y no sobre
  // los 36 del registro, sobre los que medimos la calidad del dato.
  const relevantFactors = FACTORS.filter(
    (f) => weights[f.pillar] > 0 || (emphasis[f.key] ?? 0) > 0,
  );

  const preliminary = rows.map(({ security, sector, metrics }) => {
    const sectorStats = stats.get(sector) ?? stats.get("__universe__")!;

    const factors: FactorScore[] = FACTORS.map((f) => {
      const value = metrics[f.key] as number | null;
      const st = sectorStats.get(f.key);
      let z: number | null = null;
      let pct: number | null = null;
      if (value !== null && Number.isFinite(value) && st) {
        z = robustZ(value, st.center, st.scale, f.direction);
        const oriented = st.values.map((v) => v * f.direction);
        const ranks = percentileRanks([...oriented, value * f.direction]);
        pct = ranks[ranks.length - 1] ?? null;
      }
      return { key: f.key, label: f.label, pillar: f.pillar, value, z, sectorPercentile: pct };
    });

    const byKey = new Map(factors.map((f) => [f.key, f]));

    const pillarZ = {} as Record<Pillar, number | null>;
    for (const p of PILLARS) {
      let num = 0;
      let den = 0;
      for (const f of FACTORS) {
        if (f.pillar !== p) continue;
        const fs = byKey.get(f.key);
        if (!fs || fs.z === null) continue;
        const w = f.weight * (emphasis[f.key] ?? 1);
        num += w * fs.z;
        den += w;
      }
      pillarZ[p] = den > 0 ? num / den : null;
    }

    // Margen de seguridad como término propio: en Graham y Buffett *es* el
    // concepto central, no un ratio de valoración más.
    const mosStat = sectorStats.get(MOS_KEY);
    const mosValue = metrics.marginOfSafety;
    // Sin dato de MoS el término aporta 0: neutral, no penalizador.
    const mosZ =
      mosValue !== null && mosStat
        ? robustZ(mosValue, mosStat.center, mosStat.scale, 1)
        : 0;

    let raw = 0;
    for (const p of activePillars) {
      // Un pilar sin ningún dato aporta 0 (neutral), nunca penaliza dos veces:
      // de la falta de datos ya se ocupa Q.
      raw += weights[p] * (pillarZ[p] ?? 0);
    }
    raw += playbook.mosWeight * mosZ;

    const gateEval = evaluateGates(playbook.gates, metrics, options.strictness);

    const available = relevantFactors.filter((f) => {
      const v = metrics[f.key] as number | null;
      return v !== null && Number.isFinite(v);
    }).length;
    const dataQuality =
      relevantFactors.length === 0
        ? 1
        : Math.max(Q_FLOOR, Math.sqrt(available / relevantFactors.length));

    // Consistencia: el «negocio predecible» de Buffett, medido como baja
    // volatilidad del ROIC a cinco años.
    const cv = metrics.roicVolatility;
    const consistency = cv === null ? 1 : clip(0.9 + 0.2 * (1 - cv), 0.9, 1.1);

    return {
      security,
      metrics,
      factors,
      pillarZ,
      gates: gateEval.results,
      raw,
      dataQuality,
      gatePenalty: gateEval.penalty,
      consistency,
      eliminated: gateEval.eliminated,
      eliminatedBy: gateEval.eliminatedBy,
    };
  });

  // Percentilamos solo entre supervivientes: incluir a los eliminados
  // comprimiría los scores de los que sí pasan, que es justo lo que se compara.
  const survivorIndices = preliminary.flatMap((p, i) => (p.eliminated ? [] : [i]));
  const ranks = percentileRanks(survivorIndices.map((i) => preliminary[i]!.raw));
  const baseByIndex = new Map<number, number>();
  survivorIndices.forEach((original, i) => baseByIndex.set(original, ranks[i] ?? 0));

  const scored: ScoredSecurity[] = preliminary.map((p, i) => {
    const base = baseByIndex.get(i) ?? 0;
    const score = base * p.dataQuality * (1 - p.gatePenalty) * p.consistency;
    return { ...p, base, score: p.eliminated ? 0 : clip(score, 0, 100) };
  });

  scored.sort((a, b) => b.score - a.score);

  return {
    scored,
    survivors: scored.filter((s) => !s.eliminated),
    universeSize: universe.length,
    options,
  };
}
