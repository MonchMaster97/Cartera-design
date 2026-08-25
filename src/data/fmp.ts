import type { AnnualFinancials, Company, SecurityData } from "@/engine/types";
import { convertAnnualToEur, fxToEur } from "./currency";
import {
  ProviderError,
  type MarketDataProvider,
  type SectorHistory,
  type SectorHistoryPoint,
} from "./provider";
import { TTL, cached } from "./cache";

/**
 * Adaptador de Financial Modeling Prep.
 *
 * AVISO: este adaptador no ha podido ejecutarse contra la API real, porque el
 * entorno donde se escribió no tiene salida a internet. La forma de las
 * respuestas está tomada de la documentación pública de FMP; la primera vez
 * que lo ejecutes con una clave conviene revisar que los nombres de campo
 * coinciden. El motor y la interfaz son independientes de esto: si algo baila,
 * se arregla en este fichero y en ningún otro.
 */

const BASE = "https://financialmodelingprep.com/api";

const EXCHANGES = ["NASDAQ", "NYSE", "XETRA", "PAR", "AMS", "MCE", "MIL", "LSE", "STO", "SIX"];

const FINANCIAL_SECTORS = new Set(["Financial Services", "Financiero"]);
const UTILITY_SECTORS = new Set(["Utilities", "Servicios públicos"]);
const REIT_SECTORS = new Set(["Real Estate", "Inmobiliario"]);

/** FMP devuelve los sectores en inglés; los pasamos a nuestra taxonomía. */
const SECTOR_MAP: Record<string, string> = {
  Technology: "Tecnología",
  "Communication Services": "Servicios de comunicación",
  "Consumer Cyclical": "Consumo discrecional",
  "Consumer Defensive": "Consumo básico",
  Healthcare: "Salud",
  "Financial Services": "Financiero",
  Industrials: "Industrial",
  "Basic Materials": "Materiales",
  Energy: "Energía",
  Utilities: "Servicios públicos",
  "Real Estate": "Inmobiliario",
};

type Json = Record<string, unknown>;

function num(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? n : 0;
}

export class FmpProvider implements MarketDataProvider {
  readonly id = "fmp";
  readonly label = "Financial Modeling Prep";
  readonly isSimulated = false;

  constructor(
    private readonly apiKey: string,
    private readonly minMarketCap = 300e6,
    private readonly limit = 400,
  ) {
    if (!apiKey) {
      throw new ProviderError(
        "Falta la clave de Financial Modeling Prep.",
        "fmp",
        "Añade FMP_API_KEY a tu .env.local, o usa CARTERA_PROVIDER=mock para trabajar sin red.",
      );
    }
  }

  private async get<T>(pathAndQuery: string, ttl: number): Promise<T> {
    const sep = pathAndQuery.includes("?") ? "&" : "?";
    const url = `${BASE}${pathAndQuery}${sep}apikey=${this.apiKey}`;
    // La clave no entra en la llave de caché: no queremos secretos en disco.
    return cached<T>(`fmp:${pathAndQuery}`, ttl, async () => {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (!res.ok) {
        throw new ProviderError(
          `FMP respondió ${res.status} en ${pathAndQuery.split("?")[0]}`,
          "fmp",
          res.status === 401 || res.status === 403
            ? "La clave no es válida o el endpoint no está en tu plan."
            : res.status === 429
              ? "Has agotado el límite de llamadas del plan. La caché en disco reduce la frecuencia."
              : undefined,
        );
      }
      return (await res.json()) as T;
    });
  }

  async listUniverse(): Promise<Company[]> {
    const rows = await this.get<Json[]>(
      `/v3/stock-screener?marketCapMoreThan=${Math.round(this.minMarketCap)}` +
        `&exchange=${EXCHANGES.join(",")}&isActivelyTrading=true&limit=${this.limit}`,
      TTL.sector,
    );
    return rows.map((r) => this.toCompany(r));
  }

