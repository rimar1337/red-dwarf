import { useAtomValue } from "jotai";
import * as React from "react";

import { autoLoadNextPageAtom } from "~/utils/atoms";

// prefetch ~2 viewports early so the next page is usually there on arrival
const LOAD_AHEAD_PX = 1200;

// empty pages with a fresh cursor would loop forever; giving up early stops
// if content resumes after a few of them
const EMPTY_PAGE_LIMIT = 3;

export function LoadMore({
  hasNextPage,
  isFetchingNextPage,
  isError = false,
  onLoadMore,
  label,
  endLabel,
  scrollRoot,
}: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isError?: boolean;
  onLoadMore: () => void;
  label?: string;
  endLabel?: string;
  scrollRoot?: HTMLElement | null;
}) {
  const autoLoad = useAtomValue(autoLoadNextPageAtom);
  const sentinelRef = React.useRef<HTMLDivElement>(null);
  const onLoadMoreRef = React.useRef(onLoadMore);
  React.useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  });

  const canLoad = hasNextPage && !isError;

  const emptyPagesRef = React.useRef(0);
  const loadStartHeightRef = React.useRef(0);
  const awaitingPageRef = React.useRef(false);

  React.useEffect(() => {
    // growth is measured on whichever element actually scrolls
    const scrollerHeight = () =>
      scrollRoot
        ? scrollRoot.scrollHeight
        : document.documentElement.scrollHeight;
    if (awaitingPageRef.current && !isFetchingNextPage) {
      awaitingPageRef.current = false;
      // a failed page says nothing about the cursor
      if (!isError)
        emptyPagesRef.current =
          scrollerHeight() > loadStartHeightRef.current
            ? 0
            : emptyPagesRef.current + 1;
    }
    if (!autoLoad || !canLoad || isFetchingNextPage) return;
    if (emptyPagesRef.current >= EMPTY_PAGE_LIMIT) return;
    const el = sentinelRef.current;
    if (!el) return;
    const request = () => {
      awaitingPageRef.current = true;
      loadStartHeightRef.current = scrollerHeight();
      onLoadMoreRef.current();
    };
    const visibleEdge = scrollRoot
      ? scrollRoot.getBoundingClientRect().bottom
      : window.innerHeight;
    // catch-up: a landed page can sit in range with no crossing reported
    if (el.getBoundingClientRect().top < visibleEdge + LOAD_AHEAD_PX) request();
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) request();
      },
      {
        root: scrollRoot ?? null,
        rootMargin: `${LOAD_AHEAD_PX}px 0px ${LOAD_AHEAD_PX}px 0px`,
      },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [autoLoad, canLoad, isFetchingNextPage, isError, scrollRoot]);

  return (
    <div className="flex min-h-[120px] items-center justify-center px-4 py-10">
      {isFetchingNextPage ? (
        <div className="text-center text-gray-500 dark:text-gray-400">
          Loading more...
        </div>
      ) : !canLoad ? (
        endLabel && !isError ? (
          <div className="text-center text-gray-500 dark:text-gray-400">
            {endLabel}
          </div>
        ) : null
      ) : autoLoad ? (
        <div ref={sentinelRef} className="h-px w-full" aria-hidden />
      ) : (
        <button
          onClick={() => onLoadMore()}
          className="w-full px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 font-semibold"
        >
          Load More{label ? ` ${label}` : ""}
        </button>
      )}
    </div>
  );
}
