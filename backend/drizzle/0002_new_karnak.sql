ALTER TABLE "savings_contributions" ADD COLUMN "storage_method" text DEFAULT 'cash' NOT NULL;--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD COLUMN "bank_name" text;--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD COLUMN "person_name" text;--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD COLUMN "storage_description" text;--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_storage_method_check" CHECK ("savings_contributions"."storage_method" IN ('cash', 'bank', 'person', 'other'));--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_storage_details_check" CHECK ((
        ("savings_contributions"."storage_method" = 'cash' AND "savings_contributions"."bank_name" IS NULL AND "savings_contributions"."person_name" IS NULL AND "savings_contributions"."storage_description" IS NULL)
        OR ("savings_contributions"."storage_method" = 'bank' AND "savings_contributions"."bank_name" IS NOT NULL AND btrim("savings_contributions"."bank_name") <> '' AND "savings_contributions"."person_name" IS NULL AND "savings_contributions"."storage_description" IS NULL)
        OR ("savings_contributions"."storage_method" = 'person' AND "savings_contributions"."bank_name" IS NULL AND "savings_contributions"."storage_description" IS NULL)
        OR ("savings_contributions"."storage_method" = 'other' AND "savings_contributions"."bank_name" IS NULL AND "savings_contributions"."person_name" IS NULL AND "savings_contributions"."storage_description" IS NOT NULL AND btrim("savings_contributions"."storage_description") <> '')
      ));