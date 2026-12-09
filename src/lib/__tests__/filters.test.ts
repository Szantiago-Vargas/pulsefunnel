import { describe, expect, it } from "vitest";
import {
  buildFilterSearchParams,
  hasActiveFilters,
  resolveDateRange,
  resolveSampleFilter,
} from "@/lib/filters";
import { dashboardFiltersSchema } from "@/lib/schemas";

const NOW = new Date("2026-07-15T12:00:00.000Z");

describe("dashboardFiltersSchema", () => {
  it("defaults to all history with no UTM filters", () => {
    const result = dashboardFiltersSchema.safeParse({});

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.preset).toBe("all");
      expect(result.data.sample).toBe("all");
      expect(result.data.utm_source).toBeUndefined();
    }
  });

  it("accepts sample/real/all and rejects unknown sample values", () => {
    expect(
      dashboardFiltersSchema.safeParse({ sample: "sample" }).success,
    ).toBe(true);
    expect(
      dashboardFiltersSchema.safeParse({ sample: "bogus" }).success,
    ).toBe(false);
  });

  it("normalizes UTM values and treats empty strings as unset", () => {
    const result = dashboardFiltersSchema.safeParse({
      preset: "7d",
      utm_source: "LinkedIn",
      utm_medium: "",
      utm_campaign: "Q4 Launch",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.utm_source).toBe("linkedin");
      expect(result.data.utm_medium).toBeUndefined();
      expect(result.data.utm_campaign).toBe("q4-launch");
    }
  });

  it("accepts the reserved (direct)/(none) placeholder pair", () => {
    const result = dashboardFiltersSchema.safeParse({
      utm_source: "(direct)",
      utm_medium: "(none)",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.utm_source).toBe("(direct)");
      expect(result.data.utm_medium).toBe("(none)");
    }
  });

  it("rejects an end date before the start date", () => {
    const result = dashboardFiltersSchema.safeParse({
      preset: "custom",
      from: "2026-07-10",
      to: "2026-07-01",
    });

    expect(result.success).toBe(false);
  });

  it("rejects malformed and impossible dates", () => {
    expect(
      dashboardFiltersSchema.safeParse({ from: "10/07/2026" }).success,
    ).toBe(false);
    expect(
      dashboardFiltersSchema.safeParse({ from: "2026-02-31" }).success,
    ).toBe(false);
  });

  it("rejects unknown presets", () => {
    expect(
      dashboardFiltersSchema.safeParse({ preset: "last-quarter" }).success,
    ).toBe(false);
  });
});

describe("resolveDateRange", () => {
  it("returns an open range for all history", () => {
    const range = resolveDateRange({ preset: "all", sample: "all" }, NOW);

    expect(range.from).toBeNull();
    expect(range.to).toBeNull();
  });

  it("returns the last 7 days for the 7d preset", () => {
    const range = resolveDateRange({ preset: "7d", sample: "all" }, NOW);

    expect(range.from?.toISOString()).toBe("2026-07-08T12:00:00.000Z");
    expect(range.to).toBeNull();
  });

  it("returns the last 30 days for the 30d preset", () => {
    const range = resolveDateRange({ preset: "30d", sample: "all" }, NOW);

    expect(range.from?.toISOString()).toBe("2026-06-15T12:00:00.000Z");
  });

  it("resolves custom bounds to inclusive day boundaries", () => {
    const range = resolveDateRange(
      { preset: "custom", sample: "all", from: "2026-07-01", to: "2026-07-02" },
      NOW,
    );

    expect(range.from?.toISOString()).toBe("2026-07-01T00:00:00.000Z");
    expect(range.to?.toISOString()).toBe("2026-07-02T23:59:59.999Z");
  });

  it("lets explicit dates win over a preset", () => {
    const range = resolveDateRange(
      { preset: "7d", sample: "all", from: "2026-01-01", to: undefined },
      NOW,
    );

    expect(range.from?.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(range.to).toBeNull();
  });
});

describe("resolveSampleFilter", () => {
  it("honors an explicit choice", () => {
    expect(resolveSampleFilter("all", true)).toBe("all");
    expect(resolveSampleFilter("real", true)).toBe("real");
    expect(resolveSampleFilter("sample", false)).toBe("sample");
  });

  it("defaults to sample data when sample campaigns exist", () => {
    expect(resolveSampleFilter(undefined, true)).toBe("sample");
    expect(resolveSampleFilter(undefined, false)).toBe("all");
  });
});

describe("filter helpers", () => {
  it("detects active filters", () => {
    expect(hasActiveFilters({ preset: "all", sample: "all" })).toBe(false);
    expect(hasActiveFilters({ preset: "all", sample: "sample" })).toBe(true);
    expect(hasActiveFilters({ preset: "7d", sample: "all" })).toBe(true);
    expect(
      hasActiveFilters({ preset: "all", sample: "all", utm_source: "google" }),
    ).toBe(true);
  });

  it("builds a query string with only active values", () => {
    const params = buildFilterSearchParams({
      preset: "custom",
      sample: "real",
      from: "2026-07-01",
      to: "2026-07-31",
      utm_source: "linkedin",
    });

    expect(params.toString()).toBe(
      "preset=custom&from=2026-07-01&to=2026-07-31&sample=real&utm_source=linkedin",
    );
    expect(buildFilterSearchParams({ preset: "all", sample: "all" }).toString()).toBe("");
  });
});
