import { and, asc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/index";
import { campaigns, events, leads, visitors } from "@/db/schema";
import { isAdminRequest } from "@/lib/admin";
import { buildCsv } from "@/lib/csv";
import { sanitizeEventParams } from "@/lib/events";
import { resolveDateRange } from "@/lib/filters";
import { exportQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  if (!isAdminRequest(request)) {
    return NextResponse.json(
      { error: "Debes iniciar sesión como administrador para exportar datos." },
      { status: 401 },
    );
  }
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
  const dateRange = resolveDateRange(parsed.data);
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
        .innerJoin(visitors, eq(visitors.id, leads.visitorId))
        .where(
          and(
            eq(leads.campaignId, campaignId),
            parsed.data.sample === "sample"
              ? eq(visitors.isSample, true)
              : parsed.data.sample === "real"
                ? eq(visitors.isSample, false)
                : undefined,
            dateRange.from
              ? gte(leads.createdAt, dateRange.from)
              : undefined,
            dateRange.to ? lte(leads.createdAt, dateRange.to) : undefined,
            parsed.data.utm_source === "(direct)"
              ? or(
                  isNull(leads.utmSource),
                  eq(leads.utmSource, "(direct)"),
                )
              : parsed.data.utm_source
                ? eq(leads.utmSource, parsed.data.utm_source)
                : undefined,
            parsed.data.utm_medium === "(none)"
              ? or(
                  isNull(leads.utmMedium),
                  eq(leads.utmMedium, "(none)"),
                )
              : parsed.data.utm_medium
                ? eq(leads.utmMedium, parsed.data.utm_medium)
                : undefined,
            parsed.data.utm_campaign
              ? eq(leads.utmCampaign, parsed.data.utm_campaign)
              : undefined,
          ),
        )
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
        .innerJoin(visitors, eq(visitors.id, events.visitorId))
        .where(
          and(
            eq(events.campaignId, campaignId),
            parsed.data.sample === "sample"
              ? eq(visitors.isSample, true)
              : parsed.data.sample === "real"
                ? eq(visitors.isSample, false)
                : undefined,
            dateRange.from
              ? gte(events.createdAt, dateRange.from)
              : undefined,
            dateRange.to ? lte(events.createdAt, dateRange.to) : undefined,
            parsed.data.utm_source === "(direct)"
              ? or(
                  isNull(visitors.utmSource),
                  eq(visitors.utmSource, "(direct)"),
                )
              : parsed.data.utm_source
                ? eq(visitors.utmSource, parsed.data.utm_source)
                : undefined,
            parsed.data.utm_medium === "(none)"
              ? or(
                  isNull(visitors.utmMedium),
                  eq(visitors.utmMedium, "(none)"),
                )
              : parsed.data.utm_medium
                ? eq(visitors.utmMedium, parsed.data.utm_medium)
                : undefined,
            parsed.data.utm_campaign
              ? eq(visitors.utmCampaign, parsed.data.utm_campaign)
              : undefined,
          ),
        )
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
