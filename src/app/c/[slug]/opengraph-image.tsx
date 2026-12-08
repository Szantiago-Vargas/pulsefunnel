import { and, eq } from "drizzle-orm";
import { ImageResponse } from "next/og";
import { getDb } from "@/db/index";
import { campaigns, variants } from "@/db/schema";

export const alt = "PulseFunnel";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

interface OpenGraphImageProps {
  params: Promise<{ slug: string }>;
}

export default async function OpenGraphImage({ params }: OpenGraphImageProps) {
  const { slug } = await params;
  let title = "PulseFunnel";
  let description = "Página de captación y pruebas A/B";

  try {
    const db = getDb();
    const [campaign] = await db
      .select({ id: campaigns.id, name: campaigns.name })
      .from(campaigns)
      .where(eq(campaigns.slug, slug))
      .limit(1);

    if (campaign) {
      const [variantA] = await db
        .select({
          headline: variants.headline,
          subheadline: variants.subheadline,
        })
        .from(variants)
        .where(
          and(eq(variants.campaignId, campaign.id), eq(variants.key, "A")),
        )
        .limit(1);
      title = variantA?.headline ?? campaign.name;
      description = variantA?.subheadline ?? description;
    }
  } catch {
    // A generic card keeps link previews working while the database is down.
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px",
          backgroundColor: "#1d4ed8",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 700, opacity: 0.85 }}>
          PulseFunnel
        </div>
        <div
          style={{
            marginTop: 20,
            fontSize: 60,
            fontWeight: 800,
            lineHeight: 1.1,
          }}
        >
          {title.slice(0, 110)}
        </div>
        <div
          style={{
            marginTop: 22,
            fontSize: 30,
            lineHeight: 1.3,
            opacity: 0.92,
          }}
        >
          {description.slice(0, 180)}
        </div>
      </div>
    ),
    size,
  );
}
