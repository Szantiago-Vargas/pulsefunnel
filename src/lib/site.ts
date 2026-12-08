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

export function getSiteUrl(): string {
  // Canonical, OpenGraph, and sitemap URLs must be absolute, so the deployed
  // origin is configurable while localhost keeps local builds working.
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    const normalized = normalizeConfiguredSiteUrl(configured);
    if (normalized) {
      return normalized;
    }
  }
  return "http://localhost:3000";
}

export function getMetadataBase(): URL | undefined {
  // Leaving metadataBase unset lets Next.js infer the deployment origin from
  // the request, which avoids stale localhost or preview-domain canonicals
  // when NEXT_PUBLIC_SITE_URL is not configured.
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) {
    return undefined;
  }
  const normalized = normalizeConfiguredSiteUrl(configured);
  return normalized ? new URL(normalized) : undefined;
}

export function isIndexingAllowed(): boolean {
  // Landing and dashboard routes stay out of search indexes by default; set
  // NEXT_PUBLIC_ALLOW_INDEXING=true only for a production site that wants
  // campaign pages discoverable.
  return process.env.NEXT_PUBLIC_ALLOW_INDEXING?.trim() === "true";
}
