import Link from "next/link";
import { notFound } from "next/navigation";
import { GateList } from "@/components/GateList";
import { ScoreBar } from "@/components/ScoreBar";
import { FACTORS_BY_PILLAR, formatMetric } from "@/engine/factors";
import { sensitivityGrid } from "@/engine/valuation";
import { DEFAULT_SCORE_OPTIONS, PILLARS, PILLAR_LABEL } from "@/engine/types";
import { PLAYBOOKS, getPlaybook } from "@/playbooks";
import { findSecurity, scoreFor } from "@/lib/screen";
import { money, multiple, pct, plain } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AssetPage({
  params,
  searchParams,
}: {
  params: Promise<{ ticker: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { ticker } = await params;
  const sp = await searchParams;
  const security = await findSecurity(ticker);
  if (!security) notFound();

  const advisorId = typeof sp.asesor === "string" ? sp.asesor : PLAYBOOKS[0]!.id;
  const playbook = getPlaybook(advisorId) ?? PLAYBOOKS[0]!;

  const perAdvisor = await Promise.all(
    PLAYBOOKS.map(async (p) => {
      const result = await scoreFor(p);
      const row = result.scored.find((s) => s.security.company.ticker === security.company.ticker);
      const rank = row && !row.eliminated ? result.survivors.indexOf(row) + 1 : null;
      return { playbook: p, row, rank, total: result.survivors.length };
    }),
  );

  const active = perAdvisor.find((a) => a.playbook.id === playbook.id);
  const scored = active?.row;
  const c = security.company;
  const grid = sensitivityGrid(security, DEFAULT_SCORE_OPTIONS);
  const factorByKey = new Map((scored?.factors ?? []).map((f) => [f.key, f]));

  return (
    <div className="mx-auto max-w-[1180px] px-6">
      <section className="pt-10 pb-6 border-b border-rule">
        <p className="eyebrow text-brass mb-3">
          {c.sector} · {c.industry}
        </p>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-tight tracking-tight mb-1">
              {c.name}
            </h1>
            <p className="font-mono text-[12.5px] text-muted">
              {c.ticker} · {c.exchange} · {c.country} · divisa de reporte {c.currency}
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 font-mono text-[12px] tnum">
            <div>
              <dt className="eyebrow text-muted">Cotización</dt>
              <dd className="text-ink text-[15px]">{security.quote.price.toFixed(2)} €</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted">Capitalización</dt>
              <dd className="text-ink text-[15px]">{money(security.quote.marketCap)}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted">Datos a</dt>
              <dd className="text-ink text-[15px]">{security.quote.asOf}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="py-8 border-b border-hair">
        <h2 className="eyebrow text-brass mb-3">Qué opina cada asesor</h2>
        <div className="grid gap-px bg-rule border border-rule sm:grid-cols-2 lg:grid-cols-5">
          {perAdvisor.map(({ playbook: p, row, rank, total }) => (
            <Link
              key={p.id}
              href={`/activo/${c.ticker}?asesor=${p.id}`}
              className={`bg-surface p-4 no-underline ${p.id === playbook.id ? "ring-2 ring-inset ring-brass" : "hover:bg-recess"} transition-colors`}
            >
              <p className="text-[13.5px] text-ink mb-2">{p.name}</p>
              {row && !row.eliminated ? (
                <>
                  <ScoreBar score={row.score} width={54} />
                  <p className="eyebrow text-muted mt-2">
                    puesto {rank} de {total}
                  </p>
                </>
              ) : (
                <p className="eyebrow text-rich mt-1">
                  {row ? `elimina · ${row.eliminatedBy[0]}` : "fuera de su universo"}
                </p>
              )}
            </Link>
          ))}
        </div>
      </section>

      {scored && (
        <div className="grid lg:grid-cols-2 gap-10 py-10 items-start">
          <section>
            <h2 className="font-display text-[1.4rem] mb-1">Puertas de {playbook.name}</h2>
            <p className="text-[13px] text-muted mb-4 leading-relaxed">
              Score {scored.score.toFixed(1)} = percentil {scored.base.toFixed(0)} × calidad de dato{" "}
              {scored.dataQuality.toFixed(2)} × (1 − penalización {scored.gatePenalty.toFixed(2)}) ×
              consistencia {scored.consistency.toFixed(2)}.
            </p>
            <GateList gates={scored.gates} />
          </section>

          <section>
            <h2 className="font-display text-[1.4rem] mb-1">Margen de seguridad</h2>
            <p className="text-[13px] text-muted mb-4 leading-relaxed">
              Descuento de owner earnings. Un DCF es una opinión disfrazada de aritmética, así que
              en lugar de un número te enseñamos la rejilla: si la tesis solo aguanta en una
              esquina, ya lo sabes.
            </p>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 mb-5 font-mono text-[12.5px] tnum">
              <dt className="text-muted">Valor intrínseco estimado</dt>
              <dd className="text-right text-ink">{money(scored.metrics.intrinsicValue)}</dd>
              <dt className="text-muted">Capitalización</dt>
              <dd className="text-right text-ink">{money(scored.metrics.marketCap)}</dd>
              <dt className="text-muted">Margen de seguridad</dt>
              <dd
                className={`text-right ${(scored.metrics.marginOfSafety ?? 0) > 0 ? "text-cheap" : "text-rich"}`}
              >
                {pct(scored.metrics.marginOfSafety, 0)}
              </dd>
              <dt className="text-muted">Tasa de descuento</dt>
              <dd className="text-right text-ink">{pct(DEFAULT_SCORE_OPTIONS.discountRate)}</dd>
              <dt className="text-muted">Crecimiento terminal</dt>
              <dd className="text-right text-ink">{pct(DEFAULT_SCORE_OPTIONS.terminalGrowth)}</dd>
            </dl>

            {grid ? (
              <div className="overflow-x-auto border border-rule">
                <table className="w-full border-collapse text-[12px] tnum font-mono">
                  <thead>
                    <tr className="bg-surface">
                      <th className="eyebrow px-2 py-2 text-left border-b border-rule">r ＼ g</th>
                      {grid.growths.map((g) => (
                        <th key={g} className="eyebrow px-2 py-2 text-right border-b border-rule">
                          {(g * 100).toFixed(1)} %
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {grid.rates.map((r, i) => (
                      <tr key={r} className="border-b border-hair">
                        <th className="px-2 py-1.5 text-left eyebrow text-muted">
                          {(r * 100).toFixed(1)} %
                        </th>
                        {grid.mos[i]!.map((m, j) => (
                          <td
                            key={j}
                            className={`px-2 py-1.5 text-right ${
                              m === null ? "text-muted" : m > 0.25 ? "text-cheap" : m > 0 ? "text-ink" : "text-rich"
                            }`}
                          >
                            {m === null ? "—" : `${(m * 100).toFixed(0)}`}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="border border-rule bg-surface p-4 text-[13px] text-muted">
                No se puede descontar: los owner earnings del último ejercicio no son positivos.
                Sin ellos, el margen de seguridad no existe — y el motor lo deja vacío en vez de
                inventarlo.
              </p>
            )}
            <p className="mt-2 eyebrow text-muted normal-case tracking-normal text-[11.5px]">
              Cifras en % de margen de seguridad. Filas: tasa de descuento. Columnas: crecimiento
              de los owner earnings durante los diez años explícitos.
            </p>
          </section>
        </div>
      )}

      {scored && (
        <section className="pb-10">
          <h2 className="font-display text-[1.4rem] mb-4">Sus factores, contra su sector</h2>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {PILLARS.map((pillar) => (
              <div key={pillar}>
                <h3 className="eyebrow text-brass mb-2">{PILLAR_LABEL[pillar]}</h3>
                <ul className="grid">
                  {FACTORS_BY_PILLAR[pillar].map((f) => {
                    const fs = factorByKey.get(f.key);
                    const p = fs?.sectorPercentile ?? null;
                    return (
                      <li
                        key={f.key}
                        className="grid grid-cols-[1fr_auto_46px] items-center gap-2 py-1.5 border-b border-hair"
                        title={f.hint}
                      >
                        <span className="text-[12.5px] text-ink truncate">{f.label}</span>
                        <span className="font-mono text-[12px] text-muted tnum">
                          {formatMetric(fs?.value ?? null, f.format)}
                        </span>
                        <span className="inline-block h-1.5 bg-hair" aria-hidden>
                          {p !== null && (
                            <span
                              className={`block h-full ${p >= 66 ? "bg-cheap" : p >= 33 ? "bg-brass" : "bg-rich"}`}
                              style={{ width: `${p}%` }}
                            />
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12.5px] text-muted leading-relaxed max-w-[74ch]">
            La barra es el percentil dentro de su propio sector, siempre orientada a que más largo
            es mejor: en el PER o en la deuda, la barra larga significa más barato o menos
            endeudado que sus comparables, no un número mayor.
          </p>
        </section>
      )}

      <section className="pb-14">
        <h2 className="font-display text-[1.4rem] mb-4">Doce ejercicios</h2>
        <div className="overflow-x-auto border border-rule">
          <table className="w-full border-collapse text-[13px] tnum font-mono min-w-[820px]">
            <thead>
              <tr className="bg-surface">
                <th className="eyebrow px-3 py-2 text-left border-b border-rule">Ejercicio</th>
                {["Ventas", "EBIT", "Margen", "Bº neto", "BPA", "FCF", "Deuda neta", "Acciones"].map((h) => (
                  <th key={h} className="eyebrow px-3 py-2 text-right border-b border-rule">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {security.annuals.map((a) => (
                <tr key={a.year} className="border-b border-hair">
                  <td className="px-3 py-1.5 text-ink">{a.year}</td>
                  <td className="px-3 py-1.5 text-right text-muted">{money(a.revenue)}</td>
                  <td className="px-3 py-1.5 text-right text-muted">{money(a.ebit)}</td>
                  <td className="px-3 py-1.5 text-right text-muted">
                    {a.revenue > 0 ? pct(a.ebit / a.revenue) : "—"}
                  </td>
                  <td className={`px-3 py-1.5 text-right ${a.netIncome < 0 ? "text-rich" : "text-muted"}`}>
                    {money(a.netIncome)}
                  </td>
                  <td className="px-3 py-1.5 text-right text-muted">{plain(a.eps)}</td>
                  <td className={`px-3 py-1.5 text-right ${a.freeCashFlow < 0 ? "text-rich" : "text-muted"}`}>
                    {money(a.freeCashFlow)}
                  </td>
                  <td className="px-3 py-1.5 text-right text-muted">{money(a.totalDebt - a.cash)}</td>
                  <td className="px-3 py-1.5 text-right text-muted">
                    {(a.sharesDiluted / 1e6).toFixed(0)} M
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-muted leading-relaxed">
          Importes convertidos a euros. Datos obtenidos el{" "}
          {new Date(security.fetchedAt).toLocaleDateString("es-ES")} ·{" "}
          {multiple(security.annuals.length, 0).replace("×", "")} ejercicios disponibles.
        </p>
      </section>
    </div>
  );
}