  private toCompany(r: Json): Company {
    const rawSector = String(r.sector ?? "");
    const sector = SECTOR_MAP[rawSector] ?? rawSector ?? "Sin clasificar";
    const industry = String(r.industry ?? "");
    return {
      ticker: String(r.symbol ?? ""),
      name: String(r.companyName ?? r.symbol ?? ""),
      exchange: String(r.exchangeShortName ?? r.exchange ?? ""),
      country: String(r.country ?? ""),
      currency: String(r.currency ?? "USD"),
      sector,
      industry,
      isFinancial: FINANCIAL_SECTORS.has(rawSector) || FINANCIAL_SECTORS.has(sector),
      isUtility: UTILITY_SECTORS.has(rawSector) || UTILITY_SECTORS.has(sector),
      isReit: REIT_SECTORS.has(rawSector) || /REIT/i.test(industry),
      firstFiscalYear: 0,
    };
  }

  async getSecurities(tickers?: string[]): Promise<SecurityData[]> {
    const symbols = tickers?.length
      ? tickers
      : (await this.listUniverse()).map((c) => c.ticker).slice(0, this.limit);

    const out: SecurityData[] = [];
    // En serie y a trozos: los planes gratuitos cortan en cuanto ven ráfagas.
    for (const symbol of symbols) {
      try {
        out.push(await this.getSecurity(symbol));
      } catch (err) {
        if (err instanceof ProviderError && /429/.test(err.message)) throw err;
        // Un valor sin datos completos no debe tumbar el universo entero.
      }
    }
    return out;
  }

  private async getSecurity(symbol: string): Promise<SecurityData> {
    const [profileRows, quoteRows, income, balance, cashflow] = await Promise.all([
      this.get<Json[]>(`/v3/profile/${symbol}`, TTL.fundamentals),
      this.get<Json[]>(`/v3/quote/${symbol}`, TTL.quote),
      this.get<Json[]>(`/v3/income-statement/${symbol}?period=annual&limit=12`, TTL.fundamentals),
      this.get<Json[]>(`/v3/balance-sheet-statement/${symbol}?period=annual&limit=12`, TTL.fundamentals),
      this.get<Json[]>(`/v3/cash-flow-statement/${symbol}?period=annual&limit=12`, TTL.fundamentals),
    ]);

    const profile = profileRows[0];
    const quote = quoteRows[0];
    if (!profile || !quote) {
      throw new ProviderError(`Sin perfil o cotización para ${symbol}`, "fmp");
    }

    const company = this.toCompany(profile);
    const balanceByYear = new Map(balance.map((b) => [String(b.calendarYear), b]));
    const cashByYear = new Map(cashflow.map((c) => [String(c.calendarYear), c]));

    const currency = company.currency || "USD";
    const fx = fxToEur(currency);

    // FMP puede reportar los estados financieros en una divisa distinta a la
    // de cotización. Usamos la del perfil para ambos y lo anotamos: si tu
    // universo mezcla divisas, conviene verificarlo antes de fiarte del MoS.
    const annuals: AnnualFinancials[] = income
      .map((inc) => {
        const year = String(inc.calendarYear);
        const bal = balanceByYear.get(year);
        const cf = cashByYear.get(year);
        if (!bal || !cf) return null;
        return convertAnnualToEur(this.toAnnual(inc, bal, cf), fx);
      })
      .filter((a): a is AnnualFinancials => a !== null)
      .sort((a, b) => b.year - a.year);

    if (annuals.length > 0) {
      company.firstFiscalYear = annuals[annuals.length - 1]!.year;
    }

    const marketCapLocal = num(quote.marketCap);

    return {
      company,
      quote: {
        price: num(quote.price) * fx,
        currency: "EUR",
        marketCap: marketCapLocal * fx,
        // FMP da volumen en títulos; lo pasamos a importe, que es lo que limita una orden.
        avgDailyValue: num(quote.avgVolume) * num(quote.price) * fx,
        return6m: null,
        return12m: (() => {
          const change = num(quote.yearHigh) > 0 ? num(quote.changesPercentage) : 0;
          return change !== 0 ? change / 100 : null;
        })(),
        asOf: new Date(num(quote.timestamp) * 1000 || Date.now()).toISOString().slice(0, 10),
      },
      annuals,
      epsGrowthEstimate: await this.growthEstimate(symbol, annuals),
      epsRevision3m: null,
      dividendStreakYears: annuals.filter((a) => a.dividendsPaid > 0).length,
      fetchedAt: new Date().toISOString(),
    };
  }

