CREATE TYPE "public"."decision_outcome" AS ENUM('approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."rejection_reason" AS ENUM('photos_unclear', 'photos_mismatch', 'wrong_details', 'not_eligible', 'duplicate', 'other');--> statement-breakpoint
ALTER TYPE "public"."action_status" ADD VALUE 'appealed';--> statement-breakpoint
CREATE TABLE "appeal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action_id" uuid NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appeal_action_id_unique" UNIQUE("action_id")
);
--> statement-breakpoint
CREATE TABLE "review_decision" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action_id" uuid NOT NULL,
	"reviewer_id" text,
	"outcome" "decision_outcome" NOT NULL,
	"reason" "rejection_reason",
	"note" text DEFAULT '' NOT NULL,
	"is_appeal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_decision_reason_check" CHECK (("review_decision"."outcome" = 'rejected') = ("review_decision"."reason" is not null))
);
--> statement-breakpoint
ALTER TABLE "appeal" ADD CONSTRAINT "appeal_action_id_eco_action_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."eco_action"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_decision" ADD CONSTRAINT "review_decision_action_id_eco_action_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."eco_action"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_decision" ADD CONSTRAINT "review_decision_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "review_decision_action_stage_idx" ON "review_decision" USING btree ("action_id","is_appeal");--> statement-breakpoint
CREATE INDEX "review_decision_created_idx" ON "review_decision" USING btree ("created_at");