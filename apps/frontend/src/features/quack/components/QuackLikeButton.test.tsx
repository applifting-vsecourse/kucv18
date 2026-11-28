// Rules 12–14 in cases.md.
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { likeQuack, unlikeQuack } from "@/features/quack/api/likeQuack"
import { quackKeys } from "@/features/quack/api/quackKeys"
import type { LikeState, Quack } from "@/features/quack/api/quackSchemas"
import { QuackLikeButton } from "@/features/quack/components/QuackLikeButton"

vi.mock("@/features/quack/api/likeQuack", () => ({ likeQuack: vi.fn(), unlikeQuack: vi.fn() }))

const aQuack = (likes: LikeState): Quack => ({
  id: "q1",
  text: "Nice pond today",
  mood: null,
  userId: "u2",
  parentId: null,
  createdAt: new Date("2026-01-01T12:00:00Z"),
  user: { id: "u2", name: "Duck", username: "duck" },
  poll: null,
  replyCount: 0,
  isDeleted: false,
  ...likes,
})

// Stands in for the server: the feed query reads from this, like the real
// list endpoint does.
let serverQuacks: Quack[]

function Feed() {
  const { data } = useQuery({
    queryKey: quackKeys.list(""),
    queryFn: () => Promise.resolve(serverQuacks),
  })
  const quack = data?.[0]
  return quack ? (
    <QuackLikeButton
      quackId={quack.id}
      likeCount={quack.likeCount}
      likedByMe={quack.likedByMe}
    />
  ) : null
}

const renderFeed = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 0 } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <Feed />
    </QueryClientProvider>,
  )
}

const likeButton = () => screen.findByRole("button", { name: "Like" })

describe("QuackLikeButton", () => {
  beforeEach(() => {
    vi.mocked(likeQuack).mockReset()
    vi.mocked(unlikeQuack).mockReset()
  })

  // case 12
  it("shows the count and that I have not liked it", async () => {
    serverQuacks = [aQuack({ likeCount: 3, likedByMe: false })]
    renderFeed()

    const button = await likeButton()
    expect(button).toHaveTextContent("3")
    expect(button).toHaveAttribute("aria-pressed", "false")
  })

  // case 12, a count of zero is shown too
  it("shows zero likes", async () => {
    serverQuacks = [aQuack({ likeCount: 0, likedByMe: false })]
    renderFeed()

    expect(await likeButton()).toHaveTextContent("0")
  })

  // case 13
  it("likes immediately, before the server answers", async () => {
    serverQuacks = [aQuack({ likeCount: 3, likedByMe: false })]
    vi.mocked(likeQuack).mockReturnValue(new Promise<LikeState>(() => undefined))
    renderFeed()

    await userEvent.click(await likeButton())

    await waitFor(async () => expect(await likeButton()).toHaveAttribute("aria-pressed", "true"))
    expect(await likeButton()).toHaveTextContent("4")
    // TanStack passes an extra context argument, so only the payload is compared.
    expect(vi.mocked(likeQuack).mock.calls[0]?.[0]).toBe("q1")
    expect(unlikeQuack).not.toHaveBeenCalled()
  })

  // case 14
  it("unlikes when I liked it already", async () => {
    serverQuacks = [aQuack({ likeCount: 4, likedByMe: true })]
    vi.mocked(unlikeQuack).mockReturnValue(new Promise<LikeState>(() => undefined))
    renderFeed()

    await userEvent.click(await likeButton())

    await waitFor(async () => expect(await likeButton()).toHaveAttribute("aria-pressed", "false"))
    expect(await likeButton()).toHaveTextContent("3")
    expect(vi.mocked(unlikeQuack).mock.calls[0]?.[0]).toBe("q1")
    expect(likeQuack).not.toHaveBeenCalled()
  })
})
