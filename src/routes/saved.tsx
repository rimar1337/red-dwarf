import type { AppBskyBookmarkDefs } from "@atproto/api";
import { AppBskyFeedDefs } from "@atproto/api";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useAtom } from "jotai";
import * as React from "react";

import { Header } from "~/components/Header";
import { UniversalPostRendererATURILoader } from "~/components/UniversalPostRenderer";
import { useAuth } from "~/providers/UnifiedAuthProvider";
import { enableBookmarksAtom } from "~/utils/atoms";
import {
  truncateAndInvalidateBookmarks,
  useBookmarksConfig,
  useBookmarksQuery,
} from "~/utils/bookmarks";

export const Route = createFileRoute("/saved")({
  component: SavedPosts,
});

function SavedPosts() {
  const { agent } = useAuth();
  const { serviceDid, enabled } = useBookmarksConfig();
  const [bookmarksEnabled] = useAtom(enableBookmarksAtom);
  const queryClient = useQueryClient();
  const query = useBookmarksQuery();
  const did = agent?.did ?? "";
  const resetKeyRef = React.useRef("");

  React.useEffect(() => {
    if (!enabled || !did) return;
    const key = `${serviceDid}|${did}`;
    if (resetKeyRef.current === key) return;
    resetKeyRef.current = key;
    void truncateAndInvalidateBookmarks(queryClient, serviceDid, did);
  }, [did, enabled, queryClient, serviceDid]);

  const bookmarks = React.useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages.flatMap((page) => page.bookmarks) ?? []).filter(
      (bookmark) => {
        if (seen.has(bookmark.subject.uri)) return false;
        seen.add(bookmark.subject.uri);
        return true;
      },
    );
  }, [query.data]);

  return (
    <div>
      <Header
        title="Saved posts"
        backButtonCallback={() => {
          if (window.history.length > 1) {
            window.history.back();
          } else {
            window.location.assign("/");
          }
        }}
        bottomBorderDisabled={true}
      />
      {!bookmarksEnabled ? (
        <Notice>Bookmarks are turned off in settings.</Notice>
      ) : !did ? (
        <Notice>Sign in to see your saved posts.</Notice>
      ) : query.isLoading ? (
        <Notice>Loading saved posts...</Notice>
      ) : query.isError ? (
        <div className="p-4 text-center text-gray-500">
          <p>Could not load saved posts.</p>
          <button
            onClick={() => void query.refetch()}
            className="mt-3 rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            Try again
          </button>
        </div>
      ) : bookmarks.length === 0 ? (
        <Notice>No saved posts yet.</Notice>
      ) : (
        <>
          {bookmarks.map((bookmark) => (
            <SavedPost key={bookmark.subject.uri} bookmark={bookmark} />
          ))}
          {query.isFetchingNextPage ? <Notice>Loading more...</Notice> : null}
          {query.hasNextPage && !query.isFetchingNextPage ? (
            <button
              onClick={() => void query.fetchNextPage()}
              className="mx-4 my-4 w-[calc(100%-2rem)] rounded-lg bg-gray-100 px-4 py-2 font-semibold text-gray-800 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              Load more
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

function SavedPost({
  bookmark,
}: {
  bookmark: AppBskyBookmarkDefs.BookmarkView;
}) {
  if (
    AppBskyFeedDefs.isNotFoundPost(bookmark.item) ||
    AppBskyFeedDefs.isBlockedPost(bookmark.item)
  ) {
    return <Notice>This post is no longer available.</Notice>;
  }
  return (
    <UniversalPostRendererATURILoader
      atUri={bookmark.subject.uri}
      feedviewpost={true}
    />
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="p-4 text-center text-gray-500">{children}</div>;
}
