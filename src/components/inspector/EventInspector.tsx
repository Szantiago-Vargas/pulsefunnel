"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { InspectorEventData } from "@/lib/events";

type EventFilter = "all" | InspectorEventData["type"];

interface InspectorCampaignOption {
  id: string;
  name: string;
}

interface EventInspectorProps {
  initialEvents: InspectorEventData[];
  campaigns: InspectorCampaignOption[];
}

const FILTER_OPTIONS: Array<{ value: EventFilter; label: string }> = [
  { value: "all", label: "Todos" },
  { value: "page_view", label: "page_view" },
  { value: "cta_click", label: "cta_click" },
  { value: "form_submit", label: "form_submit" },
];

const POLL_INTERVAL_MS = 3000;

function isInspectorEventData(value: unknown): value is InspectorEventData {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { id: unknown }).id === "string" &&
    typeof (value as { type: unknown }).type === "string" &&
    typeof (value as { createdAt: unknown }).createdAt === "string" &&
    typeof (value as { params: unknown }).params === "object" &&
    (value as { params: unknown }).params !== null
  );
}

function formatRelativeTime(isoDate: string, nowMs: number): string {
  const diffSeconds = Math.round((nowMs - new Date(isoDate).getTime()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("es", {
    numeric: "auto",
    style: "short",
  });
  const absSeconds = Math.abs(diffSeconds);
  if (absSeconds < 60) {
    return formatter.format(-diffSeconds, "second");
  }
  if (absSeconds < 3600) {
    return formatter.format(-Math.round(diffSeconds / 60), "minute");
  }
  if (absSeconds < 86400) {
    return formatter.format(-Math.round(diffSeconds / 3600), "hour");
  }
  return formatter.format(-Math.round(diffSeconds / 86400), "day");
}

function formatExactTime(isoDate: string, nowMs: number | null): string {
  // Rendering the raw UTC slice before mount keeps server and first client
  // paint identical, avoiding hydration differences from local time zones.
  if (nowMs === null) {
    return isoDate.slice(11, 19);
  }
  return new Date(isoDate).toLocaleTimeString("es", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function ParamsPreview({ params }: { params: Record<string, unknown> }) {
  if (Object.keys(params).length === 0) {
    return <code className="text-[11px] text-muted-foreground">{"{}"}</code>;
  }
  const text = JSON.stringify(params, null, 2);
  const preview = text.length > 300 ? `${text.slice(0, 300)}…` : text;
  return (
    <pre className="max-h-32 overflow-auto rounded-md bg-muted/60 p-2 text-[11px] leading-relaxed">
      {preview}
    </pre>
  );
}

export function EventInspector({
  initialEvents,
  campaigns,
}: EventInspectorProps) {
  const [events, setEvents] = useState<InspectorEventData[]>(initialEvents);
  const [filter, setFilter] = useState<EventFilter>("all");
  const [campaignId, setCampaignId] = useState("all");
  const [isPaused, setIsPaused] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    // Server refreshes (for example after seeding) provide fresh rows, while
    // polling below remains the source of truth between refreshes.
    setEvents(initialEvents);
  }, [initialEvents]);

  useEffect(() => {
    if (isPaused) {
      return;
    }
    const controller = new AbortController();
    let cancelled = false;

    async function loadEvents(): Promise<void> {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({ limit: "30" });
        if (campaignId !== "all") {
          params.set("campaignId", campaignId);
        }
        if (filter !== "all") {
          params.set("type", filter);
        }
        const response = await fetch(`/api/events?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data: unknown = await response.json().catch(() => null);
        if (cancelled) {
          return;
        }
        if (!response.ok) {
          setError("No se pudieron cargar los eventos.");
          return;
        }
        const rows =
          typeof data === "object" &&
          data !== null &&
          "events" in data &&
          Array.isArray((data as { events: unknown }).events)
            ? (data as { events: unknown[] }).events.filter(
                isInspectorEventData,
              )
            : [];
        setEvents(rows);
        setError(null);
        setLastSync(new Date());
      } catch (caught) {
        if (
          !cancelled &&
          !(caught instanceof DOMException && caught.name === "AbortError")
        ) {
          setError("No se pudieron cargar los eventos.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadEvents();
    const interval = window.setInterval(loadEvents, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [campaignId, filter, isPaused]);

  async function handleManualRefresh(): Promise<void> {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ limit: "30" });
      if (campaignId !== "all") {
        params.set("campaignId", campaignId);
      }
      if (filter !== "all") {
        params.set("type", filter);
      }
      const response = await fetch(`/api/events?${params.toString()}`, {
        cache: "no-store",
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setError("No se pudieron cargar los eventos.");
        return;
      }
      const rows =
        typeof data === "object" &&
        data !== null &&
        "events" in data &&
        Array.isArray((data as { events: unknown }).events)
          ? (data as { events: unknown[] }).events.filter(isInspectorEventData)
          : [];
      setEvents(rows);
      setError(null);
      setLastSync(new Date());
      setNowMs(Date.now());
    } catch {
      setError("No se pudieron cargar los eventos.");
    } finally {
      setIsLoading(false);
    }
  }

  if (isCollapsed) {
    return (
      <aside
        aria-label="Inspector de eventos"
        className="rounded-xl border bg-card p-3 shadow-sm xl:sticky xl:top-6"
      >
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start"
          onClick={() => setIsCollapsed(false)}
          aria-expanded={false}
        >
          <PanelRightOpen aria-hidden="true" />
          Mostrar inspector de eventos
        </Button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Inspector de eventos"
      className="flex max-h-[calc(100vh-3rem)] flex-col overflow-hidden rounded-xl border bg-card shadow-sm xl:sticky xl:top-6"
    >
      <div className="space-y-3 border-b p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Activity className="h-5 w-5 text-primary" aria-hidden="true" />
            Inspector de eventos
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsCollapsed(true)}
            aria-label="Ocultar inspector de eventos"
            aria-expanded={true}
          >
            <PanelRightClose aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              isPaused ? "bg-zinc-400" : "bg-green-600"
            }`}
            aria-hidden="true"
          />
          <span className="font-medium">{isPaused ? "Pausado" : "En vivo"}</span>
          {lastSync ? (
            <span className="text-xs text-muted-foreground">
              Actualizado a las{" "}
              {lastSync.toLocaleTimeString("es", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={isPaused ? "default" : "outline"}
            size="sm"
            onClick={() => setIsPaused((previous) => !previous)}
            aria-pressed={isPaused}
          >
            {isPaused ? (
              <Play aria-hidden="true" />
            ) : (
              <Pause aria-hidden="true" />
            )}
            {isPaused ? "Reanudar" : "Pausar"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleManualRefresh}
            disabled={isLoading}
          >
            <RefreshCw
              aria-hidden="true"
              className={isLoading ? "animate-spin" : undefined}
            />
            Actualizar
          </Button>
        </div>

        {campaigns.length > 0 ? (
          <div className="space-y-2">
            <Label htmlFor="inspector-campaign">Campaña</Label>
            <Select value={campaignId} onValueChange={setCampaignId}>
              <SelectTrigger id="inspector-campaign">
                <SelectValue placeholder="Todas las campañas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las campañas</SelectItem>
                {campaigns.map((campaign) => (
                  <SelectItem key={campaign.id} value={campaign.id}>
                    {campaign.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filtrar por tipo de evento"
        >
          {FILTER_OPTIONS.map((option) => {
            const isSelected = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setFilter(option.value)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-background hover:bg-accent"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <p role="alert" className="border-b px-4 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="min-h-40 flex-1 overflow-y-auto">
        {events.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {isLoading
              ? "Cargando eventos…"
              : "Aún no hay eventos. Los nuevos eventos aparecerán aquí automáticamente."}
          </p>
        ) : (
          <ul className="divide-y">
            {events.map((event) => (
              <li key={event.id} className="space-y-1.5 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={
                        event.type === "page_view"
                          ? "secondary"
                          : event.type === "cta_click"
                            ? "default"
                            : "outline"
                      }
                    >
                      {event.type}
                    </Badge>
                    <Badge variant="outline">Variante {event.variantKey}</Badge>
                  </div>
                  <time
                    dateTime={event.createdAt}
                    title={event.createdAt}
                    className="text-xs text-muted-foreground"
                  >
                    {nowMs !== null
                      ? `${formatRelativeTime(event.createdAt, nowMs)} · `
                      : ""}
                    {formatExactTime(event.createdAt, nowMs)}
                  </time>
                </div>
                <p className="truncate text-xs font-medium">
                  {event.campaignName}
                  <span className="text-muted-foreground">
                    {" "}
                    (/c/{event.campaignSlug})
                  </span>
                </p>
                <ParamsPreview params={event.params} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
