import { defineConfig } from 'drizzle-kit';
import { dbPath } from './src/db-path.js';

export default defineConfig({
  out: './drizzle',
  schema: './src/schema.js',
  dialect: 'sqlite',
  dbCredentials: {
    url: dbPath,
  },
});