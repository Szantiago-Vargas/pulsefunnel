import type { DashboardFilters } from "./schemas";

export interface DateRange {
  from: Date | null;
  to: Date | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function resolveDateRange(
  filters: DashboardFilters,
  now: Date = new Date(),
): DateRange {
  // Explicit custom bounds win over presets so the date inputs in the filter
  // bar behave as "custom range" as soon as the marketer types in them.
  if (filters.from || filters.to) {
    const from = filters.from
      ? new Date(`${filters.from}T00:00:00.000Z`)
      : null;
    const to = filters.to
      ? new Date(new Date(`${filters.to}T00:00:00.000Z`).getTime() + DAY_MS - 1)
      : null;
    return { from, to };
  }

  if (filters.preset === "7d") {
    return { from: new Date(now.getTime() - 7 * DAY_MS), to: null };
  }
  if (filters.preset === "30d") {
    return { from: new Date(now.getTime() - 30 * DAY_MS), to: null };
  }
  return { from: null, to: null };
}

export type SampleFilter = DashboardFilters["sample"];

export function resolveSampleFilter(
  explicit: SampleFilter | undefined,
  hasSampleCampaigns: boolean,
): SampleFilter {
  // The public demo defaults to seeded visitors so its significance numbers
  // stay stable while real traffic arrives; deployments without sample
  // campaigns keep the neutral "all" default instead of an empty view.
  if (explicit !== undefined) {
    return explicit;
  }
  return hasSampleCampaigns ? "sample" : "all";
}

export function hasActiveFilters(filters: DashboardFilters): boolean {
  return (
    filters.preset !== "all" ||
    filters.sample !== "all" ||
    filters.from !== undefined ||
    filters.to !== undefined ||
    filters.utm_source !== undefined ||
    filters.utm_medium !== undefined ||
    filters.utm_campaign !== undefined
  );
}

export function buildFilterSearchParams(
  filters: DashboardFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.preset !== "all") {
    params.set("preset", filters.preset);
  }
  if (filters.from) {
    params.set("from", filters.from);
  }
  if (filters.to) {
    params.set("to", filters.to);
  }
  if (filters.sample !== "all") {
    params.set("sample", filters.sample);
  }
  if (filters.utm_source) {
    params.set("utm_source", filters.utm_source);
  }
  if (filters.utm_medium) {
    params.set("utm_medium", filters.utm_medium);
  }
  if (filters.utm_campaign) {
    params.set("utm_campaign", filters.utm_campaign);
  }
  return params;
}
