import { pgTable, uuid, text, timestamp, integer, decimal, boolean, jsonb, index } from 'drizzle-orm/pg-core';
import type { InferSelectModel } from 'drizzle-orm';

// Users table (mirrored from Clerk)
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  clerkId: text('clerk_id').unique().notNull(),
  email: text('email').unique().notNull(),
  fullName: text('full_name'),
  avatarUrl: text('avatar_url'),
  tier: text('tier', { enum: ['free', 'pro', 'team'] }).default('free').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  clerkIdIdx: index('users_clerk_id_idx').on(table.clerkId),
  emailIdx: index('users_email_idx').on(table.email),
}));

// Subscriptions
export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  stripeCustomerId: text('stripe_customer_id').unique(),
  stripeSubscriptionId: text('stripe_subscription_id').unique(),
  tier: text('tier', { enum: ['free', 'pro', 'team'] }).notNull(),
  status: text('status', { enum: ['active', 'canceled', 'past_due', 'trialing'] }).notNull(),
  currentPeriodStart: timestamp('current_period_start', { withTimezone: true }),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  cancelAtPeriodEnd: boolean('cancel_at_period_end').default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('subscriptions_user_id_idx').on(table.userId),
  stripeCustomerIdIdx: index('subscriptions_stripe_customer_id_idx').on(table.stripeCustomerId),
}));

// Usage tracking for rate limiting
export const usageTracking = pgTable('usage_tracking', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  feature: text('feature').notNull(), // e.g., 'ai_messages', 'flashcards', 'documents'
  count: integer('count').default(0).notNull(),
  periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
  periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdFeatureIdx: index('usage_tracking_user_id_feature_idx').on(table.userId, table.feature),
}));

// Notes
export const notes = pgTable('notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title').notNull(),
  content: text('content'), // Rich text / markdown content
  contentJson: jsonb('content_json'), // Structured content for Tiptap
  tags: text('tags').array(),
  folderId: uuid('folder_id'),
  isFavorite: boolean('is_favorite').default(false),
  wordCount: integer('word_count').default(0),
  lastAiSummary: text('last_ai_summary'),
  embedding: text('embedding').array(), // For semantic search (pgvector)
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('notes_user_id_idx').on(table.userId),
  folderIdIdx: index('notes_folder_id_idx').on(table.folderId),
}));

// Note folders
export const noteFolders = pgTable('note_folders', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  name: text('name').notNull(),
  parentFolderId: uuid('parent_folder_id'),
  color: text('color'),
  icon: text('icon'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// Flashcards
export const flashcards = pgTable('flashcards', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  deckId: uuid('deck_id').notNull(),
  front: text('front').notNull(),
  back: text('back').notNull(),
  imageUrls: text('image_urls').array(),
  tags: text('tags').array(),
  difficulty: decimal('difficulty', { precision: 3, scale: 2 }).default('2.5'),
  easeFactor: decimal('ease_factor', { precision: 4, scale: 2 }).default('2.50'),
  interval: integer('interval').default(0), // Days until next review
  dueDate: timestamp('due_date', { withTimezone: true }),
  lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
  reviewCount: integer('review_count').default(0),
  correctCount: integer('correct_count').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('flashcards_user_id_idx').on(table.userId),
  deckIdIdx: index('flashcards_deck_id_idx').on(table.deckId),
  dueDateIdx: index('flashcards_due_date_idx').on(table.dueDate),
}));

// Flashcard decks
export const flashcardDecks = pgTable('flashcard_decks', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  name: text('name').notNull(),
  description: text('description'),
  tags: text('tags').array(),
  isPublic: boolean('is_public').default(false),
  cardCount: integer('card_count').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('flashcard_decks_user_id_idx').on(table.userId),
}));

// Documents
export const documents = pgTable('documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title').notNull(),
  fileUrl: text('file_url').notNull(),
  fileType: text('file_type').notNull(), // pdf, docx, txt, etc.
  fileSize: integer('file_size').notNull(), // bytes
  ocrText: text('ocr_text'), // Extracted text from OCR
  summary: text('summary'), // AI-generated summary
  keyPoints: jsonb('key_points'), // AI-extracted key points
  status: text('status', { enum: ['pending', 'processing', 'completed', 'failed'] }).default('pending'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('documents_user_id_idx').on(table.userId),
  statusIdx: index('documents_status_idx').on(table.status),
}));

