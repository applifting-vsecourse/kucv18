import { ChildProcess, execSync, spawn } from 'child_process';
import { join } from 'path';
import { testBaseUrl, testDatabaseUrl, testPort } from './test-database';

const backendDir = join(__dirname, '..', '..', '..');

declare global {
  var __TEST_BACKEND__: ChildProcess | undefined;
}

// Runs once before all integration tests:
// 1. creates the test database if it is missing and applies our migrations,
// 2. starts the real backend on the test database.
// The backend runs as its own Node process (not inside Jest) because
// better-auth ships as ES modules, which Node loads and Jest does not.
export default async function globalSetup(): Promise<void> {
  const env = {
    ...process.env,
    DATABASE_URL: testDatabaseUrl(),
    PORT: String(testPort),
    BACKEND_URL: testBaseUrl,
    TS_NODE_TRANSPILE_ONLY: 'true',
  };

  execSync('pnpm exec prisma migrate deploy', {
    cwd: backendDir,
    env,
    stdio: 'inherit',
  });

  let output = '';
  const backend = spawn(
    process.execPath,
    ['-r', 'ts-node/register', '-r', 'tsconfig-paths/register', 'src/main.ts'],
    { cwd: backendDir, env, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  backend.stdout?.on('data', (chunk) => (output += chunk));
  backend.stderr?.on('data', (chunk) => (output += chunk));
  globalThis.__TEST_BACKEND__ = backend;

  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (backend.exitCode !== null) break;
    try {
      const response = await fetch(`${testBaseUrl}/api/auth/ok`);
      if (response.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  backend.kill();
  throw new Error(`The test backend did not start:\n${output}`);
}
