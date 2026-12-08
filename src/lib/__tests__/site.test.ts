import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMetadataBase,
  getSiteUrl,
  isIndexingAllowed,
} from "@/lib/site";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getSiteUrl", () => {
  it("uses the configured public origin without a trailing slash", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com/");

    expect(getSiteUrl()).toBe("https://example.com");
  });

  it("falls back to localhost when no origin is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

    expect(getSiteUrl()).toBe("http://localhost:3000");
  });

  it("trims whitespace and strips trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "  https://example.com///  ");

    expect(getSiteUrl()).toBe("https://example.com");
  });

  it("falls back to the Vercel production URL when unset", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "pulsefunnell.vercel.app");

    expect(getSiteUrl()).toBe("https://pulsefunnell.vercel.app");
  });

  it("falls back to the Vercel production URL when the public URL is invalid", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "no-es-una-url-final");
    vi.stubEnv(
      "VERCEL_PROJECT_PRODUCTION_URL",
      "https://pulsefunnell.vercel.app/",
    );

    expect(getSiteUrl()).toBe("https://pulsefunnell.vercel.app");
  });

  it("prefers NEXT_PUBLIC_SITE_URL over the Vercel production URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "pulsefunnell.vercel.app");

    expect(getSiteUrl()).toBe("https://example.com");
  });
});

describe("getMetadataBase", () => {
  it("parses the configured origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com/app");

    expect(getMetadataBase()?.origin).toBe("https://example.com");
  });

  it("stays undefined when unconfigured so Next infers the deployment origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

    expect(getMetadataBase()).toBeUndefined();
  });

  it("ignores invalid origins", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "no-es-una-url-final");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

    expect(getMetadataBase()).toBeUndefined();
  });

  it("uses the Vercel production URL as metadataBase fallback", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "pulsefunnell.vercel.app");

    expect(getMetadataBase()?.origin).toBe("https://pulsefunnell.vercel.app");
  });

  it("accepts a bare production host and assumes https", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "pulsefunnell.vercel.app");

    expect(getMetadataBase()?.origin).toBe("https://pulsefunnell.vercel.app");
    expect(getSiteUrl()).toBe("https://pulsefunnell.vercel.app");
  });
});

describe("isIndexingAllowed", () => {
  it("defaults to false and only accepts the literal true", () => {
    vi.stubEnv("NEXT_PUBLIC_ALLOW_INDEXING", "");

    expect(isIndexingAllowed()).toBe(false);

    vi.stubEnv("NEXT_PUBLIC_ALLOW_INDEXING", "true");

    expect(isIndexingAllowed()).toBe(true);

    vi.stubEnv("NEXT_PUBLIC_ALLOW_INDEXING", "1");

    expect(isIndexingAllowed()).toBe(false);
  });
});
