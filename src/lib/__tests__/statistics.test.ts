import { describe, expect, it } from "vitest";
import {
  hasSufficientSample,
  MINIMUM_VISITS_PER_VARIANT,
  normalCdf,
  twoProportionZTest,
} from "@/lib/statistics";
import { buildDemoData } from "@/lib/demo-data";

describe("normalCdf", () => {
  it("returns 0.5 for zero", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
  });

  it("matches known probabilities for 1.96 standard deviations", () => {
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3);
  });
});

describe("hasSufficientSample", () => {
  it("requires at least 30 visits in both variants", () => {
    expect(hasSufficientSample(30, 30)).toBe(true);
    expect(hasSufficientSample(29, 300)).toBe(false);
    expect(hasSufficientSample(300, 29)).toBe(false);
    expect(hasSufficientSample(0, 0)).toBe(false);
  });
});

describe("twoProportionZTest", () => {
  it("computes rates, z-score, and two-tailed p-value for 10% vs 20%", () => {
    const result = twoProportionZTest({
      visitsA: 100,
      conversionsA: 10,
      visitsB: 100,
      conversionsB: 20,
    });

    expect(result.conversionRateA).toBeCloseTo(0.1, 10);
    expect(result.conversionRateB).toBeCloseTo(0.2, 10);
    expect(result.relativeUplift).toBeCloseTo(1, 10);
    expect(result.zScore).toBeCloseTo(1.98, 2);
    expect(result.pValue).toBeCloseTo(0.0477, 3);
    expect(result.isSignificant).toBe(true);
    expect(result.winner).toBe("B");
  });

  it("declares variant A the winner when A converts better", () => {
    const result = twoProportionZTest({
      visitsA: 200,
      conversionsA: 60,
      visitsB: 200,
      conversionsB: 30,
    });

    expect(result.zScore).toBeLessThan(0);
    expect(result.relativeUplift).toBeCloseTo(-0.5, 10);
    expect(result.isSignificant).toBe(true);
    expect(result.winner).toBe("A");
  });

  it("returns z 0 and p 1 for identical rates", () => {
    const result = twoProportionZTest({
      visitsA: 100,
      conversionsA: 15,
      visitsB: 80,
      conversionsB: 12,
    });

    expect(result.zScore).toBe(0);
    expect(result.pValue).toBeCloseTo(1, 10);
    expect(result.isSignificant).toBe(false);
    expect(result.winner).toBeNull();
  });

  it("does not declare significance below the minimum sample size", () => {
    const result = twoProportionZTest({
      visitsA: MINIMUM_VISITS_PER_VARIANT - 1,
      conversionsA: 2,
      visitsB: 500,
      conversionsB: 450,
    });

    expect(result.pValue).toBeLessThan(0.05);
    expect(result.isSignificant).toBe(false);
    expect(result.winner).toBeNull();
  });

  it("handles zero visits without NaN or division by zero", () => {
    const result = twoProportionZTest({
      visitsA: 0,
      conversionsA: 0,
      visitsB: 0,
      conversionsB: 0,
    });

    expect(result.conversionRateA).toBe(0);
    expect(result.conversionRateB).toBe(0);
    expect(result.relativeUplift).toBe(0);
    expect(result.zScore).toBe(0);
    expect(result.pValue).toBe(1);
    expect(result.isSignificant).toBe(false);
    expect(result.winner).toBeNull();
  });

  it("handles zero conversions in both variants", () => {
    const result = twoProportionZTest({
      visitsA: 100,
      conversionsA: 0,
      visitsB: 100,
      conversionsB: 0,
    });

    expect(result.zScore).toBe(0);
    expect(result.pValue).toBe(1);
    expect(result.winner).toBeNull();
  });

  it("handles 100% conversion in both variants without NaN", () => {
    const result = twoProportionZTest({
      visitsA: 100,
      conversionsA: 100,
      visitsB: 100,
      conversionsB: 100,
    });

    expect(Number.isNaN(result.zScore)).toBe(false);
    expect(result.zScore).toBe(0);
    expect(result.pValue).toBe(1);
    expect(result.winner).toBeNull();
  });

  it("handles 0% in A and 100% in B without NaN", () => {
    const result = twoProportionZTest({
      visitsA: 100,
      conversionsA: 0,
      visitsB: 100,
      conversionsB: 100,
    });

    expect(Number.isNaN(result.zScore)).toBe(false);
    expect(result.zScore).toBeGreaterThan(10);
    expect(result.pValue).toBeLessThan(0.001);
    expect(result.relativeUplift).toBe(0);
    expect(result.isSignificant).toBe(true);
    expect(result.winner).toBe("B");
  });

  it("never reports a winner when variant B is below the sample minimum", () => {
    const result = twoProportionZTest({
      visitsA: 500,
      conversionsA: 50,
      visitsB: MINIMUM_VISITS_PER_VARIANT - 1,
      conversionsB: 29,
    });

    expect(result.conversionRateB).toBe(1);
    expect(result.isSignificant).toBe(false);
    expect(result.winner).toBeNull();
    expect(Number.isFinite(result.zScore)).toBe(true);
    expect(Number.isFinite(result.pValue)).toBe(true);
    expect(Number.isFinite(result.relativeUplift)).toBe(true);
  });

  it("keeps every field finite for degenerate inputs", () => {
    const cases = [
      { visitsA: 0, conversionsA: 0, visitsB: 0, conversionsB: 0 },
      { visitsA: 100, conversionsA: 0, visitsB: 100, conversionsB: 0 },
      { visitsA: 100, conversionsA: 100, visitsB: 100, conversionsB: 100 },
      { visitsA: 0, conversionsA: 10, visitsB: 50, conversionsB: 50 },
      { visitsA: 30, conversionsA: 15, visitsB: 30, conversionsB: 15 },
    ];

    for (const input of cases) {
      const result = twoProportionZTest(input);
      expect(Number.isFinite(result.conversionRateA)).toBe(true);
      expect(Number.isFinite(result.conversionRateB)).toBe(true);
      expect(Number.isFinite(result.relativeUplift)).toBe(true);
      expect(Number.isFinite(result.zScore)).toBe(true);
      expect(Number.isFinite(result.pValue)).toBe(true);
      expect(result.pValue).toBeGreaterThanOrEqual(0);
      expect(result.pValue).toBeLessThanOrEqual(1);
    }
  });

  it("clamps conversions that exceed visits", () => {
    const result = twoProportionZTest({
      visitsA: 10,
      conversionsA: 999,
      visitsB: 10,
      conversionsB: 5,
    });

    expect(result.conversionRateA).toBe(1);
    expect(Number.isNaN(result.pValue)).toBe(false);
  });
});

