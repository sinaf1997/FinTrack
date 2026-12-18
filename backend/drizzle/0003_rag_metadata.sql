DO $$ BEGIN
  CREATE TYPE "public"."document_status" AS ENUM('processing', 'ready', 'failed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "content_hash" text;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "status" "document_status";--> statement-breakpoint
UPDATE "documents" SET "status" = 'processing' WHERE "status" IS NULL;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "status" SET DEFAULT 'processing';--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "error_message" text;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "chunk_count" integer DEFAULT 0;--> statement-breakpoint
UPDATE "documents" SET "chunk_count" = 0 WHERE "chunk_count" IS NULL;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "chunk_count" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "chunk_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "page_count" integer DEFAULT 0;--> statement-breakpoint
UPDATE "documents" SET "page_count" = 0 WHERE "page_count" IS NULL;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "page_count" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "page_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "size_bytes" integer DEFAULT 0;--> statement-breakpoint
UPDATE "documents" SET "size_bytes" = 0 WHERE "size_bytes" IS NULL;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "size_bytes" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "size_bytes" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN IF NOT EXISTS "page" integer;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "document_chunks_document_id_chunk_index_idx" ON "document_chunks" USING btree ("document_id","chunk_index");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_chunks_embedding_hnsw_idx" ON "document_chunks" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "documents_content_hash_idx" ON "documents" USING btree ("content_hash") WHERE "content_hash" IS NOT NULL;
