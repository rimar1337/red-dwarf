import type { Agent } from "@atproto/api";
import * as ATPAPI from "@atproto/api";
import {
  type InfiniteData,
  type QueryClient,
  type QueryKey,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useAtom } from "jotai";
import { useEffect, useMemo } from "react";

import { useAuth } from "~/providers/UnifiedAuthProvider";
import { renderSnack } from "~/routes/__root";

import { bookmarksServiceDidAtom, enableBookmarksAtom } from "./atoms";

const PAGE_SIZE = 100;
const STALE_TIME = 1000 * 60 * 60 * 2;

type BookmarksPage = ATPAPI.AppBskyBookmarkGetBookmarks.OutputSchema;
type BookmarksData = InfiniteData<BookmarksPage, string | undefined>;
type BookmarkItem = ATPAPI.AppBskyBookmarkDefs.BookmarkView["item"];
type BookmarkMutationEntry = {
  desired: boolean;
  running: boolean;
};

const bookmarkMutations = new Map<string, BookmarkMutationEntry>();

export function bookmarksQueryKey(serviceDid: string, did: string) {
  return ["bookmarks", serviceDid, did] as const;
}

export function useBookmarksConfig() {
  const { agent } = useAuth();
  const [serviceDid] = useAtom(bookmarksServiceDidAtom);
  const [enabled] = useAtom(enableBookmarksAtom);
  const service = serviceDid.trim().replace(/#.*$/, "");
  return {
    agent,
    serviceDid: service,
    enabled: enabled && /^did:[a-z0-9]+:.+$/i.test(service) && !!agent?.did,
  };
}

export function useBookmarksQuery() {
  const { agent, serviceDid, enabled } = useBookmarksConfig();

  return useInfiniteQuery({
    queryKey: bookmarksQueryKey(serviceDid, agent?.did ?? ""),
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      if (!agent) throw new Error("Not signed in");
      const params: { limit: number; cursor?: string } = { limit: PAGE_SIZE };
      if (pageParam) params.cursor = pageParam;
      const res = await agent
        .withProxy("bsky_appview", serviceDid)
        .app.bsky.bookmark.getBookmarks(params);
      return res.data;
    },
    getNextPageParam: (last) => last.cursor,
    staleTime: STALE_TIME,
  });
}

export function truncateAndInvalidateBookmarks(
  queryClient: QueryClient,
  serviceDid: string,
  did: string,
) {
  const key = bookmarksQueryKey(serviceDid, did);
  queryClient.setQueryData<BookmarksData>(key, (data) =>
    data
      ? {
          pages: data.pages.slice(0, 1),
          pageParams: data.pageParams.slice(0, 1),
        }
      : data,
  );
  return queryClient.invalidateQueries({ queryKey: key });
}

export function useBookmarksSync() {
  const { agent, serviceDid, enabled } = useBookmarksConfig();
  const queryClient = useQueryClient();
  const { dataUpdatedAt } = useBookmarksQuery();
  const did = agent?.did ?? "";

  useEffect(() => {
    if (!enabled || !did) return;
    const check = () => {
      if (bookmarkMutations.size > 0) return;
      if (!dataUpdatedAt) return;
      if (Date.now() - dataUpdatedAt < STALE_TIME) return;
      void truncateAndInvalidateBookmarks(queryClient, serviceDid, did);
    };
    const id = window.setInterval(check, 5 * 60_000);
    window.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("visibilitychange", check);
    };
  }, [dataUpdatedAt, did, enabled, queryClient, serviceDid]);
}

function applyBookmarkState(
  queryClient: QueryClient,
  key: QueryKey,
  uri: string,
  cid: string,
  saved: boolean,
  item: BookmarkItem,
) {
  queryClient.setQueryData<BookmarksData>(key, (data) => {
    const bookmark: ATPAPI.AppBskyBookmarkDefs.BookmarkView = {
      $type: "app.bsky.bookmark.defs#bookmarkView",
      subject: { uri, cid },
      createdAt: new Date().toISOString(),
      item,
    };

    if (!data) {
      return saved
        ? { pages: [{ bookmarks: [bookmark] }], pageParams: [undefined] }
        : data;
    }

    const pages = data.pages.map((page) => ({
      ...page,
      bookmarks: page.bookmarks.filter((entry) => entry.subject.uri !== uri),
    }));
    if (saved && pages.length > 0) {
      pages[0] = {
        ...pages[0],
        bookmarks: [bookmark, ...pages[0].bookmarks],
      };
    }
    return { ...data, pages };
  });
}

async function runBookmarkMutation(args: {
  agent: Agent;
  serviceDid: string;
  queryClient: QueryClient;
  key: QueryKey;
  post: ATPAPI.AppBskyFeedDefs.PostView;
  saved: boolean;
}) {
  const { agent, serviceDid, queryClient, key, post, saved } = args;
  const mutationKey = `${agent.did ?? ""}|${serviceDid}|${post.uri}`;
  const entry = bookmarkMutations.get(mutationKey) ?? {
    desired: saved,
    running: false,
  };
  entry.desired = saved;
  bookmarkMutations.set(mutationKey, entry);
  if (entry.running) return;

  entry.running = true;
  let target = entry.desired;

  try {
    const proxied = agent.withProxy("bsky_appview", serviceDid);
    while (true) {
      target = entry.desired;
      if (target) {
        await proxied.app.bsky.bookmark.createBookmark({
          uri: post.uri,
          cid: post.cid,
        });
      } else {
        await proxied.app.bsky.bookmark.deleteBookmark({ uri: post.uri });
      }
      if (entry.desired === target) break;
    }
    renderSnack({ title: target ? "Post saved" : "Removed from saved posts" });
  } catch (err) {
    console.error("Bookmark mutation failed:", err);
    applyBookmarkState(queryClient, key, post.uri, post.cid, !target, {
      ...post,
      $type: "app.bsky.feed.defs#postView",
    });
    renderSnack({
      title: target ? "Could not save post" : "Could not remove saved post",
    });
  } finally {
    entry.running = false;
    bookmarkMutations.delete(mutationKey);
  }
}

export function useBookmark(post: ATPAPI.AppBskyFeedDefs.PostView) {
  const { agent, serviceDid, enabled } = useBookmarksConfig();
  const queryClient = useQueryClient();
  const query = useBookmarksQuery();
  const key = bookmarksQueryKey(serviceDid, agent?.did ?? "");
  const bookmarked = useMemo(
    () =>
      query.data?.pages.some((page) =>
        page.bookmarks.some((entry) => entry.subject.uri === post.uri),
      ) ?? false,
    [query.data, post.uri],
  );

  const toggle = () => {
    if (!agent || !enabled) return;
    const saved = !bookmarked;
    applyBookmarkState(queryClient, key, post.uri, post.cid, saved, {
      ...post,
      $type: "app.bsky.feed.defs#postView",
    });
    void runBookmarkMutation({
      agent,
      serviceDid,
      queryClient,
      key,
      post,
      saved,
    });
  };

  return { bookmarked, toggle, enabled };
}

export type BookmarkState = ReturnType<typeof useBookmark>;
