// Likes in the response, rules 6–7 in cases.md.
import { Quack } from '@/modules/quack/domain/quack';
import { QuackResponseDto } from './quack.response.dto';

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

describe('QuackResponseDto likes', () => {
  // case 7
  it('carries the like count and whether I liked it', () => {
    const dto = QuackResponseDto.fromDomain(
      aQuack({ likeCount: 3, likedByMe: true }),
    );

    expect(dto).toMatchObject({ likeCount: 3, likedByMe: true });
  });

  // case 6
  it('shows no likes on a deleted quack, whatever the data says', () => {
    const dto = QuackResponseDto.fromDomain(
      aQuack({
        text: null,
        deletedAt: new Date(),
        replyCount: 1,
        likeCount: 2,
        likedByMe: true,
      }),
    );

    expect(dto).toMatchObject({
      isDeleted: true,
      likeCount: 0,
      likedByMe: false,
    });
  });
});
