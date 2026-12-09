import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import Link from "next/link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { BarChart3, MousePointerClick, TrendingUp, Users } from "lucide-react";
import { ADMIN_COOKIE_NAME, verifyAdminSessionValue } from "@/lib/admin";
import { AdminLogin } from "@/components/dashboard/AdminLogin";
import { DemoSeedButton } from "@/components/dashboard/DemoSeedButton";
import { ExportButtons } from "@/components/dashboard/ExportButtons";
import type { FunnelStep } from "@/components/dashboard/FunnelChart";
import { FilterBar } from "@/components/dashboard/FilterBar";
import {
  LazyCampaignManager,
  LazyEventInspector,
  LazyFunnelChart,
  LazyUtmBuilder,
} from "@/components/dashboard/LazyPanels";
import { SignificanceCard } from "@/components/dashboard/SignificanceCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getDb } from "@/db/index";
import { campaigns, events, variants, visitors } from "@/db/schema";
import { toCampaignData, type VariantKey } from "@/lib/campaigns";
import { sanitizeEventParams, type InspectorEventData } from "@/lib/events";
import { formatPercentEs } from "@/lib/format";
import {
  buildFilterSearchParams,
  resolveDateRange,
  resolveSampleFilter,
} from "@/lib/filters";
import { dashboardFiltersSchema } from "@/lib/schemas";
import { isIndexingAllowed } from "@/lib/site";
import { twoProportionZTest } from "@/lib/statistics";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panel de control | PulseFunnel",
  description:
    "Gestiona campañas, genera enlaces con seguimiento UTM y compara el rendimiento de las variantes A y B.",
  alternates: {
    canonical: "/dashboard",
  },
  openGraph: {
    title: "Panel de control | PulseFunnel",
    description:
      "Gestiona campañas, genera enlaces con seguimiento UTM y compara el rendimiento de las variantes A y B.",
    type: "website",
    url: "/dashboard",
    siteName: "PulseFunnel",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Panel de control | PulseFunnel",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Panel de control | PulseFunnel",
    description:
      "Gestiona campañas, genera enlaces con seguimiento UTM y compara el rendimiento de las variantes A y B.",
    images: ["/opengraph-image"],
  },
  robots: isIndexingAllowed()
    ? { index: true, follow: true }
    : { index: false, follow: false },
};

function formatPercent(value: number): string {
  return formatPercentEs(value);
}

