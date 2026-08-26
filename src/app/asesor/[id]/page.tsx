import Link from "next/link";
import { notFound } from "next/navigation";
import { FiltersForm } from "@/components/FiltersForm";
import { GateSpecList } from "@/components/GateList";
import { PortfolioPanel } from "@/components/PortfolioPanel";
import { RankingTable } from "@/components/RankingTable";
import { applyFilters } from "@/engine/filters";
import { buildPortfolio } from "@/engine/portfolio";
import { PILLARS, PILLAR_LABEL } from "@/engine/types";
import { getPlaybook, PLAYBOOKS } from "@/playbooks";
import {
  consensusCounts,
  loadConsensus,
  loadSectorOpportunities,
  loadUniverse,
  scoreFor,
} from "@/lib/screen";
import { parseConstraints, parseFilters, parseStrictness, type Search } from "@/lib/params";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return PLAYBOOKS.map((p) => ({ id: p.id }));
}

export default async function AdvisorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const playbook = getPlaybook(id);
  if (!playbook) notFound();

  const filters = parseFilters(sp);
  const constraints = parseConstraints(sp);
  const strictness = parseStrictness(sp);

  const [universe, result, consensus, counts, sectorOpps] = await Promise.all([
    loadUniverse(),
    scoreFor(playbook, { strictness }),
    loadConsensus(),
    consensusCounts(),
    loadSectorOpportunities(),
  ]);

  const { rows: filtered, reasons } = applyFilters(result.survivors, filters, counts);
  const portfolio = buildPortfolio(filtered, constraints);

  const sectors = [...new Set(universe.map((s) => s.company.sector))].sort();
  const countries = [...new Set(universe.map((s) => s.company.country))].sort();
  const bestSectors = sectorOpps.slice(0, 3);

  return (
    <div className="mx-auto max-w-[1180px] px-6">
      <section className="pt-10 pb-6 border-b border-rule">
        <p className="eyebrow text-brass mb-3">{playbook.tagline}</p>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-tight tracking-tight mb-2">
              {playbook.name}
            </h1>
            <p className="eyebrow text-muted">{playbook.era}</p>
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 font-mono text-[12px] tnum">
            <div>
              <dt className="eyebrow text-muted">Universo</dt>
              <dd className="text-ink text-[15px]">{result.scored.length}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted">Pasan las puertas</dt>
              <dd className="text-ink text-[15px]">{result.survivors.length}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted">Tras tus filtros</dt>
              <dd className="text-cheap text-[15px]">{filtered.length}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="grid lg:grid-cols-[280px_1fr] gap-10 py-10 items-start">
        <aside className="lg:sticky lg:top-6 grid gap-8">
          <FiltersForm
            action={`/asesor/${playbook.id}`}
            filters={filters}
            constraints={constraints}
            strictness={strictness}
            sectors={sectors}
            countries={countries}
          />

          <div className="border-t border-hair pt-4">
            <p className="eyebrow text-brass mb-2">Atajo desde el research</p>
            <p className="text-[13px] text-muted leading-relaxed mb-3">
              Restringe este ranking a los sectores con mayor anomalía de valoración hoy.
            </p>
            <ul className="grid gap-1.5">
              {bestSectors.map((s) => (
                <li key={s.sector}>
                  <Link
                    href={`/asesor/${playbook.id}?sector=${encodeURIComponent(s.sector)}`}
                    className="flex justify-between text-[13px] text-ink no-underline hover:underline"
                  >
                    <span>{s.sector}</span>
                    <span className="font-mono text-[12px] text-cheap tnum">
                      SOS {s.sos.toFixed(0)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="grid gap-10 min-w-0">
          <section className="grid gap-5 md:grid-cols-2">
            <div>
              <h2 className="eyebrow text-brass mb-3">Su doctrina, citada</h2>
              <ul className="grid gap-4">
                {playbook.doctrine.map((d) => (
                  <li key={d.source + d.quote.slice(0, 20)}>
                    <blockquote className="font-display italic text-[1rem] leading-snug border-l-2 border-rule pl-3 text-ink">
                      {d.quote}
                      <cite className="block not-italic font-mono text-[10.5px] text-muted mt-1.5 tracking-wide">
                        {d.source}
                      </cite>
                    </blockquote>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-5">
              <div>
                <h2 className="eyebrow text-brass mb-3">Qué es suyo y qué es nuestro</h2>
                <p className="text-[13.5px] leading-relaxed text-muted">{playbook.interpretation}</p>
              </div>

              <div>
                <h2 className="eyebrow text-brass mb-2">Pesos por pilar</h2>
                <ul className="grid gap-1.5">
                  {PILLARS.filter((p) => (playbook.weights[p] ?? 0) > 0).map((p) => (
                    <li key={p} className="grid grid-cols-[1fr_auto] items-center gap-3">
                      <span className="text-[13px] text-ink">{PILLAR_LABEL[p]}</span>
                      <span className="flex items-center gap-2">
                        <span className="inline-block h-1.5 w-24 bg-hair" aria-hidden>
                          <span
                            className="block h-full bg-brass"
                            style={{ width: `${(playbook.weights[p] ?? 0) * 100}%` }}
                          />
                        </span>
                        <span className="font-mono text-[12px] text-muted tnum w-8 text-right">
                          {Math.round((playbook.weights[p] ?? 0) * 100)}
                        </span>
                      </span>
                    </li>
                  ))}
                  {playbook.mosWeight > 0 && (
                    <li className="grid grid-cols-[1fr_auto] items-center gap-3 pt-1.5 border-t border-hair">
                      <span className="text-[13px] text-ink">Margen de seguridad</span>
                      <span className="font-mono text-[12px] text-cheap tnum">
                        +{Math.round(playbook.mosWeight * 100)}
                      </span>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2 className="eyebrow text-brass mb-3">
              Sus puertas · rigor {strictness === 0 ? "duro" : strictness === 1 ? "blando" : "muy blando"}
            </h2>
            <GateSpecList gates={playbook.gates} strictness={strictness} />
          </section>

          {reasons.length > 0 && (
            <section>
              <h2 className="eyebrow text-brass mb-2">Qué han descartado tus filtros</h2>
              <ul className="flex flex-wrap gap-x-5 gap-y-1">
                {reasons.map((r) => (
                  <li key={r.id} className="text-[13px] text-muted">
                    {r.label}{" "}
                    <span className="font-mono text-[12px] text-rich tnum">−{r.removed}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="font-display text-[1.5rem] mb-4">Ranking</h2>
            <RankingTable
              rows={filtered.slice(0, 40)}
              consensus={consensus}
              playbookId={playbook.id}
            />
          </section>

          <PortfolioPanel portfolio={portfolio} constraints={constraints} />
        </div>
      </div>
    </div>
  );
}
