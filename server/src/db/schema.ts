import { serial, text, pgTable, timestamp, integer, numeric, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const completionStatusEnum = pgEnum('completion_status', ['not_started', 'in_progress', 'completed']);
export const senderTypeEnum = pgEnum('sender_type', ['user', 'bot']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  username: text('username').notNull(),
  current_level: integer('current_level').notNull().default(1),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Topics table
export const topicsTable = pgTable('topics', {
  id: serial('id').primaryKey(),
  level: integer('level').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// User progress table
export const userProgressTable = pgTable('user_progress', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  topic_id: integer('topic_id').notNull().references(() => topicsTable.id),
  completion_status: completionStatusEnum('completion_status').notNull().default('not_started'),
  score: numeric('score', { precision: 5, scale: 2 }),
  completed_at: timestamp('completed_at'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Conversations table
export const conversationsTable = pgTable('conversations', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  topic_id: integer('topic_id').notNull().references(() => topicsTable.id),
  title: text('title').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Messages table
export const messagesTable = pgTable('messages', {
  id: serial('id').primaryKey(),
  conversation_id: integer('conversation_id').notNull().references(() => conversationsTable.id),
  sender_type: senderTypeEnum('sender_type').notNull(),
  content: text('content').notNull(),
  grammar_corrections: text('grammar_corrections'),
  vocabulary_suggestions: text('vocabulary_suggestions'),
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  progress: many(userProgressTable),
  conversations: many(conversationsTable),
}));

export const topicsRelations = relations(topicsTable, ({ many }) => ({
  progress: many(userProgressTable),
  conversations: many(conversationsTable),
}));

export const userProgressRelations = relations(userProgressTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [userProgressTable.user_id],
    references: [usersTable.id],
  }),
  topic: one(topicsTable, {
    fields: [userProgressTable.topic_id],
    references: [topicsTable.id],
  }),
}));

export const conversationsRelations = relations(conversationsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [conversationsTable.user_id],
    references: [usersTable.id],
  }),
  topic: one(topicsTable, {
    fields: [conversationsTable.topic_id],
    references: [topicsTable.id],
  }),
  messages: many(messagesTable),
}));

export const messagesRelations = relations(messagesTable, ({ one }) => ({
  conversation: one(conversationsTable, {
    fields: [messagesTable.conversation_id],
    references: [conversationsTable.id],
  }),
}));

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;
export type Topic = typeof topicsTable.$inferSelect;
export type NewTopic = typeof topicsTable.$inferInsert;
export type UserProgress = typeof userProgressTable.$inferSelect;
export type NewUserProgress = typeof userProgressTable.$inferInsert;
export type Conversation = typeof conversationsTable.$inferSelect;
export type NewConversation = typeof conversationsTable.$inferInsert;
export type Message = typeof messagesTable.$inferSelect;
export type NewMessage = typeof messagesTable.$inferInsert;

// Export all tables for relation queries
export const tables = {
  users: usersTable,
  topics: topicsTable,
  userProgress: userProgressTable,
  conversations: conversationsTable,
  messages: messagesTable,
};