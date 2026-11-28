// Integration tests: *.int-spec.ts send real HTTP requests (supertest) to the
// real backend running on a separate test database. See src/test/int/. Run them
// with `pnpm backend test:int`. They share one database, so one file at a time.
const { jest: unit } = require('./package.json');

module.exports = {
  ...unit,
  testRegex: '\\.int-spec\\.ts$',
  globalSetup: '<rootDir>/src/test/int/global-setup.ts',
  globalTeardown: '<rootDir>/src/test/int/global-teardown.ts',
  setupFiles: ['<rootDir>/src/test/int/setup-env.ts'],
  maxWorkers: 1,
  testTimeout: 30000,
};
