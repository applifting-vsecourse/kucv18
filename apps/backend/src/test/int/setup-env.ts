import { testDatabaseUrl } from './test-database';

// Runs in every test file before any import: the tests' own Prisma client
// (for cleanup and setting roles) must use the test database too.
process.env.DATABASE_URL = testDatabaseUrl();
