import Link from "next/link";
import { SectorQuadrant } from "@/components/SectorQuadrant";
import { loadSectorOpportunities } from "@/lib/screen";
import { PLAYBOOKS } from "@/playbooks";
import { money, multiple, signedPct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SectorsPage() {
  const sectors = await loadSectorOpportunities();
  const traps = sectors.filter((s) => s.valueTrap);

  return (
    <div className="mx-auto max-w-[1180px] px-6">
      <section className="pt-12 pb-8 border-b border-rule">
        <p className="eyebrow text-brass mb-3">Research sectorial</p>
        <h1 className="font-display text-[clamp(2.1rem,5vw,3.2rem)] leading-tight tracking-tight max-w-[20ch] mb-5">
          Dónde hay hoy una anomalía de valoración.
        </h1>
        <p className="font-display text-[1.12rem] leading-snug text-muted max-w-[68ch]">
          La pregunta útil no es si un sector está barato, sino si está barato{" "}
          <em>respecto a lo que él mismo ha cotizado</em>. El petróleo a EV/EBIT 12 puede estar
          carísimo y el software a 30 puede estar regalado: depende de su propio pasado, no del
          múltiplo del vecino.
        </p>
      </section>

      <section className="py-10">
        <SectorQuadrant sectors={sectors} />
      </section>

      {traps.length > 0 && (
        <section className="pb-10">
          <div className="border border-rule border-t-[3px] border-t-rich bg-surface p-5">
            <h2 className="font-display text-[1.25rem] mb-2">
              {traps.length === 1 ? "Una posible trampa de valor" : `${traps.length} posibles trampas de valor`}
            </h2>
            <p className="text-[13.5px] text-muted leading-relaxed max-w-[74ch]">
              {traps.map((t) => t.sector).join(", ")} cotiza barato contra su historia, pero sus
              fundamentales se están deteriorando. Es exactamente el sitio donde muere el dinero
              de los inversores de valor impacientes: el mercado puede estar descontando
              correctamente un declive estructural, no equivocándose.
            </p>
          </div>
        </section>
      )}

      <section className="pb-14">
        <h2 className="font-display text-[1.5rem] mb-4">Los once sectores, en detalle</h2>
        <div className="overflow-x-auto border border-rule">
          <table className="w-full border-collapse text-[14px] tnum min-w-[900px]">
            <thead>
              <tr className="bg-surface">
                {["Sector", "SOS", "Múltiplo hoy", "vs su historia", "Δ margen 3a", "Revisiones", "Capitalización", "Valores", ""].map(
                  (h, i) => (
                    <th
                      key={h + i}
                      className={`eyebrow px-3 py-2.5 border-b border-rule whitespace-nowrap ${i === 0 || i === 8 ? "text-left" : "text-right"}`}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {sectors.map((s) => (
                <tr key={s.sector} className="border-b border-hair align-top hover:bg-surface transition-colors">
                  <td className="px-3 py-3">
                    <span className="text-ink">{s.sector}</span>
                    {s.valueTrap && (
                      <span className="ml-2 eyebrow text-rich">⚠ trampa</span>
                    )}
                    <ul className="mt-1.5 grid gap-0.5">
                      {s.components.map((c) => (
                        <li key={c.key} className="text-[11.5px] text-muted leading-snug">
                          <span className="font-mono">
                            {c.score === null ? " — " : String(Math.round(c.score)).padStart(3, " ")}
                          </span>{" "}
                          {c.label}: {c.detail}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className="font-mono text-[15px] text-ink">{s.sos.toFixed(0)}</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[12.5px]">
                    {multiple(s.currentEvEbit)}
                    <span className="block eyebrow text-muted">{s.multipleLabel}</span>
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-mono text-[12.5px] ${
                      (s.vsOwnHistory ?? 1) < 0.9 ? "text-cheap" : (s.vsOwnHistory ?? 1) > 1.1 ? "text-rich" : ""
                    }`}
                  >
                    {s.vsOwnHistory === null ? "—" : `${s.vsOwnHistory.toFixed(2)}×`}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[12.5px]">
                    {s.medianMarginDelta === null
                      ? "—"
                      : `${s.medianMarginDelta >= 0 ? "+" : ""}${(s.medianMarginDelta * 100).toFixed(1)} pp`}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[12.5px]">
                    {signedPct(s.medianEpsRevision)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[12.5px] text-muted">
                    {money(s.aggregateMarketCap)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[12.5px] text-muted">
                    {s.companies}
                  </td>
                  <td className="px-3 py-3">
                    <div className="grid gap-1">
                      {PLAYBOOKS.slice(0, 3).map((p) => (
                        <Link
                          key={p.id}
                          href={`/asesor/${p.id}?sector=${encodeURIComponent(s.sector)}`}
                          className="eyebrow text-cheap no-underline hover:underline whitespace-nowrap"
                        >
                          {p.name.split(" ").slice(-1)[0]} →
                        </Link>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-muted leading-relaxed max-w-[74ch]">
          El componente de narrativa y catalizadores aparece sin puntuación a propósito: requiere
          una fuente de noticias que todavía no está conectada, y preferimos dejar el hueco visible
          antes que inventar un número. Mientras tanto su peso se reparte entre los demás
          componentes en lugar de arrastrar el SOS hacia el 50.
        </p>
      </section>
    </div>
  );
}
