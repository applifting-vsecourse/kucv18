# 0002 · Likes: a table with one row per like, counted on read

Status: Accepted · 2026-11-28

## Context

Every quack (and every reply) gets a like button and a like count (`cases.md`). The rules that shape the data:

- One like per person per quack, and it can be taken back.
- The UI must show whether _I_ liked a quack, not only how many people did.
- Two likes sent at the same moment by the same person must still count once. That is a race, so the guarantee has to come from the database, not from a check in the service.
- Deleting a quack must not be blocked by its likes, and a tombstone (`docs/adr/0001`) carries no likes.

The feed is small (no pagination yet), and `replyCount` is already counted on read with Prisma's `_count`.

## Decision

A `QuackLike` table (`quack_like`), one row per like:

- `quackId` and `userId`, both with `onDelete: Cascade`, plus `createdAt`.
- `@@unique([quackId, userId])`: the database refuses a second like from the same person. Liking is an upsert-style insert that treats "already exists" as success, so `PUT` is idempotent and concurrent requests cannot produce a 500 or a second row.
- `likeCount` is counted on read (`_count: { likes }`), like `replyCount`. Nothing stores a count.
- `likedByMe` comes from the same query: the viewer's own like rows (`where: { userId: viewerId }`), the same way polls load `myVoteOptionId`.
- When a quack becomes a tombstone, its likes are deleted in the same transaction (like its poll). A hard delete takes them with it via the cascade.

## Options considered

- **A table with a unique constraint, counted on read (chosen).** One source of truth, the database enforces one like per person, and `likedByMe` is free. Cost: a count per quack on every read, which Postgres does from the unique index. Fine at our size.
- **A counter column on `Quack` only.** The cheapest read, but it cannot know _who_ liked, so it can neither stop a second like nor show `likedByMe`. Concurrent `+1`/`-1` also drift unless every write is atomic. Rejected: it cannot meet the "only once" rule.
- **Both: the table plus a denormalised `likeCount` column.** Fast reads at scale, but two sources of truth that must change in one transaction on every like, unlike and delete. When they disagree, which one is right? Premature for a feed without pagination. Rejected for now. If counting ever becomes slow, we add the column then. It is purely additive and can be backfilled from the table, so this decision does not close that door.

## Consequences

- New migration: the `quack_like` table. Existing data is untouched.
- Every quack response gets `likeCount` and `likedByMe`. A tombstone always returns `0` and `false`.
- Endpoints: `PUT /api/quacks/:id/like` and `DELETE /api/quacks/:id/like`, both idempotent and returning `{ likeCount, likedByMe }`. The liker is always the session user. A tombstone answers 409, a missing quack 404.
- Hard to change later: the unique constraint _is_ the "only once" rule. Allowing several reactions per person (emoji reactions, say) would mean a new key, so a new ADR.
- The like list is per user, so "who liked this" (bonus) needs only a read, not a schema change.
