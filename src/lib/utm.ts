export interface UtmValues {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export function normalizeUtmValue(value: string): string {
  // NFD decomposition plus combining-mark removal strips accents so values
  // stay URL-safe even when marketers type Spanish words with diacritics.
  const withoutAccents = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const trimmedLower = withoutAccents.trim().toLowerCase();
  // Analytics reserves (direct)/(none) as literal placeholder values, so
  // stripping the parentheses would merge them into ordinary slugs and
  // break matching against stored first-touch attribution.
  if (trimmedLower === "(direct)" || trimmedLower === "(none)") {
    return trimmedLower;
  }
  return trimmedLower
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeUtmParams(params: {
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
}): UtmValues {
  return {
    utmSource: params.utmSource ? normalizeUtmValue(params.utmSource) : "",
    utmMedium: params.utmMedium ? normalizeUtmValue(params.utmMedium) : "",
    utmCampaign: params.utmCampaign
      ? normalizeUtmValue(params.utmCampaign)
      : "",
  };
}

export function buildCampaignUrl(
  baseUrl: string,
  slug: string,
  utm: { source?: string; medium?: string; campaign?: string },
): string {
  const path = `/c/${slug}`;
  const query = new URLSearchParams();
  const source = utm.source ? normalizeUtmValue(utm.source) : "";
  const medium = utm.medium ? normalizeUtmValue(utm.medium) : "";
  const campaign = utm.campaign ? normalizeUtmValue(utm.campaign) : "";

  if (source) query.set("utm_source", source);
  if (medium) query.set("utm_medium", medium);
  if (campaign) query.set("utm_campaign", campaign);

  const suffix = query.toString() ? `?${query.toString()}` : "";
  if (!baseUrl) {
    return `${path}${suffix}`;
  }

  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return `${base.replace(/\/$/, "")}${path}${suffix}`;
}
