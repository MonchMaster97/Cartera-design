import type { SectorOpportunity } from "@/engine/sectorScore";

const W = 760;
const H = 500;
const PAD = { left: 78, right: 34, top: 34, bottom: 96 };
const PLOT = { w: W - PAD.left - PAD.right, h: H - PAD.top - PAD.bottom };

type State = "good" | "trap" | "neutral";

function stateOf(s: SectorOpportunity): State {
  if (s.valueTrap) return "trap";
  if (s.x >= 60 && s.y >= 50) return "good";
  return "neutral";
}

const STATE_COLOR: Record<State, string> = {
  good: "var(--color-chart-good)",
  trap: "var(--color-chart-trap)",
  neutral: "var(--color-chart-neutral)",
};

const STATE_LABEL: Record<State, string> = {
  good: "Oportunidad — barato y mejorando",
  trap: "Trampa de valor — barato y empeorando",
  neutral: "Sin anomalía destacable",
};

/**
 * Valoración contra la propia historia del sector, cruzada con la dirección de
 * sus fundamentales.
 *
 * El color codifica estado, no identidad: con once sectores, once tonos serían
 * ilegibles. Cada burbuja lleva su etiqueta directa, y el estado se refuerza
 * con la posición en el cuadrante y con una trama diagonal en las trampas de
 * valor, para que nunca dependa solo del tono.
 */
