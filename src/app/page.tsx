import Link from "next/link";
import { PLAYBOOKS } from "@/playbooks";
import { loadSectorOpportunities, loadUniverse, scoreFor } from "@/lib/screen";
import { PILLAR_LABEL, PILLARS } from "@/engine/types";

export const dynamic = "force-dynamic";

/** Un color por pilar, no por posición: el mismo pilar se pinta igual en todas
 *  las tarjetas aunque unos asesores usen cuatro y otros cinco. */
const PILLAR_BG: Record<string, string> = {
  valuation: "bg-cheap",
  quality: "bg-brass",
  solvency: "bg-rich",
  growth: "bg-muted",
  shareholder: "bg-ink",
};

const ACCENT: Record<string, string> = {
  graham: "text-cheap",
  buffett: "text-brass",
  lynch: "text-rich",
  greenblatt: "text-cheap",
  smith: "text-brass",
};

export default async function HomePage() {
  const [universe, sectors] = await Promise.all([loadUniverse(), loadSectorOpportunities()]);
  const results = await Promise.all(
    PLAYBOOKS.map(async (p) => ({ playbook: p, result: await scoreFor(p) })),
  );
  const bestSector = sectors[0];

  return (
    <div className="mx-auto max-w-[1180px] px-6">
      <section className="pt-14 pb-10 border-b border-rule">
        <p className="eyebrow text-brass mb-4">Diseño de cartera por doctrina</p>
        <h1 className="font-display text-[clamp(2.4rem,6vw,3.8rem)] leading-[1.03] tracking-tight max-w-[18ch] mb-5">
          Qué compraría cada uno de ellos, y por qué.
        </h1>
        <p className="font-display text-[1.15rem] leading-snug text-muted max-w-[62ch]">
          Cada asesor es un conjunto de criterios citados con su fuente, traducidos a puertas
          eliminatorias y a pesos por pilar. El motor los aplica sobre {universe.length} valores y
          te deja auditar cada decisión hasta el dato bruto.
        </p>
      </section>

      <section className="py-10">
        <div className="grid gap-px bg-rule border border-rule sm:grid-cols-2 lg:grid-cols-3">
          {results.map(({ playbook, result }) => (
            <Link
              key={playbook.id}
              href={`/asesor/${playbook.id}`}
              className="bg-surface p-6 no-underline group hover:bg-recess transition-colors"
            >
              <p className={`eyebrow mb-2 ${ACCENT[playbook.accent] ?? "text-brass"}`}>
                {playbook.tagline}
              </p>
              <h2 className="font-display text-[1.5rem] leading-tight text-ink mb-1">
                {playbook.name}
              </h2>
              <p className="eyebrow text-muted mb-4">{playbook.era}</p>

              <blockquote className="border-l-2 border-rule pl-3 font-display italic text-[0.98rem] leading-snug text-ink mb-4">
                {playbook.doctrine[0]?.quote}
              </blockquote>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 tnum font-mono text-[12px] text-muted">
                <dt>Pasan sus criterios</dt>
                <dd className="text-right text-ink">
                  {result.survivors.length} / {result.scored.length}
                </dd>
                <dt>Puertas</dt>
                <dd className="text-right text-ink">{playbook.gates.length}</dd>
                <dt>Posiciones sugeridas</dt>
                <dd className="text-right text-ink">{playbook.suggestedPositions}</dd>
              </dl>

              <div className="mt-4 flex h-1.5 overflow-hidden">
                {PILLARS.filter((p) => (playbook.weights[p] ?? 0) > 0).map((p) => (
                  <span
                    key={p}
                    style={{ width: `${(playbook.weights[p] ?? 0) * 100}%` }}
                    className={PILLAR_BG[p]}
                    title={`${PILLAR_LABEL[p]} ${Math.round((playbook.weights[p] ?? 0) * 100)}`}
                  />
                ))}
              </div>
              <p className="mt-2 eyebrow text-muted normal-case tracking-normal text-[11.5px]">
                {PILLARS.filter((p) => (playbook.weights[p] ?? 0) > 0)
                  .map((p) => `${PILLAR_LABEL[p]} ${Math.round((playbook.weights[p] ?? 0) * 100)}`)
                  .join(" · ")}
              </p>
            </Link>
          ))}

          <Link
            href="/sectores"
            className="bg-surface p-6 no-underline flex flex-col justify-center hover:bg-recess transition-colors"
          >
            <p className="eyebrow text-cheap mb-3">Research sectorial</p>
            <p className="font-display text-[1.2rem] leading-snug text-ink mb-3">
              {bestSector
                ? `Hoy la mayor anomalía de valoración está en ${bestSector.sector.toLowerCase()}.`
                : "Dónde hay hoy una anomalía de valoración."}
            </p>
            <p className="text-[13.5px] text-muted leading-relaxed">
              {bestSector
                ? `${bestSector.components[0]?.detail}. Filtra cualquier ranking por los sectores que mejor puntúan.`
                : "Cruza valoración contra su propia historia con la dirección de los fundamentales."}
            </p>
          </Link>
        </div>
      </section>
    </div>
  );
}
