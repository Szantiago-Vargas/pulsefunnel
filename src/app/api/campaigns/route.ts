import { asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/index";
import { campaigns, variants } from "@/db/schema";
import { isAdminRequest } from "@/lib/admin";
import { toCampaignData, type CampaignData } from "@/lib/campaigns";
import { readJsonBody } from "@/lib/http";
import { createCampaignSchema, normalizeCreateVariants } from "@/lib/schemas";

export const dynamic = "force-dynamic";

async function loadCampaignsWithVariants(): Promise<CampaignData[]> {
  const db = getDb();
  const campaignRows = await db
    .select()
    .from(campaigns)
    .orderBy(desc(campaigns.createdAt));
  const variantRows = await db
    .select()
    .from(variants)
    .orderBy(asc(variants.campaignId), asc(variants.key));

  return campaignRows.map((campaign) =>
    toCampaignData(
      campaign,
      variantRows.filter((variant) => variant.campaignId === campaign.id),
    ),
  );
}

export async function GET(): Promise<NextResponse> {
  try {
    const data = await loadCampaignsWithVariants();
    return NextResponse.json({ campaigns: data });
  } catch {
    return NextResponse.json(
      { error: "No se pudo cargar la base de datos." },
      { status: 503 },
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isAdminRequest(request)) {
    return NextResponse.json(
      { error: "Debes iniciar sesión como administrador para crear campañas." },
      { status: 401 },
    );
  }
  const body = await readJsonBody(request);
  const parsed = createCampaignSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue
          ? firstIssue.message
          : "Revisa los datos de la campaña e inténtalo de nuevo.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const db = getDb();

  try {
    const existing = await db
      .select({ id: campaigns.id })
      .from(campaigns)
      .where(eq(campaigns.slug, input.slug))
      .limit(1);
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Ya existe una campaña con esa ruta. Elige otra distinta." },
        { status: 409 },
      );
    }

    const created = await db.transaction(async (tx) => {
      const [campaign] = await tx
        .insert(campaigns)
        .values({
          name: input.name,
          slug: input.slug,
          status: input.status ?? "draft",
        })
        .returning();

      if (!campaign) {
        throw new Error("No se pudo crear la campaña.");
      }

      const insertedVariants = await tx
        .insert(variants)
        .values(
          normalizeCreateVariants(input).map((variant) => ({
            campaignId: campaign.id,
            key: variant.key,
            headline: variant.headline,
            subheadline: variant.subheadline,
            ctaText: variant.ctaText,
          })),
        )
        .returning();

      return toCampaignData(campaign, insertedVariants);
    });

    return NextResponse.json({ campaign: created }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "No se pudo crear la campaña. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
