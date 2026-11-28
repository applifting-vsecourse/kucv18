import type { LikeState } from "@/features/quack/api/quackSchemas"

// The like state after the user likes (`isLiked: true`) or unlikes a quack,
// the way the server will count it: one like per person, never below zero.
// Used for the optimistic update before the server answers.
// TODO(likes): stub
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- stub
export function applyLike<T extends LikeState>(_state: T, isLiked: boolean): T {
  throw new Error("not implemented")
}
