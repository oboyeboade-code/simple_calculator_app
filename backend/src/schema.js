import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';

// 1. Users Table
export const users = sqliteTable('users', {
  username: text('username').primaryKey(),
  syncKeyHash: text('sync_key_hash').notNull()
});

// 2. Calculation History Table
export const history = sqliteTable('history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().references(() => users.username, { onDelete: 'cascade' }),
  // ID the browser gives each calculation, so uploading it twice stores it once.
  clientId: text('client_id'),
  expression: text('expression').notNull(),
  result: text('result').notNull(),
  createdAt: integer('created_at').notNull()
}, (table) => [
  uniqueIndex('history_username_client_id_unique').on(table.username, table.clientId)
]);

// 3. Sessions Table
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(), 
  username: text('username').notNull().references(() => users.username, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull()
});
