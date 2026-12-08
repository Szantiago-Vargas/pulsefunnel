export interface VariantPerformance {
  visits: number;
  conversions: number;
}

export interface TwoProportionZTestInput {
  visitsA: number;
  conversionsA: number;
  visitsB: number;
  conversionsB: number;
}

export interface TwoProportionZTestResult {
  conversionRateA: number;
  conversionRateB: number;
  relativeUplift: number;
  zScore: number;
  pValue: number;
  isSignificant: boolean;
  winner: "A" | "B" | null;
}

export const SIGNIFICANCE_LEVEL = 0.05;
export const MINIMUM_VISITS_PER_VARIANT = 30;

export function hasSufficientSample(visitsA: number, visitsB: number): boolean {
  return (
    sanitizeCount(visitsA) >= MINIMUM_VISITS_PER_VARIANT &&
    sanitizeCount(visitsB) >= MINIMUM_VISITS_PER_VARIANT
  );
}

function sanitizeCount(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

function clampConversions(conversions: number, visits: number): number {
  return Math.min(sanitizeCount(conversions), visits);
}

export function normalCdf(value: number): number {
  if (value === 0) {
    return 0.5;
  }
  // Abramowitz and Stegun 7.1.26 approximates erf() closely enough for a
  // 95% confidence display without depending on a statistics library.
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const polynomial =
    t *
    (0.254829592 +
      t *
        (-0.284496736 +
          t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = sign * (1 - polynomial * Math.exp(-x * x));
  return (1 + erf) / 2;
}

export function twoProportionZTest(
  input: TwoProportionZTestInput,
): TwoProportionZTestResult {
  const visitsA = sanitizeCount(input.visitsA);
  const visitsB = sanitizeCount(input.visitsB);
  const conversionsA = clampConversions(input.conversionsA, visitsA);
  const conversionsB = clampConversions(input.conversionsB, visitsB);

  const conversionRateA = visitsA > 0 ? conversionsA / visitsA : 0;
  const conversionRateB = visitsB > 0 ? conversionsB / visitsB : 0;
  const relativeUplift =
    conversionRateA > 0
      ? (conversionRateB - conversionRateA) / conversionRateA
      : 0;

  let zScore = 0;
  if (visitsA > 0 && visitsB > 0) {
    const pooledRate =
      (conversionsA + conversionsB) / (visitsA + visitsB);
    const standardError = Math.sqrt(
      pooledRate *
        (1 - pooledRate) *
        (1 / visitsA + 1 / visitsB),
    );
    // A zero standard error only happens when both rates sit at the same
    // boundary (both 0% or both 100%), so the difference is exactly zero.
    zScore =
      standardError > 0
        ? (conversionRateB - conversionRateA) / standardError
        : 0;
  }

  const pValue = Math.min(
    1,
    Math.max(0, 2 * (1 - normalCdf(Math.abs(zScore)))),
  );
  const hasMinimumSample = hasSufficientSample(visitsA, visitsB);
  const isSignificant = pValue < SIGNIFICANCE_LEVEL && hasMinimumSample;

  let winner: "A" | "B" | null = null;
  if (isSignificant && conversionRateB > conversionRateA) {
    winner = "B";
  } else if (isSignificant && conversionRateA > conversionRateB) {
    winner = "A";
  }

  return {
    conversionRateA,
    conversionRateB,
    relativeUplift,
    zScore,
    pValue,
    isSignificant,
    winner,
  };
}
