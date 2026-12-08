import { describe, expect, it } from "vitest";
import {
  PAGE_VIEW_WINDOW_MS,
  resolveLeadOutcome,
  shouldRecordPageView,
} from "@/lib/dedup";
import { createRateLimiter } from "@/lib/rate-limit";

describe("shouldRecordPageView", () => {
  const now = new Date("2026-07-01T12:00:00.000Z");

  it("records the first-ever page view", () => {
    expect(shouldRecordPageView(null, now)).toBe(true);
    expect(shouldRecordPageView(undefined, now)).toBe(true);
  });

  it("skips a page view inside the 30-minute window", () => {
    const last = new Date(now.getTime() - 29 * 60 * 1000);
    expect(shouldRecordPageView(last, now)).toBe(false);
  });

  it("records a page view exactly at the window boundary", () => {
    const last = new Date(now.getTime() - PAGE_VIEW_WINDOW_MS);
    expect(shouldRecordPageView(last, now)).toBe(true);
  });

  it("records a page view after the window has elapsed", () => {
    const last = new Date(now.getTime() - 31 * 60 * 1000);
    expect(shouldRecordPageView(last, now)).toBe(true);
  });

  it("does not record when the previous timestamp is in the future", () => {
    const last = new Date(now.getTime() + 60 * 1000);
    expect(shouldRecordPageView(last, now)).toBe(false);
  });
});

describe("resolveLeadOutcome", () => {
  it("marks a newly inserted lead as created", () => {
    expect(resolveLeadOutcome(1)).toBe("created");
  });

  it("marks a zero-row insert as a duplicate", () => {
    expect(resolveLeadOutcome(0)).toBe("duplicate");
  });
});

describe("createRateLimiter", () => {
  it("allows requests up to the configured limit", () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000 });
    expect(limiter.check("visitor-1", 1_000)).toBe(true);
    expect(limiter.check("visitor-1", 2_000)).toBe(true);
    expect(limiter.check("visitor-1", 3_000)).toBe(true);
    expect(limiter.check("visitor-1", 4_000)).toBe(false);
  });

  it("tracks different keys independently", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    expect(limiter.check("visitor-1", 1_000)).toBe(true);
    expect(limiter.check("visitor-2", 1_000)).toBe(true);
    expect(limiter.check("visitor-1", 2_000)).toBe(false);
  });

  it("allows requests again after the window expires", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    expect(limiter.check("visitor-1", 1_000)).toBe(true);
    expect(limiter.check("visitor-1", 62_000)).toBe(true);
  });
});
