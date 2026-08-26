import type { SectorHistory } from "@/data/provider";
import { computeMetrics } from "./metrics";
import { clip, median, percentileRanks } from "./stats";
import { DEFAULT_SCORE_OPTIONS, type SecurityData } from "./types";

/**
 * Score de oportunidad sectorial.
 *
 * La pregunta útil no es «¿está barata esta industria?» sino «¿está barata
 * respecto a lo que ella misma ha cotizado históricamente?». Un sector puede
 * cotizar a PER 12 y estar caro, y otro a PER 30 y estar barato: depende de su
 * propio pasado, no del múltiplo del vecino.
 *
 * Y hay una trampa que hunde a los inversores de valor impacientes: barato y
 * mejorando no son lo mismo. Un sector puede estar en su percentil 5 de
 * valoración porque el mercado descuenta correctamente una década de declive.
 * Por eso cruzamos valoración con dirección de los fundamentales.
 */

export interface SectorComponent {
  key: "vHist" | "vRel" | "fundamentals" | "momentum" | "narrative";
  label: string;
  /** 0–100, siempre orientado a que más alto = mejor oportunidad. */
  score: number | null;
  weight: number;
  detail: string;
}

export interface SectorOpportunity {
  sector: string;
  companies: number;
  currentEvEbit: number | null;
  /** Qué múltiplo se está usando: «EV/EBIT» en general, «PER» en financieras. */
  multipleLabel: string;
  historicalMedianEvEbit: number | null;
  /** Múltiplo actual dividido por su mediana de diez años. >1 = caro contra sí mismo. */
  vsOwnHistory: number | null;
  currentPfcf: number | null;
  components: SectorComponent[];
  /** 0–100. Solo se calcula sobre los componentes con dato; los demás no diluyen. */
  sos: number;
  /** Barato pero deteriorándose: la definición operativa de trampa de valor. */
  valueTrap: boolean;
  /** Puntuaciones absolutas: x = baratura contra su propia historia, y = fundamentales. */
  x: number;
  y: number;
  /**
   * Posición en el cuadrante, como rango entre los once sectores.
   *
   * Las puntuaciones absolutas saturan: el percentil de un múltiplo dentro de
   * una serie de diez años se va a 0 o a 100 en cuanto el valor de hoy queda
   * fuera del rango histórico, y media docena de sectores acaban amontonados en
   * el mismo punto del gráfico. El orden se conserva intacto; solo cambia el
   * espaciado, y los números absolutos siguen en la tabla.
   */
  plotX: number;
  plotY: number;
  medianEpsRevision: number | null;
  medianMarginDelta: number | null;
  medianReturn12m: number | null;
  aggregateMarketCap: number;
}

const WEIGHTS = {
  vHist: 0.35,
  vRel: 0.2,
  fundamentals: 0.25,
  momentum: 0.1,
  narrative: 0.1,
} as const;

interface RobustStats {
  center: number;
  scale: number;
}

/** Centro y escala de una señal a lo largo de los sectores, resistentes a un extremo. */
function robustStats(xs: (number | null)[]): RobustStats | null {
  const v = xs.filter((x): x is number => x !== null && Number.isFinite(x));
  if (v.length < 4) return null;
  const center = median(v)!;
  const deviations = v.map((x) => Math.abs(x - center));
  const scale = (median(deviations) ?? 0) * 1.4826;
  return { center, scale };
}

function zAcross(value: number | null, stats: RobustStats | null): number | null {
  if (value === null || stats === null) return null;
  if (stats.scale <= 1e-12) return 0;
  return clip((value - stats.center) / stats.scale, -2.5, 2.5);
}


/**
 * Posición del valor actual dentro de su propia serie histórica, en percentil,
 * interpolando entre los dos puntos que lo rodean. Con solo diez observaciones
 * anuales, contar cuántas quedan por debajo cuantiza el eje en saltos de diez
 * y amontona los sectores contra los bordes del cuadrante.
 */
function percentileWithin(series: number[], current: number): number | null {
  const v = series.filter(Number.isFinite).sort((a, b) => a - b);
  const n = v.length;
  if (n < 4) return null;
  if (current <= v[0]!) {
    // Fuera de rango por abajo: escalamos con la distancia, sin llegar nunca a 0.
    const span = Math.max(v[n - 1]! - v[0]!, 1e-9);
    return Math.max(0, 5 - ((v[0]! - current) / span) * 20);
  }
  if (current >= v[n - 1]!) {
    const span = Math.max(v[n - 1]! - v[0]!, 1e-9);
    return Math.min(100, 95 + ((current - v[n - 1]!) / span) * 20);
  }
  let i = 0;
  while (i + 1 < n && v[i + 1]! <= current) i++;
  const lo = v[i]!;
  const hi = v[i + 1]!;
  const frac = hi > lo ? (current - lo) / (hi - lo) : 0;
  return ((i + frac) / (n - 1)) * 100;
}

/** Convierte un ratio «actual / referencia» en un 0–100 donde barato puntúa alto. */
function ratioToScore(ratio: number, sensitivity = 1.6): number {
  return clip(50 - (ratio - 1) * 50 * sensitivity, 0, 100);
}

