import { describe, expect, it } from "vitest";
import { formatDecimalEs, formatPercentEs } from "@/lib/format";

describe("formatPercentEs", () => {
  it("uses a decimal comma and no space before the percent sign", () => {
    expect(formatPercentEs(95)).toBe("95,00%");
    expect(formatPercentEs(10.08)).toBe("10,08%");
    expect(formatPercentEs(0)).toBe("0,00%");
    expect(formatPercentEs(100)).toBe("100,00%");
  });

  it("supports custom decimals", () => {
    expect(formatPercentEs(153.846, 1)).toBe("153,8%");
    expect(formatPercentEs(12.3, 0)).toBe("12%");
  });

  it("never inserts a space before %", () => {
    for (const value of [0, 1.5, 50, 99.99]) {
      expect(formatPercentEs(value)).not.toContain(" %");
    }
  });

  it("falls back to zero for non-finite values", () => {
    expect(formatPercentEs(Number.NaN)).toBe("0,00%");
    expect(formatPercentEs(Number.POSITIVE_INFINITY)).toBe("0,00%");
  });
});

describe("formatDecimalEs", () => {
  it("formats with a decimal comma", () => {
    expect(formatDecimalEs(3.254, 2)).toBe("3,25");
    expect(formatDecimalEs(0.0011, 4)).toBe("0,0011");
    expect(formatDecimalEs(-1.5, 1)).toBe("-1,5");
  });
});
