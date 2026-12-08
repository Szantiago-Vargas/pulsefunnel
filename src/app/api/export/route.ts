import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/index";
import { campaigns, events, leads } from "@/db/schema";
import { buildCsv } from "@/lib/csv";
import { sanitizeEventParams } from "@/lib/events";
import { exportQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const searchParams = new URL(request.url).searchParams;
  const parsed = exportQuerySchema.safeParse(
    Object.fromEntries(searchParams.entries()),
  );
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue
          ? firstIssue.message
          : "Los parámetros de exportación no son válidos.",
      },
      { status: 400 },
    );
  }

  const { campaignId, type } = parsed.data;
  const db = getDb();

  try {
    const [campaign] = await db
      .select({ id: campaigns.id, slug: campaigns.slug })
      .from(campaigns)
      .where(eq(campaigns.id, campaignId))
      .limit(1);

    if (!campaign) {
      return NextResponse.json(
        { error: "Campaña no encontrada." },
        { status: 404 },
      );
    }

    let csv: string;
    if (type === "leads") {
      const rows = await db
        .select({
          createdAt: leads.createdAt,
          email: leads.email,
          variantKey: leads.variantKey,
          utmSource: leads.utmSource,
          utmMedium: leads.utmMedium,
          utmCampaign: leads.utmCampaign,
        })
        .from(leads)
        .where(eq(leads.campaignId, campaignId))
        .orderBy(asc(leads.createdAt));

      csv = buildCsv(
        [
          "Fecha de registro",
          "Correo electrónico",
          "Variante",
          "UTM source",
          "UTM medium",
          "UTM campaign",
        ],
        rows.map((row) => [
          row.createdAt,
          row.email,
          row.variantKey,
          row.utmSource ?? "",
          row.utmMedium ?? "",
          row.utmCampaign ?? "",
        ]),
      );
    } else {
      const rows = await db
        .select({
          createdAt: events.createdAt,
          type: events.type,
          variantKey: events.variantKey,
          params: events.params,
        })
        .from(events)
        .where(eq(events.campaignId, campaignId))
        .orderBy(asc(events.createdAt));

      csv = buildCsv(
        ["Fecha", "Tipo de evento", "Variante", "Parámetros"],
        rows.map((row) => [
          row.createdAt,
          row.type,
          row.variantKey,
          JSON.stringify(sanitizeEventParams(row.params)),
        ]),
      );
    }

    // The BOM helps spreadsheet apps detect UTF-8 so Spanish characters in
    // exported headlines and emails render correctly instead of mojibake.
    return new NextResponse(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="pulsefunnel-${type}-${campaign.slug}.csv"`,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo generar la exportación." },
      { status: 503 },
    );
  }
}
