import { Heart } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { useLike } from "@/features/quack/hooks/useLike"

type QuackLikeButtonProps = {
  quackId: string
  likeCount: number
  likedByMe: boolean
}

// A toggle: "Like" with the count, pressed when the signed-in user liked it.
export function QuackLikeButton({
  quackId,
  likeCount,
  likedByMe: isLikedByMe,
}: QuackLikeButtonProps) {
  const like = useLike()

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label="Like"
      aria-pressed={isLikedByMe}
      className={cn("self-start text-muted-foreground", isLikedByMe && "text-foreground")}
      onClick={() => like.mutate({ quackId, isLiked: !isLikedByMe })}
    >
      <Heart
        aria-hidden="true"
        className={cn("size-4", isLikedByMe && "fill-current")}
      />
      {likeCount}
    </Button>
  )
}
