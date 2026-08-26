import type { AnnualFinancials, Company, SecurityData } from "@/engine/types";
import { convertAnnualToEur, fxToEur } from "./currency";
import type { MarketDataProvider, SectorHistory } from "./provider";
import { SECTOR_PROFILES, type SectorProfile } from "./sectors";

/**
 * Proveedor de desarrollo. Genera un universo determinista de empresas
 * FICTICIAS con estados financieros internamente coherentes, para poder
 * desarrollar y testear el motor sin red y sin clave de API.
 *
 * Ninguna de estas empresas existe. Los nombres son inventados a propósito:
 * usar tickers reales con cifras generadas sería confundir a quien mira la
 * pantalla, y este proveedor se anuncia como simulado en toda la interfaz.
 */

const LATEST_FISCAL_YEAR = 2025;
const YEARS_OF_HISTORY = 12;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAME_HEADS = [
  "Ardal", "Bornhal", "Calder", "Drenta", "Elvara", "Fenwick", "Granvia", "Halden",
  "Ibernia", "Jarrow", "Kessler", "Lumen", "Merida", "Norbeck", "Oriel", "Palvera",
  "Quintal", "Rothway", "Saltera", "Tavira", "Ulmen", "Vantor", "Westhoff", "Xander",
  "Ysera", "Zenobia", "Almazán", "Brantome", "Corvina", "Delaval", "Estrella", "Fabrega",
  "Girona", "Hanseat", "Isarco", "Jovica", "Kaltern", "Lindqvist", "Montaño", "Nordvik",
  "Ostend", "Pineda", "Quarrata", "Ravensburg", "Sortelha", "Tortosa", "Uppsala", "Verdun",
];

const NAME_TAILS: Record<string, string[]> = {
  Tecnología: ["Systems", "Microelectronics", "Labs", "Compute", "Semiconductor"],
  "Servicios de comunicación": ["Telecom", "Media Group", "Networks", "Broadcast"],
  "Consumo discrecional": ["Retail Group", "Motors", "Hospitality", "Brands"],
  "Consumo básico": ["Foods", "Household", "Beverages", "Alimentación"],
  Salud: ["Pharma", "Medical", "Biosciences", "Health Group"],
  Financiero: ["Bank", "Assurances", "Capital", "Financière"],
  Industrial: ["Engineering", "Aerospace", "Logistics", "Industrias"],
  Materiales: ["Chemicals", "Paper Mills", "Minerals", "Cementos"],
  Energía: ["Petroleum", "Energy", "Oilfield", "Refining"],
  "Servicios públicos": ["Utilities", "Power", "Gas Group", "Energía Red"],
  Inmobiliario: ["Properties", "REIT", "Inmobiliaria", "Estates"],
};

const VENUES: { country: string; exchange: string; currency: string; weight: number }[] = [
  { country: "Estados Unidos", exchange: "NASDAQ", currency: "USD", weight: 28 },
  { country: "Estados Unidos", exchange: "NYSE", currency: "USD", weight: 26 },
  { country: "Alemania", exchange: "XETRA", currency: "EUR", weight: 10 },
  { country: "Francia", exchange: "Euronext Paris", currency: "EUR", weight: 8 },
  { country: "España", exchange: "BME", currency: "EUR", weight: 7 },
  { country: "Países Bajos", exchange: "Euronext Amsterdam", currency: "EUR", weight: 5 },
  { country: "Italia", exchange: "Borsa Italiana", currency: "EUR", weight: 5 },
  { country: "Reino Unido", exchange: "LSE", currency: "GBP", weight: 6 },
  { country: "Suecia", exchange: "Nasdaq Stockholm", currency: "SEK", weight: 3 },
  { country: "Suiza", exchange: "SIX", currency: "CHF", weight: 2 },
];

function pickVenue(rnd: () => number) {
  const total = VENUES.reduce((s, v) => s + v.weight, 0);
  let r = rnd() * total;
  for (const v of VENUES) {
    r -= v.weight;
    if (r <= 0) return v;
  }
  return VENUES[0]!;
}

function between(rnd: () => number, range: [number, number]): number {
  return range[0] + rnd() * (range[1] - range[0]);
}

