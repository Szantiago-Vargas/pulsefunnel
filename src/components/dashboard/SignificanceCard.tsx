import { Sigma } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  MINIMUM_VISITS_PER_VARIANT,
  type TwoProportionZTestResult,
} from "@/lib/statistics";

interface SignificanceCardProps {
  result: TwoProportionZTestResult;
  visitsA: number;
  visitsB: number;
}

function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(2).replace(".", ",")}%`;
}

function formatUplift(result: TwoProportionZTestResult): string {
  if (result.conversionRateA === 0) {
    return "—";
  }
  const value = result.relativeUplift * 100;
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(1).replace(".", ",")}%`;
}

function formatPValue(pValue: number): string {
  if (pValue < 0.001) {
    return "< 0,001";
  }
  return pValue.toFixed(4).replace(".", ",");
}

export function SignificanceCard({
  result,
  visitsA,
  visitsB,
}: SignificanceCardProps) {
  const hasMinimumSample =
    visitsA >= MINIMUM_VISITS_PER_VARIANT &&
    visitsB >= MINIMUM_VISITS_PER_VARIANT;

  const metrics = [
    { label: "Nivel de confianza", value: "95 %" },
    { label: "Valor p", value: formatPValue(result.pValue) },
    {
      label: "Puntaje z",
      value: result.zScore.toFixed(2).replace(".", ","),
    },
    { label: "Mejora relativa (B frente a A)", value: formatUplift(result) },
    { label: "Conversión de la variante A", value: formatRate(result.conversionRateA) },
    { label: "Conversión de la variante B", value: formatRate(result.conversionRateB) },
  ];

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Sigma className="h-5 w-5 text-primary" aria-hidden="true" />
            Significancia estadística
          </CardTitle>
          {result.winner ? (
            <Badge>
              La variante {result.winner} lidera con diferencia significativa
            </Badge>
          ) : hasMinimumSample ? (
            <Badge variant="outline">
              Sin diferencia significativa por ahora
            </Badge>
          ) : (
            <Badge variant="secondary">Todavía recopilando datos</Badge>
          )}
        </div>
        <CardDescription>
          Prueba z para dos proporciones al 95 % de confianza. Compara la
          conversión global de la variante A frente a la B.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      </CardContent>
    </Card>
  );
}
