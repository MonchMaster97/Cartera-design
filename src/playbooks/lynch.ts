import type { Playbook } from "@/engine/types";

export const lynch: Playbook = {
  id: "lynch",
  name: "Peter Lynch",
  tagline: "Crecimiento a precio razonable",
  era: "1944–",
  accent: "lynch",
  doctrine: [
    {
      quote:
        "El PER de cualquier empresa que esté valorada de forma justa será igual a su tasa de crecimiento.",
      source: "One Up on Wall Street, cap. 13, 1989",
    },
    {
      quote:
        "Una empresa con un PER de 40 y un crecimiento del 20 % es un negocio mucho peor que una con un PER de 10 y un crecimiento del 20 %.",
      source: "One Up on Wall Street, 1989",
    },
    {
      quote:
        "Si el inventario crece más deprisa que las ventas, es una señal de alarma.",
      source: "One Up on Wall Street, cap. 13, 1989",
    },
    {
      quote:
        "Las empresas sin deuda no pueden quebrar.",
      source: "One Up on Wall Street, 1989",
    },
  ],
  interpretation:
    "El PEG por debajo de 1 y la señal del inventario son criterios de Lynch, citados arriba. La banda de crecimiento del 10 % al 30 % es interpretación nuestra de su categoría de «fast growers»: él desconfiaba explícitamente del crecimiento por encima del 25-30 % por insostenible, pero no fijó un corte. El PEG depende de una estimación de crecimiento futuro, que es la parte más frágil de todo el motor.",
  gates: [
    {
      id: "lynch-peg",
      label: "PEG < 1",
      metric: "peg",
      op: "lt",
      threshold: 1,
      tolerance: 0.25,
      penalty: 0.14,
      source: "One Up on Wall Street, cap. 13",
    },
    {
      id: "lynch-growth",
      label: "CAGR BPA 5a entre 10 % y 30 %",
      metric: "epsCagr5",
      op: "between",
      threshold: 0.1,
      threshold2: 0.3,
      tolerance: 0.35,
      penalty: 0.1,
      source: "Interpretación de la categoría «fast growers»",
    },
    {
      id: "lynch-debt",
      label: "Deuda neta / EBITDA < 2",
      metric: "netDebtToEbitda",
      op: "lt",
      threshold: 2,
      tolerance: 0.3,
      penalty: 0.1,
      source: "Interpretación de «las empresas sin deuda no pueden quebrar»",
    },
    {
      id: "lynch-inventory",
      label: "Ventas creciendo más que inventario",
      metric: "inventoryVsRevenue",
      op: "gte",
      threshold: 0,
      tolerance: 0.5,
      penalty: 0.08,
      source: "One Up on Wall Street, cap. 13",
    },
  ],
  weights: { growth: 0.4, valuation: 0.3, solvency: 0.2, quality: 0.1 },
  mosWeight: 0.1,
  factorEmphasis: { peg: 1.8, epsCagr5: 1.5, revenueCagr3: 1.3, growthStability: 1.2 },
  excludeFinancials: true,
  excludeUtilities: false,
  excludeReits: true,
  suggestedPositions: 15,
};
