import { useMutation, useQueryClient } from "@tanstack/react-query"

import { applyLike } from "@/features/quack/api/applyLike"
import { likeQuack, unlikeQuack } from "@/features/quack/api/likeQuack"
import { quackKeys } from "@/features/quack/api/quackKeys"
import type { LikeState, Quack, QuackThread } from "@/features/quack/api/quackSchemas"

type LikeInput = { quackId: string; isLiked: boolean }

type Update = (quack: Quack) => Quack

const updateInList = (quacks: Quack[], quackId: string, update: Update): Quack[] =>
  quacks.map((quack) => (quack.id === quackId ? update(quack) : quack))

const updateInThread = (thread: QuackThread, quackId: string, update: Update): QuackThread => ({
  ...(thread.id === quackId ? update(thread) : thread),
  replies: updateInList(thread.replies, quackId, update),
})

const findLikeState = (quacks: Quack[], quackId: string): LikeState | undefined =>
  quacks.find((quack) => quack.id === quackId)

const findInThread = (thread: QuackThread, quackId: string): LikeState | undefined =>
  thread.id === quackId ? thread : findLikeState(thread.replies, quackId)

// Liking feels instant: the lists and threads are updated before the request
// is sent. If the request fails they go back to what they were. Either way
// they are refetched afterwards, so the count the user ends up with is the
// server's.
export function useLike() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ quackId, isLiked }: LikeInput) =>
      isLiked ? likeQuack(quackId) : unlikeQuack(quackId),
    onMutate: async ({ quackId, isLiked }) => {
      // An older in-flight response would overwrite the optimistic like.
      await queryClient.cancelQueries({ queryKey: quackKeys.all() })
      // The like state before this click, so a failure can put back just
      // this quack's like and leave the rest of the cache alone.
      const previous =
        queryClient
          .getQueriesData<Quack[]>({ queryKey: quackKeys.lists() })
          .map(([, quacks]) => quacks && findLikeState(quacks, quackId))
          .find(Boolean) ??
        queryClient
          .getQueriesData<QuackThread>({ queryKey: quackKeys.threads() })
          .map(([, thread]) => thread && findInThread(thread, quackId))
          .find(Boolean)
      const update = (quack: Quack) => applyLike(quack, isLiked)
      queryClient.setQueriesData<Quack[]>({ queryKey: quackKeys.lists() }, (quacks) =>
        quacks ? updateInList(quacks, quackId, update) : quacks,
      )
      queryClient.setQueriesData<QuackThread>({ queryKey: quackKeys.threads() }, (thread) =>
        thread ? updateInThread(thread, quackId, update) : thread,
      )
      return {
        previous: previous && { likeCount: previous.likeCount, likedByMe: previous.likedByMe },
      }
    },
    onError: (_error, { quackId }, context) => {
      const previous = context?.previous
      if (!previous) return
      const restore = (quack: Quack) => ({ ...quack, ...previous })
      queryClient.setQueriesData<Quack[]>({ queryKey: quackKeys.lists() }, (quacks) =>
        quacks ? updateInList(quacks, quackId, restore) : quacks,
      )
      queryClient.setQueriesData<QuackThread>({ queryKey: quackKeys.threads() }, (thread) =>
        thread ? updateInThread(thread, quackId, restore) : thread,
      )
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: quackKeys.all() }),
  })
}
