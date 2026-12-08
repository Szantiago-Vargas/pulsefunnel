import { and, desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db/index";
import { campaigns, events, visitors } from "@/db/schema";
import { sanitizeEventParams, type InspectorEventData } from "@/lib/events";
import { readJsonBody } from "@/lib/http";
import { eventRateLimiter } from "@/lib/rate-limit";
import { eventPayloadSchema, eventQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const searchParams = new URL(request.url).searchParams;
  const parsed = eventQuerySchema.safeParse(
    Object.fromEntries(searchParams.entries()),
  );
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue
          ? firstIssue.message
          : "Los parámetros de consulta no son válidos.",
      },
      { status: 400 },
    );
  }

  const { campaignId, type, limit } = parsed.data;
  const db = getDb();

  try {
    const rows = await db
      .select({
        id: events.id,
        campaignId: events.campaignId,
        campaignName: campaigns.name,
        campaignSlug: campaigns.slug,
        variantKey: events.variantKey,
        type: events.type,
        params: events.params,
        createdAt: events.createdAt,
      })
      .from(events)
      .innerJoin(campaigns, eq(campaigns.id, events.campaignId))
      .where(
        and(
          campaignId ? eq(events.campaignId, campaignId) : undefined,
          type ? eq(events.type, type) : undefined,
        ),
      )
      .orderBy(desc(events.createdAt))
      .limit(limit);

    const inspectorEvents: InspectorEventData[] = rows.map((row) => ({
      id: row.id,
      campaignId: row.campaignId,
      campaignName: row.campaignName,
      campaignSlug: row.campaignSlug,
      variantKey: row.variantKey,
      type: row.type,
      params: sanitizeEventParams(row.params),
      createdAt: row.createdAt.toISOString(),
    }));

    return NextResponse.json({ events: inspectorEvents });
  } catch {
    return NextResponse.json(
      { error: "No se pudieron cargar los eventos." },
      { status: 503 },
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = await readJsonBody(request);
  const parsed = eventPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue
          ? firstIssue.message
          : "Los datos del evento no son válidos.",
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

    const rateLimitKey = `${visitor.id}:${parsed.data.type}`;
    if (!eventRateLimiter.check(rateLimitKey)) {
      return NextResponse.json(
        { error: "Demasiadas solicitudes. Inténtalo de nuevo en unos segundos." },
        { status: 429 },
      );
    }

    // Campaign and variant always come from the stored visitor row so a
    // client payload can never spoof attribution numbers.
    await db.insert(events).values({
      campaignId: visitor.campaignId,
      visitorId: visitor.id,
      variantKey: visitor.variantKey,
      type: parsed.data.type,
      params: parsed.data.params ?? {},
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "No se pudo registrar el evento. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
