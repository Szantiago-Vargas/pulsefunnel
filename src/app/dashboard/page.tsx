import { asc, count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import type { Metadata } from "next";
import { BarChart3, MousePointerClick, TrendingUp, Users } from "lucide-react";
import { CampaignManager } from "@/components/dashboard/CampaignManager";
import { EventInspector } from "@/components/inspector/EventInspector";
import { DemoSeedButton } from "@/components/dashboard/DemoSeedButton";
import { ExportButtons } from "@/components/dashboard/ExportButtons";
import { FunnelChart, type FunnelStep } from "@/components/dashboard/FunnelChart";
import { SignificanceCard } from "@/components/dashboard/SignificanceCard";
import { UtmBuilder } from "@/components/dashboard/UtmBuilder";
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
import { campaigns, events, variants } from "@/db/schema";
import { toCampaignData, type VariantKey } from "@/lib/campaigns";
import { sanitizeEventParams, type InspectorEventData } from "@/lib/events";
import { twoProportionZTest } from "@/lib/statistics";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panel de control | PulseFunnel",
  description:
    "Gestiona campañas, genera enlaces con seguimiento UTM y compara el rendimiento de las variantes A y B.",
  alternates: {
    canonical: "/dashboard",
  },
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Panel de control | PulseFunnel",
    description:
      "Gestiona campañas, genera enlaces con seguimiento UTM y compara el rendimiento de las variantes A y B.",
    type: "website",
    url: "/dashboard",
    siteName: "PulseFunnel",
  },
};

function formatPercent(value: number): string {
  return `${value.toFixed(2).replace(".", ",")}%`;
}

export default async function DashboardPage() {
  const db = getDb();

  const campaignRows = await db
    .select()
    .from(campaigns)
    .orderBy(desc(campaigns.createdAt));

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
    .groupBy(events.campaignId, events.variantKey, events.type);

  const leadAggregates = await db
    .select({
      campaignId: events.campaignId,
      variantKey: events.variantKey,
      total: count(),
    })
    .from(events)
    .where(eq(events.type, "form_submit"))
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

  const totalsByVariant = (["A", "B"] as VariantKey[]).map((variantKey) => {
    const rows = variantAnalytics.filter(
      (row) => row.variantKey === variantKey,
    );
    return {
      variantKey,
      visits: rows.reduce((sum, row) => sum + row.visits, 0),
      conversions: rows.reduce((sum, row) => sum + row.leads, 0),
    };
  });
  const totalsA = totalsByVariant.find((row) => row.variantKey === "A") ?? {
    visits: 0,
    conversions: 0,
  };
  const totalsB = totalsByVariant.find((row) => row.variantKey === "B") ?? {
    visits: 0,
    conversions: 0,
  };
  const significance = twoProportionZTest({
    visitsA: totalsA.visits,
    conversionsA: totalsA.conversions,
    visitsB: totalsB.visits,
    conversionsB: totalsB.conversions,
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
          <h1 className="text-3xl font-bold tracking-tight">
            Panel de control
          </h1>
          <p className="max-w-2xl text-muted-foreground">
            Gestiona tus campañas, genera enlaces con seguimiento UTM y
            compara el rendimiento de las variantes A y B.
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <DemoSeedButton />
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
          <ExportButtons
            campaigns={campaignData.map((campaign) => ({
              id: campaign.id,
              name: campaign.name,
              slug: campaign.slug,
            }))}
          />

          <SignificanceCard
            result={significance}
            visitsA={totalsA.visits}
            visitsB={totalsB.visits}
          />

          <Card>
            <CardHeader>
              <CardTitle>Embudo de conversión</CardTitle>
              <CardDescription>
                Visitas, clics en el botón y registros de todas las campañas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FunnelChart data={funnelData} />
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
        </TabsContent>

        <TabsContent value="campanas">
          <CampaignManager initialCampaigns={campaignData} />
        </TabsContent>

        <TabsContent value="utm">
          <UtmBuilder
            campaigns={campaignData.map((campaign) => ({
              id: campaign.id,
              name: campaign.name,
              slug: campaign.slug,
            }))}
          />
        </TabsContent>
      </Tabs>
        </div>

        <EventInspector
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
