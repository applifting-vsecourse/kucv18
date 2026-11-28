import { db, resetDatabase, signedOut, signUp } from '@/test/int/test-app';

describe('GET /api/quacks', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('is a 401 for a signed-out visitor', async () => {
    await signedOut().get('/api/quacks').expect(401);
  });

  it('is a 200 with the feed for a signed-in user', async () => {
    const duck = await signUp();
    await duck.agent
      .post('/api/quacks')
      .send({ text: 'Hello pond' })
      .expect(201);

    const response = await duck.agent.get('/api/quacks').expect(200);

    expect(response.body).toEqual([
      expect.objectContaining({ text: 'Hello pond', userId: duck.id }),
    ]);
  });
});