export function scoreSectors(
  universe: SecurityData[],
  history: SectorHistory[],
): SectorOpportunity[] {
  const historyBySector = new Map(history.map((h) => [h.sector, h]));

  const bySector = new Map<string, SecurityData[]>();
  for (const s of universe) {
    const list = bySector.get(s.company.sector) ?? [];
    list.push(s);
    bySector.set(s.company.sector, list);
  }

  // Agregados actuales por sector. Medianas, no medias: cuatro megacaps no
  // deben decidir la valoración de todo un sector.
  const current = new Map<
    string,
    {
      evEbit: number | null;
      pe: number | null;
      pfcf: number | null;
      epsRevision: number | null;
      marginDelta: number | null;
      return12m: number | null;
      marketCap: number;
      count: number;
    }
  >();

  for (const [sector, members] of bySector) {
    const metrics = members.map((m) => computeMetrics(m, DEFAULT_SCORE_OPTIONS));
    const marginDeltas = members
      .map((m) => {
        const now = m.annuals[0];
        const past = m.annuals[3];
        if (!now || !past || now.revenue <= 0 || past.revenue <= 0) return null;
        return now.ebit / now.revenue - past.ebit / past.revenue;
      })
      .filter((x): x is number => x !== null);

    current.set(sector, {
      evEbit: median(metrics.map((m) => m.evEbit).filter((x): x is number => x !== null && x > 0)),
      pe: median(metrics.map((m) => m.pe).filter((x): x is number => x !== null && x > 0)),
      pfcf: median(metrics.map((m) => m.pfcf).filter((x): x is number => x !== null && x > 0)),
      epsRevision: median(
        members.map((m) => m.epsRevision3m).filter((x): x is number => x !== null),
      ),
      marginDelta: median(marginDeltas),
      return12m: median(members.map((m) => m.quote.return12m).filter((x): x is number => x !== null)),
      marketCap: members.reduce((s, m) => s + m.quote.marketCap, 0),
      count: members.length,
    });
  }

  // Referencias de mercado, para la valoración relativa y el momentum relativo.
  const marketEvEbit = median(
    [...current.values()].map((c) => c.evEbit ?? c.pe).filter((x): x is number => x !== null),
  );
  const marketReturn = median(
    [...current.values()].map((c) => c.return12m).filter((x): x is number => x !== null),
  );
  const marketHistoryByYear = new Map<number, number[]>();
  for (const h of history) {
    for (const p of h.points) {
      const list = marketHistoryByYear.get(p.year) ?? [];
      list.push(p.evEbit);
      marketHistoryByYear.set(p.year, list);
    }
  }

  // Centro y escala de cada señal a lo largo de los sectores. Robustos, por la
  // misma razón que en el motor de acciones: un sector extremo no debe fijar la
  // escala de los otros diez.
  const values = [...current.values()];
  const marginStats = robustStats(values.map((c) => c.marginDelta));
  const revisionStats = robustStats(values.map((c) => c.epsRevision));
  const excessReturnStats = robustStats(
    values.map((c) => (c.return12m !== null && marketReturn !== null ? c.return12m - marketReturn : null)),
  );

  const out: SectorOpportunity[] = [];

  for (const [sector, agg] of current) {
    const hist = historyBySector.get(sector);
    // En financieras el EV no es interpretable: comparamos PER contra PER.
    const usesPe = agg.evEbit === null && agg.pe !== null;
    const currentMultiple = usesPe ? agg.pe : agg.evEbit;
    const multipleLabel = usesPe ? "PER" : "EV/EBIT";
    const histEvEbit = (hist?.points ?? []).map((p) => (usesPe ? p.pe : p.evEbit));
    const historicalMedian = median(histEvEbit);

    // ── V_hist: caro o barato contra su propia historia ──────────────────────
    let vHistScore: number | null = null;
    let vHistDetail = "Sin serie histórica del sector";
    if (currentMultiple !== null && histEvEbit.length >= 4) {
      const pct = percentileWithin(histEvEbit, currentMultiple);
      if (pct !== null) {
        // Invertimos: estar en el percentil bajo de la propia historia es barato.
        vHistScore = 100 - pct;
        vHistDetail = `${multipleLabel} ${currentMultiple.toFixed(1)}× está en el percentil ${pct.toFixed(0)} de sus últimos ${histEvEbit.length} años`;
      }
    }

    // ── V_rel: caro o barato contra el mercado, corregido por su relación habitual ──
    let vRelScore: number | null = null;
    let vRelDetail = "Sin referencia de mercado";
    if (currentMultiple !== null && marketEvEbit !== null && hist) {
      const relativeNow = currentMultiple / marketEvEbit;
      const historicalRelatives = hist.points
        .map((p) => {
          const marketThatYear = median(marketHistoryByYear.get(p.year) ?? []);
          const value = usesPe ? p.pe : p.evEbit;
          return marketThatYear && marketThatYear > 0 ? value / marketThatYear : null;
        })
        .filter((x): x is number => x !== null);
      const relativeMean = median(historicalRelatives);
      if (relativeMean !== null && relativeMean > 0) {
        const ratio = relativeNow / relativeMean;
        vRelScore = ratioToScore(ratio);
        vRelDetail = `Cotiza a ${(relativeNow * 100).toFixed(0)} % del múltiplo del mercado, frente al ${(relativeMean * 100).toFixed(0)} % que le es habitual`;
      }
    }

    // ── F: dirección de los fundamentales ───────────────────────────────────
    // Puntuamos por posición relativa entre los sectores, no contra una escala
    // absoluta inventada: con once observaciones, cualquier multiplicador fijo
    // amontona a todos alrededor del 50 y el eje deja de decir nada.
    const fundamentalParts: number[] = [];
    const revZ = zAcross(agg.epsRevision, revisionStats);
    const marginZ = zAcross(agg.marginDelta, marginStats);
    if (revZ !== null) fundamentalParts.push(revZ);
    if (marginZ !== null) fundamentalParts.push(marginZ);
    const fundamentalsScore =
      fundamentalParts.length > 0
        ? clip(50 + (fundamentalParts.reduce((a, b) => a + b, 0) / fundamentalParts.length) * 20, 0, 100)
        : null;
    const fundamentalsDetail =
      agg.marginDelta !== null
        ? `Margen operativo ${agg.marginDelta >= 0 ? "+" : ""}${(agg.marginDelta * 100).toFixed(1)} pp en tres años` +
          (agg.epsRevision !== null
            ? ` · revisiones de BPA ${agg.epsRevision >= 0 ? "+" : ""}${(agg.epsRevision * 100).toFixed(1)} %`
            : "")
        : "Sin datos de tendencia";

    // ── M: fuerza relativa, el antídoto contra la trampa de valor ───────────
    let momentumScore: number | null = null;
    let momentumDetail = "Sin datos de rentabilidad a 12 meses";
    if (agg.return12m !== null && marketReturn !== null) {
      const excess = agg.return12m - marketReturn;
      const z = zAcross(excess, excessReturnStats);
      momentumScore = clip(50 + (z ?? 0) * 20, 0, 100);
      momentumDetail = `${excess >= 0 ? "+" : ""}${(excess * 100).toFixed(1)} % frente al mercado a 12 meses`;
    }

    const components: SectorComponent[] = [
      { key: "vHist", label: "Valoración vs su historia", score: vHistScore, weight: WEIGHTS.vHist, detail: vHistDetail },
      { key: "vRel", label: "Valoración vs mercado", score: vRelScore, weight: WEIGHTS.vRel, detail: vRelDetail },
      { key: "fundamentals", label: "Dirección de fundamentales", score: fundamentalsScore, weight: WEIGHTS.fundamentals, detail: fundamentalsDetail },
      { key: "momentum", label: "Fuerza relativa", score: momentumScore, weight: WEIGHTS.momentum, detail: momentumDetail },
      {
        key: "narrative",
        label: "Narrativa y catalizadores",
        score: null,
        weight: WEIGHTS.narrative,
        detail: "Capa cualitativa pendiente de fuente de noticias. No inventamos una puntuación: el peso se reparte entre los demás componentes.",
      },
    ];

    // Renormalizamos sobre los componentes con dato. Un componente sin fuente
    // no debe arrastrar el score hacia 50; debe desaparecer del cálculo.
    const available = components.filter((c) => c.score !== null);
    const totalWeight = available.reduce((s, c) => s + c.weight, 0);
    const sos =
      totalWeight > 0
        ? available.reduce((s, c) => s + (c.score! * c.weight) / totalWeight, 0)
        : 0;

    const x = vHistScore ?? 50;
    const y = fundamentalsScore ?? 50;

    out.push({
      sector,
      companies: agg.count,
      currentEvEbit: currentMultiple,
      multipleLabel,
      historicalMedianEvEbit: historicalMedian,
      vsOwnHistory:
        currentMultiple !== null && historicalMedian !== null && historicalMedian > 0
          ? currentMultiple / historicalMedian
          : null,
      currentPfcf: agg.pfcf,
      components,
      sos,
      // Barato contra su historia Y con los fundamentales realmente cayendo:
      // estar por debajo de la mediana del resto no basta para llamarlo trampa.
      valueTrap: x > 65 && y < 40 && (agg.marginDelta ?? 0) < 0,
      x,
      y,
      plotX: 0,
      plotY: 0,
      medianEpsRevision: agg.epsRevision,
      medianMarginDelta: agg.marginDelta,
      medianReturn12m: agg.return12m,
      aggregateMarketCap: agg.marketCap,
    });
  }

  const xRanks = percentileRanks(out.map((o) => o.x));
  const yRanks = percentileRanks(out.map((o) => o.y));
  out.forEach((o, i) => {
    o.plotX = xRanks[i] ?? 50;
    o.plotY = yRanks[i] ?? 50;
  });

  return out.sort((a, b) => b.sos - a.sos);
}
