import type { Gate, GateResult, Metrics } from "./types";

const DEFAULT_TOLERANCE = 0.15;
const DEFAULT_PENALTY = 0.1;
const MAX_TOTAL_PENALTY = 0.4;

function passes(gate: Gate, value: number): boolean {
  switch (gate.op) {
    case "lt": return value < gate.threshold;
    case "lte": return value <= gate.threshold;
    case "gt": return value > gate.threshold;
    case "gte": return value >= gate.threshold;
    case "eq": return Math.abs(value - gate.threshold) < 1e-9;
    case "between": return value >= gate.threshold && value <= (gate.threshold2 ?? Infinity);
  }
}

/**
 * Desvío relativo al umbral incumplido. Un 3,1 frente a un umbral de 3,0
 * devuelve 0.033: incumple por un 3,3 %.
 */
function missRatio(gate: Gate, value: number): number {
  const ref = (t: number) => (Math.abs(t) > 1e-9 ? Math.abs(t) : 1);
  switch (gate.op) {
    case "lt":
    case "lte":
      return (value - gate.threshold) / ref(gate.threshold);
    case "gt":
    case "gte":
      return (gate.threshold - value) / ref(gate.threshold);
    case "eq":
      return Math.abs(value - gate.threshold) / ref(gate.threshold);
    case "between": {
      const hi = gate.threshold2 ?? Infinity;
      if (value < gate.threshold) return (gate.threshold - value) / ref(gate.threshold);
      if (value > hi) return (value - hi) / ref(hi);
      return 0;
    }
  }
}

/**
 * Evalúa una puerta.
 *
 * `strictness` gobierna la holgura: 0 elimina cualquier incumplimiento (modo
 * duro y ortodoxo), 1 aplica la tolerancia declarada en la puerta, 2 la
 * duplica. Dentro de la tolerancia el valor sobrevive con una penalización
 * proporcional al desvío; fuera de ella queda eliminado igualmente — que sea
 * blando no significa que sea ciego.
 */
export function evaluateGate(gate: Gate, metrics: Metrics, strictness: number): GateResult {
  const value = metrics[gate.metric] as number | null;

  if (value === null || !Number.isFinite(value)) {
    // Sin dato no podemos afirmar que cumpla. No eliminamos, pero penalizamos
    // y lo marcamos: el factor Q se encarga del resto.
    return {
      gate,
      value: null,
      pass: false,
      miss: 0,
      eliminated: false,
      penalty: (gate.penalty ?? DEFAULT_PENALTY) * 0.5,
      unknown: true,
    };
  }

  if (passes(gate, value)) {
    return { gate, value, pass: true, miss: 0, eliminated: false, penalty: 0, unknown: false };
  }

  const miss = Math.max(0, missRatio(gate, value));
  const tolerance = (gate.tolerance ?? DEFAULT_TOLERANCE) * strictness;
  const maxPenalty = gate.penalty ?? DEFAULT_PENALTY;

  if (tolerance <= 0 || miss > tolerance) {
    return { gate, value, pass: false, miss, eliminated: true, penalty: maxPenalty, unknown: false };
  }

  return {
    gate,
    value,
    pass: false,
    miss,
    eliminated: false,
    penalty: maxPenalty * (miss / tolerance),
    unknown: false,
  };
}

export function evaluateGates(
  gates: Gate[],
  metrics: Metrics,
  strictness: number,
): { results: GateResult[]; penalty: number; eliminated: boolean; eliminatedBy: string[] } {
  const results = gates.map((g) => evaluateGate(g, metrics, strictness));
  const eliminatedBy = results.filter((r) => r.eliminated).map((r) => r.gate.label);
  const penalty = Math.min(
    MAX_TOTAL_PENALTY,
    results.reduce((s, r) => s + r.penalty, 0),
  );
  return { results, penalty, eliminated: eliminatedBy.length > 0, eliminatedBy };
}

export { MAX_TOTAL_PENALTY };
