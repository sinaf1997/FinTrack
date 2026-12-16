UPDATE "users" SET "role" = 'user' WHERE "role" IS NULL;--> statement-breakpoint
UPDATE "users" SET "currency" = 'ETB' WHERE "currency" IS NULL;--> statement-breakpoint
UPDATE "users" SET "created_at" = NOW() WHERE "created_at" IS NULL;--> statement-breakpoint
UPDATE "categories" SET "type" = 'expense' WHERE "type" IS NULL;--> statement-breakpoint
UPDATE "transactions" SET "created_at" = NOW() WHERE "created_at" IS NULL;--> statement-breakpoint
UPDATE "savings_goals" SET "created_at" = NOW() WHERE "created_at" IS NULL;--> statement-breakpoint
UPDATE "savings_contributions" SET "contributed_at" = NOW() WHERE "contributed_at" IS NULL;--> statement-breakpoint
UPDATE "documents" SET "created_at" = NOW() WHERE "created_at" IS NULL;--> statement-breakpoint
UPDATE "users" SET "email" = LOWER("email") WHERE "email" <> LOWER("email");--> statement-breakpoint
UPDATE "users" SET "currency" = 'ETB' WHERE "currency" NOT IN ('ETB', 'USD', 'EUR', 'GBP');--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "categories"
    WHERE "user_id" IS NULL
    GROUP BY LOWER("name"), "type"
    HAVING COUNT(*) > 1
  ) OR EXISTS (
    SELECT 1
    FROM "categories"
    WHERE "user_id" IS NOT NULL
    GROUP BY "user_id", LOWER("name"), "type"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate categories detected; rerun the database audit and resolve category ownership before migration';
  END IF;
END $$;--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "budgets"
    GROUP BY "user_id", "category_id", DATE_TRUNC('month', "month")
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Budget months would collide when normalized; resolve budget rows before migration';
  END IF;
END $$;--> statement-breakpoint
UPDATE "budgets"
SET "month" = DATE_TRUNC('month', "month")::date
WHERE "month" <> DATE_TRUNC('month', "month")::date;--> statement-breakpoint
ALTER TABLE "categories" DROP CONSTRAINT "categories_user_id_name_type_key";--> statement-breakpoint
DROP INDEX "transactions_user_occurred_at_idx";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "role" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "currency" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "type" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "savings_goals" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "savings_contributions" ALTER COLUMN "contributed_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" DROP CONSTRAINT "documents_uploaded_by_users_id_fk";--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "budgets_user_month_idx" ON "budgets" USING btree ("user_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_default_name_type_idx" ON "categories" USING btree (lower("name"),"type") WHERE "categories"."user_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "categories_user_name_type_idx" ON "categories" USING btree ("user_id",lower("name"),"type") WHERE "categories"."user_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "document_chunks_document_id_chunk_index_idx" ON "document_chunks" USING btree ("document_id","chunk_index");--> statement-breakpoint
CREATE INDEX "document_chunks_embedding_hnsw_idx" ON "document_chunks" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "savings_goals_user_id_idx" ON "savings_goals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "savings_contributions_goal_contributed_at_idx" ON "savings_contributions" USING btree ("goal_id","contributed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "transactions_user_type_occurred_at_idx" ON "transactions" USING btree ("user_id","type","occurred_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "transactions_category_id_idx" ON "transactions" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "users_reset_token_hash_idx" ON "users" USING btree ("reset_token_hash") WHERE "users"."reset_token_hash" is not null;--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_month_first_day_check" CHECK (extract(day from "budgets"."month") = 1);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_currency_allowed_check" CHECK ("users"."currency" IN ('ETB', 'USD', 'EUR', 'GBP'));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase_check" CHECK ("users"."email" = lower("users"."email"));--> statement-breakpoint
ALTER TABLE "budgets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "document_chunks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "savings_contributions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "savings_goals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "transactions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;