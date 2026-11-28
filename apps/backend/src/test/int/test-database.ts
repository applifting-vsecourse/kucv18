import { existsSync } from 'fs';
import { join } from 'path';
import { config as loadEnv } from 'dotenv';

const envFile = join(__dirname, '..', '..', '..', '.env');
if (existsSync(envFile)) loadEnv({ path: envFile, quiet: true });

// Integration tests never touch the dev database. They use TEST_DATABASE_URL,
// or by default a `quacker_test` database on the same server as DATABASE_URL
// (locally our Docker Postgres, in CI the Postgres service).
export function testDatabaseUrl(): string {
  const explicit = process.env.TEST_DATABASE_URL;
  const source = explicit ?? process.env.DATABASE_URL;
  if (!source) {
    throw new Error(
      'Set DATABASE_URL or TEST_DATABASE_URL (apps/backend/.env)',
    );
  }
  const url = new URL(source);
  if (!explicit) url.pathname = '/quacker_test';
  // Every test truncates all tables: refuse anything that is not a test database.
  if (!url.pathname.includes('test')) {
    throw new Error(
      `Refusing to run integration tests against "${url.pathname.slice(1)}": the database name must contain "test"`,
    );
  }
  return url.toString();
}

// The backend under test listens here, next to (not instead of) a dev server
// on 4050.
export const testPort = Number(process.env.TEST_PORT ?? 4060);
export const testBaseUrl = `http://localhost:${testPort}`;