interface DashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const db = getDb();
  const rawSearchParams = await searchParams;
  const filterInput: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawSearchParams)) {
    const firstValue = Array.isArray(value) ? value[0] : value;
    if (firstValue !== undefined) {
      filterInput[key] = firstValue;
    }
  }
  const parsedFilters = dashboardFiltersSchema.safeParse(filterInput);
  const parsedFilterValues = parsedFilters.success
    ? parsedFilters.data
    : dashboardFiltersSchema.parse({});
  const cookieStore = await cookies();
  const isAdmin = verifyAdminSessionValue(
    cookieStore.get(ADMIN_COOKIE_NAME)?.value,
  );

  const campaignRows = await db
    .select()
    .from(campaigns)
    .orderBy(desc(campaigns.createdAt));

  const filters = {
    ...parsedFilterValues,
    sample: resolveSampleFilter(
      "sample" in filterInput ? parsedFilterValues.sample : undefined,
      campaignRows.some((campaign) => campaign.isSample),
    ),
  };
  const dateRange = resolveDateRange(filters);
  const exportFilterParams = buildFilterSearchParams(filters).toString();
  const exportFilterSuffix = exportFilterParams
    ? `&${exportFilterParams}`
    : "";

  const variantRows = await db
    .select()
    .from(variants)
    .orderBy(asc(variants.campaignId), asc(variants.key));

  const campaignData = campaignRows.map((campaign) =>
    toCampaignData(
      campaign,
      variantRows.filter((variant) => variant.campaignId === campaign.id),
    ),
  );

  const utmSourceRows = await db
    .selectDistinct({ value: visitors.utmSource })
    .from(visitors)
    .where(isNotNull(visitors.utmSource))
    .orderBy(asc(visitors.utmSource));
  const utmMediumRows = await db
    .selectDistinct({ value: visitors.utmMedium })
    .from(visitors)
    .where(isNotNull(visitors.utmMedium))
    .orderBy(asc(visitors.utmMedium));
  const utmCampaignRows = await db
    .selectDistinct({ value: visitors.utmCampaign })
    .from(visitors)
    .where(isNotNull(visitors.utmCampaign))
    .orderBy(asc(visitors.utmCampaign));

  const utmOptions = {
    sources: utmSourceRows
      .map((row) => row.value)
      .filter((value): value is string => value !== null),
    mediums: utmMediumRows
      .map((row) => row.value)
      .filter((value): value is string => value !== null),
    campaigns: utmCampaignRows
      .map((row) => row.value)
      .filter((value): value is string => value !== null),
  };

  // Events carry no UTM columns, so attribution filters join the visitor's
  // first-touch values inside SQL instead of filtering rows in memory.
  const eventFilterConditions = and(
    filters.sample === "sample"
      ? eq(visitors.isSample, true)
      : filters.sample === "real"
        ? eq(visitors.isSample, false)
        : undefined,
    dateRange.from ? gte(events.createdAt, dateRange.from) : undefined,
    dateRange.to ? lte(events.createdAt, dateRange.to) : undefined,
    filters.utm_source === "(direct)"
      ? or(
          isNull(visitors.utmSource),
          eq(visitors.utmSource, "(direct)"),
        )
      : filters.utm_source
        ? eq(visitors.utmSource, filters.utm_source)
        : undefined,
    filters.utm_medium === "(none)"
      ? or(
          isNull(visitors.utmMedium),
          eq(visitors.utmMedium, "(none)"),
        )
      : filters.utm_medium
        ? eq(visitors.utmMedium, filters.utm_medium)
        : undefined,
    filters.utm_campaign
      ? eq(visitors.utmCampaign, filters.utm_campaign)
      : undefined,
  );

  // Aggregates are computed in SQL so the dashboard never loads raw events
  // into memory, regardless of how much traffic a campaign receives.
  const eventAggregates = await db
    .select({
      campaignId: events.campaignId,
      variantKey: events.variantKey,
      type: events.type,
      total: count(),
    })
    .from(events)
    .innerJoin(visitors, eq(visitors.id, events.visitorId))
    .where(eventFilterConditions)
    .groupBy(events.campaignId, events.variantKey, events.type);

  const leadAggregates = await db
    .select({
      campaignId: events.campaignId,
      variantKey: events.variantKey,
      total: count(),
    })
    .from(events)
    .innerJoin(visitors, eq(visitors.id, events.visitorId))
    .where(and(eq(events.type, "form_submit"), eventFilterConditions))
    .groupBy(events.campaignId, events.variantKey);

  function eventTotal(
    campaignId: string,
    variantKey: VariantKey,
    type: "page_view" | "cta_click" | "form_submit",
  ): number {
    const row = eventAggregates.find(
      (item) =>
        item.campaignId === campaignId &&
        item.variantKey === variantKey &&
        item.type === type,
    );
    return row?.total ?? 0;
  }

  const variantAnalytics = campaignData.flatMap((campaign) =>
    (["A", "B"] as VariantKey[]).map((variantKey) => {
      const visits = eventTotal(campaign.id, variantKey, "page_view");
      const clicks = eventTotal(campaign.id, variantKey, "cta_click");
      const leads =
        leadAggregates.find(
          (item) =>
            item.campaignId === campaign.id && item.variantKey === variantKey,
        )?.total ?? eventTotal(campaign.id, variantKey, "form_submit");
      return {
        campaignId: campaign.id,
        campaignName: campaign.name,
        slug: campaign.slug,
        variantKey,
        visits,
        clicks,
        leads,
        conversionRate: visits > 0 ? (leads / visits) * 100 : 0,
      };
    }),
  );

  // Missing attribution is grouped under the standard analytics placeholders
  // so no-UTM visitors merge with literal (direct)/(none) sample rows.
  const utmBreakdownRows = await db
    .select({
      utmSource: sql<string>`coalesce(${visitors.utmSource}, '(direct)')`,
      utmMedium: sql<string>`coalesce(${visitors.utmMedium}, '(none)')`,
      utmCampaign: visitors.utmCampaign,
      type: events.type,
      total: count(),
    })
    .from(events)
    .innerJoin(visitors, eq(visitors.id, events.visitorId))
    .where(eventFilterConditions)
    .groupBy(
      sql`coalesce(${visitors.utmSource}, '(direct)')`,
      sql`coalesce(${visitors.utmMedium}, '(none)')`,
      visitors.utmCampaign,
      events.type,
    )
    .orderBy(desc(count()));

  const utmBreakdownByKey = new Map<
    string,
    {
      utmSource: string | null;
      utmMedium: string | null;
      utmCampaign: string | null;
      visits: number;
      clicks: number;
      leads: number;
    }
  >();
  for (const row of utmBreakdownRows) {
    const key = JSON.stringify([row.utmSource, row.utmMedium, row.utmCampaign]);
    const existing = utmBreakdownByKey.get(key) ?? {
      utmSource: row.utmSource,
      utmMedium: row.utmMedium,
      utmCampaign: row.utmCampaign,
      visits: 0,
      clicks: 0,
      leads: 0,
    };
    if (row.type === "page_view") {
      existing.visits += row.total;
    } else if (row.type === "cta_click") {
      existing.clicks += row.total;
    } else {
      existing.leads += row.total;
    }
    utmBreakdownByKey.set(key, existing);
  }
  const utmBreakdown = [...utmBreakdownByKey.values()].map((row) => ({
    ...row,
    conversionRate: row.visits > 0 ? (row.leads / row.visits) * 100 : 0,
  }));

  const totalVisits = variantAnalytics.reduce(
    (sum, row) => sum + row.visits,
    0,
  );
  const totalClicks = variantAnalytics.reduce(
    (sum, row) => sum + row.clicks,
    0,
  );
  const totalLeads = variantAnalytics.reduce((sum, row) => sum + row.leads, 0);
  const overallConversion =
    totalVisits > 0 ? (totalLeads / totalVisits) * 100 : 0;

  // Significance is computed per campaign because pooling variants across
  // campaigns with different baselines would distort each A/B comparison.
  const significanceByCampaign = campaignData.map((campaign) => {
    const rowA = variantAnalytics.find(
      (row) => row.campaignId === campaign.id && row.variantKey === "A",
    );
    const rowB = variantAnalytics.find(
      (row) => row.campaignId === campaign.id && row.variantKey === "B",
    );
    const visitsA = rowA?.visits ?? 0;
    const visitsB = rowB?.visits ?? 0;
    return {
      campaignId: campaign.id,
      campaignName: campaign.name,
      visitsA,
      visitsB,
      result: twoProportionZTest({
        visitsA,
        conversionsA: rowA?.leads ?? 0,
        visitsB,
        conversionsB: rowB?.leads ?? 0,
      }),
    };
  });

  const funnelData: FunnelStep[] = [
    { name: "Visitas", value: totalVisits },
    { name: "Clics en el botón", value: totalClicks },
    { name: "Registros", value: totalLeads },
  ];

  const stats = [
    {
      icon: Users,
      label: "Visitas totales",
      value: totalVisits.toLocaleString("es"),
    },
    {
      icon: MousePointerClick,
      label: "Clics en el botón",
      value: totalClicks.toLocaleString("es"),
    },
    {
      icon: BarChart3,
      label: "Registros",
      value: totalLeads.toLocaleString("es"),
    },
    {
      icon: TrendingUp,
      label: "Conversión global",
      value: formatPercent(overallConversion),
    },
  ];

  const recentEventRows = await db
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
    .orderBy(desc(events.createdAt))
    .limit(30);

  const initialEvents: InspectorEventData[] = recentEventRows.map((row) => ({
    id: row.id,
    campaignId: row.campaignId,
    campaignName: row.campaignName,
    campaignSlug: row.campaignSlug,
    variantKey: row.variantKey,
    type: row.type,
    params: sanitizeEventParams(row.params),
    createdAt: row.createdAt.toISOString(),
  }));

  return (
    <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">
              Panel de control
            </h1>
            {campaignData.some((campaign) => campaign.isSample) ? (
              <Badge variant="outline">Datos de ejemplo</Badge>
            ) : null}
          </div>
          <p className="max-w-2xl text-muted-foreground">
            Gestiona tus campañas, genera enlaces con seguimiento UTM y
            compara el rendimiento de las variantes A y B.
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <AdminLogin isAdmin={isAdmin} />
          <DemoSeedButton isAdmin={isAdmin} />
          <Button asChild variant="outline">
            <Link href="/">Volver al inicio</Link>
          </Button>
        </div>
      </header>

      <section
        aria-label="Resumen general"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.label}
              </CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
      <Tabs defaultValue="analitica" className="space-y-6">
        <TabsList>
          <TabsTrigger value="analitica">Analítica</TabsTrigger>
          <TabsTrigger value="campanas">Campañas</TabsTrigger>
          <TabsTrigger value="utm">Constructor UTM</TabsTrigger>
        </TabsList>

        <TabsContent value="analitica" className="space-y-6">
          <FilterBar
            initialValues={{
              preset: filters.preset,
              sample: filters.sample,
              from: filters.from ?? "",
              to: filters.to ?? "",
              utmSource: filters.utm_source ?? "",
              utmMedium: filters.utm_medium ?? "",
              utmCampaign: filters.utm_campaign ?? "",
            }}
            options={utmOptions}
          />

          <ExportButtons
            isAdmin={isAdmin}
            filterSuffix={exportFilterSuffix}
            campaigns={campaignData.map((campaign) => ({
              id: campaign.id,
              name: campaign.name,
              slug: campaign.slug,
            }))}
          />

          <SignificanceCard campaigns={significanceByCampaign} />

          <Card>
            <CardHeader>
              <CardTitle>Embudo de conversión</CardTitle>
              <CardDescription>
                Visitas, clics en el botón y registros según los filtros
                aplicados.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LazyFunnelChart data={funnelData} />
              <div className="sr-only">
                <Table>
                  <caption>Datos del embudo de conversión</caption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Etapa</TableHead>
                      <TableHead>Cantidad</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {funnelData.map((step) => (
                      <TableRow key={step.name}>
                        <TableCell>{step.name}</TableCell>
                        <TableCell>{step.value.toLocaleString("es")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Conversión por variante</CardTitle>
              <CardDescription>
                Comparación entre la variante A y la B de cada campaña.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {variantAnalytics.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aún no hay datos. Crea una campaña activa y compártela para
                  empezar a recibir visitas.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campaña</TableHead>
                      <TableHead>Variante</TableHead>
                      <TableHead className="text-right">Visitas</TableHead>
                      <TableHead className="text-right">Clics</TableHead>
                      <TableHead className="text-right">Registros</TableHead>
                      <TableHead className="text-right">Conversión</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {variantAnalytics.map((row) => (
                      <TableRow
                        key={`${row.campaignId}-${row.variantKey}`}
                      >
                        <TableCell className="font-medium">
                          {row.campaignName}
                        </TableCell>
                        <TableCell>{row.variantKey}</TableCell>
                        <TableCell className="text-right">
                          {row.visits.toLocaleString("es")}
                        </TableCell>
                        <TableCell className="text-right">
                          {row.clicks.toLocaleString("es")}
                        </TableCell>
                        <TableCell className="text-right">
                          {row.leads.toLocaleString("es")}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatPercent(row.conversionRate)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Resumen por UTM</CardTitle>
              <CardDescription>
                Visitas, clics y registros agrupados por la atribución UTM del
                primer contacto de cada visitante.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {utmBreakdown.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No hay datos para los filtros seleccionados.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Origen</TableHead>
                      <TableHead>Medio</TableHead>
                      <TableHead>Campaña UTM</TableHead>
                      <TableHead className="text-right">Visitas</TableHead>
                      <TableHead className="text-right">Clics</TableHead>
                      <TableHead className="text-right">Registros</TableHead>
                      <TableHead className="text-right">Conversión</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {utmBreakdown.map((row) => (
                      <TableRow
                        key={JSON.stringify([
                          row.utmSource,
                          row.utmMedium,
                          row.utmCampaign,
                        ])}
                      >
                        <TableCell>{row.utmSource ?? "(direct)"}</TableCell>
                        <TableCell>{row.utmMedium ?? "(none)"}</TableCell>
                        <TableCell>{row.utmCampaign ?? "Sin valor"}</TableCell>
                        <TableCell className="text-right">
                          {row.visits.toLocaleString("es")}
                        </TableCell>
                        <TableCell className="text-right">
                          {row.clicks.toLocaleString("es")}
                        </TableCell>
                        <TableCell className="text-right">
                          {row.leads.toLocaleString("es")}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatPercent(row.conversionRate)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="campanas">
          <LazyCampaignManager initialCampaigns={campaignData} isAdmin={isAdmin} />
        </TabsContent>

        <TabsContent value="utm">
          <LazyUtmBuilder
            campaigns={campaignData.map((campaign) => ({
              id: campaign.id,
              name: campaign.name,
              slug: campaign.slug,
            }))}
          />
        </TabsContent>
      </Tabs>
        </div>

        <LazyEventInspector
          initialEvents={initialEvents}
          campaigns={campaignData.map((campaign) => ({
            id: campaign.id,
            name: campaign.name,
          }))}
        />
      </div>
    </main>
  );
}
