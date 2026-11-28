// Example unit test — the pattern to copy for your own services.
// The repository is mocked, so the test exercises the service in isolation.
import { Quack } from '@/modules/quack/domain/quack';
import { QuackRepository } from '@/modules/quack/repositories/quack.repository';
import { Identity } from '@/shared/auth/domain/identity';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { QuacksService } from './quacks.service';

const user = { id: 'u1', role: 'user' } as Identity;

const aQuack = (overrides: Partial<Quack> = {}): Quack => ({
  id: 'q1',
  text: 'quack quack',
  mood: null,
  userId: 'u1',
  parentId: null,
  deletedAt: null,
  replyCount: 0,
  likeCount: 0,
  likedByMe: false,
  createdAt: new Date('2026-01-01T12:00:00Z'),
  updatedAt: new Date('2026-01-01T12:00:00Z'),
  user: { id: 'u1', name: 'Caffeinated Duck', username: 'CaffeinatedDuck' },
  ...overrides,
});

describe('QuacksService', () => {
  it('returns quacks from the repository', async () => {
    const quacks = [aQuack()];
    const repository = mock<QuackRepository>();
    repository.getQuacks.mockResolvedValue(quacks);

    const service = new QuacksService(repository);

    await expect(service.getQuacks(user)).resolves.toEqual(quacks);
    expect(repository.getQuacks).toHaveBeenCalledWith('u1', false);
  });

  it("asks the repository for only the signed-in user's quacks", async () => {
    const repository = mock<QuackRepository>();
    repository.getQuacks.mockResolvedValue([]);

    await new QuacksService(repository).getQuacks(user, undefined, true);

    expect(repository.getQuacks).toHaveBeenCalledWith('u1', true);
  });

  it('filters by text or author name, ignoring case and accents', async () => {
    const cat = aQuack({ id: 'a', text: 'Kočka na střeše' });
    const byAuthor = aQuack({
      id: 'b',
      text: 'nothing here',
      user: { id: 'u2', name: 'Příliš Kocour', username: 'kocour' },
    });
    const other = aQuack({ id: 'c', text: 'quack' });
    const repository = mock<QuackRepository>();
    repository.getQuacks.mockResolvedValue([cat, byAuthor, other]);
    repository.getSearchableQuacks.mockResolvedValue([cat, byAuthor, other]);

    const service = new QuacksService(repository);

    await expect(service.getQuacks(user, 'KOCKA')).resolves.toEqual([cat]);
    await expect(service.getQuacks(user, 'prilis')).resolves.toEqual([
      byAuthor,
    ]);
    await expect(service.getQuacks(user, 'zzz')).resolves.toEqual([]);
    await expect(service.getQuacks(user, '  ')).resolves.toHaveLength(3);
  });

  it('creates a quack owned by the signed-in user', async () => {
    const created = aQuack({ id: 'q2', text: 'hello' });
    const repository = mock<QuackRepository>();
    repository.createQuack.mockResolvedValue(created);

    const service = new QuacksService(repository);
    await expect(service.createQuack(user, { text: 'hello' })).resolves.toEqual(
      created,
    );
    // the author comes from the session, not from the caller's payload
    expect(repository.createQuack).toHaveBeenCalledWith({
      text: 'hello',
      mood: undefined,
      userId: 'u1',
      pollOptions: undefined,
    });
  });

  it('passes the chosen mood through to the repository', async () => {
    const created = aQuack({ id: 'q3', text: 'grr', mood: 'angry' });
    const repository = mock<QuackRepository>();
    repository.createQuack.mockResolvedValue(created);

    const service = new QuacksService(repository);
    await expect(
      service.createQuack(user, { text: 'grr', mood: 'angry' }),
    ).resolves.toEqual(created);
    expect(repository.createQuack).toHaveBeenCalledWith({
      text: 'grr',
      mood: 'angry',
      userId: 'u1',
      pollOptions: undefined,
    });
  });

  it('creates a poll quack with the options in order', async () => {
    const repository = mock<QuackRepository>();
    repository.createQuack.mockResolvedValue(aQuack());

    const service = new QuacksService(repository);

    await service.createQuack(user, {
      text: 'Lunch?',
      pollOptions: ['Pizza', 'Ramen'],
    });
    expect(repository.createQuack).toHaveBeenCalledWith({
      text: 'Lunch?',
      mood: undefined,
      userId: 'u1',
      pollOptions: ['Pizza', 'Ramen'],
    });
  });

  it('rejects poll options that differ only by case or accents', async () => {
    const repository = mock<QuackRepository>();
    const service = new QuacksService(repository);

    await expect(
      service.createQuack(user, {
        text: 'Lunch?',
        pollOptions: ['Káva', 'kava'],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createQuack).not.toHaveBeenCalled();
  });

  describe('deleteQuack', () => {
    it('deletes the quack of the signed-in user', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aQuack());

      await new QuacksService(repository).deleteQuack(user, 'q1');

      expect(repository.deleteQuack).toHaveBeenCalledWith('q1');
    });

    it("refuses to delete someone else's quack", async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aQuack({ userId: 'u2' }));

      await expect(
        new QuacksService(repository).deleteQuack(user, 'q1'),
      ).rejects.toThrow(ForbiddenException);
      expect(repository.deleteQuack).not.toHaveBeenCalled();
    });

    it("lets an admin delete someone else's quack", async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aQuack({ userId: 'u2' }));
      const admin = { id: 'admin1', role: 'admin' } as Identity;

      await new QuacksService(repository).deleteQuack(admin, 'q1');

      expect(repository.deleteQuack).toHaveBeenCalledWith('q1');
    });

    it('reports a missing quack', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(null);

      await expect(
        new QuacksService(repository).deleteQuack(user, 'nope'),
      ).rejects.toThrow(NotFoundException);
    });
  });
  it('searches replies too, from the searchable set that has no tombstones', async () => {
    const reply = aQuack({ id: 'r1', text: 'Kočka je super', parentId: 'q1' });
    const repository = mock<QuackRepository>();
    repository.getSearchableQuacks.mockResolvedValue([reply]);

    await expect(
      new QuacksService(repository).getQuacks(user, 'kocka'),
    ).resolves.toEqual([reply]);
    expect(repository.getSearchableQuacks).toHaveBeenCalledWith('u1', false);
    expect(repository.getQuacks).not.toHaveBeenCalled();
  });

  describe('createReply', () => {
    it('creates a reply owned by the signed-in user', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aQuack({ id: 'q1' }));
      repository.createQuack.mockResolvedValue(aQuack({ id: 'r1' }));

      await new QuacksService(repository).createReply(user, 'q1', {
        text: 'hi',
        mood: 'happy',
      });

      expect(repository.createQuack).toHaveBeenCalledWith({
        text: 'hi',
        mood: 'happy',
        parentId: 'q1',
        userId: 'u1',
      });
    });

    it('404s when the quack does not exist', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(null);

      await expect(
        new QuacksService(repository).createReply(user, 'nope', { text: 'x' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects a reply to a reply', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aQuack({ parentId: 'q0' }));

      await expect(
        new QuacksService(repository).createReply(user, 'q1', { text: 'x' }),
      ).rejects.toThrow(BadRequestException);
      expect(repository.createQuack).not.toHaveBeenCalled();
    });

    it('rejects a reply to a deleted quack with 409', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(
        aQuack({ text: null, deletedAt: new Date(), replyCount: 1 }),
      );

      await expect(
        new QuacksService(repository).createReply(user, 'q1', { text: 'x' }),
      ).rejects.toThrow(ConflictException);
      expect(repository.createQuack).not.toHaveBeenCalled();
    });
  });

  describe('getThread', () => {
    it('404s for a missing quack', async () => {
      const repository = mock<QuackRepository>();
      repository.getThread.mockResolvedValue(null);

      await expect(
        new QuacksService(repository).getThread(user, 'nope'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleting a tombstone', () => {
    it('is a 404, even for its former author or an admin', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(
        aQuack({ text: null, deletedAt: new Date(), replyCount: 1 }),
      );

      await expect(
        new QuacksService(repository).deleteQuack(user, 'q1'),
      ).rejects.toThrow(NotFoundException);
      expect(repository.deleteQuack).not.toHaveBeenCalled();
    });
  });
});
