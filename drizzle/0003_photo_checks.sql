CREATE TABLE "photo_check" (
	"photo_id" uuid PRIMARY KEY NOT NULL,
	"model_version" integer NOT NULL,
	"appearance" bit(960) NOT NULL,
	"layout" bit(1792) NOT NULL,
	"type_scores" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photo_pair_check" (
	"before_id" uuid NOT NULL,
	"after_id" uuid NOT NULL,
	"model_version" integer NOT NULL,
	"place_match" real NOT NULL,
	"is_same_photo" boolean NOT NULL,
	CONSTRAINT "photo_pair_check_before_id_after_id_pk" PRIMARY KEY("before_id","after_id")
);
--> statement-breakpoint
ALTER TABLE "photo_check" ADD CONSTRAINT "photo_check_photo_id_evidence_photo_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."evidence_photo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photo_pair_check" ADD CONSTRAINT "photo_pair_check_before_id_evidence_photo_id_fk" FOREIGN KEY ("before_id") REFERENCES "public"."evidence_photo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photo_pair_check" ADD CONSTRAINT "photo_pair_check_after_id_evidence_photo_id_fk" FOREIGN KEY ("after_id") REFERENCES "public"."evidence_photo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "photo_pair_check_after_idx" ON "photo_pair_check" USING btree ("after_id");