export const PAGE_VIEW_WINDOW_MS = 30 * 60 * 1000;

export function shouldRecordPageView(
  lastRecordedAt: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastRecordedAt) {
    return true;
  }
  // The 30-minute window keeps refreshes from inflating visit counts while
  // still counting a genuine return later in the same session day.
  return now.getTime() - lastRecordedAt.getTime() >= PAGE_VIEW_WINDOW_MS;
}

export type LeadOutcome = "created" | "duplicate";

export function resolveLeadOutcome(insertedCount: number): LeadOutcome {
  // A zero-row insert means the (campaign, email) unique constraint already
  // matched, so no new lead and no extra form_submit event must be created.
  return insertedCount > 0 ? "created" : "duplicate";
}
