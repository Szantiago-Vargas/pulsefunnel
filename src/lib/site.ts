export function getSiteUrl(): string {
  // Canonical, OpenGraph, and sitemap URLs must be absolute, so the deployed
  // origin is configurable while localhost keeps local builds working.
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}
