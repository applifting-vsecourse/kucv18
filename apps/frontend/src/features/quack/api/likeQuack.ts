import type { LikeState } from "@/features/quack/api/quackSchemas"

// PUT /quacks/:id/like. Liking twice is a no-op on the server.
// TODO(likes): stub
export function likeQuack(_quackId: string): Promise<LikeState> {
  return Promise.reject(new Error("not implemented"))
}

// DELETE /quacks/:id/like. Without a like it is a no-op on the server.
// TODO(likes): stub
export function unlikeQuack(_quackId: string): Promise<LikeState> {
  return Promise.reject(new Error("not implemented"))
}
