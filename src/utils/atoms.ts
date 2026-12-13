import { atom, createStore, useAtomValue } from "jotai";
import { atomWithStorage, createJSONStorage } from "jotai/utils";
import { useEffect } from "react";

import { HOST_DEFAULT_HUE } from "~/../policy";
import { type ProfilePostsFilter } from "~/routes/profile.$did";

import { runStorageMigrations } from "./storageMigrations";

runStorageMigrations();

export const store = createStore();

export const quickAuthAtom = atomWithStorage<string | null>("quickAuth", null);

type HomeFeedSelection = Record<string, string>;
export const homeFeedSelectionAtom = atomWithStorage<HomeFeedSelection>(
  "homeFeedSelection",
  {},
);

//export const feedScrollPositionsAtom = atom<Record<string, number>>({});

export const feedScrollPositionsAtom = atomWithStorage<Record<string, number>>(
  "feedscrollpositions",
  {},
  createJSONStorage<Record<string, number>>(),
  // read on init: home's restore effect needs the position on its first pass
  { getOnInit: true },
);

type TabRouteScrollState = {
  activeTab: string;
  scrollPositions: Record<string, number>;
};
/**
 * @deprecated should be safe to remove i think
 */
export const notificationsScrollAtom = atom<TabRouteScrollState>({
  activeTab: "mentions",
  scrollPositions: {},
});

export type InteractionFilter = {
  likes: boolean;
  reposts: boolean;
  quotes: boolean;
  replies: boolean;
  showAll: boolean;
};
const defaultFilters: InteractionFilter = {
  likes: true,
  reposts: true,
  quotes: true,
  replies: true,
  showAll: false,
};
export const postInteractionsFiltersAtom = atomWithStorage<InteractionFilter>(
  "postInteractionsFilters",
  defaultFilters,
);

export const reusableTabRouteScrollAtom = atom<
  Record<string, TabRouteScrollState | undefined> | undefined
>({});

export type LikeRecord = {
  uri: string; // at://did/collection/rkey
  target: string;
  cid: string;
};

export const internalLikedPostsAtom = atomWithStorage<
  Record<string, LikeRecord | null>
>("internal-liked-posts", {});

export const profileChipsAtom = atom<Record<string, ProfilePostsFilter | null>>(
  {},
);

export const defaultconstellationURL = "horizon.reddwarf.app";
// Fallback order after the configured instance. Retired defaults stay here;
// storageMigrations.ts moves stored values off them once per switch.
export const constellationFallbackURLs = [
  "horizon.reddwarf.app",
  "constellation.microcosm.blue",
];

export const constellationURLAtom = atomWithStorage<string>(
  "constellationURL",
  defaultconstellationURL,
);
export const defaultslingshotURL = "slingshot.microcosm.blue";
export const slingshotURLAtom = atomWithStorage<string>(
  "slingshotURL",
  defaultslingshotURL,
);
export const defaultImgCDN = "cdn.bsky.app";
export const imgCDNAtom = atomWithStorage<string>("imgcdnurl", defaultImgCDN);
export const defaultVideoCDN = "video.bsky.app";
export const videoCDNAtom = atomWithStorage<string>(
  "videocdnurl",
  defaultVideoCDN,
);

export const defaultLycanURL = "";
export const lycanURLAtom = atomWithStorage<string>(
  "lycanURL",
  defaultLycanURL,
);

export const defaultTypeaheadURL = "https://typeahead.waow.tech";
export const typeaheadURLAtom = atomWithStorage<string>(
  "typeaheadURL",
  defaultTypeaheadURL,
);

export const disabledLabelersAtom = atomWithStorage<string[]>(
  "disabledLabelers",
  [],
);

export const defaulthue = HOST_DEFAULT_HUE;
export const hueAtom = atomWithStorage<number>("hue", defaulthue);

export type ThemeMode = "auto" | "light" | "dark";
export const themeModeAtom = atomWithStorage<ThemeMode>("themeMode", "auto");

export const isAtTopAtom = atom<boolean>(true);

export type ComposerState =
  | { kind: "closed" }
  | { kind: "root" }
  | { kind: "reply"; parent: string }
  | { kind: "quote"; subject: string };
export const composerAtom = atom<ComposerState>({ kind: "closed" });

//export const agentAtom = atom<Agent | null>(null);
//export const authedAtom = atom<boolean>(false);

export function useAtomCssVar(atom: typeof hueAtom, cssVar: string) {
  const value = useAtomValue(atom);

  useEffect(() => {
    document.documentElement.style.setProperty(cssVar, value.toString());
  }, [value, cssVar]);
}

hueAtom.onMount = (setAtom) => {
  const stored = localStorage.getItem("hue");
  if (stored != null) setAtom(Number(stored));
};
// export function initAtomToCssVar(atom: typeof hueAtom, cssVar: string) {
//   const initial = store.get(atom);
//   console.log("atom get ", initial);
//   document.documentElement.style.setProperty(cssVar, initial.toString());
// }

// fun stuff

export const enableBitesAtom = atomWithStorage<boolean>(
  "enableBitesAtom",
  false,
);

export const enableBridgyTextAtom = atomWithStorage<boolean>(
  "enableBridgyTextAtom",
  false,
);

export const enableWafrnTextAtom = atomWithStorage<boolean>(
  "enableWafrnTextAtom",
  false,
);

export const devModeAtom = atomWithStorage<boolean>("devModeAtom", false);

export const enableAppViewAtom = atomWithStorage<boolean>(
  "enableAppViewAtom",
  true,
);

export const enableBetaLabelersAtom = atomWithStorage<boolean>(
  "enableBetaLabelersAtom",
  false,
);

export const defaultAppviewURL = "https://api.bsky.app";
export const appviewUrlAtom = atomWithStorage<string>(
  "AppviewUrl",
  defaultAppviewURL,
);

export const defaultBookmarksServiceDid = "did:web:api.bsky.app";
export const bookmarksServiceDidAtom = atomWithStorage<string>(
  "BookmarksServiceDid",
  defaultBookmarksServiceDid,
);

export const enableBookmarksAtom = atomWithStorage<boolean>(
  "enableBookmarksAtom",
  true,
);

export const enableLighterDarkAtom = atomWithStorage<boolean>(
  "enableLighterDarkAtom",
  true,
);

export const autoLoadNextPageAtom = atomWithStorage<boolean>(
  "autoLoadNextPage",
  true,
);

// polls state

export type PollVoteStatus = "pending" | "confirmed";

export interface LocalVote {
  pollUri: string;
  option: "a" | "b" | "c" | "d";
  status: PollVoteStatus;
  uri?: string; // The AT-URI. 'undefined' if pending
  timestamp: number;
}

// Map: PollURI -> Array of Votes (because a user can vote for A and B in multi-choice)
export type PollStateMap = Record<string, LocalVote[]>;

export const localPollVotesAtom = atom<PollStateMap>({});
