/** `setTimeout` como promesa, cancelable con un `AbortSignal`. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(signal.reason);
  if (ms <= 0) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    function onAbort(): void {
      clearTimeout(timer);
      reject(signal!.reason);
    }

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Ventana deslizante: como mucho `limit` peticiones por `windowMs`. Las
 * llamadas se serializan, así que recorrer el universo reparte las peticiones
 * en el tiempo en lugar de dispararlas en ráfaga y comerse un 429.
 */
export class RateLimiter {
  readonly limit: number;
  readonly windowMs: number;

  private hits: number[] = [];
  private queue: Promise<unknown> = Promise.resolve();

  constructor(limit: number, windowMs = 60_000) {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new RangeError(`El límite debe ser un entero >= 1, se recibió ${limit}.`);
    }
    this.limit = limit;
    this.windowMs = windowMs;
  }

  acquire(signal?: AbortSignal): Promise<void> {
    const slot = this.queue.then(
      () => this.reserve(signal),
      () => this.reserve(signal),
    );
    // Una espera cancelada no debe romper la cola para las siguientes.
    this.queue = slot.catch(() => undefined);
    return slot;
  }

  /** Peticiones registradas en la ventana actual. Útil en tests. */
  get usedInWindow(): number {
    this.prune(Date.now());
    return this.hits.length;
  }

  private async reserve(signal?: AbortSignal): Promise<void> {
    for (;;) {
      const now = Date.now();
      this.prune(now);

      if (this.hits.length < this.limit) {
        this.hits.push(now);
        return;
      }

      const oldest = this.hits[0] as number;
      await sleep(oldest + this.windowMs - now, signal);
    }
  }

  private prune(now: number): void {
    const cutoff = now - this.windowMs;
    let drop = 0;
    while (drop < this.hits.length && (this.hits[drop] as number) <= cutoff) drop += 1;
    if (drop > 0) this.hits.splice(0, drop);
  }
}
