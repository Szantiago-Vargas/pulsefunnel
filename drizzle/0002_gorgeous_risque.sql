ALTER TABLE "visitors" ADD COLUMN "is_sample" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Existing seeded visitors belong to sample campaigns, so inherit the flag
-- instead of defaulting to real traffic.
UPDATE "visitors" SET "is_sample" = true FROM "campaigns" WHERE "visitors"."campaign_id" = "campaigns"."id" AND "campaigns"."is_sample" = true;