/** Log-uniforme: reparte la capitalización por órdenes de magnitud, como el mercado real. */
function logUniform(rnd: () => number, lo: number, hi: number): number {
  return Math.exp(Math.log(lo) + rnd() * (Math.log(hi) - Math.log(lo)));
}

interface Draft {
  company: Company;
  profile: SectorProfile;
  annuals: AnnualFinancials[];
  targetEvEbit: number;
  epsGrowthEstimate: number | null;
  epsRevision3m: number | null;
  dividendStreakYears: number | null;
  quality: number;
}

function buildAnnuals(rnd: () => number, p: SectorProfile): AnnualFinancials[] {
  const revenue0 = logUniform(rnd, 180e6, 90e9);
  const trendGrowth = between(rnd, p.growth);
  const grossMargin = between(rnd, p.grossMargin);
  const opMarginTarget = between(rnd, p.opMargin);
  const daPct = between(rnd, p.daPct);
  const capexRatio = between(rnd, p.capexRatio);
  const leverage = between(rnd, p.leverage);
  const payout = between(rnd, p.payout);
  const taxRate = 0.19 + rnd() * 0.11;
  // Deriva anual del margen: separa a las que mejoran de las que se erosionan.
  const marginDrift = (rnd() - 0.5) * 0.012;

  let shares = logUniform(rnd, 40e6, 2.2e9);
  const cyclePhase = rnd() * Math.PI * 2;

  const out: AnnualFinancials[] = [];
  for (let i = 0; i < YEARS_OF_HISTORY; i++) {
    const year = LATEST_FISCAL_YEAR - i;
    const t = YEARS_OF_HISTORY - 1 - i; // 0 = año más antiguo

    const cycle = Math.sin(cyclePhase + t * 0.9) * p.cyclicality * 0.16;
    const noise = (rnd() - 0.5) * 0.05;
    const revenue = revenue0 * (1 + trendGrowth) ** (t - (YEARS_OF_HISTORY - 1)) * (1 + cycle + noise);

    const opMargin = Math.max(-0.08, opMarginTarget + marginDrift * t + cycle * 0.5 + (rnd() - 0.5) * 0.015);
    const grossProfit = revenue * Math.max(opMargin + 0.05, grossMargin + cycle * 0.25);
    const ebit = revenue * opMargin;
    const depreciationAmortization = revenue * daPct;
    const ebitda = ebit + depreciationAmortization;
    const capex = depreciationAmortization * capexRatio;

    const totalDebt = Math.max(0, ebitda * leverage);
    const interestExpense = totalDebt * 0.042;
    const pretaxIncome = ebit - interestExpense;
    const incomeTaxExpense = pretaxIncome > 0 ? pretaxIncome * taxRate : 0;
    const netIncome = pretaxIncome - incomeTaxExpense;

    const totalAssets = revenue * (0.75 + p.capexRatio[1] * 0.35 + (p.isFinancial ? 4.5 : 0));
    const currentAssets = revenue * (p.isFinancial ? 0.9 : 0.42);
    const currentLiabilities = revenue * (p.isFinancial ? 0.75 : 0.26);
    const inventory = p.isFinancial ? 0 : revenue * 0.11 * (1 + cycle * 0.6);
    const cash = revenue * (0.06 + rnd() * 0.12);
    const longTermDebt = totalDebt * 0.82;
    const totalLiabilities = currentLiabilities + longTermDebt + revenue * 0.08;
    const totalEquity = Math.max(revenue * 0.1, totalAssets - totalLiabilities);
    const retainedEarnings = totalEquity * (0.35 + rnd() * 0.4);

    // Variación de circulante: es lo que separa el beneficio contable de la caja.
    const deltaWorkingCapital = revenue * trendGrowth * 0.09;
    const operatingCashFlow = netIncome + depreciationAmortization - deltaWorkingCapital;
    const freeCashFlow = operatingCashFlow - capex;
    const dividendsPaid = netIncome > 0 ? netIncome * payout : 0;

    out.push({
      year,
      revenue,
      grossProfit,
      ebit,
      ebitda,
      pretaxIncome,
      incomeTaxExpense,
      netIncome,
      eps: netIncome / shares,
      depreciationAmortization,
      capex,
      operatingCashFlow,
      freeCashFlow,
      totalAssets,
      totalLiabilities,
      totalEquity,
      retainedEarnings,
      totalDebt,
      longTermDebt,
      cash,
      currentAssets,
      currentLiabilities,
      inventory,
      interestExpense,
      sharesDiluted: shares,
      dividendsPaid,
    });

    // Retrocedemos en el tiempo: deshacemos la recompra o la dilución del año.
    const buybackRate = payout > 0.5 ? 0.004 : 0.012;
    const dilutes = rnd() < 0.3;
    shares = shares * (dilutes ? 1 - 0.015 : 1 + buybackRate);
  }

  return out;
}

