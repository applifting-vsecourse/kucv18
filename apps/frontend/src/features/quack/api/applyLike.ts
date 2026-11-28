import type { LikeState } from "@/features/quack/api/quackSchemas"

// The like state after the user likes (`isLiked: true`) or unlikes a quack,
// the way the server will count it: one like per person, never below zero.
// Used for the optimistic update before the server answers.
export function applyLike<T extends LikeState>(state: T, isLiked: boolean): T {
  if (state.likedByMe === isLiked) return state
  const likeCount = isLiked ? state.likeCount + 1 : Math.max(0, state.likeCount - 1)
  return { ...state, likeCount, likedByMe: isLiked }
}
