// Rules 8–11 in cases.md.
import { describe, expect, it } from "vitest"

import { applyLike } from "@/features/quack/api/applyLike"

describe("applyLike", () => {
  it("adds one when I like (gate check)", () => {
    expect(applyLike({ likeCount: 0, likedByMe: false }, true)).toEqual({
      likeCount: 1,
      likedByMe: true,
    })
  })

  it("changes nothing when I like a quack I already liked", () => {
    expect(applyLike({ likeCount: 1, likedByMe: true }, true)).toEqual({
      likeCount: 1,
      likedByMe: true,
    })
  })

  it("takes one away when I unlike", () => {
    expect(applyLike({ likeCount: 2, likedByMe: true }, false)).toEqual({
      likeCount: 1,
      likedByMe: false,
    })
  })

  it("changes nothing when I unlike a quack I never liked", () => {
    expect(applyLike({ likeCount: 2, likedByMe: false }, false)).toEqual({
      likeCount: 2,
      likedByMe: false,
    })
  })

  it("never goes below zero", () => {
    expect(applyLike({ likeCount: 0, likedByMe: true }, false)).toEqual({
      likeCount: 0,
      likedByMe: false,
    })
  })

  it("keeps the rest of the quack", () => {
    const quack = { id: "q1", text: "Hi", likeCount: 0, likedByMe: false }

    expect(applyLike(quack, true)).toEqual({ id: "q1", text: "Hi", likeCount: 1, likedByMe: true })
  })
})
