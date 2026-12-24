import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';
import { dbPath } from './db-path.js';

const sqlite = new Database(dbPath);
export const db = drizzle(sqlite);

// Creates the file's tables on first start; later starts apply only new migrations.
migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
