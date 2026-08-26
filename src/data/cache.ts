import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

/**
 * Caché en disco con TTL. Existe por dos razones: los proveedores gratuitos
 * tienen límites de llamadas muy estrechos, y los fundamentales solo cambian
 * cuatro veces al año — pedirlos en cada recarga de página es tirar cuota.
 */

export const TTL = {
  quote: 24 * 60 * 60 * 1000,
  fundamentals: 7 * 24 * 60 * 60 * 1000,
  sector: 24 * 60 * 60 * 1000,
} as const;

interface Entry<T> {
  storedAt: number;
  ttl: number;
  value: T;
}

function cacheDir(): string {
  return process.env.CARTERA_CACHE_DIR || ".cache";
}

function fileFor(key: string): string {
  const hash = createHash("sha1").update(key).digest("hex").slice(0, 16);
  return path.join(cacheDir(), `${hash}.json`);
}

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await readFile(fileFor(key), "utf8");
    const entry = JSON.parse(raw) as Entry<T>;
    if (Date.now() - entry.storedAt > entry.ttl) return null;
    return entry.value;
  } catch {
    // Ausente, ilegible o corrupta: para el llamante es lo mismo que un fallo de caché.
    return null;
  }
}

export async function writeCache<T>(key: string, value: T, ttl: number): Promise<void> {
  try {
    await mkdir(cacheDir(), { recursive: true });
    const entry: Entry<T> = { storedAt: Date.now(), ttl, value };
    await writeFile(fileFor(key), JSON.stringify(entry), "utf8");
  } catch {
    // Un fallo de escritura de caché nunca debe tumbar una petición.
  }
}

export async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = await readCache<T>(key);
  if (hit !== null) return hit;
  const value = await load();
  await writeCache(key, value, ttl);
  return value;
}
