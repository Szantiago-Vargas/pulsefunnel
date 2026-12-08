import type { CampaignStatus, VariantKey } from "@/db/schema";

export interface DemoVariantPlan {
  key: VariantKey;
  headline: string;
  subheadline: string;
  ctaText: string;
}

export interface DemoVisitorPlan {
  visitorToken: string;
  variantKey: VariantKey;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  createdAt: Date;
  pageViewAt: Date;
  ctaAt: Date | null;
  formSubmitAt: Date | null;
  hasCta: boolean;
  hasLead: boolean;
  email: string | null;
}

export interface DemoCampaignPlan {
  name: string;
  slug: string;
  status: CampaignStatus;
  variants: DemoVariantPlan[];
  visitors: DemoVisitorPlan[];
}

export const DEMO_CAMPAIGN_SLUGS = [
  "lanzamiento-saas",
  "webinar-gratuito",
] as const;

const UTM_SOURCE_WEIGHTS: Array<{ source: string; weight: number }> = [
  { source: "linkedin", weight: 0.34 },
  { source: "google", weight: 0.29 },
  { source: "newsletter", weight: 0.16 },
  { source: "twitter", weight: 0.11 },
  { source: "(direct)", weight: 0.1 },
];

function pickWeightedSource(random: () => number): string {
  // Weighted picks keep seeded traffic uneven like real campaigns instead of
  // the flat round-robin rotation this generator used previously.
  const draw = random();
  let cumulative = 0;
  for (const entry of UTM_SOURCE_WEIGHTS) {
    cumulative += entry.weight;
    if (draw < cumulative) {
      return entry.source;
    }
  }
  return "(direct)";
}

const MEDIUM_BY_SOURCE: Record<string, string> = {
  linkedin: "social",
  google: "organic",
  newsletter: "email",
  twitter: "social",
  "(direct)": "(none)",
};

function mulberry32(seed: number): () => number {
  // A tiny deterministic PRNG keeps seeded demo rows identical across runs
  // so resets never depend on Math.random() luck.
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createDeterministicUuid(random: () => number): string {
  const hex = "0123456789abcdef";
  let uuid = "";
  for (let index = 0; index < 32; index += 1) {
    if (index === 12) {
      uuid += "4";
    } else if (index === 16) {
      uuid += hex[8 + Math.floor(random() * 4)] ?? "8";
    } else {
      uuid += hex[Math.floor(random() * 16)] ?? "0";
    }
    if (index === 7 || index === 11 || index === 15 || index === 19) {
      uuid += "-";
    }
  }
  return uuid;
}

function shuffledIndices(count: number, random: () => number): number[] {
  const indices = Array.from({ length: count }, (_, index) => index);
  for (let index = indices.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = indices[index] ?? index;
    indices[index] = indices[swapIndex] ?? current;
    indices[swapIndex] = current;
  }
  return indices;
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function earlierThan(date: Date, boundary: Date): Date {
  return date.getTime() > boundary.getTime() ? boundary : date;
}

interface VariantTrafficSpec {
  key: VariantKey;
  visitorCount: number;
  clickCount: number;
  leadCount: number;
}

function buildCampaignVisitors(
  traffic: VariantTrafficSpec[],
  utmCampaign: string,
  windowDays: number,
  now: Date,
  random: () => number,
): DemoVisitorPlan[] {
  const windowStart = addMinutes(now, -windowDays * 24 * 60);
  const visitors: DemoVisitorPlan[] = [];

  for (const spec of traffic) {
    const order = shuffledIndices(spec.visitorCount, random);
    const clickRanks = new Set(order.slice(0, spec.clickCount));
    const leadRanks = new Set(order.slice(0, spec.leadCount));
    let leadCounter = 0;

    for (let index = 0; index < spec.visitorCount; index += 1) {
      const hasCta = clickRanks.has(index);
      const hasLead = leadRanks.has(index);
      if (hasLead) {
        leadCounter += 1;
      }

      // Uniform random timestamps avoid the artificially even spacing of a
      // sequential spread, while the seeded PRNG keeps the dataset stable.
      const uniformMinutes = Math.floor(
        random() * windowDays * 24 * 60,
      );
      const createdAt = earlierThan(
        addMinutes(windowStart, uniformMinutes),
        now,
      );
      const ctaAt = hasCta
        ? earlierThan(
            addMinutes(createdAt, 2 + Math.floor(random() * 8)),
            now,
          )
        : null;
      const formSubmitAt = hasLead
        ? earlierThan(
            addMinutes(ctaAt ?? createdAt, 1 + Math.floor(random() * 5)),
            now,
          )
        : null;
      const utmSource = pickWeightedSource(random);

      visitors.push({
        visitorToken: createDeterministicUuid(random),
        variantKey: spec.key,
        utmSource,
        utmMedium: MEDIUM_BY_SOURCE[utmSource] ?? "(none)",
        utmCampaign,
        createdAt,
        pageViewAt: createdAt,
        ctaAt,
        formSubmitAt,
        hasCta,
        hasLead,
        email: hasLead
          ? `persona-${spec.key.toLowerCase()}-${leadCounter}@example.com`
          : null,
      });
    }
  }

  return visitors;
}

export function buildDemoData(now: Date = new Date()): DemoCampaignPlan[] {
  const random = mulberry32(20260701);

  const mainVisitors = buildCampaignVisitors(
    [
      { key: "A", visitorCount: 127, clickCount: 56, leadCount: 13 },
      { key: "B", visitorCount: 113, clickCount: 71, leadCount: 31 },
    ],
    "lanzamiento-saas",
    30,
    now,
    random,
  );

  const secondaryVisitors = buildCampaignVisitors(
    [
      { key: "A", visitorCount: 23, clickCount: 7, leadCount: 2 },
      { key: "B", visitorCount: 17, clickCount: 6, leadCount: 4 },
    ],
    "webinar-julio",
    21,
    now,
    random,
  );

  return [
    {
      name: "Lanzamiento SaaS",
      slug: "lanzamiento-saas",
      status: "active",
      variants: [
        {
          key: "A",
          headline: "Lanza tu producto SaaS en semanas",
          subheadline:
            "Crea tu cuenta y empieza a vender sin contratar un equipo de desarrollo.",
          ctaText: "Empezar ahora",
        },
        {
          key: "B",
          headline: "Tu SaaS listo para vender desde el primer día",
          subheadline:
            "Pruébalo gratis durante 14 días y descubre cómo encaja en tu flujo de trabajo.",
          ctaText: "Probar gratis",
        },
      ],
      visitors: mainVisitors,
    },
    {
      name: "Webinar gratuito",
      slug: "webinar-gratuito",
      status: "paused",
      variants: [
        {
          key: "A",
          headline: "Aprende a captar clientes en 45 minutos",
          subheadline:
            "Regístrate al webinar en vivo y recibe la grabación completa.",
          ctaText: "Reservar mi plaza",
        },
        {
          key: "B",
          headline: "Domina la captación de leads paso a paso",
          subheadline:
            "Únete a la sesión gratuita con nuestro equipo y resuelve tus dudas.",
          ctaText: "Quiero asistir",
        },
      ],
      visitors: secondaryVisitors,
    },
  ];
}
