import type { Playbook } from "@/engine/types";

export const smith: Playbook = {
  id: "smith",
  name: "Terry Smith",
  tagline: "Fundsmith · calidad y quietud",
  era: "1953–",
  accent: "smith",
  doctrine: [
    {
      quote: "Compra buenas compañías. No pagues de más. No hagas nada.",
      source: "Fundsmith, Owner's Manual y cartas anuales a inversores, desde 2010",
    },
    {
      quote:
        "Buscamos compañías de alta calidad que puedan mantener una alta rentabilidad sobre el capital operativo empleado y que generen su crecimiento reinvirtiendo sus flujos de caja.",
      source: "Fundsmith, Owner's Manual",
    },
    {
      quote:
        "Evitamos sectores cuyo negocio dependa de acontecimientos difíciles de predecir, y compañías que necesiten apalancamiento para generar rentabilidad.",
      source: "Fundsmith, Owner's Manual",
    },
    {
      quote:
        "El beneficio es una opinión; la caja es un hecho.",
      source: "Accounting for Growth, 1992",
    },
  ],
  interpretation:
    "Los criterios cualitativos son de Fundsmith y están citados. Los cortes numéricos —ROCE del 15 %, margen bruto del 40 %, conversión a caja del 90 %— los fijamos nosotros a partir de las características que la gestora publica de su cartera; no son umbrales declarados por Smith.",
  gates: [
    {
      id: "smith-roce",
      label: "ROCE > 15 %",
      metric: "roce",
      op: "gt",
      threshold: 0.15,
      tolerance: 0.2,
      penalty: 0.14,
      source: "Operacionalización de «alta rentabilidad sobre el capital operativo empleado»",
    },
    {
      id: "smith-gross",
      label: "Margen bruto > 40 %",
      metric: "grossMargin",
      op: "gt",
      threshold: 0.4,
      tolerance: 0.25,
      penalty: 0.12,
      source: "Operacionalización nuestra",
    },
    {
      id: "smith-cash",
      label: "Conversión a caja > 90 %",
      metric: "cashConversion",
      op: "gt",
      threshold: 0.9,
      tolerance: 0.25,
      penalty: 0.12,
      source: "Operacionalización de «la caja es un hecho»",
    },
    {
      id: "smith-interest",
      label: "Cobertura de intereses > 8×",
      metric: "interestCoverage",
      op: "gt",
      threshold: 8,
      tolerance: 0.35,
      penalty: 0.1,
      source: "Operacionalización de «sin necesidad de apalancamiento»",
    },
    {
      id: "smith-stability",
      label: "Márgenes estables",
      metric: "marginStability",
      op: "gt",
      threshold: 0.75,
      tolerance: 0.25,
      penalty: 0.08,
      source: "Operacionalización de «negocios predecibles»",
    },
  ],
  weights: { quality: 0.55, valuation: 0.25, growth: 0.2 },
  mosWeight: 0.1,
  factorEmphasis: {
    roce: 1.8,
    roic: 1.6,
    grossMargin: 1.5,
    cashConversion: 1.6,
    marginStability: 1.4,
    fcfYield: 1.4,
    reinvestmentRate: 1.3,
  },
  excludeFinancials: true,
  excludeUtilities: true,
  excludeReits: true,
  suggestedPositions: 12,
};
