export function getSiteUrl(): string {
  // Canonical, OpenGraph, and sitemap URLs must be absolute, so the deployed
  // origin is configurable while localhost keeps local builds working.
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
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
  try {
    return new URL(configured);
  } catch {
    return undefined;
  }
}

export function isIndexingAllowed(): boolean {
  // Landing and dashboard routes stay out of search indexes by default; set
  // NEXT_PUBLIC_ALLOW_INDEXING=true only for a production site that wants
  // campaign pages discoverable.
  return process.env.NEXT_PUBLIC_ALLOW_INDEXING?.trim() === "true";
}
