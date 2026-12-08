import { describe, expect, it } from "vitest";
import { utmBuilderSchema } from "@/lib/schemas";
import { buildCampaignUrl, normalizeUtmValue } from "@/lib/utm";

describe("normalizeUtmValue", () => {
  it("lowercases and trims values", () => {
    expect(normalizeUtmValue("  Google Ads  ")).toBe("google-ads");
  });

  it("replaces spaces and underscores with single hyphens", () => {
    expect(normalizeUtmValue("oferta__de  verano")).toBe("oferta-de-verano");
  });

  it("strips accents so Spanish values stay URL-safe", () => {
    expect(normalizeUtmValue("campaña_ñandú")).toBe("campana-nandu");
  });

  it("removes leading and trailing hyphens", () => {
    expect(normalizeUtmValue("---cpc---")).toBe("cpc");
  });

  it("returns an empty string for punctuation-only input", () => {
    expect(normalizeUtmValue("¡¡¡***")).toBe("");
  });

  it("preserves the reserved analytics placeholders", () => {
    expect(normalizeUtmValue("(direct)")).toBe("(direct)");
    expect(normalizeUtmValue("  (None)  ")).toBe("(none)");
    expect(normalizeUtmValue("(DIRECT)")).toBe("(direct)");
  });
});

describe("buildCampaignUrl", () => {
  it("builds a shareable URL with normalized UTM parameters", () => {
    const url = buildCampaignUrl("http://localhost:3000", "oferta-verano", {
      source: "Google Ads",
      medium: "CPC",
      campaign: "Campaña Ñandú",
    });

    expect(url).toBe(
      "http://localhost:3000/c/oferta-verano?utm_source=google-ads&utm_medium=cpc&utm_campaign=campana-nandu",
    );
  });

  it("omits empty UTM parameters", () => {
    expect(
      buildCampaignUrl("http://localhost:3000/", "oferta", { source: "bing" }),
    ).toBe("http://localhost:3000/c/oferta?utm_source=bing");
  });

  it("builds a relative URL when no base URL is given", () => {
    expect(buildCampaignUrl("", "oferta", {})).toBe("/c/oferta");
  });

  it("round-trips the reserved placeholders through the query string", () => {
    const url = buildCampaignUrl("http://localhost:3000", "oferta", {
      source: "(direct)",
      medium: "(none)",
    });
    const parsed = new URL(url);

    expect(parsed.searchParams.get("utm_source")).toBe("(direct)");
    expect(parsed.searchParams.get("utm_medium")).toBe("(none)");
  });
});

describe("utmBuilderSchema", () => {
  it("normalizes values and preserves empty fields as undefined", () => {
    const result = utmBuilderSchema.safeParse({
      slug: "oferta-verano",
      utm_source: "Google Ads",
      utm_medium: "",
      utm_campaign: "  Verano 2026 ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.utm_source).toBe("google-ads");
      expect(result.data.utm_medium).toBeUndefined();
      expect(result.data.utm_campaign).toBe("verano-2026");
    }
  });

  it("accepts the reserved (direct)/(none) placeholders", () => {
    const result = utmBuilderSchema.safeParse({
      slug: "oferta-verano",
      utm_source: "(direct)",
      utm_medium: "(none)",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.utm_source).toBe("(direct)");
      expect(result.data.utm_medium).toBe("(none)");
    }
  });

  it("rejects an invalid campaign slug", () => {
    const result = utmBuilderSchema.safeParse({
      slug: "Ruta Inválida!",
      utm_source: "google",
    });

    expect(result.success).toBe(false);
  });
});
