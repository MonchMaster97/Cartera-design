/**
 * Estadística robusta. Usamos mediana y MAD en lugar de media y desviación
 * típica porque una sola empresa con PER 900 desplaza la media de todo su
 * sector y contamina la puntuación de las demás; la mediana ni se entera.
 */

export function median(xs: number[]): number | null {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[mid]! : (v[mid - 1]! + v[mid]!) / 2;
}

export function mean(xs: number[]): number | null {
  const v = xs.filter(Number.isFinite);
  if (v.length === 0) return null;
  return v.reduce((a, b) => a + b, 0) / v.length;
}

export function stdev(xs: number[]): number | null {
  const v = xs.filter(Number.isFinite);
  if (v.length < 2) return null;
  const m = mean(v)!;
  const variance = v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1);
  return Math.sqrt(variance);
}

/** Desviación absoluta mediana, escalada a sigmas por el factor 1.4826. */
export function mad(xs: number[]): number | null {
  const m = median(xs);
  if (m === null) return null;
  const devs = xs.filter(Number.isFinite).map((x) => Math.abs(x - m));
  const d = median(devs);
  if (d === null) return null;
  return d * 1.4826;
}

export function clip(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/**
 * z robusto. `direction` es +1 cuando más alto es mejor (ROIC) y -1 cuando
 * más bajo es mejor (PER, deuda), de modo que el z resultante siempre se lee
 * igual: positivo = mejor que la mediana de su sector.
 */
export function robustZ(
  x: number,
  center: number,
  scale: number,
  direction: 1 | -1,
  limit = 3,
): number {
  if (!Number.isFinite(x) || !Number.isFinite(center)) return 0;
  // Escala degenerada (todo el sector con el mismo valor): sin señal.
  if (!Number.isFinite(scale) || scale <= 1e-9) return 0;
  return clip((direction * (x - center)) / scale, -limit, limit);
}

/** Rango percentil 0–100. Los empates comparten el percentil medio. */
export function percentileRanks(values: number[]): number[] {
  const n = values.length;
  if (n === 0) return [];
  if (n === 1) return [100];
  const idx = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const out = new Array<number>(n).fill(0);
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && idx[j + 1]!.v === idx[i]!.v) j++;
    // Posición media del grupo de empatados, normalizada a 0–100.
    const rank = ((i + j) / 2 / (n - 1)) * 100;
    for (let k = i; k <= j; k++) out[idx[k]!.i] = rank;
    i = j + 1;
  }
  return out;
}

/** CAGR entre dos importes a lo largo de `years`. Null si el signo lo hace absurdo. */
export function cagr(first: number, last: number, years: number): number | null {
  if (years <= 0) return null;
  if (!Number.isFinite(first) || !Number.isFinite(last)) return null;
  // Con base negativa o cero la tasa compuesta no tiene interpretación económica.
  if (first <= 0 || last <= 0) return null;
  return (last / first) ** (1 / years) - 1;
}

/** Coeficiente de variación sobre el valor absoluto de la media. */
export function coefficientOfVariation(xs: number[]): number | null {
  const v = xs.filter(Number.isFinite);
  if (v.length < 3) return null;
  const m = mean(v)!;
  if (Math.abs(m) < 1e-9) return null;
  const s = stdev(v);
  if (s === null) return null;
  return s / Math.abs(m);
}

export function safeDiv(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a === null || a === undefined || b === null || b === undefined) return null;
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b) < 1e-9) return null;
  const r = a / b;
  return Number.isFinite(r) ? r : null;
}
