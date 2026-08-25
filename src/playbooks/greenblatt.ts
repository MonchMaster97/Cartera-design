import type { Playbook } from "@/engine/types";

/**
 * El único asesor puramente mecánico del conjunto: dos factores, dos rankings,
 * una suma. Sirve de contraste — si un ranking de 36 factores no bate a este,
 * la complejidad no está pagando su precio.
 */
export const greenblatt: Playbook = {
  id: "greenblatt",
  name: "Joel Greenblatt",
  tagline: "Fórmula mágica · sistemático",
  era: "1957–",
  accent: "greenblatt",
  doctrine: [
    {
      quote:
        "Comprar buenos negocios a precios de ganga: eso es todo lo que hace la fórmula mágica. Alta rentabilidad sobre el capital y alta rentabilidad del beneficio.",
      source: "The Little Book That Beats the Market, cap. 8, 2005",
    },
    {
      quote:
        "La rentabilidad sobre el capital se mide como EBIT dividido entre el fondo de maniobra neto más el activo fijo neto.",
      source: "The Little Book That Beats the Market, apéndice, 2005",
    },
    {
      quote:
        "Elige entre veinte y treinta valores y mantenlos un año. La fórmula no funciona todos los años; ahí está precisamente por qué sigue funcionando.",
      source: "The Little Book That Beats the Market, cap. 9, 2005",
    },
  ],
  interpretation:
    "Este es el asesor más fiel al original: Greenblatt publicó la fórmula completa, las exclusiones (financieras y utilities) y el suelo de capitalización. Nuestra única desviación es que puntuamos con la misma normalización robusta que el resto para poder compararlo con los demás, en vez de con la suma de rangos crudos.",
  gates: [
    {
      id: "greenblatt-ebit",
      label: "EBIT positivo",
      metric: "earningsYield",
      op: "gt",
      threshold: 0,
      tolerance: 0,
      penalty: 0.2,
      source: "The Little Book That Beats the Market",
    },
    {
      id: "greenblatt-cap",
      label: "Capitalización > 50 M€",
      metric: "marketCap",
      op: "gt",
      threshold: 50e6,
      tolerance: 0.2,
      penalty: 0.1,
      source: "The Little Book That Beats the Market",
    },
  ],
  weights: { valuation: 0.5, quality: 0.5 },
  mosWeight: 0,
  factorEmphasis: {
    earningsYield: 3,
    roce: 3,
    pe: 0.2,
    pb: 0.2,
    evEbitda: 0.2,
    evSales: 0.1,
    peg: 0,
    pfcf: 0.2,
    fcfYield: 0.3,
    evEbit: 0.5,
    peNorm3y: 0,
    roe: 0.3,
    roic: 0.5,
    grossMargin: 0.2,
    operatingMargin: 0.2,
    cashConversion: 0.2,
    piotroski: 0.2,
    marginStability: 0.1,
  },
  excludeFinancials: true,
  excludeUtilities: true,
  excludeReits: true,
  suggestedPositions: 25,
};
