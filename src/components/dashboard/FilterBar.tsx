"use client";

import { useState, type ChangeEvent } from "react";
import Link from "next/link";
import { Filter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DashboardFilters } from "@/lib/schemas";

export interface FilterBarInitialValues {
  preset: DashboardFilters["preset"];
  sample: DashboardFilters["sample"];
  from: string;
  to: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export interface FilterBarOptions {
  sources: string[];
  mediums: string[];
  campaigns: string[];
}

interface FilterBarProps {
  initialValues: FilterBarInitialValues;
  options: FilterBarOptions;
}

const SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

function UtmOptionsSelect({
  id,
  label,
  name,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        name={name}
        className={SELECT_CLASS}
        value={value}
        onChange={(event: ChangeEvent<HTMLSelectElement>) =>
          onChange(event.target.value)
        }
      >
        <option value="">Todos</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FilterBar({ initialValues, options }: FilterBarProps) {
  const [preset, setPreset] = useState(initialValues.preset);
  const [sample, setSample] = useState(initialValues.sample);
  const [from, setFrom] = useState(initialValues.from);
  const [to, setTo] = useState(initialValues.to);
  const [utmSource, setUtmSource] = useState(initialValues.utmSource);
  const [utmMedium, setUtmMedium] = useState(initialValues.utmMedium);
  const [utmCampaign, setUtmCampaign] = useState(
    initialValues.utmCampaign,
  );

  const hasActive =
    preset !== "all" ||
    sample !== "all" ||
    from.length > 0 ||
    to.length > 0 ||
    utmSource.length > 0 ||
    utmMedium.length > 0 ||
    utmCampaign.length > 0;

  function handlePresetChange(event: ChangeEvent<HTMLSelectElement>): void {
    const nextPreset = event.target.value as DashboardFilters["preset"];
    setPreset(nextPreset);
    if (nextPreset !== "custom") {
      // Presets describe a rolling window, so stale custom dates would make
      // the visible period contradict the selected preset.
      setFrom("");
      setTo("");
    }
  }

  function handleFromChange(event: ChangeEvent<HTMLInputElement>): void {
    setFrom(event.target.value);
    if (event.target.value) {
      setPreset("custom");
    }
  }

  function handleToChange(event: ChangeEvent<HTMLInputElement>): void {
    setTo(event.target.value);
    if (event.target.value) {
      setPreset("custom");
    }
  }

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">
            <Filter
              className="mr-2 inline-block h-4 w-4 text-primary"
              aria-hidden="true"
            />
            <span className="align-middle">Filtros de analítica</span>
          </CardTitle>
          {hasActive ? <Badge>Filtros activos</Badge> : null}
        </div>
        <CardDescription>
          El periodo y la atribución UTM se aplican a las métricas, al resumen
          por UTM y a las exportaciones CSV.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          method="get"
          action="/dashboard"
          className="space-y-4"
          aria-label="Filtros de analítica"
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="filter-preset">Periodo</Label>
              <select
                id="filter-preset"
                name="preset"
                className={SELECT_CLASS}
                value={preset}
                onChange={handlePresetChange}
              >
                <option value="all">Todo el historial</option>
                <option value="7d">Últimos 7 días</option>
                <option value="30d">Últimos 30 días</option>
                <option value="custom">Personalizado</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="filter-sample">Datos</Label>
              <select
                id="filter-sample"
                name="sample"
                className={SELECT_CLASS}
                value={sample}
                onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                  setSample(event.target.value as DashboardFilters["sample"])
                }
              >
                <option value="sample">Datos de ejemplo</option>
                <option value="real">Datos reales</option>
                <option value="all">Todos</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="filter-from">Desde</Label>
              <Input
                id="filter-from"
                name="from"
                type="date"
                value={from}
                onChange={handleFromChange}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="filter-to">Hasta</Label>
              <Input
                id="filter-to"
                name="to"
                type="date"
                value={to}
                onChange={handleToChange}
              />
            </div>
            <UtmOptionsSelect
              id="filter-utm-source"
              label="Origen (utm_source)"
              name="utm_source"
              value={utmSource}
              options={options.sources}
              onChange={setUtmSource}
            />
            <UtmOptionsSelect
              id="filter-utm-medium"
              label="Medio (utm_medium)"
              name="utm_medium"
              value={utmMedium}
              options={options.mediums}
              onChange={setUtmMedium}
            />
            <UtmOptionsSelect
              id="filter-utm-campaign"
              label="Campaña (utm_campaign)"
              name="utm_campaign"
              value={utmCampaign}
              options={options.campaigns}
              onChange={setUtmCampaign}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit">Aplicar filtros</Button>
            <Button asChild variant="ghost">
              <Link href="/dashboard">Limpiar filtros</Link>
            </Button>
            {preset === "custom" ? (
              <p className="text-sm text-muted-foreground">
                Rango personalizado: se usan las fechas Desde y Hasta indicadas.
              </p>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
