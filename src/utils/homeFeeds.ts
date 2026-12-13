import { AppBskyActorDefs } from "@atproto/api";
import { useAtom } from "jotai";
import { useMemo } from "react";

import { HOST_UNAUTHED_DEFAULT_FEEDS } from "~/../policy";
import { useAuth } from "~/providers/UnifiedAuthProvider";

import { homeFeedSelectionAtom, quickAuthAtom } from "./atoms";
import { useQueryIdentity, useQueryPreferences } from "./useQuery";

export interface HomeFeed {
  value: string;
  pinned: boolean;
  serviceUrl?: string;
}

const DEFAULT_FEEDS: HomeFeed[] = HOST_UNAUTHED_DEFAULT_FEEDS.map((feed) => ({
  value: feed.uri,
  serviceUrl: feed.serviceUrl,
  pinned: true,
}));

const UNAUTHED_ACCOUNT = "unauthed";

export function useHomeFeeds() {
  const { agent, status } = useAuth();
  const [quickAuth] = useAtom(quickAuthAtom);
  const isRestoring = quickAuth ? status === "loading" : false;
  const authed = !!agent?.did;

  // identity resolves by DID without auth, so start it for the account
  // being restored instead of waiting for the agent to come back
  const identityDid =
    agent?.did ?? (isRestoring ? (quickAuth ?? undefined) : undefined);
  const identity = useQueryIdentity(identityDid).data;
  const prefsQuery = useQueryPreferences({
    agent: isRestoring ? undefined : (agent ?? undefined),
    pdsUrl: isRestoring ? undefined : identity?.pds,
  });
  const prefs = prefsQuery.data;

  const pinnedFeeds = useMemo<HomeFeed[]>(() => {
    if (!authed) {
      return DEFAULT_FEEDS;
    }
    const savedFeedsPref = prefs?.preferences?.find(
      AppBskyActorDefs.isSavedFeedsPrefV2,
    );
    return (savedFeedsPref?.items ?? []).filter((feed) => feed.pinned);
  }, [authed, prefs]);

  const loaded =
    !isRestoring && (!authed || prefs !== undefined || prefsQuery.isError);
  const availableFeeds = pinnedFeeds.length > 0 ? pinnedFeeds : DEFAULT_FEEDS;
  const feeds = loaded ? availableFeeds : [];

  const accountKey = agent?.did ?? quickAuth ?? UNAUTHED_ACCOUNT;
  const [selection, setSelection] = useAtom(homeFeedSelectionAtom);
  const stored = selection[accountKey];
  const confirmedFeedUri =
    feeds.find((feed) => feed.value === stored)?.value ??
    feeds[0]?.value ??
    null;
  // the persisted selection is known synchronously for the account
  // being restored, before prefs confirm the feed list; it is the
  // provisional selection until then (prefs still gate feed mounting,
  // so a stale provisional selection never mounts a feed by itself)
  const selectedFeedUri =
    confirmedFeedUri ?? (loaded ? null : (stored ?? null));

  const setSelectedFeedUri = (uri: string) => {
    setSelection((current) => ({ ...current, [accountKey]: uri }));
  };

  return {
    feeds,
    selectedFeedUri,
    setSelectedFeedUri,
    loaded,
    isRestoring,
    authed,
    pdsUrl: identity?.pds,
  };
}
