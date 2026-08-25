import { describe, expect, it } from "vitest";
import { evaluateGate, evaluateGates } from "./gates";
import type { Gate, Metrics } from "./types";

const gate: Gate = {
  id: "deuda",
  label: "Deuda neta / EBITDA < 3",
  metric: "netDebtToEbitda",
  op: "lt",
  threshold: 3,
  tolerance: 0.15,
  penalty: 0.12,
};

function metrics(netDebtToEbitda: number | null): Metrics {
  return { netDebtToEbitda } as unknown as Metrics;
}

describe("puertas", () => {
  it("deja pasar sin penalización a quien cumple", () => {
    const r = evaluateGate(gate, metrics(2.4), 1);
    expect(r.pass).toBe(true);
    expect(r.penalty).toBe(0);
    expect(r.eliminated).toBe(false);
  });

  it("perdona el caso que motivó el modo blando: 3,1 frente a un umbral de 3,0", () => {
    const r = evaluateGate(gate, metrics(3.1), 1);
    expect(r.pass).toBe(false);
    expect(r.eliminated).toBe(false);
    expect(r.miss).toBeCloseTo(0.0333, 3);
    // Penalización proporcional al desvío, no la máxima.
    expect(r.penalty).toBeGreaterThan(0);
    expect(r.penalty).toBeLessThan(gate.penalty!);
  });

  it("elimina cuando el incumplimiento se sale de la tolerancia", () => {
    const r = evaluateGate(gate, metrics(8), 1);
    expect(r.eliminated).toBe(true);
  });

  it("en modo duro elimina cualquier incumplimiento, por pequeño que sea", () => {
    expect(evaluateGate(gate, metrics(3.01), 0).eliminated).toBe(true);
  });

  it("con el doble de holgura, un desvío del 25 % sobrevive", () => {
    expect(evaluateGate(gate, metrics(3.7), 1).eliminated).toBe(true);
    expect(evaluateGate(gate, metrics(3.7), 2).eliminated).toBe(false);
  });

  it("sin dato no elimina, pero penaliza y se marca", () => {
    const r = evaluateGate(gate, metrics(null), 1);
    expect(r.unknown).toBe(true);
    expect(r.eliminated).toBe(false);
    expect(r.penalty).toBeGreaterThan(0);
  });

  it("evalúa rangos por ambos lados", () => {
    const banda: Gate = {
      id: "crec", label: "CAGR entre 10 % y 30 %", metric: "epsCagr5",
      op: "between", threshold: 0.1, threshold2: 0.3, tolerance: 0.2,
    };
    const m = (v: number) => ({ epsCagr5: v }) as unknown as Metrics;
    expect(evaluateGate(banda, m(0.2), 1).pass).toBe(true);
    expect(evaluateGate(banda, m(0.05), 1).pass).toBe(false);
    expect(evaluateGate(banda, m(0.6), 1).eliminated).toBe(true);
  });

  it("la penalización acumulada está topada al 40 %", () => {
    const muchas = Array.from({ length: 10 }, (_, i) => ({ ...gate, id: `g${i}`, penalty: 0.2 }));
    const { penalty } = evaluateGates(muchas, metrics(3.14), 1);
    expect(penalty).toBeLessThanOrEqual(0.4);
  });
});
