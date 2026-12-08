import type { EventType, VariantKey } from "@/db/schema";

export interface InspectorEventData {
  id: string;
  campaignId: string;
  campaignName: string;
  campaignSlug: string;
  variantKey: VariantKey;
  type: EventType;
  params: Record<string, unknown>;
  createdAt: string;
}

const SENSITIVE_PARAM_KEYS = new Set([
  "pf_vid",
  "visitor_token",
  "visitortoken",
  "visitorid",
  "visitor_id",
  "token",
  "ip",
  "ipaddress",
  "ip_address",
  "useragent",
  "user_agent",
  "email",
]);

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > 5) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object" && value !== null) {
    const sanitized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!SENSITIVE_PARAM_KEYS.has(key.toLowerCase())) {
        sanitized[key] = sanitizeValue(entry, depth + 1);
      }
    }
    return sanitized;
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    value === null
  ) {
    return value;
  }
  return null;
}

export function sanitizeEventParams(value: unknown): Record<string, unknown> {
  // Params arrive from the client, so any inspector or export surface only
  // ever receives this allow-listed-by-denial copy without token material.
  const sanitized = sanitizeValue(value, 0);
  if (
    typeof sanitized === "object" &&
    sanitized !== null &&
    !Array.isArray(sanitized)
  ) {
    return sanitized as Record<string, unknown>;
  }
  return {};
}
