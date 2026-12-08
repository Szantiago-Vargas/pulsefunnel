import { and, desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { LandingClient } from "@/components/landing/LandingClient";
import { getDb } from "@/db/index";
import { campaigns, events, variants, visitors } from "@/db/schema";
import { shouldRecordPageView } from "@/lib/dedup";
import { normalizeUtmValue } from "@/lib/utm";

export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface LandingPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

export default async function LandingPage({
  params,
  searchParams,
}: LandingPageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();

  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.slug, slug))
    .limit(1);

  if (!campaign || campaign.status !== "active") {
    return notFound();
  }

  const cookieStore = await cookies();
  const visitorToken = cookieStore.get("pf_vid")?.value;
  const rawVariant = cookieStore.get(`pf_var_${slug}`)?.value;
  const variantKey: "A" | "B" = rawVariant === "B" ? "B" : "A";

  const campaignVariants = await db
    .select()
    .from(variants)
    .where(eq(variants.campaignId, campaign.id));
  const variant =
    campaignVariants.find((item) => item.key === variantKey) ??
    campaignVariants.find((item) => item.key === "A") ??
    campaignVariants[0];

  if (!variant) {
    return notFound();
  }

  let visitorId: string | null = null;

  if (visitorToken && UUID_PATTERN.test(visitorToken)) {
    const [existingVisitor] = await db
      .select()
      .from(visitors)
      .where(
        and(
          eq(visitors.visitorToken, visitorToken),
          eq(visitors.campaignId, campaign.id),
        ),
      )
      .limit(1);

    if (existingVisitor) {
      visitorId = existingVisitor.id;
    } else {
      // UTMs are persisted only on this first insert so later visits can
      // never overwrite the original attribution.
      const utmSource = normalizeUtmValue(firstSearchParam(query.utm_source));
      const utmMedium = normalizeUtmValue(firstSearchParam(query.utm_medium));
      const utmCampaign = normalizeUtmValue(
        firstSearchParam(query.utm_campaign),
      );

      const inserted = await db
        .insert(visitors)
        .values({
          visitorToken,
          campaignId: campaign.id,
          variantKey: variant.key,
          utmSource: utmSource || null,
          utmMedium: utmMedium || null,
          utmCampaign: utmCampaign || null,
        })
        .onConflictDoNothing()
        .returning({ id: visitors.id });

      if (inserted[0]) {
        visitorId = inserted[0].id;
      } else {
        const [racedVisitor] = await db
          .select({ id: visitors.id })
          .from(visitors)
          .where(
            and(
              eq(visitors.visitorToken, visitorToken),
              eq(visitors.campaignId, campaign.id),
            ),
          )
          .limit(1);
        visitorId = racedVisitor?.id ?? null;
      }
    }
  }

  if (visitorId) {
    const [lastPageView] = await db
      .select({ createdAt: events.createdAt })
      .from(events)
      .where(
        and(
          eq(events.visitorId, visitorId),
          eq(events.campaignId, campaign.id),
          eq(events.type, "page_view"),
        ),
      )
      .orderBy(desc(events.createdAt))
      .limit(1);

    if (shouldRecordPageView(lastPageView?.createdAt ?? null)) {
      await db.insert(events).values({
        campaignId: campaign.id,
        visitorId,
        variantKey: variant.key,
        type: "page_view",
        params: {},
      });
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid w-full gap-10 lg:grid-cols-2 lg:gap-16">
        <section className="flex flex-col justify-center space-y-5 text-center lg:text-left">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">
            PulseFunnel
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            {variant.headline}
          </h1>
          <p className="mx-auto max-w-xl text-lg text-muted-foreground lg:mx-0">
            {variant.subheadline}
          </p>
        </section>
        <section
          aria-label="Formulario de registro"
          className="flex items-center justify-center lg:justify-end"
        >
          <LandingClient slug={campaign.slug} ctaText={variant.ctaText} />
        </section>
      </div>
    </main>
  );
}
