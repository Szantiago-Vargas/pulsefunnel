import { Sigma } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDecimalEs, formatPercentEs } from "@/lib/format";
import {
  hasSufficientSample,
  MINIMUM_VISITS_PER_VARIANT,
  type TwoProportionZTestResult,
} from "@/lib/statistics";

export interface CampaignSignificance {
  campaignId: string;
  campaignName: string;
  result: TwoProportionZTestResult;
  visitsA: number;
  visitsB: number;
}

interface SignificanceCardProps {
  campaigns: CampaignSignificance[];
}

function formatRate(rate: number): string {
  return formatPercentEs(rate * 100);
}

function formatUplift(result: TwoProportionZTestResult): string {
  if (result.conversionRateA === 0) {
    return "—";
  }
  const value = result.relativeUplift * 100;
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${formatPercentEs(Math.abs(value), 1)}`;
}

function formatPValue(pValue: number): string {
  if (pValue < 0.001) {
    return "< 0,001";
  }
  return formatDecimalEs(pValue, 4);
}

function verdictBadge(
  result: TwoProportionZTestResult,
  visitsA: number,
  visitsB: number,
) {
  const hasMinimumSample = hasSufficientSample(visitsA, visitsB);

  if (result.winner) {
    return (
      <Badge>
        La variante {result.winner} lidera con diferencia significativa
      </Badge>
    );
  }
  if (!hasMinimumSample) {
    return <Badge variant="secondary">Datos insuficientes todavía</Badge>;
  }
  return (
    <Badge variant="outline">Sin diferencia significativa por ahora</Badge>
  );
}

function CampaignSignificanceSection({
  entry,
}: {
  entry: CampaignSignificance;
}) {
  const { result, visitsA, visitsB } = entry;
  const upliftValue = hasSufficientSample(visitsA, visitsB)
    ? formatUplift(result)
    : "No concluyente";
  const metrics = [
    { label: "Nivel de confianza", value: formatPercentEs(95, 0) },
    { label: "Valor p", value: formatPValue(result.pValue) },
    {
      label: "Puntaje z",
      value: formatDecimalEs(result.zScore),
    },
    { label: "Mejora relativa (B frente a A)", value: upliftValue },
    {
      label: "Conversión de la variante A",
      value: formatRate(result.conversionRateA),
    },
    {
      label: "Conversión de la variante B",
      value: formatRate(result.conversionRateB),
    },
  ];

  return (
    <section
      aria-label={`Significancia de la campaña ${entry.campaignName}`}
      className="space-y-3 rounded-lg border p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{entry.campaignName}</h3>
        {verdictBadge(result, visitsA, visitsB)}
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-lg border p-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {metric.label}
            </dt>
            <dd className="mt-1 text-lg font-semibold">{metric.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">
        Visitas registradas: variante A {visitsA.toLocaleString("es")} ·
        variante B {visitsB.toLocaleString("es")}. Se necesitan al menos{" "}
        {MINIMUM_VISITS_PER_VARIANT} visitas por variante para declarar un
        ganador.
      </p>
    </section>
  );
}

export function SignificanceCard({ campaigns }: SignificanceCardProps) {
  return (
    <Card>
      <CardHeader className="gap-3">
        <CardTitle className="flex items-center gap-2">
          <Sigma className="h-5 w-5 text-primary" aria-hidden="true" />
          Significancia estadística por campaña
        </CardTitle>
        <CardDescription>
          Prueba z para dos proporciones al 95% de confianza, calculada por
          separado para cada campaña según los filtros aplicados.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {campaigns.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aún no hay campañas para analizar.
          </p>
        ) : (
          campaigns.map((entry) => (
            <CampaignSignificanceSection
              key={entry.campaignId}
              entry={entry}
            />
          ))
        )}
      </CardContent>
    </Card>
  );
}
