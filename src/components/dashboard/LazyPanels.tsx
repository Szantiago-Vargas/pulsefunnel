"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { FunnelStep } from "./FunnelChart";
import type { InspectorEventData } from "@/lib/events";

const FunnelChartDynamic = dynamic(
  () => import("./FunnelChart").then((mod) => ({ default: mod.FunnelChart })),
  { ssr: false },
);

const CampaignManagerDynamic = dynamic(
  () =>
    import("./CampaignManager").then((mod) => ({
      default: mod.CampaignManager,
    })),
  { ssr: false },
);

const UtmBuilderDynamic = dynamic(
  () =>
    import("./UtmBuilder").then((mod) => ({ default: mod.UtmBuilder })),
  { ssr: false },
);

const EventInspectorDynamic = dynamic(
  () =>
    import("@/components/inspector/EventInspector").then((mod) => ({
      default: mod.EventInspector,
    })),
  { ssr: false },
);

function useNearViewport<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true);
      return;
    }
    // Panels far below the fold should not compete with first paint, so the
    // observer loads them only as the marketer approaches them.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, isNearViewport };
}

export function LazyFunnelChart({ data }: { data: FunnelStep[] }) {
  const { ref, isNearViewport } = useNearViewport<HTMLDivElement>();

  return (
    <div ref={ref}>
      {isNearViewport ? (
        <FunnelChartDynamic data={data} />
      ) : (
        <div
          className="h-80 w-full animate-pulse rounded-md bg-muted"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export function LazyCampaignManager(
  props: React.ComponentProps<typeof CampaignManagerDynamic>,
) {
  return <CampaignManagerDynamic {...props} />;
}

export function LazyUtmBuilder(
  props: React.ComponentProps<typeof UtmBuilderDynamic>,
) {
  return <UtmBuilderDynamic {...props} />;
}

export function LazyEventInspector({
  initialEvents,
  campaigns,
}: {
  initialEvents: InspectorEventData[];
  campaigns: Array<{ id: string; name: string }>;
}) {
  const { ref, isNearViewport } = useNearViewport<HTMLDivElement>();

  return (
    <div ref={ref} className="xl:sticky xl:top-6">
      {isNearViewport ? (
        <EventInspectorDynamic
          initialEvents={initialEvents}
          campaigns={campaigns}
        />
      ) : (
        <aside
          aria-label="Inspector de eventos"
          className="min-h-96 rounded-xl border bg-muted/40"
        />
      )}
    </div>
  );
}