describe("demo data statistical profile", () => {
  it("produces a significant lift for variant B in the main demo campaign", () => {
    const campaigns = buildDemoData(new Date("2026-07-01T12:00:00.000Z"));
    const mainCampaign = campaigns[0];
    if (!mainCampaign) {
      throw new Error("Demo campaign is missing.");
    }

    const visitorsA = mainCampaign.visitors.filter(
      (visitor) => visitor.variantKey === "A",
    );
    const visitorsB = mainCampaign.visitors.filter(
      (visitor) => visitor.variantKey === "B",
    );
    const result = twoProportionZTest({
      visitsA: visitorsA.length,
      conversionsA: visitorsA.filter((visitor) => visitor.hasLead).length,
      visitsB: visitorsB.length,
      conversionsB: visitorsB.filter((visitor) => visitor.hasLead).length,
    });

    expect(mainCampaign.visitors.length).toBe(240);
    expect(visitorsA.length).toBe(127);
    expect(visitorsB.length).toBe(113);
    expect(result.isSignificant).toBe(true);
    expect(result.winner).toBe("B");
    expect(result.conversionRateB).toBeGreaterThan(result.conversionRateA);
  });

  it("pairs (direct) with (none) and reserves organic for google", () => {
    const campaigns = buildDemoData(new Date("2026-07-01T12:00:00.000Z"));
    const visitors = campaigns.flatMap((campaign) => campaign.visitors);

    expect(
      visitors.some((visitor) => visitor.utmSource === "(direct)"),
    ).toBe(true);
    expect(
      visitors.every(
        (visitor) =>
          visitor.utmSource !== "(direct)" ||
          visitor.utmMedium === "(none)",
      ),
    ).toBe(true);
    expect(
      visitors.every(
        (visitor) =>
          visitor.utmMedium !== "organic" || visitor.utmSource === "google",
      ),
    ).toBe(true);
    expect(
      visitors.some(
        (visitor) =>
          visitor.utmSource === "google" && visitor.utmMedium === "organic",
      ),
    ).toBe(true);
  });
});
