import type { Gate, GateResult } from "@/engine/types";
import { formatMetric } from "@/engine/factors";
import { FACTOR_BY_KEY } from "@/engine/factors";

function display(g: GateResult): string {
  if (g.value === null) return "sin dato";
  const def = FACTOR_BY_KEY.get(g.gate.metric);
  if (def) return formatMetric(g.value, def.format);
  if (Math.abs(g.value) >= 1e6) return `${(g.value / 1e6).toFixed(0)} M`;
  return g.value.toFixed(2);
}

export function GateList({ gates, compact = false }: { gates: GateResult[]; compact?: boolean }) {
  if (compact) {
    return (
      <span className="inline-flex gap-1" aria-label="Puertas del asesor">
        {gates.map((g) => (
          <span
            key={g.gate.id}
            title={`${g.gate.label} · ${display(g)}${g.pass ? "" : g.unknown ? " · sin dato" : ` · incumple por ${(g.miss * 100).toFixed(1)} %`}`}
            className={`inline-block w-2 h-2 ${
              g.pass ? "bg-cheap" : g.unknown ? "bg-hair" : g.eliminated ? "bg-rich" : "bg-brass"
            }`}
          />
        ))}
      </span>
    );
  }

  return (
    <ul className="grid gap-0 border-t border-hair">
      {gates.map((g) => (
        <li
          key={g.gate.id}
          className="grid grid-cols-[1fr_auto_auto] items-baseline gap-3 py-2 border-b border-hair"
        >
          <span className="text-[13.5px] text-ink">
            {g.gate.label}
            {g.gate.source && (
              <span className="block eyebrow text-muted normal-case tracking-normal text-[11px] mt-0.5">
                {g.gate.source}
              </span>
            )}
          </span>
          <span className="font-mono text-[12.5px] tnum text-muted">{display(g)}</span>
          <span
            className={`eyebrow ${
              g.pass ? "text-cheap" : g.unknown ? "text-muted" : g.eliminated ? "text-rich" : "text-brass"
            }`}
          >
            {g.pass
              ? "cumple"
              : g.unknown
                ? "sin dato"
                : g.eliminated
                  ? "elimina"
                  : `roza · −${(g.penalty * 100).toFixed(0)}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

const OP_LABEL: Record<string, string> = {
  lt: "<",
  lte: "≤",
  gt: ">",
  gte: "≥",
  eq: "=",
  between: "entre",
};

/**
 * Las puertas del asesor sin evaluar contra ningún valor: qué exige, con qué
 * holgura y de dónde sale. No lleva columna de estado — no hay nada que juzgar
 * todavía.
 */
export function GateSpecList({ gates, strictness }: { gates: Gate[]; strictness: number }) {
  return (
    <ul className="grid gap-0 border-t border-hair">
      {gates.map((g) => {
        const tolerance = (g.tolerance ?? 0.15) * strictness;
        return (
          <li key={g.id} className="grid grid-cols-[1fr_auto] items-baseline gap-4 py-2 border-b border-hair">
            <span className="text-[13.5px] text-ink">
              {g.label}
              {g.source && (
                <span className="block eyebrow text-muted normal-case tracking-normal text-[11px] mt-0.5">
                  {g.source}
                </span>
              )}
            </span>
            <span className="font-mono text-[11.5px] text-muted tnum whitespace-nowrap">
              {OP_LABEL[g.op]} {g.threshold}
              {g.op === "between" && g.threshold2 !== undefined ? ` y ${g.threshold2}` : ""}
              <span className="text-brass">
                {tolerance > 0 ? ` · holgura ${(tolerance * 100).toFixed(0)} %` : " · sin holgura"}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
