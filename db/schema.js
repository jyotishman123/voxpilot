const {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  jsonb,
} = require('drizzle-orm/pg-core');
const { relations } = require('drizzle-orm');

const chats = pgTable('chats', {
  id: serial('id').primaryKey(),
  title: text('title').notNull().default('New chat'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  chatId: integer('chat_id')
    .notNull()
    .references(() => chats.id, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  content: text('content').notNull(),
  toolCalls: jsonb('tool_calls'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

const chatsRelations = relations(chats, ({ many }) => ({
  messages: many(messages),
}));

const messagesRelations = relations(messages, ({ one }) => ({
  chat: one(chats, {
    fields: [messages.chatId],
    references: [chats.id],
  }),
}));

module.exports = {
  chats,
  messages,
  chatsRelations,
  messagesRelations,
};
