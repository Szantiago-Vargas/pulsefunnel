import { and, desc, eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { LandingClient } from "@/components/landing/LandingClient";
import { getDb } from "@/db/index";
import { campaigns, events, variants, visitors } from "@/db/schema";
import { isAutomationUserAgent } from "@/lib/bot-detection";
import { shouldRecordPageView } from "@/lib/dedup";
import { getSiteUrl, isIndexingAllowed } from "@/lib/site";
import { normalizeUtmValue } from "@/lib/utm";

export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface LandingPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: LandingPageProps): Promise<Metadata> {
  const { slug } = await params;
  // Relative canonicals resolve against metadataBase at request time, so
  // preview deployments never leak into shared links.
  const canonical = `/c/${slug}`;

  try {
    const db = getDb();
    const [campaign] = await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.slug, slug))
      .limit(1);

    if (!campaign || campaign.status !== "active") {
      return {
        title: "Página no encontrada | PulseFunnel",
        robots: { index: false, follow: false },
      };
    }

    const [variantA] = await db
      .select()
      .from(variants)
      .where(
        and(eq(variants.campaignId, campaign.id), eq(variants.key, "A")),
      )
      .limit(1);

    const title = variantA?.headline ?? campaign.name;
    const description =
      variantA?.subheadline ?? "Página de captación de PulseFunnel.";

    return {
      title,
      description,
      alternates: { canonical },
      openGraph: {
        title,
        description,
        type: "website",
        url: canonical,
        siteName: "PulseFunnel",
        images: [
          {
            url: `/c/${slug}/opengraph-image`,
            width: 1200,
            height: 630,
            alt: title,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [`/c/${slug}/opengraph-image`],
      },
      robots: isIndexingAllowed()
        ? { index: true, follow: true }
        : { index: false, follow: false },
    };
  } catch {
    // Metadata must never break the landing response when the database is
    // unreachable; the page itself will surface the proper error handling.
    return {
      title: "PulseFunnel",
      description: "Página de captación de PulseFunnel.",
      alternates: { canonical },
      openGraph: {
        title: "PulseFunnel",
        description: "Página de captación de PulseFunnel.",
        type: "website",
        url: canonical,
        siteName: "PulseFunnel",
        images: [
          {
            url: `/c/${slug}/opengraph-image`,
            width: 1200,
            height: 630,
            alt: "PulseFunnel",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: "PulseFunnel",
        description: "Página de captación de PulseFunnel.",
        images: [`/c/${slug}/opengraph-image`],
      },
      robots: { index: false, follow: false },
    };
  }
}

function jsonLdString(data: unknown): string {
  // Escaping "<" prevents headline copy from ever closing the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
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

  const requestHeaders = await headers();
  // Crawlers and scripted clients still receive their assigned variant, but
  // recording them as visitors would inflate page_view counts with previews.
  const shouldRecordVisitor = !isAutomationUserAgent(
    requestHeaders.get("user-agent"),
  );

  if (
    visitorToken &&
    UUID_PATTERN.test(visitorToken) &&
    shouldRecordVisitor
  ) {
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

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: variant.headline,
    description: variant.subheadline,
    url: `${siteUrl}/c/${campaign.slug}`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }}
      />
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-12 sm:px-6 lg:px-8">
      <p
        role="note"
        className="mb-8 inline-flex w-fit items-center gap-2 self-center rounded-full border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground lg:self-start"
      >
        Página de demostración: los registros no se utilizan comercialmente.
      </p>
      <div className="grid w-full flex-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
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

      <section
        aria-labelledby="beneficios-title"
        className="mx-auto w-full max-w-4xl py-12"
      >
        <h2 id="beneficios-title" className="text-center text-2xl font-bold tracking-tight">
          Beneficios incluidos
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Crea tu página en minutos",
              description:
                "Define el titular, el subtítulo y el botón de dos variantes sin tocar código.",
            },
            {
              title: "Pruebas A/B automáticas",
              description:
                "Cada visitante ve una variante y su registro queda atribuido desde el primer contacto.",
            },
            {
              title: "Métricas claras",
              description:
                "Embudo de conversión, comparación por variante y significancia estadística en el panel.",
            },
          ].map((benefit) => (
            <li
              key={benefit.title}
              className="rounded-xl border bg-card p-5 shadow-sm"
            >
              <CheckCircle2
                className="mb-3 h-6 w-6 text-primary"
                aria-hidden="true"
              />
              <h3 className="font-semibold">{benefit.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {benefit.description}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        PulseFunnel — Página de demostración sin fines comerciales.
      </footer>
    </main>
    </>
  );
}
