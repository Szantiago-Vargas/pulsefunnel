import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db/index";
import { campaigns, events, leads, visitors } from "@/db/schema";
import { resolveLeadOutcome } from "@/lib/dedup";
import { readJsonBody } from "@/lib/http";
import { leadPayloadSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  const body = await readJsonBody(request);
  const parsed = leadPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue
          ? firstIssue.message
          : "Revisa el correo e inténtalo de nuevo.",
      },
      { status: 400 },
    );
  }

  const cookieStore = await cookies();
  const visitorToken = cookieStore.get("pf_vid")?.value;
  if (!visitorToken) {
    return NextResponse.json(
      { error: "No se pudo identificar al visitante." },
      { status: 401 },
    );
  }

  const db = getDb();
  try {
    const [campaign] = await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.slug, parsed.data.slug))
      .limit(1);

    if (!campaign || campaign.status !== "active") {
      return NextResponse.json(
        { error: "Campaña no encontrada." },
        { status: 404 },
      );
    }

    const [visitor] = await db
      .select()
      .from(visitors)
      .where(
        and(
          eq(visitors.visitorToken, visitorToken),
          eq(visitors.campaignId, campaign.id),
        ),
      )
      .limit(1);

    if (!visitor) {
      return NextResponse.json(
        { error: "Visitante no encontrado para esta campaña." },
        { status: 404 },
      );
    }

    const outcome = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(leads)
        .values({
          campaignId: visitor.campaignId,
          visitorId: visitor.id,
          email: parsed.data.email,
          variantKey: visitor.variantKey,
          utmSource: visitor.utmSource,
          utmMedium: visitor.utmMedium,
          utmCampaign: visitor.utmCampaign,
        })
        .onConflictDoNothing()
        .returning({ id: leads.id });

      const leadOutcome = resolveLeadOutcome(inserted.length);
      if (leadOutcome === "duplicate") {
        return leadOutcome;
      }

      await tx.insert(events).values({
        campaignId: visitor.campaignId,
        visitorId: visitor.id,
        variantKey: visitor.variantKey,
        type: "form_submit",
        params: {},
      });

      return leadOutcome;
    });

    const isDuplicate = outcome === "duplicate";
    return NextResponse.json(
      { ok: true, duplicate: isDuplicate },
      { status: isDuplicate ? 200 : 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "No se pudo completar el registro. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