  private toAnnual(inc: Json, bal: Json, cf: Json): AnnualFinancials {
    const capex = Math.abs(num(cf.capitalExpenditure));
    const dividendsPaid = Math.abs(num(cf.dividendsPaid));
    return {
      year: Number(inc.calendarYear),
      revenue: num(inc.revenue),
      grossProfit: num(inc.grossProfit),
      ebit: num(inc.operatingIncome),
      ebitda: num(inc.ebitda),
      pretaxIncome: num(inc.incomeBeforeTax),
      incomeTaxExpense: num(inc.incomeTaxExpense),
      netIncome: num(inc.netIncome),
      eps: num(inc.epsdiluted) || num(inc.eps),
      depreciationAmortization: num(inc.depreciationAndAmortization) || num(cf.depreciationAndAmortization),
      capex,
      operatingCashFlow: num(cf.operatingCashFlow),
      freeCashFlow: num(cf.freeCashFlow) || num(cf.operatingCashFlow) - capex,
      totalAssets: num(bal.totalAssets),
      totalLiabilities: num(bal.totalLiabilities),
      totalEquity: num(bal.totalStockholdersEquity),
      retainedEarnings: num(bal.retainedEarnings),
      totalDebt: num(bal.totalDebt),
      longTermDebt: num(bal.longTermDebt),
      cash: num(bal.cashAndCashEquivalents) + num(bal.shortTermInvestments),
      currentAssets: num(bal.totalCurrentAssets),
      currentLiabilities: num(bal.totalCurrentLiabilities),
      inventory: num(bal.inventory),
      interestExpense: num(inc.interestExpense),
      sharesDiluted: num(inc.weightedAverageShsOutDil) || num(inc.weightedAverageShsOut),
      dividendsPaid,
    };
  }

  /** Crecimiento de BPA para el PEG. Si no hay estimaciones de analistas, usamos el histórico. */
  private async growthEstimate(symbol: string, annuals: AnnualFinancials[]): Promise<number | null> {
    try {
      const rows = await this.get<Json[]>(`/v3/analyst-estimates/${symbol}?limit=2`, TTL.fundamentals);
      const next = rows[0];
      const current = annuals[0];
      if (next && current && current.eps > 0) {
        const estimated = num(next.estimatedEpsAvg);
        if (estimated > 0) return ((estimated / current.eps - 1) * 100) / 1;
      }
    } catch {
      // Endpoint fuera del plan gratuito: caemos al histórico sin ruido.
    }
    const old = annuals[Math.min(5, annuals.length - 1)];
    const cur = annuals[0];
    if (!old || !cur || old.eps <= 0 || cur.eps <= 0) return null;
    return ((cur.eps / old.eps) ** (1 / 5) - 1) * 100;
  }

  async getSectorHistory(): Promise<SectorHistory[]> {
    const years = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 9 + i);
    const bySector = new Map<string, SectorHistoryPoint[]>();

    for (const year of years) {
      try {
        const rows = await this.get<Json[]>(
          `/v4/sector_price_earning_ratio?date=${year}-12-31&exchange=NYSE`,
          TTL.fundamentals,
        );
        for (const r of rows) {
          const sector = SECTOR_MAP[String(r.sector ?? "")] ?? String(r.sector ?? "");
          const pe = num(r.pe);
          if (!sector || pe <= 0) continue;
          const list = bySector.get(sector) ?? [];
          // FMP publica PER sectorial, no EV/EBIT. Aproximamos con factores
          // constantes: sirve para el percentil histórico, que es relativo.
          list.push({ year, evEbit: pe * 0.78, pfcf: pe * 1.05, pe });
          bySector.set(sector, list);
        }
      } catch {
        // Un año sin dato no invalida la serie.
      }
    }

    return [...bySector.entries()].map(([sector, points]) => ({
      sector,
      points: points.sort((a, b) => a.year - b.year),
    }));
  }
}
