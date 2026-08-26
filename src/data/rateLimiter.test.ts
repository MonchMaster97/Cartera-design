import { afterEach, describe, expect, it, vi } from "vitest";
import { RateLimiter } from "./rateLimiter";

afterEach(() => {
  vi.useRealTimers();
});

describe("RateLimiter", () => {
  it("deja pasar hasta el límite sin esperar", async () => {
    const limiter = new RateLimiter(3, 60_000);

    await limiter.acquire();
    await limiter.acquire();
    await limiter.acquire();

    expect(limiter.usedInWindow).toBe(3);
  });

  it("hace esperar con la ventana llena hasta que expira", async () => {
    vi.useFakeTimers();
    const limiter = new RateLimiter(2, 1_000);

    await limiter.acquire();
    await limiter.acquire();

    const settled = vi.fn();
    void limiter.acquire().then(settled);

    await vi.advanceTimersByTimeAsync(999);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2);
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it("permite cancelar la espera con un AbortSignal", async () => {
    const limiter = new RateLimiter(1, 60_000);
    await limiter.acquire();

    const controller = new AbortController();
    const pending = limiter.acquire(controller.signal);
    controller.abort(new Error("cancelado"));

    await expect(pending).rejects.toThrow("cancelado");
  });

  it("sigue funcionando después de una espera cancelada", async () => {
    vi.useFakeTimers();
    const limiter = new RateLimiter(1, 1_000);
    await limiter.acquire();

    const controller = new AbortController();
    const cancelled = limiter.acquire(controller.signal);
    controller.abort(new Error("cancelado"));
    await expect(cancelled).rejects.toThrow("cancelado");

    const next = vi.fn();
    void limiter.acquire().then(next);
    await vi.advanceTimersByTimeAsync(1_001);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it("rechaza límites inválidos", () => {
    expect(() => new RateLimiter(0)).toThrow(RangeError);
    expect(() => new RateLimiter(1.5)).toThrow(RangeError);
  });
});