function generate(seed = 20260825): Draft[] {
  const rnd = mulberry32(seed);
  const drafts: Draft[] = [];
  const usedTickers = new Set<string>();

  for (const profile of SECTOR_PROFILES) {
    for (let i = 0; i < profile.count; i++) {
      const venue = pickVenue(rnd);
      const head = NAME_HEADS[Math.floor(rnd() * NAME_HEADS.length)]!;
      const tails = NAME_TAILS[profile.sector]!;
      const tail = tails[Math.floor(rnd() * tails.length)]!;
      const name = `${head} ${tail}`;

      let ticker = (head.slice(0, 3) + tail.slice(0, 1)).toUpperCase().replace(/[^A-Z]/g, "X");
      let suffix = 1;
      while (usedTickers.has(ticker)) ticker = `${ticker.slice(0, 4)}${suffix++}`;
      usedTickers.add(ticker);

      const industry = profile.industries[Math.floor(rnd() * profile.industries.length)]!;
      const annuals = buildAnnuals(rnd, profile);

      drafts.push({
        company: {
          ticker,
          name,
          exchange: venue.exchange,
          country: venue.country,
          currency: venue.currency,
          sector: profile.sector,
          industry,
          isFinancial: profile.isFinancial ?? false,
          isReit: profile.isReit ?? false,
          isUtility: profile.isUtility ?? false,
          firstFiscalYear: LATEST_FISCAL_YEAR - YEARS_OF_HISTORY + 1,
        },
        profile,
        annuals,
        // El régimen de valoración del sector desplaza el múltiplo de todos sus valores.
        targetEvEbit: between(rnd, profile.targetEvEbit) * profile.valuationRegime * (0.72 + rnd() * 0.62),
        epsGrowthEstimate: null,
        epsRevision3m: null,
        dividendStreakYears: null,
        quality: rnd(),
      });
    }
  }

  return drafts;
}

function toSecurity(d: Draft, rnd: () => number, asOf: string): SecurityData {
  const fx = fxToEur(d.company.currency);
  // Convertimos primero y calculamos después: así el precio, la capitalización
  // y los estados financieros están en euros por construcción.
  const annuals = d.annuals.map((a) => convertAnnualToEur(a, fx));
  const latest = annuals[0]!;

  // Precio derivado del múltiplo objetivo: así el universo tiene una dispersión
  // de valoración coherente con el régimen de cada sector.
  const ev = Math.max(latest.ebit, 1) * d.targetEvEbit;
  const marketCapEur = Math.max(20e6, ev - latest.totalDebt + latest.cash);
  const price = marketCapEur / latest.sharesDiluted;

  const epsGrowth = (() => {
    const old = annuals[Math.min(5, annuals.length - 1)]!;
    if (old.eps <= 0 || latest.eps <= 0) return null;
    const hist = (latest.eps / old.eps) ** (1 / 5) - 1;
    // La estimación forward es el histórico moderado hacia la media, más ruido.
    return Math.max(-5, Math.min(45, (hist * 0.65 + 0.03) * 100 + (rnd() - 0.5) * 6));
  })();

  const positiveDivYears = (() => {
    let n = 0;
    for (const a of annuals) {
      if (a.dividendsPaid > 0) n++;
      else break;
    }
    // Las que llevan pagando todo el histórico probablemente vienen de antes.
    return n === annuals.length ? n + Math.floor(rnd() * 14) : n;
  })();

  return {
    company: d.company,
    quote: {
      price,
      // Todo el universo viaja en euros; guardamos la divisa original solo
      // como información en la ficha del activo.
      currency: "EUR",
      marketCap: marketCapEur,
      avgDailyValue: marketCapEur * (0.0006 + rnd() * 0.006),
      return6m: (rnd() - 0.45) * 0.4 + d.profile.fundamentalTrend * 0.12,
      return12m: (rnd() - 0.45) * 0.6 + d.profile.fundamentalTrend * 0.2,
      asOf,
    },
    annuals,
    epsGrowthEstimate: epsGrowth,
    epsRevision3m: (rnd() - 0.5) * 0.09 + d.profile.fundamentalTrend * 0.035,
    dividendStreakYears: positiveDivYears,
    fetchedAt: new Date().toISOString(),
  };
}

