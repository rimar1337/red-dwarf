import { useNavigate } from "@tanstack/react-router";
import * as React from "react";

import { ActionSheet, ActionSheetItem } from "~/components/ActionSheet";
import IconMdiCardsHeartOutline from "~icons/mdi/cards-heart-outline.jsx";
import IconMdiChevronDown from "~icons/mdi/chevron-down.jsx";
import IconMdiCommentQuoteOutline from "~icons/mdi/comment-quote-outline.jsx";
import IconMdiRepeat from "~icons/mdi/repeat.jsx";

/**
 * Routes to a post's provenance pages: who liked, reposted or quoted it. Each
 * entry is a different page, so there is no selected state and Replies is not
 * an entry. Counts come from Constellation; no AppView list fallback, where an
 * omitted entry is indistinguishable from none.
 */

type PostInteractionView = "likes" | "reposts" | "quotes";

type PostInteractionCounts = Partial<
  Record<PostInteractionView, number | null | undefined>
>;

const LABELS: Record<PostInteractionView, string> = {
  likes: "Likes",
  reposts: "Reposts",
  quotes: "Quotes",
};

const NOUNS: Record<PostInteractionView, [singular: string, plural: string]> = {
  likes: ["like", "likes"],
  reposts: ["repost", "reposts"],
  quotes: ["quote", "quotes"],
};

const ICONS: Record<PostInteractionView, React.ReactNode> = {
  likes: <IconMdiCardsHeartOutline />,
  reposts: <IconMdiRepeat />,
  quotes: <IconMdiCommentQuoteOutline />,
};

const VIEWS = Object.keys(LABELS) as PostInteractionView[];

function countDescription(
  view: PostInteractionView,
  count: number | null | undefined,
): string | undefined {
  if (count === null || count === undefined) return undefined;
  const [singular, plural] = NOUNS[view];
  if (count === 0) return `No ${plural} yet`;
  return `${count.toLocaleString()} ${count === 1 ? singular : plural}`;
}

export function PostInteractionsMenu({
  did,
  rkey,
  counts,
  trigger,
}: {
  did: string;
  rkey: string;
  counts?: PostInteractionCounts;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const navigate = useNavigate();

  const go = (view: PostInteractionView) => {
    switch (view) {
      case "likes":
        navigate({
          to: "/profile/$did/post/$rkey/liked-by",
          params: { did, rkey },
        });
        return;
      case "reposts":
        navigate({
          to: "/profile/$did/post/$rkey/reposted-by",
          params: { did, rkey },
        });
        return;
      case "quotes":
        navigate({
          to: "/profile/$did/post/$rkey/quotes",
          params: { did, rkey },
        });
        return;
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title="Post activity"
      description="See who liked, reposted or quoted this post."
    >
      {VIEWS.map((view) => (
        <ActionSheetItem
          key={view}
          icon={ICONS[view]}
          label={LABELS[view]}
          description={countDescription(view, counts?.[view])}
          onSelect={() => go(view)}
        />
      ))}
    </ActionSheet>
  );
}

export function PostInteractionsHeadingTrigger({
  label = "Replies",
  className,
  ...props
}: React.ComponentProps<"button"> & { label?: string }) {
  return (
    <button
      type="button"
      {...props}
      className={`flex items-center gap-1 rounded-full text-[18px] font-semibold text-gray-500 transition-colors hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100 ${className ?? ""}`}
    >
      {label}
      <IconMdiChevronDown className="h-5 w-5" />
    </button>
  );
}
