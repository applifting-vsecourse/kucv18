// Likes, rules 1–5 in cases.md. The repository is mocked: these tests check
// what the service decides. "Only once" is guarded by the database, so it is
// tested against a real one in likes.int-spec.ts.
import { Quack } from '@/modules/quack/domain/quack';
import { QuackRepository } from '@/modules/quack/repositories/quack.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { QuacksService } from './quacks.service';

const user = { id: 'u1', role: 'user' } as Identity;

const aQuack = (overrides: Partial<Quack> = {}): Quack => ({
  id: 'q1',
  text: 'quack quack',
  mood: null,
  userId: 'u2',
  parentId: null,
  deletedAt: null,
  replyCount: 0,
  likeCount: 0,
  likedByMe: false,
  createdAt: new Date('2026-01-01T12:00:00Z'),
  updatedAt: new Date('2026-01-01T12:00:00Z'),
  user: { id: 'u2', name: 'Deep Duck Thoughts', username: 'DeepDuck' },
  ...overrides,
});

const aTombstone = (): Quack =>
  aQuack({ text: null, deletedAt: new Date(), replyCount: 1 });

describe('QuacksService likes', () => {
  describe('likeQuack', () => {
    // case 1
    it('likes as the session user and returns the new state', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aQuack());
      repository.getLikeState.mockResolvedValue({
        likeCount: 1,
        likedByMe: true,
      });

      const state = await new QuacksService(repository).likeQuack(user, 'q1');

      expect(repository.addLike).toHaveBeenCalledWith('q1', 'u1');
      expect(repository.getLikeState).toHaveBeenCalledWith('q1', 'u1');
      expect(state).toEqual({ likeCount: 1, likedByMe: true });
    });

    // case 23: your own quack is no exception
    it('lets the author like their own quack', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aQuack({ userId: 'u1' }));
      repository.getLikeState.mockResolvedValue({
        likeCount: 1,
        likedByMe: true,
      });

      await new QuacksService(repository).likeQuack(user, 'q1');

      expect(repository.addLike).toHaveBeenCalledWith('q1', 'u1');
    });

    // case 2
    it('is a 404 for a quack that does not exist', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(null);

      await expect(
        new QuacksService(repository).likeQuack(user, 'nope'),
      ).rejects.toThrow(NotFoundException);
      expect(repository.addLike).not.toHaveBeenCalled();
    });

    // case 3
    it('is a 409 for a deleted quack', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aTombstone());

      await expect(
        new QuacksService(repository).likeQuack(user, 'q1'),
      ).rejects.toThrow(ConflictException);
      expect(repository.addLike).not.toHaveBeenCalled();
    });
  });

  describe('unlikeQuack', () => {
    // case 4
    it("removes only the session user's like and returns the new state", async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aQuack());
      repository.getLikeState.mockResolvedValue({
        likeCount: 2,
        likedByMe: false,
      });

      const state = await new QuacksService(repository).unlikeQuack(user, 'q1');

      expect(repository.removeLike).toHaveBeenCalledWith('q1', 'u1');
      expect(repository.getLikeState).toHaveBeenCalledWith('q1', 'u1');
      expect(state).toEqual({ likeCount: 2, likedByMe: false });
    });

    // case 5
    it('is a 404 for a quack that does not exist', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(null);

      await expect(
        new QuacksService(repository).unlikeQuack(user, 'nope'),
      ).rejects.toThrow(NotFoundException);
      expect(repository.removeLike).not.toHaveBeenCalled();
    });

    // case 5
    it('is a 409 for a deleted quack', async () => {
      const repository = mock<QuackRepository>();
      repository.findQuackById.mockResolvedValue(aTombstone());

      await expect(
        new QuacksService(repository).unlikeQuack(user, 'q1'),
      ).rejects.toThrow(ConflictException);
      expect(repository.removeLike).not.toHaveBeenCalled();
    });
  });
});
