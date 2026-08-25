import { FACTORS_BY_PILLAR } from "@/engine/factors";
import { PILLARS, PILLAR_LABEL } from "@/engine/types";

export const metadata = { title: "Método · Cartera Design" };

const STEPS = [
  {
    n: "0",
    title: "Universo",
    body: "Mercados seleccionados, capitalización mínima y volumen medio diario mínimo. El filtro de liquidez va el primero a propósito: sin él, el ranking se llena de valores donde tu propia orden mueve el precio.",
  },
  {
    n: "1",
    title: "Puertas",
    body: "Criterios booleanos de cada asesor. En modo blando, incumplir dentro de la tolerancia declarada penaliza el score en proporción al desvío; incumplir por encima de ella elimina igualmente. Que sea blando no significa que sea ciego.",
  },
  {
    n: "2",
    title: "Normalización robusta, dentro del sector",
    body: "Un PER de 12 no significa lo mismo en software que en utilities. Cada factor se compara con la mediana de su propio sector y se escala con la desviación absoluta mediana.",
    formula: `z_f(i) = clip( s_f · ( x_f(i) − mediana_S(f) ) / ( 1,4826 · MAD_S(f) ) , −3 , +3 )

s_f = +1 si más alto es mejor (ROIC) · −1 si más bajo es mejor (PER, deuda)
S   = sector del valor i, o el universo entero si el sector es muy pequeño`,
    note: "Mediana y MAD en lugar de media y desviación típica porque una sola empresa con PER 900 desplaza la media de todo su sector y contamina la puntuación de las demás. La mediana ni se entera.",
  },
  {
    n: "3",
    title: "Agregación en cinco pilares",
    body: "Los factores se agrupan para que los pesos del asesor sean discutibles: cinco números que puedes cuestionar, en vez de treinta y seis arbitrarios.",
    formula: "Z_P(i) = Σ_(f∈P) v_f · z_f(i) / Σ_(f∈P) v_f",
  },
  {
    n: "4",
    title: "Mezcla del asesor",
    body: "Cada asesor pondera los pilares a su manera y añade el margen de seguridad como término propio, no diluido entre los ratios de valoración: en Graham y en Buffett es el concepto central, no un ratio más.",
    formula: "R_g(i) = Σ_P w_(g,P) · Z_P(i) + λ_g · z_MoS(i)        con Σ w_(g,P) = 1",
  },
  {
    n: "5",
    title: "Percentil y ajustes",
    body: "El resultado bruto se percentila entre los supervivientes —no entre todo el universo, que comprimiría los scores de quienes sí pasan— y se corrige por tres cosas que casi ningún screener mira.",
    formula: `Score(i) = S_g(i) · Q(i) · ( 1 − P_g(i) ) · C(i)

Q(i)  = √( factores disponibles / factores relevantes )     suelo 0,60
P_g(i) = Σ penalización por rozar una puerta                 tope 0,40
C(i)  = 0,9 + 0,2 · ( 1 − σ(ROIC 5a) / media(ROIC 5a) )      límites [0,9 · 1,1]`,
    note: "Q impide que una empresa parezca perfecta porque le faltan la mitad de los datos. P permite las puertas blandas. C premia la consistencia: el «negocio predecible» de Buffett, medido como baja volatilidad del ROIC a cinco años.",
  },
];

export default function MethodPage() {
  return (
    <div className="mx-auto max-w-[1180px] px-6">
      <section className="pt-12 pb-8 border-b border-rule">
        <p className="eyebrow text-brass mb-3">Método</p>
        <h1 className="font-display text-[clamp(2.1rem,5vw,3.2rem)] leading-tight tracking-tight max-w-[20ch] mb-5">
          Cómo se calcula cada número de esta aplicación.
        </h1>
        <p className="font-display text-[1.12rem] leading-snug text-muted max-w-[68ch]">
          Un pipeline de seis etapas donde los criterios duros eliminan y los criterios blandos
          puntúan. Están separados a propósito: metiéndolo todo en una suma ponderada, una empresa
          endeudadísima se cuela en la cartera solo por estar muy barata, que es justo lo que
          Graham y Buffett pasaron su vida evitando.
        </p>
      </section>

      <section className="py-8 max-w-[860px]">
        {STEPS.map((s) => (
          <div key={s.n} className="grid grid-cols-[52px_1fr] gap-5 py-6 border-b border-hair">
            <span className="font-mono text-[12px] text-brass tracking-[0.1em] pt-1">{s.n}</span>
            <div>
              <h2 className="font-display text-[1.3rem] mb-2">{s.title}</h2>
              <p className="text-[14.5px] leading-relaxed text-ink mb-3">{s.body}</p>
              {s.formula && (
                <pre className="bg-recess border-l-[3px] border-brass px-5 py-4 overflow-x-auto font-mono text-[12.5px] leading-[1.8] text-ink">
                  {s.formula}
                </pre>
              )}
              {s.note && (
                <p className="mt-3 text-[13px] leading-relaxed text-muted max-w-[68ch]">{s.note}</p>
              )}
            </div>
          </div>
        ))}
      </section>

      <section className="py-8">
        <h2 className="font-display text-[1.5rem] mb-4">Los factores, por pilar</h2>
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {PILLARS.map((p) => (
            <div key={p}>
              <h3 className="eyebrow text-brass mb-2">
                {PILLAR_LABEL[p]} · {FACTORS_BY_PILLAR[p].length}
              </h3>
              <ul className="grid">
                {FACTORS_BY_PILLAR[p].map((f) => (
                  <li key={f.key} className="py-1.5 border-b border-hair">
                    <span className="text-[13px] text-ink">{f.label}</span>
                    <span
                      className="ml-2 font-mono text-[11px] text-muted"
                      title={f.direction === 1 ? "Más alto es mejor" : "Más bajo es mejor"}
                    >
                      {f.direction === 1 ? "↑" : "↓"}
                    </span>
                    {f.hint && (
                      <span className="block text-[11.5px] text-muted leading-snug mt-0.5">
                        {f.hint}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="py-8 max-w-[860px]">
        <h2 className="font-display text-[1.5rem] mb-3">El margen de seguridad</h2>
        <p className="text-[14.5px] leading-relaxed text-ink mb-4">
          Descuento de <em>owner earnings</em>, la métrica que Buffett define en el apéndice de la
          carta a los accionistas de 1986 precisamente porque desconfiaba del beneficio contable.
        </p>
        <pre className="bg-recess border-l-[3px] border-brass px-5 py-4 overflow-x-auto font-mono text-[12.5px] leading-[1.8] text-ink">
{`OE = Beneficio neto + amortización − capex de mantenimiento

VI = Σ_(t=1..10) OE·(1+g)^t / (1+r)^t  +  VT / (1+r)^10
VT = OE_10 · (1+g_t) / (r − g_t)

g   = mediana de los CAGR de FCF, beneficio y ventas a 5 años, con techo del 10 %
g_t = 2,5 %, que no puede superar el crecimiento nominal de la economía

MoS = ( VI − capitalización ) / VI`}
        </pre>
        <p className="mt-3 text-[13px] leading-relaxed text-muted max-w-[68ch]">
          El capex de mantenimiento no se publica: lo aproximamos con la amortización del
          ejercicio, acotada por el capex real. Y como un DCF es una opinión disfrazada de
          aritmética, la ficha de cada activo no enseña un número sino una matriz de sensibilidad
          r × g, para que se vea de inmediato si la tesis aguanta o si depende de que todo salga
          bien.
        </p>
      </section>
    </div>
  );
}
