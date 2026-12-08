import { eq } from "drizzle-orm";
import type { MetadataRoute } from "next";
import { getDb } from "@/db/index";
import { campaigns } from "@/db/schema";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const homeEntry: MetadataRoute.Sitemap[number] = {
    url: `${siteUrl}/`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: 1,
  };

  try {
    const db = getDb();
    const activeCampaigns = await db
      .select({ slug: campaigns.slug, createdAt: campaigns.createdAt })
      .from(campaigns)
      .where(eq(campaigns.status, "active"));

    return [
      homeEntry,
      ...activeCampaigns.map((campaign) => ({
        url: `${siteUrl}/c/${campaign.slug}`,
        lastModified: campaign.createdAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ];
  } catch {
    // A sitemap that falls back to the home page is still valid when the
    // database is unreachable, for example during an offline build.
    return [homeEntry];
  }
}
