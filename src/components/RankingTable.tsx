import Link from "next/link";
import type { ScoredSecurity } from "@/engine/types";
import { money, multiple, pct } from "@/lib/format";
import { GateList } from "./GateList";
import { ScoreBar } from "./ScoreBar";

export function RankingTable({
  rows,
  consensus,
  playbookId,
}: {
  rows: ScoredSecurity[];
  consensus: Map<string, string[]>;
  playbookId: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="border border-rule bg-surface p-6 text-[14px] text-muted">
        Ningún valor pasa los criterios con estos filtros. Prueba a relajar el rigor de las
        puertas o a ampliar el universo: con los seis criterios de Graham en modo duro, la
        pantalla se queda vacía casi siempre, y eso es información, no un error.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto border border-rule">
      <table className="w-full border-collapse text-[14px] tnum min-w-[860px]">
        <thead>
          <tr className="bg-surface">
            {["", "Valor", "Sector", "Score", "Puertas", "PER", "ROIC", "Deuda/EBITDA", "MoS", "Cap."].map(
              (h, i) => (
                <th
                  key={h + i}
                  className={`eyebrow text-left px-3 py-2.5 border-b border-rule whitespace-nowrap ${
                    i >= 5 ? "text-right" : ""
                  }`}
                >
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const c = r.security.company;
            const advisors = consensus.get(c.ticker) ?? [];
            return (
              <tr key={c.ticker} className="border-b border-hair hover:bg-surface transition-colors">
                <td className="px-3 py-2.5 font-mono text-[11.5px] text-muted">{i + 1}</td>
                <td className="px-3 py-2.5">
                  <Link
                    href={`/activo/${c.ticker}?asesor=${playbookId}`}
                    className="text-ink no-underline hover:underline"
                  >
                    {c.name}
                  </Link>
                  <span className="block font-mono text-[11px] text-muted">
                    {c.ticker} · {c.exchange}
                    {advisors.length > 1 && (
                      <span className="text-cheap"> · {advisors.length} asesores</span>
                    )}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-[13px] text-muted">{c.sector}</td>
                <td className="px-3 py-2.5">
                  <ScoreBar score={r.score} />
                </td>
                <td className="px-3 py-2.5">
                  <GateList gates={r.gates} compact />
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-[12.5px]">
                  {multiple(r.metrics.pe)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-[12.5px]">
                  {pct(r.metrics.roic)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-[12.5px]">
                  {multiple(r.metrics.netDebtToEbitda)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono text-[12.5px] ${
                    (r.metrics.marginOfSafety ?? 0) > 0.25 ? "text-cheap" : ""
                  }`}
                >
                  {pct(r.metrics.marginOfSafety, 0)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-[12.5px] text-muted">
                  {money(r.metrics.marketCap)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
