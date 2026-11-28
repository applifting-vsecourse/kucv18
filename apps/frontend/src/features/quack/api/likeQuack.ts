import { api } from "@/lib/api-client"

import { likeStateSchema, type LikeState } from "@/features/quack/api/quackSchemas"

// PUT /quacks/:id/like. Liking twice is a no-op on the server.
export async function likeQuack(quackId: string): Promise<LikeState> {
  return likeStateSchema.parse(await api.put(`quacks/${quackId}/like`).json())
}

// DELETE /quacks/:id/like. Without a like it is a no-op on the server.
export async function unlikeQuack(quackId: string): Promise<LikeState> {
  return likeStateSchema.parse(await api.delete(`quacks/${quackId}/like`).json())
}
