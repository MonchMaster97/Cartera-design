import { getProvider } from "@/data";
import type { SectorOpportunity } from "@/engine/sectorScore";
import { scoreSectors } from "@/engine/sectorScore";
import { scoreUniverse, type ScoreResult } from "@/engine/score";
import { PLAYBOOKS, getPlaybook } from "@/playbooks";
import type { Playbook, ScoreOptions, SecurityData } from "@/engine/types";

/**
 * Orquestación entre la capa de datos y el motor. Memoiza por proceso porque
 * puntuar el universo entero para los cinco asesores es caro y el resultado
 * solo cambia cuando cambian los datos o los parámetros.
 */

let universePromise: Promise<SecurityData[]> | null = null;
let sectorsPromise: Promise<SectorOpportunity[]> | null = null;
const scoreCache = new Map<string, ScoreResult>();

export function loadUniverse(): Promise<SecurityData[]> {
  universePromise ??= getProvider().getSecurities();
  return universePromise;
}

export function loadSectorOpportunities(): Promise<SectorOpportunity[]> {
  sectorsPromise ??= (async () => {
    const provider = getProvider();
    const [universe, history] = await Promise.all([
      loadUniverse(),
      provider.getSectorHistory(),
    ]);
    return scoreSectors(universe, history);
  })();
  return sectorsPromise;
}

export async function scoreFor(
  playbook: Playbook,
  options: Partial<ScoreOptions> = {},
): Promise<ScoreResult> {
  const key = `${playbook.id}:${JSON.stringify(options)}`;
  const hit = scoreCache.get(key);
  if (hit) return hit;
  const result = scoreUniverse(await loadUniverse(), playbook, options);
  scoreCache.set(key, result);
  return result;
}

/**
 * Cuántos asesores seleccionan cada valor entre sus mejores posiciones.
 *
 * Es el dato más revelador de la aplicación: que una acción aparezca arriba
 * para Graham y para Terry Smith a la vez, con doctrinas que se contradicen,
 * dice bastante más que un score alto en uno solo.
 */
let consensusPromise: Promise<Map<string, string[]>> | null = null;

export function loadConsensus(topN = 30): Promise<Map<string, string[]>> {
  consensusPromise ??= (async () => {
    const map = new Map<string, string[]>();
    for (const playbook of PLAYBOOKS) {
      const result = await scoreFor(playbook);
      for (const s of result.survivors.slice(0, topN)) {
        const ticker = s.security.company.ticker;
        map.set(ticker, [...(map.get(ticker) ?? []), playbook.id]);
      }
    }
    return map;
  })();
  return consensusPromise;
}

export async function consensusCounts(topN = 30): Promise<Map<string, number>> {
  const map = await loadConsensus(topN);
  return new Map([...map.entries()].map(([k, v]) => [k, v.length]));
}

export async function findSecurity(ticker: string) {
  const universe = await loadUniverse();
  const want = ticker.toUpperCase();
  return universe.find((s) => s.company.ticker.toUpperCase() === want) ?? null;
}

export { PLAYBOOKS, getPlaybook };