export function SectorQuadrant({ sectors }: { sectors: SectorOpportunity[] }) {
  // Margen interior: un sector en el rango 0 o 100 caería justo sobre el eje y
  // su burbuja se saldría del lienzo.
  const INSET = 34;
  const x = (v: number) => PAD.left + INSET + (v / 100) * (PLOT.w - INSET * 2);
  const y = (v: number) => PAD.top + PLOT.h - INSET - (v / 100) * (PLOT.h - INSET * 2);

  const maxCap = Math.max(...sectors.map((s) => s.aggregateMarketCap), 1);
  const radius = (cap: number) => 9 + Math.sqrt(cap / maxCap) * 15;

  // Colocación de etiquetas. Con once sectores y la mitad amontonados en el
  // cuadrante de oportunidad, apilar sin más las solapa: cada etiqueta se sitúa
  // debajo de su burbuja y luego baja de línea hasta encontrar hueco, midiendo
  // cajas reales. Es determinista, así que servidor y cliente pintan lo mismo.
  const LINE = 14;
  const CHAR = 5.6;
  const placed: {
    cx: number;
    cy: number;
    r: number;
    lx: number;
    ly: number;
    half: number;
    s: SectorOpportunity;
  }[] = [];

  for (const s of [...sectors].sort((a, b) => radius(b.aggregateMarketCap) - radius(a.aggregateMarketCap))) {
    const cx = x(s.plotX);
    const cy = y(s.plotY);
    const r = radius(s.aggregateMarketCap);
    const text = (s.valueTrap ? "⚠ " : "") + s.sector;
    const half = (text.length * CHAR) / 2;

    // Empujamos la etiqueta hacia dentro para que no se salga del lienzo.
    const lx = Math.min(Math.max(cx, PAD.left + half), PAD.left + PLOT.w - half);
    let ly = cy + r + 12;

    for (let attempt = 0; attempt < 14; attempt++) {
      const collides = placed.some(
        (q) => Math.abs(q.ly - ly) < LINE - 2 && Math.abs(q.lx - lx) < q.half + half + 8,
      );
      const overBubble = placed.some(
        (q) => Math.abs(q.cy - ly) < q.r + 6 && Math.abs(q.cx - lx) < q.r + half + 4,
      );
      if (!collides && !overBubble) break;
      ly += LINE;
    }

    placed.push({ cx, cy, r, lx, ly, half, s });
  }

  const present = [...new Set(sectors.map(stateOf))];

  return (
    <figure className="m-0">
      <div className="overflow-x-auto border border-rule bg-surface p-4">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full min-w-[660px] h-auto font-mono"
          role="img"
          aria-label="Valoración de cada sector frente a su propia historia, cruzada con la dirección de sus fundamentales. Los datos completos están en la tabla siguiente."
        >
          <defs>
            <pattern id="trap-hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-chart-trap)" strokeWidth="2" opacity="0.45" />
            </pattern>
          </defs>

          {/* La zona donde se pesca: barato contra su historia y mejorando. */}
          <rect
            x={x(60)}
            y={y(100)}
            width={x(100) - x(60)}
            height={y(50) - y(100)}
            fill="var(--color-chart-good)"
            opacity="0.06"
          />

          <line x1={x(50)} y1={PAD.top} x2={x(50)} y2={PAD.top + PLOT.h} stroke="var(--color-hair)" strokeDasharray="3 4" />
          <line x1={PAD.left} y1={y(50)} x2={PAD.left + PLOT.w} y2={y(50)} stroke="var(--color-hair)" strokeDasharray="3 4" />
          <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + PLOT.h} stroke="var(--color-rule)" />
          <line x1={PAD.left} y1={PAD.top + PLOT.h} x2={PAD.left + PLOT.w} y2={PAD.top + PLOT.h} stroke="var(--color-rule)" />

          {placed.map(({ cx, cy, r, lx, ly, s }) => {
            const state = stateOf(s);
            return (
              <g key={s.sector}>
                <title>
                  {`${s.sector} · SOS ${s.sos.toFixed(0)} · ${s.multipleLabel} ${s.currentEvEbit?.toFixed(1) ?? "—"}× · ${STATE_LABEL[state]}`}
                </title>
                {/* Anillo del color de la superficie: separa las burbujas que se solapan. */}
                <circle cx={cx} cy={cy} r={r + 2} fill="var(--color-surface)" />
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={state === "trap" ? "url(#trap-hatch)" : STATE_COLOR[state]}
                  fillOpacity={state === "trap" ? 1 : 0.22}
                  stroke={STATE_COLOR[state]}
                  strokeWidth="2"
                  strokeDasharray={state === "trap" ? "4 3" : undefined}
                />
                <text x={cx} y={cy + 4} textAnchor="middle" fontSize="11" fill="var(--color-ink)" className="tnum">
                  {s.sos.toFixed(0)}
                </text>
                {/* Guía cuando la etiqueta ha tenido que bajar bastante. */}
                {ly > cy + r + 20 && (
                  <line
                    x1={cx}
                    y1={cy + r + 2}
                    x2={lx}
                    y2={ly - 9}
                    stroke="var(--color-hair)"
                    strokeWidth="1"
                  />
                )}
                <text x={lx} y={ly} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
                  {state === "trap" ? "⚠ " : ""}
                  {s.sector}
                </text>
              </g>
            );
          })}

          <text x={PAD.left} y={H - 44} fontSize="10.5" letterSpacing="0.08em" fill="var(--color-muted)">
            MÁS CARO CONTRA SU HISTORIA
          </text>
          <text x={PAD.left + PLOT.w} y={H - 44} textAnchor="end" fontSize="10.5" letterSpacing="0.08em" fill="var(--color-muted)">
            MÁS BARATO CONTRA SU HISTORIA
          </text>
          <text
            x={20}
            y={PAD.top + PLOT.h / 2}
            fontSize="10.5"
            letterSpacing="0.08em"
            textAnchor="middle"
            fill="var(--color-muted)"
            transform={`rotate(-90 20 ${PAD.top + PLOT.h / 2})`}
          >
            FUNDAMENTALES · DETERIORO ← → MEJORA
          </text>
        </svg>
      </div>

      <figcaption className="mt-3 grid gap-2">
        <ul className="flex flex-wrap gap-x-6 gap-y-1.5">
          {present.map((state) => (
            <li key={state} className="flex items-center gap-2 text-[12.5px] text-muted">
              <span
                aria-hidden
                className="inline-block w-3 h-3 border-2"
                style={{
                  borderColor: STATE_COLOR[state],
                  background: STATE_COLOR[state],
                  opacity: state === "trap" ? 0.5 : 0.25,
                  borderStyle: state === "trap" ? "dashed" : "solid",
                }}
              />
              {STATE_LABEL[state]}
            </li>
          ))}
        </ul>
        <p className="text-[12.5px] text-muted leading-relaxed max-w-[74ch]">
          El tamaño de la burbuja es la capitalización agregada del sector y el número de dentro
          es su SOS. Los ejes ordenan los once sectores entre sí, no marcan una escala absoluta:
          un sector a la derecha cotiza barato <em>respecto a su propia historia</em> —no respecto
          al vecino— y más barato en esos términos que los que quedan a su izquierda. Los
          percentiles y los múltiplos exactos están en la tabla.
        </p>
      </figcaption>
    </figure>
  );
}
