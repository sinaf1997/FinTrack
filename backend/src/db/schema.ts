import { isNotNull, sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';

export const txTypeEnum = pgEnum('tx_type', ['income', 'expense']);
export const userRoleEnum = pgEnum('user_role', ['user', 'admin']);
export const documentStatusEnum = pgEnum('document_status', ['processing', 'ready', 'failed']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull().default('user'),
  currency: text('currency').notNull().default('ETB'),
  resetTokenHash: text('reset_token_hash'),
  resetTokenExpires: timestamp('reset_token_expires', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check('users_currency_allowed_check', sql`${table.currency} IN ('ETB', 'USD', 'EUR', 'GBP')`),
  check('users_email_lowercase_check', sql`${table.email} = lower(${table.email})`),
  index('users_reset_token_hash_idx')
    .on(table.resetTokenHash)
    .where(isNotNull(table.resetTokenHash)),
]).enableRLS();

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: txTypeEnum('type').notNull().default('expense'),
  },
  (table) => [
    uniqueIndex('categories_default_name_type_idx')
      .on(sql`lower(${table.name})`, table.type)
      .where(sql`${table.userId} IS NULL`),
    uniqueIndex('categories_user_name_type_idx')
      .on(table.userId, sql`lower(${table.name})`, table.type)
      .where(isNotNull(table.userId)),
  ],
).enableRLS();

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: txTypeEnum('type').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    categoryId: uuid('category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),
    source: text('source'),
    description: text('description'),
    paymentMethod: text('payment_method'),
    account: text('account'),
    notes: text('notes'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    importHash: text('import_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('transactions_amount_positive', sql`${table.amount} > 0`),
    index('transactions_user_type_occurred_at_idx').on(
      table.userId,
      table.type,
      table.occurredAt.desc(),
    ),
    index('transactions_category_id_idx').on(table.categoryId),
    uniqueIndex('transactions_user_import_hash_idx')
      .on(table.userId, table.importHash)
      .where(sql`${table.importHash} IS NOT NULL`),
  ],
).enableRLS();

export const budgets = pgTable(
  'budgets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    month: date('month').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [
    check('budgets_amount_positive', sql`${table.amount} > 0`),
    unique('budgets_user_id_category_id_month_key').on(
      table.userId,
      table.categoryId,
      table.month,
    ),
    check('budgets_month_first_day_check', sql`extract(day from ${table.month}) = 1`),
    index('budgets_user_month_idx').on(table.userId, table.month),
  ],
).enableRLS();

export const savingsGoals = pgTable(
  'savings_goals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    targetAmount: numeric('target_amount', { precision: 12, scale: 2 }).notNull(),
    targetDate: date('target_date'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('savings_goals_target_amount_positive', sql`${table.targetAmount} > 0`),
    index('savings_goals_user_id_idx').on(table.userId),
  ],
).enableRLS();

export const savingsContributions = pgTable(
  'savings_contributions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    goalId: uuid('goal_id')
      .notNull()
      .references(() => savingsGoals.id, { onDelete: 'cascade' }),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    contributedAt: timestamp('contributed_at', { withTimezone: true }).notNull().defaultNow(),
    storageMethod: text('storage_method').notNull().default('cash'),
    bankName: text('bank_name'),
    personName: text('person_name'),
    storageDescription: text('storage_description'),
    note: text('note'),
  },
  (table) => [
    check(
      'savings_contributions_amount_positive',
      sql`${table.amount} > 0`,
    ),
    index('savings_contributions_goal_contributed_at_idx').on(
      table.goalId,
      table.contributedAt.desc(),
    ),
    check(
      'savings_contributions_storage_method_check',
      sql`${table.storageMethod} IN ('cash', 'bank', 'person', 'other')`,
    ),
    check(
      'savings_contributions_storage_details_check',
      sql`(
        (${table.storageMethod} = 'cash' AND ${table.bankName} IS NULL AND ${table.personName} IS NULL AND ${table.storageDescription} IS NULL)
        OR (${table.storageMethod} = 'bank' AND ${table.bankName} IS NOT NULL AND btrim(${table.bankName}) <> '' AND ${table.personName} IS NULL AND ${table.storageDescription} IS NULL)
        OR (${table.storageMethod} = 'person' AND ${table.bankName} IS NULL AND ${table.storageDescription} IS NULL)
        OR (${table.storageMethod} = 'other' AND ${table.bankName} IS NULL AND ${table.personName} IS NULL AND ${table.storageDescription} IS NOT NULL AND btrim(${table.storageDescription}) <> '')
      )`,
    ),
  ],
).enableRLS();

export const documents = pgTable('documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  filename: text('filename'),
  contentHash: text('content_hash').unique(),
  status: documentStatusEnum('status').notNull().default('processing'),
  errorMessage: text('error_message'),
  chunkCount: integer('chunk_count').notNull().default(0),
  pageCount: integer('page_count').notNull().default(0),
  sizeBytes: integer('size_bytes').notNull().default(0),
  uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const documentChunks = pgTable('document_chunks', {
  id: uuid('id').defaultRandom().primaryKey(),
  documentId: uuid('document_id')
    .notNull()
    .references(() => documents.id, { onDelete: 'cascade' }),
  chunkIndex: integer('chunk_index').notNull(),
  page: integer('page'),
  content: text('content').notNull(),
  embedding: vector('embedding', { dimensions: 1536 }),
}, (table) => [
  uniqueIndex('document_chunks_document_id_chunk_index_idx').on(table.documentId, table.chunkIndex),
  index('document_chunks_embedding_hnsw_idx')
    .using('hnsw', table.embedding.op('vector_cosine_ops')),
]).enableRLS();
