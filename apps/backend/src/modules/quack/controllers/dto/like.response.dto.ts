import { LikeState } from '@/modules/quack/domain/quack';
import { ApiProperty } from '@nestjs/swagger';

export class LikeResponseDto {
  @ApiProperty({ description: 'Number of likes after the change' })
  likeCount!: number;

  @ApiProperty({ description: 'Whether the signed-in user now likes it' })
  likedByMe!: boolean;

  static fromDomain(state: LikeState): LikeResponseDto {
    return { likeCount: state.likeCount, likedByMe: state.likedByMe };
  }
}