export class MockProvider implements MarketDataProvider {
  readonly id = "mock";
  readonly label = "Datos simulados";
  readonly isSimulated = true;

  private cache: SecurityData[] | null = null;

  constructor(private readonly seed = 20260825) {}

  private build(): SecurityData[] {
    if (this.cache) return this.cache;
    const drafts = generate(this.seed);
    const rnd = mulberry32(this.seed + 7);
    const asOf = `${LATEST_FISCAL_YEAR + 1}-08-25`;
    this.cache = drafts.map((d) => toSecurity(d, rnd, asOf));
    return this.cache;
  }

  async listUniverse(): Promise<Company[]> {
    return this.build().map((s) => s.company);
  }

  async getSecurities(tickers?: string[]): Promise<SecurityData[]> {
    const all = this.build();
    if (!tickers || tickers.length === 0) return all;
    const want = new Set(tickers.map((t) => t.toUpperCase()));
    return all.filter((s) => want.has(s.company.ticker.toUpperCase()));
  }

  /** Múltiplo mediano del sector, calculado sobre el propio universo generado. */
  private currentEvEbitBySector(): Map<string, number> {
    const bySector = new Map<string, number[]>();
    for (const s of this.build()) {
      const a = s.annuals[0];
      if (!a) continue;
      // En financieras usamos PER: su EV no es comparable con el del resto.
      const multiple = s.company.isFinancial
        ? a.netIncome > 0
          ? s.quote.marketCap / a.netIncome / 1.55
          : null
        : a.ebit > 0 && s.quote.marketCap + a.totalDebt - a.cash > 0
          ? (s.quote.marketCap + a.totalDebt - a.cash) / a.ebit
          : null;
      if (multiple === null) continue;
      const list = bySector.get(s.company.sector) ?? [];
      list.push(multiple);
      bySector.set(s.company.sector, list);
    }
    const out = new Map<string, number>();
    for (const [sector, values] of bySector) {
      const sorted = [...values].sort((a, b) => a - b);
      out.set(sector, sorted[Math.floor(sorted.length / 2)] ?? 10);
    }
    return out;
  }

  async getSectorHistory(): Promise<SectorHistory[]> {
    const rnd = mulberry32(this.seed + 99);
    // Anclamos la serie al múltiplo que de verdad tiene hoy el universo
    // generado. Si la historia y el presente salieran de generadores
    // independientes, el percentil actual caería siempre en un extremo y el
    // cuadrante de research no diría nada.
    const currentBySector = this.currentEvEbitBySector();
    return SECTOR_PROFILES.map((p) => {
      const currentEvEbit =
        currentBySector.get(p.sector) ??
        ((p.targetEvEbit[0] + p.targetEvEbit[1]) / 2) * p.valuationRegime;
      const meanEvEbit = currentEvEbit / p.valuationRegime;
      const points = [];
      // Paseo aleatorio con reversión a la media alrededor del múltiplo típico
      // del sector, más una deriva hacia el régimen actual. Sin la reversión la
      // serie sería monótona, el valor de hoy caería siempre en un extremo y
      // todos los sectores aparecerían en el borde del cuadrante.
      let level = meanEvEbit * (0.9 + rnd() * 0.25);
      for (let i = 9; i >= 0; i--) {
        const year = LATEST_FISCAL_YEAR - i;
        const progress = (9 - i) / 9;
        const target = meanEvEbit * (1 + (p.valuationRegime - 1) * progress ** 2.2);
        level += (target - level) * 0.45 + level * (rnd() - 0.5) * 0.26;
        level = Math.max(meanEvEbit * 0.45, level);
        points.push({ year, evEbit: level, pfcf: level * 1.35, pe: level * 1.55 });
      }
      return { sector: p.sector, points };
    });
  }
}
