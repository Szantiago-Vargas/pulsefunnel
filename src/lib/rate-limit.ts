export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimiter {
  check: (key: string, now?: number) => boolean;
  reset: (key?: string) => void;
}

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const hits = new Map<string, number[]>();

  return {
    check(key: string, now: number = Date.now()): boolean {
      const cutoff = now - options.windowMs;
      const recent = (hits.get(key) ?? []).filter((timestamp) => timestamp > cutoff);
      if (recent.length >= options.limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
    reset(key?: string): void {
      if (key) {
        hits.delete(key);
      } else {
        hits.clear();
      }
    },
  };
}

// In-memory limiting is a basic abuse guard for a single serverless instance;
// it intentionally avoids extra infrastructure for this scope.
export const eventRateLimiter = createRateLimiter({
  limit: 30,
  windowMs: 60_000,
});
