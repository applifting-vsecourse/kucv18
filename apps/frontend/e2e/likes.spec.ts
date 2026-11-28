import { expect, test, type Page } from "@playwright/test"

import { API, AUTHOR, OTHER } from "./accounts"
import { signIn } from "./signIn"

// Cases 30–31 in cases.md: liking in the browser, from the button to the
// database and back.

async function postQuackAs(
  page: Page,
  account: { email: string; password: string },
  text: string,
): Promise<string> {
  await signIn(page, account.email, account.password)
  const response = await page.request.post(`${API}/quacks`, { data: { text } })
  expect(response.status()).toBe(201)
  return ((await response.json()) as { id: string }).id
}

const likeButtonOf = (page: Page, text: string) =>
  page.getByRole("article").filter({ hasText: text }).getByRole("button", { name: "Like", exact: true })

test("like a quack, see it saved, take it back; the author sees the like", async ({ browser }) => {
  const text = `Like me ${Date.now()}`
  const author = await browser.newPage()
  const liker = await browser.newPage()
  let id: string | undefined
  try {
    id = await postQuackAs(author, AUTHOR, text)

    // case 30
    await signIn(liker, OTHER.email, OTHER.password)
    await liker.goto("/quacks")
    const like = likeButtonOf(liker, text)
    await expect(like).toHaveAttribute("aria-pressed", "false")
    await expect(like).toHaveText("0")

    await like.click()
    await expect(like).toHaveAttribute("aria-pressed", "true")
    await expect(like).toHaveText("1")

    // Saved on the server, not only in the page.
    await liker.reload()
    await expect(likeButtonOf(liker, text)).toHaveAttribute("aria-pressed", "true")
    await expect(likeButtonOf(liker, text)).toHaveText("1")

    // case 31
    await author.goto("/quacks")
    await expect(likeButtonOf(author, text)).toHaveText("1")
    await expect(likeButtonOf(author, text)).toHaveAttribute("aria-pressed", "false")

    // case 30, taken back
    await likeButtonOf(liker, text).click()
    await expect(likeButtonOf(liker, text)).toHaveAttribute("aria-pressed", "false")
    await expect(likeButtonOf(liker, text)).toHaveText("0")
    await liker.reload()
    await expect(likeButtonOf(liker, text)).toHaveText("0")
  } finally {
    if (id) await author.request.delete(`${API}/quacks/${id}`)
    await author.close()
    await liker.close()
  }
})
