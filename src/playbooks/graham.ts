import type { Playbook } from "@/engine/types";

/**
 * Los siete criterios del «inversor defensivo» son de los pocos que un gran
 * inversor dejó por escrito como números explícitos, así que aquí la
 * traducción a código es casi literal.
 */
export const graham: Playbook = {
  id: "graham",
  name: "Benjamin Graham",
  tagline: "Value profundo · el defensivo",
  era: "1894–1976",
  accent: "graham",
  doctrine: [
    {
      quote:
        "El precio actual no debería superar en más de 15 veces el beneficio medio de los últimos tres años.",
      source: "El inversor inteligente, cap. 14 «Selección de acciones para el inversor defensivo», ed. rev. 1973",
    },
    {
      quote:
        "El activo circulante debería ser al menos el doble del pasivo circulante, y la deuda a largo plazo no debería superar el activo circulante neto.",
      source: "El inversor inteligente, cap. 14",
    },
    {
      quote:
        "Algún beneficio atribuible a las acciones ordinarias en cada uno de los diez últimos años.",
      source: "El inversor inteligente, cap. 14",
    },
    {
      quote:
        "El precio no debería superar en más de 1,5 veces el último valor contable declarado. Como regla práctica, el producto del multiplicador por el ratio precio/valor contable no debería exceder de 22,5.",
      source: "El inversor inteligente, cap. 14",
    },
    {
      quote: "En el corto plazo el mercado es una máquina de votar; en el largo, una de pesar.",
      source: "Security Analysis, con David Dodd, 1934",
    },
  ],
  interpretation:
    "Los siete criterios del inversor defensivo están publicados como umbrales numéricos, así que la traducción es casi literal. Dos matices nuestros: el criterio de dividendo ininterrumpido durante veinte años lo relajamos a diez, porque muchas cotizadas actuales no existían hace veinte; y el «tamaño adecuado» de Graham, que él fijaba en 100 M$ de 1973, lo dejamos en manos del filtro de capitalización.",
  gates: [
    {
      id: "graham-pe",
      label: "PER 3a < 15",
      metric: "peNorm3y",
      op: "lt",
      threshold: 15,
      tolerance: 0.15,
      penalty: 0.12,
      source: "El inversor inteligente, cap. 14",
    },
    {
      id: "graham-pb",
      label: "P/VC < 1,5",
      metric: "pb",
      op: "lt",
      threshold: 1.5,
      tolerance: 0.2,
      penalty: 0.1,
      source: "El inversor inteligente, cap. 14",
    },
    {
      id: "graham-current",
      label: "Current ratio > 2",
      metric: "currentRatio",
      op: "gt",
      threshold: 2,
      tolerance: 0.2,
      penalty: 0.1,
      source: "El inversor inteligente, cap. 14",
    },
    {
      id: "graham-ltd",
      label: "Deuda LP < fondo de maniobra",
      metric: "ltDebtToWorkingCapital",
      op: "lt",
      threshold: 1,
      tolerance: 0.25,
      penalty: 0.1,
      source: "El inversor inteligente, cap. 14",
    },
    {
      id: "graham-eps",
      label: "BPA positivo 10 años",
      metric: "positiveEpsYears",
      op: "gte",
      threshold: 10,
      tolerance: 0.15,
      penalty: 0.12,
      source: "El inversor inteligente, cap. 14",
    },
    {
      id: "graham-div",
      label: "Dividendo ≥ 10 años seguidos",
      metric: "dividendStreakYears",
      op: "gte",
      threshold: 10,
      tolerance: 0.3,
      penalty: 0.08,
      source: "El inversor inteligente, cap. 14 (relajado desde 20 años)",
    },
  ],
  weights: { valuation: 0.5, solvency: 0.3, quality: 0.1, shareholder: 0.1 },
  mosWeight: 0.15,
  factorEmphasis: { peNorm3y: 1.6, pb: 1.4, currentRatio: 1.3, altmanZ: 1.2, pe: 1.2 },
  excludeFinancials: true,
  excludeUtilities: false,
  excludeReits: true,
  suggestedPositions: 20,
};