// AI conversations (tutor sessions)
export const aiConversations = pgTable('ai_conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title'),
  subject: text('subject'),
  messages: jsonb('messages').notNull(), // Array of message objects
  contextNoteIds: uuid('context_note_ids').array(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('ai_conversations_user_id_idx').on(table.userId),
}));

// Study plans / tasks
export const studyPlans = pgTable('study_plans', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title').notNull(),
  description: text('description'),
  subject: text('subject'),
  dueDate: timestamp('due_date', { withTimezone: true }),
  priority: text('priority', { enum: ['low', 'medium', 'high'] }).default('medium'),
  status: text('status', { enum: ['pending', 'in_progress', 'completed', 'cancelled'] }).default('pending'),
  estimatedMinutes: integer('estimated_minutes'),
  actualMinutes: integer('actual_minutes'),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  recurring: jsonb('recurring'), // Recurrence pattern
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('study_plans_user_id_idx').on(table.userId),
  dueDateIdx: index('study_plans_due_date_idx').on(table.dueDate),
  statusIdx: index('study_plans_status_idx').on(table.status),
}));

// Focus sessions
export const focusSessions = pgTable('focus_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  duration: integer('duration').notNull(), // minutes
  completedDuration: integer('completed_duration').default(0),
  status: text('status', { enum: ['active', 'paused', 'completed', 'abandoned'] }).default('active'),
  task: text('task'),
  distractionsBlocked: integer('distractions_blocked').default(0),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('focus_sessions_user_id_idx').on(table.userId),
  startedAtIdx: index('focus_sessions_started_at_idx').on(table.startedAt),
}));

// Analytics events
export const analyticsEvents = pgTable('analytics_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  eventType: text('event_type').notNull(),
  eventData: jsonb('event_data'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('analytics_events_user_id_idx').on(table.userId),
  eventTypeIdx: index('analytics_events_event_type_idx').on(table.eventType),
  occurredAtIdx: index('analytics_events_occurred_at_idx').on(table.occurredAt),
}));

// Knowledge graph nodes
export const knowledgeNodes = pgTable('knowledge_nodes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title').notNull(),
  content: text('content'),
  nodeType: text('node_type', { enum: ['concept', 'topic', 'resource', 'note'] }).notNull(),
  embedding: text('embedding').array(),
  position: jsonb('position'), // x, y coordinates on canvas
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('knowledge_nodes_user_id_idx').on(table.userId),
}));

// Knowledge graph edges
export const knowledgeEdges = pgTable('knowledge_edges', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  sourceNodeId: uuid('source_node_id').references(() => knowledgeNodes.id, { onDelete: 'cascade' }).notNull(),
  targetNodeId: uuid('target_node_id').references(() => knowledgeNodes.id, { onDelete: 'cascade' }).notNull(),
  relationshipType: text('relationship_type').notNull(),
  strength: decimal('strength', { precision: 3, scale: 2 }).default('1.0'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('knowledge_edges_user_id_idx').on(table.userId),
  sourceNodeIdx: index('knowledge_edges_source_node_idx').on(table.sourceNodeId),
  targetNodeIdx: index('knowledge_edges_target_node_idx').on(table.targetNodeId),
}));

// Type exports for application use
export type User = InferSelectModel<typeof users>;
export type Subscription = InferSelectModel<typeof subscriptions>;
export type UsageTracking = InferSelectModel<typeof usageTracking>;
export type Note = InferSelectModel<typeof notes>;
export type NoteFolder = InferSelectModel<typeof noteFolders>;
export type Flashcard = InferSelectModel<typeof flashcards>;
export type FlashcardDeck = InferSelectModel<typeof flashcardDecks>;
export type Document = InferSelectModel<typeof documents>;
export type AiConversation = InferSelectModel<typeof aiConversations>;
export type StudyPlan = InferSelectModel<typeof studyPlans>;
export type FocusSession = InferSelectModel<typeof focusSessions>;
export type AnalyticsEvent = InferSelectModel<typeof analyticsEvents>;
export type KnowledgeNode = InferSelectModel<typeof knowledgeNodes>;
export type KnowledgeEdge = InferSelectModel<typeof knowledgeEdges>;
