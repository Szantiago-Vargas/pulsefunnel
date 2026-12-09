import { eq, inArray, or } from "drizzle-orm";
import { buildDemoData, DEMO_CAMPAIGN_SLUGS } from "../lib/demo-data";
import { getDb } from "./index";
import { campaigns, events, leads, variants, visitors } from "./schema";

export interface DemoSeedResult {
  campaigns: number;
  visitors: number;
  leads: number;
  events: number;
}

export async function seedDemoData(now: Date = new Date()): Promise<DemoSeedResult> {
  const plans = buildDemoData(now);
  const db = getDb();

  return db.transaction(async (tx) => {
    // Deleting flagged sample campaigns first makes re-seeding idempotent
    // without unique constraint crashes; the slug clause also cleans up demo
    // rows created before the is_sample flag existed.
    await tx
      .delete(campaigns)
      .where(
        or(
          eq(campaigns.isSample, true),
          inArray(campaigns.slug, [...DEMO_CAMPAIGN_SLUGS]),
        ),
      );

    let totalVisitors = 0;
    let totalLeads = 0;
    let totalEvents = 0;

    for (const plan of plans) {
      const [campaign] = await tx
        .insert(campaigns)
        .values({
          name: plan.name,
          slug: plan.slug,
          status: plan.status,
          isSample: true,
        })
        .returning({ id: campaigns.id });

      if (!campaign) {
        throw new Error(`Failed to seed demo campaign ${plan.slug}.`);
      }

      await tx.insert(variants).values(
        plan.variants.map((variant) => ({
          campaignId: campaign.id,
          key: variant.key,
          headline: variant.headline,
          subheadline: variant.subheadline,
          ctaText: variant.ctaText,
        })),
      );

      const insertedVisitors = await tx
        .insert(visitors)
        .values(
          plan.visitors.map((visitor) => ({
            visitorToken: visitor.visitorToken,
            campaignId: campaign.id,
            variantKey: visitor.variantKey,
            isSample: true,
            utmSource: visitor.utmSource,
            utmMedium: visitor.utmMedium,
            utmCampaign: visitor.utmCampaign,
            createdAt: visitor.createdAt,
          })),
        )
        .returning({ id: visitors.id, visitorToken: visitors.visitorToken });

      const visitorIdByToken = new Map<string, string>();
      for (const visitor of insertedVisitors) {
        visitorIdByToken.set(visitor.visitorToken, visitor.id);
      }

      const eventRows: Array<{
        campaignId: string;
        visitorId: string;
        variantKey: "A" | "B";
        type: "page_view" | "cta_click" | "form_submit";
        params: Record<string, unknown>;
        createdAt: Date;
      }> = [];
      const leadRows: Array<{
        campaignId: string;
        visitorId: string;
        email: string;
        variantKey: "A" | "B";
        utmSource: string;
        utmMedium: string;
        utmCampaign: string;
        createdAt: Date;
      }> = [];

      for (const visitor of plan.visitors) {
        const visitorId = visitorIdByToken.get(visitor.visitorToken);
        if (!visitorId) {
          continue;
        }

        eventRows.push({
          campaignId: campaign.id,
          visitorId,
          variantKey: visitor.variantKey,
          type: "page_view",
          params: {},
          createdAt: visitor.pageViewAt,
        });
        if (visitor.ctaAt) {
          eventRows.push({
            campaignId: campaign.id,
            visitorId,
            variantKey: visitor.variantKey,
            type: "cta_click",
            params: { placement: "hero" },
            createdAt: visitor.ctaAt,
          });
        }
        if (visitor.formSubmitAt) {
          eventRows.push({
            campaignId: campaign.id,
            visitorId,
            variantKey: visitor.variantKey,
            type: "form_submit",
            params: {},
            createdAt: visitor.formSubmitAt,
          });
        }
        if (visitor.email) {
          leadRows.push({
            campaignId: campaign.id,
            visitorId,
            email: visitor.email,
            variantKey: visitor.variantKey,
            utmSource: visitor.utmSource,
            utmMedium: visitor.utmMedium,
            utmCampaign: visitor.utmCampaign,
            createdAt: visitor.formSubmitAt ?? visitor.createdAt,
          });
        }
      }

      if (eventRows.length > 0) {
        await tx.insert(events).values(eventRows);
      }
      if (leadRows.length > 0) {
        await tx.insert(leads).values(leadRows);
      }

      totalVisitors += plan.visitors.length;
      totalLeads += leadRows.length;
      totalEvents += eventRows.length;
    }

    return {
      campaigns: plans.length,
      visitors: totalVisitors,
      leads: totalLeads,
      events: totalEvents,
    };
  });
}

export async function resetDemoData(): Promise<{ campaigns: number }> {
  const db = getDb();
  // Only flagged sample campaigns are removed so the reset action can never
  // delete real marketer data.
  const deleted = await db
    .delete(campaigns)
    .where(eq(campaigns.isSample, true))
    .returning({ id: campaigns.id });
  return { campaigns: deleted.length };
}
