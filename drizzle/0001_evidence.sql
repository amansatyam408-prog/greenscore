CREATE TYPE "public"."location_source" AS ENUM('device', 'photo', 'map');--> statement-breakpoint
CREATE TYPE "public"."photo_kind" AS ENUM('before', 'after');--> statement-breakpoint
CREATE TABLE "evidence_photo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action_id" uuid NOT NULL,
	"kind" "photo_kind" NOT NULL,
	"storage_key" text NOT NULL,
	"sha256" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"taken_at" timestamp with time zone,
	"latitude" double precision,
	"longitude" double precision,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evidence_photo_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
ALTER TABLE "eco_action" ADD COLUMN "latitude" double precision;--> statement-breakpoint
ALTER TABLE "eco_action" ADD COLUMN "longitude" double precision;--> statement-breakpoint
ALTER TABLE "eco_action" ADD COLUMN "location_accuracy" integer;--> statement-breakpoint
ALTER TABLE "eco_action" ADD COLUMN "location_source" "location_source";--> statement-breakpoint
ALTER TABLE "evidence_photo" ADD CONSTRAINT "evidence_photo_action_id_eco_action_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."eco_action"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "evidence_photo_action_kind_idx" ON "evidence_photo" USING btree ("action_id","kind");--> statement-breakpoint
CREATE INDEX "evidence_photo_sha256_idx" ON "evidence_photo" USING btree ("sha256");--> statement-breakpoint
ALTER TABLE "eco_action" ADD CONSTRAINT "eco_action_coordinates_check" CHECK (("eco_action"."latitude" is null) = ("eco_action"."longitude" is null) and coalesce("eco_action"."latitude" between -90 and 90, true) and coalesce("eco_action"."longitude" between -180 and 180, true));