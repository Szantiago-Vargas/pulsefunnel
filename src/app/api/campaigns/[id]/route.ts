import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/index";
import { campaigns, variants } from "@/db/schema";
import { isAdminRequest } from "@/lib/admin";
import { toCampaignData } from "@/lib/campaigns";
import { readJsonBody } from "@/lib/http";
import {
  campaignIdParamSchema,
  normalizePatchVariants,
  patchCampaignSchema,
} from "@/lib/schemas";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  if (!isAdminRequest(request)) {
    return NextResponse.json(
      { error: "Debes iniciar sesión como administrador para editar campañas." },
      { status: 401 },
    );
  }
  const rawParams = await context.params;
  const paramsParsed = campaignIdParamSchema.safeParse(rawParams);
  if (!paramsParsed.success) {
    return NextResponse.json(
      { error: "El identificador de la campaña no es válido." },
      { status: 400 },
    );
  }
  const { id } = paramsParsed.data;

  const body = await readJsonBody(request);
  const parsed = patchCampaignSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue
          ? firstIssue.message
          : "Revisa los datos e inténtalo de nuevo.",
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
    const [existing] = await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json(
        { error: "Campaña no encontrada." },
        { status: 404 },
      );
    }

    if (input.slug && input.slug !== existing.slug) {
      const slugInUse = await db
        .select({ id: campaigns.id })
        .from(campaigns)
        .where(eq(campaigns.slug, input.slug))
        .limit(1);
      if (slugInUse.length > 0) {
        return NextResponse.json(
          { error: "Ya existe una campaña con esa ruta. Elige otra distinta." },
          { status: 409 },
        );
      }
    }

    const updated = await db.transaction(async (tx) => {
      const hasCampaignUpdate =
        input.name !== undefined ||
        input.slug !== undefined ||
        input.status !== undefined;

      let campaign = existing;
      if (hasCampaignUpdate) {
        // Skipping the update for variant-only patches avoids generating an
        // UPDATE with an empty SET clause, which PostgreSQL rejects.
        const [updatedCampaign] = await tx
          .update(campaigns)
          .set({
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.slug !== undefined ? { slug: input.slug } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
          })
          .where(eq(campaigns.id, id))
          .returning();

        if (!updatedCampaign) {
          throw new Error("No se pudo actualizar la campaña.");
        }
        campaign = updatedCampaign;
      }

      const variantsToUpsert = normalizePatchVariants(input);
      for (const variant of variantsToUpsert) {
        await tx
          .insert(variants)
          .values({
            campaignId: campaign.id,
            key: variant.key,
            headline: variant.headline,
            subheadline: variant.subheadline,
            ctaText: variant.ctaText,
          })
          .onConflictDoUpdate({
            target: [variants.campaignId, variants.key],
            set: {
              headline: variant.headline,
              subheadline: variant.subheadline,
              ctaText: variant.ctaText,
            },
          });
      }

      const campaignVariants = await tx
        .select()
        .from(variants)
        .where(eq(variants.campaignId, campaign.id))
        .orderBy(asc(variants.key));

      return toCampaignData(campaign, campaignVariants);
    });

    return NextResponse.json({ campaign: updated });
  } catch {
    return NextResponse.json(
      { error: "No se pudo actualizar la campaña. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
