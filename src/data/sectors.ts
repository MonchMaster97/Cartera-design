/** Taxonomía sectorial. Coincide con los nombres que devuelve FMP para no traducir dos veces. */
export interface SectorProfile {
  sector: string;
  industries: string[];
  count: number;
  growth: [number, number];
  grossMargin: [number, number];
  opMargin: [number, number];
  daPct: [number, number];
  capexRatio: [number, number];
  leverage: [number, number];
  payout: [number, number];
  targetEvEbit: [number, number];
  cyclicality: number;
  /**
   * Múltiplo actual del sector frente a su media de diez años. Por encima de 1
   * el sector cotiza caro respecto a su propia historia; por debajo, barato.
   * Es el eje horizontal del cuadrante de research.
   */
  valuationRegime: number;
  /** Dirección de los fundamentales: revisiones, márgenes, ROIC. */
  fundamentalTrend: number;
  isFinancial?: boolean;
  isUtility?: boolean;
  isReit?: boolean;
}

export const SECTOR_PROFILES: SectorProfile[] = [
  {
    sector: "Tecnología",
    industries: ["Semiconductores", "Software de infraestructura", "Software de aplicación", "Hardware"],
    count: 34,
    growth: [0.06, 0.24],
    grossMargin: [0.45, 0.78],
    opMargin: [0.12, 0.36],
    daPct: [0.03, 0.09],
    capexRatio: [0.8, 1.9],
    leverage: [0.1, 1.4],
    payout: [0, 0.25],
    targetEvEbit: [20, 42],
    cyclicality: 0.35,
    valuationRegime: 1.48,
    fundamentalTrend: 0.55,
  },
  {
    sector: "Servicios de comunicación",
    industries: ["Telecomunicaciones", "Medios", "Entretenimiento interactivo"],
    count: 18,
    growth: [-0.01, 0.12],
    grossMargin: [0.35, 0.62],
    opMargin: [0.08, 0.26],
    daPct: [0.08, 0.18],
    capexRatio: [0.9, 1.5],
    leverage: [0.8, 3.2],
    payout: [0.2, 0.65],
    targetEvEbit: [7, 15],
    cyclicality: 0.25,
    valuationRegime: 0.86,
    fundamentalTrend: 0.05,
  },
  {
    sector: "Consumo discrecional",
    industries: ["Distribución minorista", "Automoción", "Hostelería y ocio", "Bienes duraderos"],
    count: 26,
    growth: [0.0, 0.14],
    grossMargin: [0.22, 0.5],
    opMargin: [0.05, 0.18],
    daPct: [0.03, 0.08],
    capexRatio: [0.9, 1.6],
    leverage: [0.5, 2.6],
    payout: [0.1, 0.45],
    targetEvEbit: [10, 20],
    cyclicality: 0.6,
    valuationRegime: 1.06,
    fundamentalTrend: -0.1,
  },
  {
    sector: "Consumo básico",
    industries: ["Alimentación y bebidas", "Productos del hogar", "Distribución alimentaria"],
    count: 22,
    growth: [0.01, 0.08],
    grossMargin: [0.3, 0.58],
    opMargin: [0.08, 0.22],
    daPct: [0.03, 0.07],
    capexRatio: [0.9, 1.3],
    leverage: [0.9, 3.0],
    payout: [0.35, 0.75],
    targetEvEbit: [12, 20],
    cyclicality: 0.1,
    valuationRegime: 0.94,
    fundamentalTrend: 0.1,
  },
  {
    sector: "Salud",
    industries: ["Farmacéuticas", "Equipamiento médico", "Biotecnología", "Servicios sanitarios"],
    count: 26,
    growth: [0.02, 0.15],
    grossMargin: [0.4, 0.8],
    opMargin: [0.1, 0.32],
    daPct: [0.04, 0.1],
    capexRatio: [0.8, 1.4],
    leverage: [0.4, 2.4],
    payout: [0.15, 0.5],
    targetEvEbit: [11, 21],
    cyclicality: 0.12,
    valuationRegime: 0.79,
    fundamentalTrend: 0.3,
  },
  {
    sector: "Financiero",
    industries: ["Banca", "Seguros", "Gestión de activos"],
    count: 24,
    growth: [0.0, 0.09],
    grossMargin: [0.55, 0.85],
    opMargin: [0.2, 0.42],
    daPct: [0.01, 0.04],
    capexRatio: [0.5, 1.1],
    leverage: [2.0, 6.0],
    payout: [0.3, 0.7],
    targetEvEbit: [6, 12],
    cyclicality: 0.4,
    valuationRegime: 0.91,
    fundamentalTrend: 0.2,
    isFinancial: true,
  },
  {
    sector: "Industrial",
    industries: ["Bienes de equipo", "Aeroespacial y defensa", "Transporte", "Servicios comerciales"],
    count: 30,
    growth: [0.01, 0.11],
    grossMargin: [0.22, 0.45],
    opMargin: [0.07, 0.2],
    daPct: [0.03, 0.09],
    capexRatio: [0.9, 1.5],
    leverage: [0.6, 2.8],
    payout: [0.2, 0.5],
    targetEvEbit: [11, 19],
    cyclicality: 0.5,
    valuationRegime: 1.11,
    fundamentalTrend: 0.15,
  },
  {
    sector: "Materiales",
    industries: ["Química", "Papel y celulosa", "Metales y minería", "Materiales de construcción"],
    count: 22,
    growth: [-0.02, 0.09],
    grossMargin: [0.15, 0.35],
    opMargin: [0.05, 0.18],
    daPct: [0.05, 0.12],
    capexRatio: [1.0, 1.8],
    leverage: [0.8, 3.0],
    payout: [0.2, 0.55],
    targetEvEbit: [6, 12],
    cyclicality: 0.75,
    valuationRegime: 0.71,
    fundamentalTrend: 0.25,
  },
  {
    sector: "Energía",
    industries: ["Petróleo integrado", "Exploración y producción", "Servicios petrolíferos", "Refino"],
    count: 20,
    growth: [-0.04, 0.1],
    grossMargin: [0.18, 0.42],
    opMargin: [0.08, 0.28],
    daPct: [0.08, 0.18],
    capexRatio: [1.0, 1.7],
    leverage: [0.4, 2.2],
    payout: [0.3, 0.7],
    targetEvEbit: [4, 9],
    cyclicality: 0.85,
    valuationRegime: 0.62,
    fundamentalTrend: 0.35,
  },
  {
    sector: "Servicios públicos",
    industries: ["Eléctricas", "Gas", "Renovables reguladas"],
    count: 16,
    growth: [0.0, 0.07],
    grossMargin: [0.28, 0.5],
    opMargin: [0.12, 0.28],
    daPct: [0.1, 0.2],
    capexRatio: [1.4, 2.4],
    leverage: [2.5, 5.5],
    payout: [0.4, 0.8],
    targetEvEbit: [9, 15],
    cyclicality: 0.08,
    valuationRegime: 0.88,
    fundamentalTrend: -0.05,
    isUtility: true,
  },
  {
    sector: "Inmobiliario",
    industries: ["REITs comerciales", "REITs logísticos", "Promotoras"],
    count: 14,
    growth: [-0.02, 0.07],
    grossMargin: [0.5, 0.75],
    opMargin: [0.25, 0.5],
    daPct: [0.12, 0.25],
    capexRatio: [1.2, 2.2],
    leverage: [3.0, 6.5],
    payout: [0.6, 0.95],
    targetEvEbit: [12, 22],
    cyclicality: 0.45,
    valuationRegime: 0.75,
    fundamentalTrend: -0.3,
    isReit: true,
  },
];

export const SECTORS = SECTOR_PROFILES.map((p) => p.sector);
