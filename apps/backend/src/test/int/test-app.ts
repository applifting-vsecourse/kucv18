import { PrismaService } from '@/core/prisma/prisma.service';
import { UserRole } from '@/generated/prisma/client';
import * as request from 'supertest';
import { testBaseUrl } from './test-database';

export type TestAgent = ReturnType<typeof request.agent>;

// The tests' own connection to the test database, for setup and cleanup only.
// Everything under test goes through HTTP.
export const db = new PrismaService();

/** Empties every table except Prisma's migration history. */
export async function resetDatabase(): Promise<void> {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${list} CASCADE`);
}

export type SignedInUser = {
  id: string;
  /** Sends requests with this user's session cookie. */
  agent: TestAgent;
};

let counter = 0;

/** Signs a fresh user up through BetterAuth, which also signs them in. */
export async function signUp(
  options: { name?: string; role?: UserRole } = {},
): Promise<SignedInUser> {
  counter += 1;
  const name = options.name ?? `Test Duck ${counter}`;
  const email = `duck${counter}-${Date.now()}@example.com`;
  const agent = request.agent(testBaseUrl);
  const response = await agent
    .post('/api/auth/sign-up/email')
    .send({ email, password: 'password123', name });
  if (response.status !== 200) {
    throw new Error(`Sign-up failed: ${response.status} ${response.text}`);
  }
  const id = (response.body as { user: { id: string } }).user.id;
  if (options.role) {
    await db.user.update({ where: { id }, data: { role: options.role } });
  }
  return { id, agent };
}

/** A visitor without a session. */
export const signedOut = (): TestAgent => request.agent(testBaseUrl);
