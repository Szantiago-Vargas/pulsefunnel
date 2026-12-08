import { describe, expect, it } from "vitest";
import { sanitizeEventParams } from "@/lib/events";
import { eventQuerySchema, exportQuerySchema } from "@/lib/schemas";

const CAMPAIGN_ID = "00000000-0000-4000-8000-000000000001";

describe("eventQuerySchema", () => {
  it("defaults the limit to 30 when omitted", () => {
    const result = eventQuerySchema.safeParse({});

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(30);
      expect(result.data.campaignId).toBeUndefined();
    }
  });

  it("accepts a uuid campaignId and coerces a string limit", () => {
    const result = eventQuerySchema.safeParse({
      campaignId: CAMPAIGN_ID,
      limit: "50",
      type: "cta_click",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(50);
      expect(result.data.type).toBe("cta_click");
    }
  });

  it("rejects limits above 100", () => {
    expect(eventQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
  });

  it("rejects a zero limit", () => {
    expect(eventQuerySchema.safeParse({ limit: "0" }).success).toBe(false);
  });

  it("rejects non-numeric limits", () => {
    expect(
      eventQuerySchema.safeParse({ limit: "muchos" }).success,
    ).toBe(false);
  });

  it("rejects an invalid campaignId", () => {
    expect(
      eventQuerySchema.safeParse({ campaignId: "no-es-un-id" }).success,
    ).toBe(false);
  });

  it("rejects unknown event types", () => {
    expect(
      eventQuerySchema.safeParse({ type: "scroll" }).success,
    ).toBe(false);
  });
});

describe("exportQuerySchema", () => {
  it("accepts leads and events export types", () => {
    expect(
      exportQuerySchema.safeParse({ campaignId: CAMPAIGN_ID, type: "leads" })
        .success,
    ).toBe(true);
    expect(
      exportQuerySchema.safeParse({ campaignId: CAMPAIGN_ID, type: "events" })
        .success,
    ).toBe(true);
  });

  it("requires a campaignId", () => {
    expect(
      exportQuerySchema.safeParse({ type: "leads" }).success,
    ).toBe(false);
  });

  it("rejects unknown export types", () => {
    expect(
      exportQuerySchema.safeParse({ campaignId: CAMPAIGN_ID, type: "all" })
        .success,
    ).toBe(false);
  });
});

describe("sanitizeEventParams", () => {
  it("keeps harmless params untouched", () => {
    expect(sanitizeEventParams({ placement: "hero", count: 2 })).toEqual({
      placement: "hero",
      count: 2,
    });
  });

  it("removes token, visitor, and fingerprint keys", () => {
    expect(
      sanitizeEventParams({
        placement: "hero",
        visitor_token: "secreto",
        pf_vid: "secreto",
        ip: "127.0.0.1",
        nested: { userAgent: "bot", ok: true },
      }),
    ).toEqual({
      placement: "hero",
      nested: { ok: true },
    });
  });

  it("returns an empty object for non-object input", () => {
    expect(sanitizeEventParams("texto")).toEqual({});
    expect(sanitizeEventParams(null)).toEqual({});
    expect(sanitizeEventParams([1, 2])).toEqual({});
  });
});
