CREATE TYPE "public"."tier" AS ENUM('silver', 'gold', 'diamond');--> statement-breakpoint
CREATE TABLE "certificate" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"code" text NOT NULL,
	"holder_name" text NOT NULL,
	"action_id" uuid,
	"tier" "tier",
	"points" integer NOT NULL,
	"action_count" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "certificate_code_unique" UNIQUE("code"),
	CONSTRAINT "certificate_subject_check" CHECK (num_nonnulls("certificate"."action_id", "certificate"."tier") = 1)
);
--> statement-breakpoint
CREATE TABLE "drive" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organiser_id" text NOT NULL,
	"type" "action_type" NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"location_name" text NOT NULL,
	"city" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"capacity" integer,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "drive_time_check" CHECK ("drive"."ends_at" > "drive"."starts_at"),
	CONSTRAINT "drive_capacity_check" CHECK ("drive"."capacity" > 0)
);
--> statement-breakpoint
CREATE TABLE "drive_participant" (
	"drive_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"attended" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "drive_participant_drive_id_user_id_pk" PRIMARY KEY("drive_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "reward" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"partner" text NOT NULL,
	"tier" "tier" NOT NULL,
	"stock" integer,
	"is_sample" boolean DEFAULT false NOT NULL,
	"is_hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reward_stock_check" CHECK ("reward"."stock" > 0)
);
--> statement-breakpoint
CREATE TABLE "reward_claim" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reward_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"code" text NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reward_claim_code_unique" UNIQUE("code")
);
--> statement-breakpoint
DROP INDEX "point_entry_action_id_idx";--> statement-breakpoint
ALTER TABLE "eco_action" ADD COLUMN "drive_id" uuid;--> statement-breakpoint
ALTER TABLE "certificate" ADD CONSTRAINT "certificate_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificate" ADD CONSTRAINT "certificate_action_id_eco_action_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."eco_action"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drive" ADD CONSTRAINT "drive_organiser_id_user_id_fk" FOREIGN KEY ("organiser_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drive_participant" ADD CONSTRAINT "drive_participant_drive_id_drive_id_fk" FOREIGN KEY ("drive_id") REFERENCES "public"."drive"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drive_participant" ADD CONSTRAINT "drive_participant_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_claim" ADD CONSTRAINT "reward_claim_reward_id_reward_id_fk" FOREIGN KEY ("reward_id") REFERENCES "public"."reward"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_claim" ADD CONSTRAINT "reward_claim_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "certificate_user_action_idx" ON "certificate" USING btree ("user_id","action_id");--> statement-breakpoint
CREATE UNIQUE INDEX "certificate_user_tier_idx" ON "certificate" USING btree ("user_id","tier");--> statement-breakpoint
CREATE INDEX "drive_starts_idx" ON "drive" USING btree ("starts_at");--> statement-breakpoint
CREATE INDEX "drive_organiser_idx" ON "drive" USING btree ("organiser_id");--> statement-breakpoint
CREATE INDEX "drive_participant_user_idx" ON "drive_participant" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reward_claim_reward_user_idx" ON "reward_claim" USING btree ("reward_id","user_id");--> statement-breakpoint
CREATE INDEX "reward_claim_user_idx" ON "reward_claim" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "eco_action" ADD CONSTRAINT "eco_action_drive_id_drive_id_fk" FOREIGN KEY ("drive_id") REFERENCES "public"."drive"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "point_entry_action_user_idx" ON "point_entry" USING btree ("action_id","user_id");--> statement-breakpoint
ALTER TABLE "eco_action" ADD CONSTRAINT "eco_action_drive_id_unique" UNIQUE("drive_id");--> statement-breakpoint
INSERT INTO "reward" ("title", "description", "partner", "tier", "stock", "is_sample") VALUES
	('Free sapling', 'Pick up one sapling of your choice.', 'A local nursery', 'gold', 100, true),
	('10% off a repair', 'Money off any repair that keeps something out of the bin.', 'A neighbourhood repair shop', 'gold', NULL, true),
	('Compost starter kit', 'A clay pot, starter mix and a short guide for kitchen waste.', 'A composting group', 'diamond', 25, true);
