import Link from "next/link";
import type { Portfolio } from "@/engine/portfolio";
import { WEIGHTING_LABEL, type PortfolioConstraints } from "@/engine/portfolio";
import { money, pct } from "@/lib/format";

export function PortfolioPanel({
  portfolio,
  constraints,
}: {
  portfolio: Portfolio;
  constraints: PortfolioConstraints;
}) {
  return (
    <section className="border border-rule bg-surface">
      <header className="px-5 py-3.5 border-b border-rule flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-[1.35rem] text-ink">Cartera propuesta</h2>
        <span className="eyebrow text-muted">
          {portfolio.positions.length} posiciones · {WEIGHTING_LABEL[constraints.method]} · tope{" "}
          {pct(constraints.maxPositionWeight, 0)} por valor y {pct(constraints.maxSectorWeight, 0)} por
          sector
        </span>
      </header>

      {portfolio.warnings.length > 0 && (
        <ul className="px-5 py-3 border-b border-hair grid gap-1.5">
          {portfolio.warnings.map((w) => (
            <li key={w} className="text-[13px] text-brass leading-snug">
              {w}
            </li>
          ))}
        </ul>
      )}

      {portfolio.positions.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13.5px] tnum">
              <tbody>
                {portfolio.positions.map((p) => {
                  const c = p.scored.security.company;
                  return (
                    <tr key={c.ticker} className="border-b border-hair">
                      <td className="pl-5 pr-3 py-2">
                        <Link href={`/activo/${c.ticker}`} className="text-ink no-underline hover:underline">
                          {c.name}
                        </Link>
                        <span className="block font-mono text-[11px] text-muted">
                          {c.ticker} · {c.sector}
                        </span>
                      </td>
                      <td className="px-3 py-2 w-[38%]">
                        <span className="block h-1.5 bg-hair" aria-hidden>
                          <span
                            className="block h-full bg-cheap"
                            style={{ width: `${(p.weight / constraints.maxPositionWeight) * 100}%` }}
                          />
                        </span>
                      </td>
                      <td className="pr-5 py-2 text-right font-mono text-[12.5px] whitespace-nowrap">
                        {pct(p.weight)}
                        {p.capped && (
                          <span className="text-brass" title="Recortado por un tope de concentración">
                            {" "}
                            ▲
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3.5 border-t border-rule">
            <p className="eyebrow text-muted mb-2">Reparto por sector</p>
            <ul className="grid gap-1">
              {portfolio.sectorWeights.map((s) => (
                <li key={s.sector} className="flex justify-between text-[13px]">
                  <span className="text-ink">{s.sector}</span>
                  <span className="font-mono text-[12.5px] text-muted tnum">{pct(s.weight)}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="px-5 py-3 border-t border-hair text-[12.5px] text-muted leading-relaxed">
            Importe total de referencia: {money(100000)}. Los pesos son porcentajes; la aplicación
            no ejecuta órdenes ni recomienda comprar nada.
          </p>
        </>
      )}
    </section>
  );
}
