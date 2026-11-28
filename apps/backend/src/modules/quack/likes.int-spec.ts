// Likes through the real API on a real database, cases 15–29 in cases.md.
import {
  db,
  resetDatabase,
  SignedInUser,
  signedOut,
  signUp,
} from '@/test/int/test-app';
import { Test } from 'supertest';

type QuackBody = {
  id: string;
  likeCount: number;
  likedByMe: boolean;
  isDeleted: boolean;
  replies?: QuackBody[];
};

async function postQuack(
  author: SignedInUser,
  text = 'Hello pond',
): Promise<QuackBody> {
  const response = await author.agent
    .post('/api/quacks')
    .send({ text })
    .expect(201);
  return response.body as QuackBody;
}

async function postReply(
  author: SignedInUser,
  parentId: string,
): Promise<QuackBody> {
  const response = await author.agent
    .post(`/api/quacks/${parentId}/replies`)
    .send({ text: 'A reply' })
    .expect(201);
  return response.body as QuackBody;
}

const like = (user: SignedInUser, id: string): Test =>
  user.agent.put(`/api/quacks/${id}/like`);
const unlike = (user: SignedInUser, id: string): Test =>
  user.agent.delete(`/api/quacks/${id}/like`);

// The quack as `viewer` sees it in the feed.
async function inFeed(viewer: SignedInUser, id: string): Promise<QuackBody> {
  const response = await viewer.agent.get('/api/quacks').expect(200);
  const quack = (response.body as QuackBody[]).find((q) => q.id === id);
  if (!quack) throw new Error(`Quack ${id} is not in the feed`);
  return quack;
}

async function thread(viewer: SignedInUser, id: string): Promise<QuackBody> {
  const response = await viewer.agent.get(`/api/quacks/${id}`).expect(200);
  return response.body as QuackBody;
}

