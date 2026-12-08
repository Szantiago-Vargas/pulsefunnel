function normalizeConfiguredSiteUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return null;
  }
  // Vercel variables are often pasted without a protocol; treating a bare
  // host as https keeps metadataBase from silently falling back to the
  // deployment preview domain on production builds.
  const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    if (url.hostname !== "localhost" && !url.hostname.includes(".")) {
      return null;
    }
    return withProtocol;
  } catch {
    return null;
  }
}

function resolveConfiguredOrigin(): string | null {
  const publicUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (publicUrl) {
    const normalized = normalizeConfiguredSiteUrl(publicUrl);
    if (normalized) {
      return normalized;
    }
  }

  // Vercel injects the production domain at runtime and build time, so it is
  // a reliable fallback when the optional NEXT_PUBLIC_SITE_URL is unset or
  // malformed instead of guessing the preview deployment host.
  const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelUrl) {
    return normalizeConfiguredSiteUrl(vercelUrl);
  }

  return null;
}

export function getSiteUrl(): string {
  // Canonical, OpenGraph, and sitemap URLs must be absolute, so the deployed
  // origin is configurable while localhost keeps local builds working.
  return resolveConfiguredOrigin() ?? "http://localhost:3000";
}

export function getMetadataBase(): URL | undefined {
  const resolved = resolveConfiguredOrigin();
  return resolved ? new URL(resolved) : undefined;
}

export function isIndexingAllowed(): boolean {
  // Landing and dashboard routes stay out of search indexes by default; set
  // NEXT_PUBLIC_ALLOW_INDEXING=true only for a production site that wants
  // campaign pages discoverable.
  return process.env.NEXT_PUBLIC_ALLOW_INDEXING?.trim() === "true";
}
