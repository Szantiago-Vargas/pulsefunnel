import { describe, expect, it } from "vitest";
import {
  createCampaignSchema,
  eventPayloadSchema,
  leadPayloadSchema,
  normalizeCreateVariants,
  patchCampaignSchema,
} from "@/lib/schemas";

const variantA = {
  headline: "Titular A",
  subheadline: "Subtítulo A",
  ctaText: "Empezar A",
};

const variantB = {
  headline: "Titular B",
  subheadline: "Subtítulo B",
  ctaText: "Empezar B",
};

describe("createCampaignSchema", () => {
  it("accepts a campaign with a variants array", () => {
    const result = createCampaignSchema.safeParse({
      name: "Oferta de lanzamiento",
      slug: "oferta-lanzamiento",
      status: "draft",
      variants: [
        { key: "A", ...variantA },
        { key: "B", ...variantB },
      ],
    });

    expect(result.success).toBe(true);
  });

  it("accepts variantA and variantB fields", () => {
    const result = createCampaignSchema.safeParse({
      name: "Oferta de lanzamiento",
      slug: "oferta-lanzamiento",
      variantA,
      variantB,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(normalizeCreateVariants(result.data)).toEqual([
        { key: "A", ...variantA },
        { key: "B", ...variantB },
      ]);
    }
  });

  it("normalizes the slug to lowercase", () => {
    const result = createCampaignSchema.safeParse({
      name: "Oferta de lanzamiento",
      slug: "OFERTA-Lanzamiento",
      variantA,
      variantB,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.slug).toBe("oferta-lanzamiento");
    }
  });

  it("rejects a slug with invalid characters", () => {
    const result = createCampaignSchema.safeParse({
      name: "Oferta de lanzamiento",
      slug: "oferta lanzamiento!",
      variantA,
      variantB,
    });

    expect(result.success).toBe(false);
  });

  it("rejects missing variant copy", () => {
    const result = createCampaignSchema.safeParse({
      name: "Oferta de lanzamiento",
      slug: "oferta-lanzamiento",
      variantA,
    });

    expect(result.success).toBe(false);
  });

  it("rejects empty variant headlines", () => {
    const result = createCampaignSchema.safeParse({
      name: "Oferta de lanzamiento",
      slug: "oferta-lanzamiento",
      variants: [
        { key: "A", headline: "  ", subheadline: "S", ctaText: "C" },
        { key: "B", ...variantB },
      ],
    });

    expect(result.success).toBe(false);
  });
});

describe("patchCampaignSchema", () => {
  it("accepts a status-only update", () => {
    expect(patchCampaignSchema.safeParse({ status: "active" }).success).toBe(
      true,
    );
  });

  it("rejects an empty update", () => {
    expect(patchCampaignSchema.safeParse({}).success).toBe(false);
  });

  it("rejects an unknown status", () => {
    expect(patchCampaignSchema.safeParse({ status: "archived" }).success).toBe(
      false,
    );
  });
});

describe("leadPayloadSchema", () => {
  it("accepts a valid email and slug", () => {
    const result = leadPayloadSchema.safeParse({
      email: "persona@ejemplo.com",
      slug: "oferta-lanzamiento",
    });

    expect(result.success).toBe(true);
  });

  it("normalizes the email to lowercase and trims it", () => {
    const result = leadPayloadSchema.safeParse({
      email: "  Persona@Ejemplo.COM ",
      slug: "oferta-lanzamiento",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("persona@ejemplo.com");
    }
  });

  it("rejects an invalid email with a Spanish message", () => {
    const result = leadPayloadSchema.safeParse({
      email: "no-es-un-correo",
      slug: "oferta-lanzamiento",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "Ingresa un correo electrónico válido.",
      );
    }
  });
});

describe("eventPayloadSchema", () => {
  it("accepts cta_click and form_submit events", () => {
    expect(
      eventPayloadSchema.safeParse({
        type: "cta_click",
        slug: "oferta-lanzamiento",
        params: { placement: "hero" },
      }).success,
    ).toBe(true);
    expect(
      eventPayloadSchema.safeParse({
        type: "form_submit",
        slug: "oferta-lanzamiento",
      }).success,
    ).toBe(true);
  });

  it("rejects page_view events coming from the client", () => {
    expect(
      eventPayloadSchema.safeParse({
        type: "page_view",
        slug: "oferta-lanzamiento",
      }).success,
    ).toBe(false);
  });

  it("strips spoofed attribution fields from the payload", () => {
    const result = eventPayloadSchema.safeParse({
      type: "cta_click",
      slug: "oferta-lanzamiento",
      campaignId: "00000000-0000-0000-0000-000000000000",
      variantKey: "B",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).not.toHaveProperty("campaignId");
      expect(result.data).not.toHaveProperty("variantKey");
    }
  });
});