describe('likes', () => {
  let alice: SignedInUser;
  let bob: SignedInUser;

  beforeEach(async () => {
    await resetDatabase();
    alice = await signUp({ name: 'Alice' });
    bob = await signUp({ name: 'Bob' });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  // case 15
  it('a new quack has no likes, in the create response and in the feed', async () => {
    const quack = await postQuack(alice);

    expect(quack).toMatchObject({ likeCount: 0, likedByMe: false });
    expect(await inFeed(bob, quack.id)).toMatchObject({
      likeCount: 0,
      likedByMe: false,
    });
  });

  // case 16
  it('a like counts, and only the liker sees it as theirs', async () => {
    const quack = await postQuack(alice);

    const response = await like(bob, quack.id).expect(200);

    expect(response.body).toEqual({ likeCount: 1, likedByMe: true });
    expect(await inFeed(bob, quack.id)).toMatchObject({
      likeCount: 1,
      likedByMe: true,
    });
    expect(await inFeed(alice, quack.id)).toMatchObject({
      likeCount: 1,
      likedByMe: false,
    });
  });

  // case 17
  it('liking twice counts once', async () => {
    const quack = await postQuack(alice);

    await like(bob, quack.id).expect(200);
    const second = await like(bob, quack.id).expect(200);

    expect(second.body).toEqual({ likeCount: 1, likedByMe: true });
    expect((await inFeed(alice, quack.id)).likeCount).toBe(1);
  });

  // case 18
  it('two likes sent at the same time count once, without a server error', async () => {
    const quack = await postQuack(alice);

    const responses = await Promise.all([
      like(bob, quack.id),
      like(bob, quack.id),
      like(bob, quack.id),
    ]);

    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    expect((await inFeed(alice, quack.id)).likeCount).toBe(1);
  });

  // case 19
  it('likes from different people add up', async () => {
    const quack = await postQuack(alice);
    const carol = await signUp({ name: 'Carol' });

    await like(bob, quack.id).expect(200);
    await like(carol, quack.id).expect(200);

    expect(await inFeed(bob, quack.id)).toMatchObject({
      likeCount: 2,
      likedByMe: true,
    });
    expect(await inFeed(carol, quack.id)).toMatchObject({
      likeCount: 2,
      likedByMe: true,
    });
  });

  // case 20
  it('taking a like back', async () => {
    const quack = await postQuack(alice);
    await like(bob, quack.id).expect(200);

    const response = await unlike(bob, quack.id).expect(200);

    expect(response.body).toEqual({ likeCount: 0, likedByMe: false });
    expect(await inFeed(bob, quack.id)).toMatchObject({
      likeCount: 0,
      likedByMe: false,
    });
  });

  // case 21
  it("taking a like back leaves other people's likes alone", async () => {
    const quack = await postQuack(alice);
    await like(bob, quack.id).expect(200);
    await like(alice, quack.id).expect(200);

    const response = await unlike(bob, quack.id).expect(200);

    expect(response.body).toEqual({ likeCount: 1, likedByMe: false });
    expect(await inFeed(alice, quack.id)).toMatchObject({
      likeCount: 1,
      likedByMe: true,
    });
  });

  // case 22
  it('taking back a like you never gave changes nothing', async () => {
    const quack = await postQuack(alice);
    await like(alice, quack.id).expect(200);

    const response = await unlike(bob, quack.id).expect(200);

    expect(response.body).toEqual({ likeCount: 1, likedByMe: false });
  });

  // case 23
  it('you can like your own quack', async () => {
    const quack = await postQuack(alice);

    const response = await like(alice, quack.id).expect(200);

    expect(response.body).toEqual({ likeCount: 1, likedByMe: true });
  });

  // case 24
  it('a reply can be liked and its likes show in the thread', async () => {
    const quack = await postQuack(alice);
    const reply = await postReply(alice, quack.id);

    await like(bob, reply.id).expect(200);

    const view = await thread(bob, quack.id);
    expect(view.replies?.[0]).toMatchObject({
      id: reply.id,
      likeCount: 1,
      likedByMe: true,
    });
    expect(view).toMatchObject({ likeCount: 0, likedByMe: false });
  });

  // case 25
  it('the thread shows the likes of the quack itself', async () => {
    const quack = await postQuack(alice);
    await like(bob, quack.id).expect(200);

    expect(await thread(bob, quack.id)).toMatchObject({
      likeCount: 1,
      likedByMe: true,
    });
    expect(await thread(alice, quack.id)).toMatchObject({
      likeCount: 1,
      likedByMe: false,
    });
  });

  // case 26
  it('signed out, liking and unliking are a 401', async () => {
    const quack = await postQuack(alice);

    await signedOut().put(`/api/quacks/${quack.id}/like`).expect(401);
    await signedOut().delete(`/api/quacks/${quack.id}/like`).expect(401);
  });

  // case 27
  it('a quack that does not exist is a 404', async () => {
    await like(bob, 'does-not-exist').expect(404);
    await unlike(bob, 'does-not-exist').expect(404);
  });

  // case 28
  it('a deleted quack loses its likes and cannot be liked or unliked', async () => {
    const quack = await postQuack(alice);
    await postReply(bob, quack.id);
    await like(bob, quack.id).expect(200);

    await alice.agent.delete(`/api/quacks/${quack.id}`).expect(204);

    const tombstone = await thread(bob, quack.id);
    expect(tombstone).toMatchObject({
      isDeleted: true,
      likeCount: 0,
      likedByMe: false,
    });
    await like(bob, quack.id).expect(409);
    await unlike(bob, quack.id).expect(409);
  });

  // case 29
  it('likes do not stop a quack from being deleted', async () => {
    const quack = await postQuack(alice);
    await like(bob, quack.id).expect(200);

    await alice.agent.delete(`/api/quacks/${quack.id}`).expect(204);

    await bob.agent.get(`/api/quacks/${quack.id}`).expect(404);
  });
});
