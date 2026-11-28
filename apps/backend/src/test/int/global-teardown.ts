export default function globalTeardown(): void {
  globalThis.__TEST_BACKEND__?.kill();
}
