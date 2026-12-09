import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const campaignStatusEnum = pgEnum("campaign_status", [
  "draft",
  "active",
  "paused",
]);

export const variantKeyEnum = pgEnum("variant_key", ["A", "B"]);

export const eventTypeEnum = pgEnum("event_type", [
  "page_view",
  "cta_click",
  "form_submit",
]);

export const campaigns = pgTable("campaigns", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  status: campaignStatusEnum("status").notNull().default("draft"),
  isSample: boolean("is_sample").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const variants = pgTable(
  "variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    key: variantKeyEnum("key").notNull(),
    headline: text("headline").notNull(),
    subheadline: text("subheadline").notNull(),
    ctaText: text("cta_text").notNull(),
  },
  (table) => [
    unique("variants_campaign_id_key_unique").on(table.campaignId, table.key),
  ],
);

export const visitors = pgTable(
  "visitors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    visitorToken: uuid("visitor_token").notNull(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    variantKey: variantKeyEnum("variant_key").notNull(),
    isSample: boolean("is_sample").notNull().default(false),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("visitors_token_campaign_unique").on(
      table.visitorToken,
      table.campaignId,
    ),
    index("visitors_campaign_variant_idx").on(
      table.campaignId,
      table.variantKey,
    ),
  ],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    variantKey: variantKeyEnum("variant_key").notNull(),
    type: eventTypeEnum("type").notNull(),
    params: jsonb("params").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("events_campaign_variant_type_created_idx").on(
      table.campaignId,
      table.variantKey,
      table.type,
      table.createdAt,
    ),
  ],
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    variantKey: variantKeyEnum("variant_key").notNull(),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("leads_campaign_email_unique").on(table.campaignId, table.email),
  ],
);

export type Campaign = typeof campaigns.$inferSelect;
export type CampaignStatus = (typeof campaignStatusEnum.enumValues)[number];
export type Variant = typeof variants.$inferSelect;
export type VariantKey = (typeof variantKeyEnum.enumValues)[number];
export type Visitor = typeof visitors.$inferSelect;
export type EventRow = typeof events.$inferSelect;
export type EventType = (typeof eventTypeEnum.enumValues)[number];
export type Lead = typeof leads.$inferSelect;
