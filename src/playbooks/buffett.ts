import type { Playbook } from "@/engine/types";

/**
 * Buffett no publicó una lista de umbrales. Lo que sí publicó, repetidamente,
 * son los conceptos: foso, rentabilidad sobre el capital sostenida, poca
 * deuda, beneficios predecibles y margen de seguridad sobre los owner
 * earnings. Los números de las puertas son nuestra operacionalización, y la
 * interfaz lo dice sin adornos.
 */
export const buffett: Playbook = {
  id: "buffett",
  name: "Warren Buffett",
  tagline: "Calidad con foso · el compounder",
  era: "1930–",
  accent: "buffett",
  doctrine: [
    {
      quote:
        "Es mucho mejor comprar una empresa maravillosa a un precio razonable que una empresa razonable a un precio maravilloso.",
      source: "Carta a los accionistas de Berkshire Hathaway, 1989",
    },
    {
      quote:
        "Los owner earnings son el beneficio declarado más la amortización y otros cargos no monetarios, menos el desembolso medio anualizado en inmovilizado que la empresa necesita para mantener su posición competitiva y su volumen.",
      source: "Carta a los accionistas de Berkshire Hathaway, apéndice, 1986",
    },
    {
      quote:
        "Lo importante no es el tamaño de tu círculo de competencia, sino saber exactamente dónde están sus bordes.",
      source: "Carta a los accionistas de Berkshire Hathaway, 1996",
    },
    {
      quote:
        "El tiempo es amigo de la empresa maravillosa y enemigo de la mediocre.",
      source: "Carta a los accionistas de Berkshire Hathaway, 1989",
    },
    {
      quote: "Regla nº 1: nunca pierdas dinero. Regla nº 2: no olvides nunca la regla nº 1.",
      source: "Atribuida, repetida en múltiples juntas de accionistas de Berkshire",
    },
  ],
  interpretation:
    "Buffett nunca publicó umbrales. Los conceptos sí son suyos y están citados arriba; los números —ROE del 15 %, deuda neta sobre EBITDA por debajo de 3, margen de seguridad del 25 %— son nuestra traducción a criterios comprobables, no palabras suyas. El «foso» no es medible directamente: lo aproximamos con margen operativo por encima de la mediana del sector sostenido en el tiempo, que es una sombra del concepto, no el concepto.",
  gates: [
    {
      id: "buffett-roe",
      label: "ROE > 15 %",
      metric: "roe",
      op: "gt",
      threshold: 0.15,
      tolerance: 0.2,
      penalty: 0.12,
      source: "Operacionalización nuestra del énfasis de Buffett en la rentabilidad sobre fondos propios",
    },
    {
      id: "buffett-debt",
      label: "Deuda neta / EBITDA < 3",
      metric: "netDebtToEbitda",
      op: "lt",
      threshold: 3,
      tolerance: 0.2,
      penalty: 0.12,
      source: "Operacionalización nuestra",
    },
    {
      id: "buffett-fcf",
      label: "FCF positivo en 8 de 10 años",
      metric: "positiveFcfYears10",
      op: "gte",
      threshold: 8,
      tolerance: 0.15,
      penalty: 0.1,
      source: "Operacionalización nuestra de «beneficios predecibles»",
    },
    {
      id: "buffett-dilution",
      label: "Sin dilución neta a 5 años",
      metric: "shareDilution5y",
      op: "lte",
      threshold: 0.005,
      tolerance: 0.5,
      penalty: 0.08,
      source: "Operacionalización nuestra",
    },
    {
      id: "buffett-mos",
      label: "Margen de seguridad > 25 %",
      metric: "marginOfSafety",
      op: "gt",
      threshold: 0.25,
      tolerance: 0.6,
      penalty: 0.14,
      source: "Concepto de Graham adoptado por Buffett; el umbral es nuestro",
    },
    {
      id: "buffett-conversion",
      label: "Conversión a caja > 80 %",
      metric: "cashConversion",
      op: "gt",
      threshold: 0.8,
      tolerance: 0.25,
      penalty: 0.1,
      source: "Operacionalización nuestra de los owner earnings",
    },
  ],
  weights: { quality: 0.35, valuation: 0.2, solvency: 0.2, growth: 0.15, shareholder: 0.1 },
  mosWeight: 0.2,
  factorEmphasis: {
    roic: 1.6,
    roe: 1.4,
    operatingMargin: 1.4,
    cashConversion: 1.4,
    marginStability: 1.5,
    netDebtToEbitda: 1.3,
    reinvestmentRate: 1.3,
  },
  excludeFinancials: false,
  excludeUtilities: false,
  excludeReits: true,
  suggestedPositions: 10,
};
