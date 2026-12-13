import { AtUri } from "@atproto/api";
import {
  QueryClient,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createFileRoute,
  Outlet,
  useLocation,
  useMatchRoute,
} from "@tanstack/react-router";
import { useAtom, useAtomValue } from "jotai";
import { loadable } from "jotai/utils";
import React, { useLayoutEffect } from "react";

import { Header } from "~/components/Header";
import type { LightboxProps } from "~/components/PostEmbeds";
import {
  PostInteractionsHeadingTrigger,
  PostInteractionsMenu,
} from "~/components/PostInteractionsMenu";
import { UniversalPostRendererATURILoader } from "~/components/UniversalPostRenderer";
import {
  appviewUrlAtom,
  constellationURLAtom,
  enableAppViewAtom,
  slingshotURLAtom,
} from "~/utils/atoms";
//import { usePersistentStore } from '~/providers/PersistentStoreProvider';
import {
  constructPostQuery,
  constructSingularAVPostQuery,
  type linksAllResponse,
  type linksRecordsResponse,
  useQueryConstellation,
  useQueryFastAVIdentity,
  //useQueryIdentity,
  useQueryPost,
  yknowIReallyHateThisButWhateverGuardedConstructConstellationInfiniteQueryLinks,
} from "~/utils/useQuery";

//const HANDLE_DID_CACHE_TIMEOUT = 60 * 60 * 1000; // 1 hour

// history keys already landed on; re-landing on one means back/forward
// and the router is restoring that entry's scroll position
const seenPostKeys = new Set<string>();
const savedScrollByKey = new Map<string, number>();

// persisted across reloads (session-scoped, like the router's own scroll
// cache) so back/forward after a refresh still counts as restored
const POST_SCROLL_STORAGE_KEY = "red-dwarf-post-scroll-v1";
try {
  const raw = sessionStorage.getItem(POST_SCROLL_STORAGE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw) as {
      seen?: string[];
      saved?: [string, number][];
    };
    parsed.seen?.forEach((k) => seenPostKeys.add(k));
    parsed.saved?.forEach(([k, v]) => savedScrollByKey.set(k, v));
  }
} catch {
  // storage unavailable; in-memory only
}
function persistPostScrollState() {
  try {
    sessionStorage.setItem(
      POST_SCROLL_STORAGE_KEY,
      JSON.stringify({
        seen: [...seenPostKeys],
        saved: [...savedScrollByKey],
      }),
    );
  } catch {
    // storage unavailable; in-memory only
  }
}
window.addEventListener("pagehide", persistPostScrollState);

export const Route = createFileRoute("/profile/$did/post/$rkey")({
  component: RouterWrapper,
});

function RouterWrapper() {
  const { did, rkey } = Route.useParams();

  return (
    <>
      <ProfilePostComponent
        key={`/profile/${did}/post/${rkey}`}
        did={did}
        rkey={rkey}
      />
      {/* <ShrinkingBox /> */}
    </>
  );
}

export function ProfilePostComponent({
  did,
  rkey,
  nopics,
  lightboxCallback,
}: {
  did: string;
  rkey: string;
  nopics?: boolean;
  lightboxCallback?: (d: LightboxProps) => void;
}) {
  const matchRoute = useMatchRoute();
  const showMainPostRoute =
    !!matchRoute({ to: "/profile/$did/post/$rkey" }) ||
    !!matchRoute({ to: "/profile/$did/post/$rkey/image/$i" });

  const location = useLocation();
  const navKey = (location.state as { __TSR_key?: string } | null)?.__TSR_key;
  // captured at mount only: location updates bleed into the old mount
  // before it remounts, which would poison the seen set with the new key
  const [mountNavKey] = React.useState(() => navKey);
  const [mountPathname] = React.useState(() => location.pathname);
  const [restored] = React.useState(
    () => mountNavKey !== undefined && seenPostKeys.has(mountNavKey),
  );
  React.useEffect(() => {
    if (mountNavKey !== undefined) {
      seenPostKeys.add(mountNavKey);
      persistPostScrollState();
    }
  }, [mountNavKey]);

  //const { get, set } = usePersistentStore();
  const queryClient = useQueryClient();
  // const [resolvedDid, setResolvedDid] = React.useState<string | null>(null);
  // const [loading, setLoading] = React.useState(false);
  // const [error, setError] = React.useState<string | null>(null);

  // const [mainPost, setMainPost] = React.useState<any | null>(null);
  // const [parents, setParents] = React.useState<any[]>([]);
  // const [parentsLoading, setParentsLoading] = React.useState(false);
  // const [replies, setReplies] = React.useState<any[]>([]);

  // React.useEffect(() => {
  //   let ignore = false;
  //   async function resolveDidIfNeeded() {
  //     if (!did) {
  //       setResolvedDid(null);
  //       return;
  //     }
  //     if (did.startsWith('did:')) {
  //       setResolvedDid(did);
  //       return;
  //     }
  //     setLoading(true);
  //     setError(null);
  //     const cacheKey = `handleDid:${did}`;
  //     const now = Date.now();
  //     const cached = await get(cacheKey); // <-- await here
  //     if (cached && cached.value && cached.time && now - cached.time < HANDLE_DID_CACHE_TIMEOUT) {
  //       try {
  //         const data = JSON.parse(cached.value);
  //         if (!ignore) setResolvedDid(data.did);
  //         setLoading(false);
  //         return;
  //       } catch {}
  //     }
  //     try {
  //       const url = `https://free-fly-24.deno.dev/?handle=${encodeURIComponent(did)}`;
  //       const res = await fetch(url);
  //       if (!res.ok) throw new Error('Failed to resolve handle');
  //       const data = await res.json();
  //       await set(cacheKey, JSON.stringify(data)); // <-- await here
  //       if (!ignore) setResolvedDid(data.did);
  //     } catch (e: any) {
  //       if (!ignore) setError('Failed to resolve handle: ' + (e?.message || e));
  //     } finally {
  //       setLoading(false);
  //     }
  //   }
  //   resolveDidIfNeeded();
  //   return () => {
  //     ignore = true;
  //   };
  // }, [did, get, set]);

  // const atUri = resolvedDid && rkey ? `at://${decodeURIComponent(resolvedDid)}/app.bsky.feed.post/${rkey}` : '';

  // React.useEffect(() => {
  //   if (!atUri) return;
  //   let ignore = false;
  //   async function fetchMainPost() {
  //     try {
  //       const postData = await cachedGetRecord({ atUri, get, set });
  //       if (!ignore) {
  //         setMainPost(postData);
  //       }
  //     } catch (e) {
  //       console.error('Failed to fetch main post record:', e);
  //     }
  //   }
  //   fetchMainPost();
  //   return () => {
  //     ignore = true;
  //   };
  // }, [atUri, get, set]);

  // React.useEffect(() => {
  //   if (!mainPost) return;
  //   let ignore = false;
  //   async function fetchParents() {
  //     setParentsLoading(true);
  //     const parentChain: any[] = [];
  //     let currentParentUri = mainPost.value?.reply?.parent?.uri;
  //     const MAX_PARENTS = 25; // Important to know theres a limit
  //     let safetyCounter = 0;

  //     while (currentParentUri && safetyCounter < MAX_PARENTS) {
  //       try {
  //         const parentPost = await cachedGetRecord({ atUri: currentParentUri, get, set });
  //         if (!parentPost) break;
  //         parentChain.push(parentPost);
  //         currentParentUri = parentPost.value?.reply?.parent?.uri;
  //         safetyCounter++;
  //       } catch (error) {
  //         console.error('Failed to fetch a parent post:', error);
  //         break;
  //       }
  //     }

  //     if (!ignore) {
  //       setParents(parentChain.reverse());
  //       setParentsLoading(false);
  //     }
  //   }

  //   fetchParents();
  //   return () => {
  //     ignore = true;
  //   };
  // }, [mainPost, get, set]);

  // React.useEffect(() => {
  //   if (!atUri) return;
  //   let ignore = false;
  //   async function fetchReplies() {
  //     try {
  //       const url = `https://constellation.microcosm.blue/links?target=${encodeURIComponent(
  //         atUri,
  //       )}&collection=app.bsky.feed.post&path=.reply.parent.uri`;
  //       const res = await fetch(url);
  //       if (!res.ok) throw new Error('Failed to fetch replies');
  //       const data = await res.json();
  //       if (!ignore && data.linking_records) {
  //         setReplies(data.linking_records.slice(0, 50));
  //       }
  //     } catch (e) {
  //       if (!ignore) setReplies([]);
  //     }
  //   }
  //   fetchReplies();
  //   return () => {
  //     ignore = true;
  //   };
  // }, [atUri]);

  const [slingshoturl] = useAtom(slingshotURLAtom);
  const [isAppviewEnabled] = useAtom(enableAppViewAtom);

  const needsIdentity = !did.startsWith("did:");
  const {
    data: identity,
    isLoading: isIdentityLoading,
    error: identityError,
  } = useQueryFastAVIdentity(
    needsIdentity && showMainPostRoute ? did : undefined,
    slingshoturl,
    queryClient,
    needsIdentity && showMainPostRoute,
    isAppviewEnabled,
  );

  const resolvedDid = did.startsWith("did:") ? did : identity?.did;

  const atUri = React.useMemo(
    () =>
      resolvedDid && showMainPostRoute
        ? `at://${decodeURIComponent(resolvedDid)}/app.bsky.feed.post/${rkey}`
        : undefined,
    [resolvedDid, rkey, showMainPostRoute],
  );

  const { data: mainPost } = useQueryPost(
    showMainPostRoute ? atUri : undefined,
  );

  console.log("atUri", atUri);

  const opdid = React.useMemo(
    () => (atUri ? new AtUri(atUri).host : undefined),
    [atUri],
  );

  const { data: links } = useQueryConstellation(
    // @ts-expect-error i hate overloads
    atUri && showMainPostRoute
      ? {
          method: "/links/all",
          target: atUri,
        }
      : {
          method: "undefined",
          target: "",
        },
  ) as { data: linksAllResponse | undefined };

  //const [likes, setLikes] = React.useState<number | null>(null);
  //const [reposts, setReposts] = React.useState<number | null>(null);
  const [replyCount, setReplyCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    // /*mass comment*/ console.log(JSON.stringify(links, null, 2));
    // setLikes(
    //   links
    //     ? links?.links?.["app.bsky.feed.like"]?.[".subject.uri"]?.records || 0
    //     : null
    // );
    // setReposts(
    //   links
    //     ? links?.links?.["app.bsky.feed.repost"]?.[".subject.uri"]?.records || 0
    //     : null
    // );
    setReplyCount(
      links
        ? links?.links?.["app.bsky.feed.post"]?.[".reply.parent.uri"]
            ?.records || 0
        : null,
    );
  }, [links]);

  const interactionCounts = React.useMemo(() => {
    const all = links?.links;
    const posts = all?.["app.bsky.feed.post"];
    return {
      likes: all?.["app.bsky.feed.like"]?.[".subject.uri"]?.records,
      reposts: all?.["app.bsky.feed.repost"]?.[".subject.uri"]?.records,
      quotes: posts
        ? (posts[".embed.record.uri"]?.records ?? 0) +
          (posts[".embed.record.record.uri"]?.records ?? 0)
        : undefined,
    };
  }, [links]);

  const { data: opreplies } = useQueryConstellation(
    showMainPostRoute && !!opdid && replyCount && replyCount >= 25
      ? {
          method: "/links",
          target: atUri,
          // @ts-expect-error overloading sucks so much
          collection: "app.bsky.feed.post",
          path: ".reply.parent.uri",
          //cursor?: string;
          dids: [opdid],
        }
      : {
          method: "undefined",
          target: "",
        },
  ) as { data: linksRecordsResponse | undefined };

  const opReplyAturis =
    opreplies?.linking_records.map(
      (r) => `at://${r.did}/${r.collection}/${r.rkey}`,
    ) ?? [];

  // const { data: repliesData } = useQueryConstellation({
  //   method: "/links",
  //   target: atUri,
  //   collection: "app.bsky.feed.post",
  //   path: ".reply.parent.uri",
  // });
  // const replies = repliesData?.linking_records.slice(0, 50) ?? [];
  const [constellationurl] = useAtom(constellationURLAtom);

  const infinitequeryresults = useInfiniteQuery({
    ...yknowIReallyHateThisButWhateverGuardedConstructConstellationInfiniteQueryLinks(
      {
        constellation: constellationurl,
        method: "/links",
        target: atUri,
        collection: "app.bsky.feed.post",
        path: ".reply.parent.uri",
      },
    ),
    enabled: !!atUri && showMainPostRoute,
  });

  const {
    data: infiniteRepliesData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = infinitequeryresults;

  // // auto-fetch all pages
  // useEffect(() => {
  //   if (
  //     infinitequeryresults.hasNextPage &&
  //     !infinitequeryresults.isFetchingNextPage
  //   ) {
  //     console.log("Fetching the next page...");
  //     infinitequeryresults.fetchNextPage();
  //   }
  // }, [infinitequeryresults]);

  // const replyAturis = repliesData
  //   ? repliesData.pages.flatMap((page) =>
  //       page
  //         ? page.linking_records.map((record) => {
  //             const aturi = `at://${record.did}/${record.collection}/${record.rkey}`;
  //             return aturi;
  //           })
  //         : []
  //     )
  //   : [];

  const replyAturis = React.useMemo(() => {
    // Get all replies from the standard infinite query
    const allReplies =
      infiniteRepliesData?.pages.flatMap(
        (page) =>
          page?.linking_records.map(
            (r) => `at://${r.did}/${r.collection}/${r.rkey}`,
          ) ?? [],
      ) ?? [];

    if (replyCount && replyCount < 25) {
      // If count is low, just use the standard list and find the oldest OP reply to move to the top
      const opdidFromUri = atUri ? new AtUri(atUri).host : undefined;
      const oldestOpsIndex = allReplies.findIndex(
        (aturi) => new AtUri(aturi).host === opdidFromUri,
      );
      if (oldestOpsIndex > 0) {
        const [oldestOpsReply] = allReplies.splice(oldestOpsIndex, 1);
        allReplies.unshift(oldestOpsReply);
      }
      return allReplies;
    } else {
      // If count is high, prioritize OP replies from the special query
      // and filter them out from the main list to avoid duplication.
      const opReplySet = new Set(opReplyAturis);
      const otherReplies = allReplies.filter((uri) => !opReplySet.has(uri));
      return [...opReplyAturis, ...otherReplies];
    }
  }, [infiniteRepliesData, opReplyAturis, replyCount, atUri]);

  // Find oldest OP reply
  const oldestOpsIndex = replyAturis.findIndex(
    (aturi) => new AtUri(aturi).host === opdid,
  );

  // Reorder: move oldest OP reply to the front
  if (oldestOpsIndex > 0) {
    const [oldestOpsReply] = replyAturis.splice(oldestOpsIndex, 1);
    replyAturis.unshift(oldestOpsReply);
  }

  const [parents, setParents] = React.useState<any[]>([]);
  const [noParents, setNoParents] = React.useState(false);
  const [parentsLoading, setParentsLoading] = React.useState(false);

  const mainPostRef = React.useRef<HTMLDivElement>(null);
  const parentsRef = React.useRef<HTMLDivElement>(null);
  //const hasPerformedInitialLayout = React.useRef(false);
  const hasScrolled = React.useRef(false);
  const stopReanchorRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => () => stopReanchorRef.current?.(), []);

  // our own scroll record per history key: the router restores against
  // the first (still short) layout and clamps, so restored entries
  // re-apply this once parents are in
  React.useEffect(() => {
    const key = mountNavKey;
    if (key === undefined) return;
    if (!savedScrollByKey.has(key)) savedScrollByKey.set(key, window.scrollY);
    const save = () => {
      if (restored && !hasScrolled.current) return;
      // the destination page may already have scrolled us by the time
      // cleanup runs; only record while this entry is still current
      if (window.location.pathname !== mountPathname) return;
      savedScrollByKey.set(key, window.scrollY);
    };
    const saveAndPersist = () => {
      save();
      persistPostScrollState();
    };
    window.addEventListener("scroll", save, { passive: true });
    window.addEventListener("click", saveAndPersist, true);
    return () => {
      window.removeEventListener("scroll", save);
      window.removeEventListener("click", saveAndPersist, true);
    };
  }, []);

  //const [layoutReady, setLayoutReady] = React.useState(false);

  // useLayoutEffect(() => {
  //   if (!showMainPostRoute) return;
  //   if (parents.length > 0 && mainPostRef.current) {
  //     const mainPostElement = mainPostRef.current;

  //     // if (!hasPerformedInitialLayout.current) {
  //     //   const elementTop = mainPostElement.getBoundingClientRect().top;
  //     //   const headerOffset = 70;

  //     //   const targetScrollY = elementTop - headerOffset;

  //     //   window.scrollBy(0, targetScrollY);

  //     //   hasPerformedInitialLayout.current = true;
  //     // }
  //     mainPostElement.scrollIntoView({ behavior: 'instant', block: 'start'})

  //     // todo idk what to do with this
  //     // eslint-disable-next-line react-hooks/set-state-in-effect
  //     // setLayoutReady(true);
  //   }
  // }, [parents, showMainPostRoute]);

  // fresh entries start at the top (the loading-parents row lives up
  // there); restored entries keep what the router is restoring
  useLayoutEffect(() => {
    if (!restored) window.scrollTo(0, 0);
  }, []);

  useLayoutEffect(() => {
    // console.log("USELAYOUTEFFECT: ", hasScrolled.current ? "true" : "false")
    if (!hasScrolled.current) {
      if ((parents.length > 0 && !parentsLoading) || noParents) {
        // console.log("SETTING TRUE!! parents.length > 0 && !parentsLoading || noParents")
        hasScrolled.current = true;
        const savedY = restored
          ? savedScrollByKey.get(mountNavKey ?? "")
          : undefined;
        if (!restored || savedY !== undefined) {
          const place = (delta: number) => {
            if (restored) window.scrollTo(0, (savedY ?? 0) + delta);
            else
              mainPostRef.current?.scrollIntoView({
                behavior: "instant",
                block: "start",
              });
          };
          place(0);
          // parents above the anchor keep settling after this (badges, polls,
          // fonts); browsers without scroll anchoring drift by however much
          // they grow, so re-anchor until the user takes over scrolling
          const container = parentsRef.current;
          if (container && typeof ResizeObserver !== "undefined") {
            stopReanchorRef.current?.();
            let raf = 0;
            let stopped = false;
            let retryIds: ReturnType<typeof setTimeout>[] = [];
            const stop = () => {
              if (stopped) return;
              stopped = true;
              cancelAnimationFrame(raf);
              ro.disconnect();
              window.removeEventListener("wheel", stop);
              window.removeEventListener("touchstart", stop);
              window.removeEventListener("keydown", stop);
              window.removeEventListener("pointerdown", stop);
              clearTimeout(timeoutId);
              retryIds.forEach(clearTimeout);
            };
            const baseH = container.getBoundingClientRect().height;
            let lastDelta = 0;
            const ro = new ResizeObserver((entries) => {
              lastDelta = entries[0].contentRect.height - baseH;
              cancelAnimationFrame(raf);
              raf = requestAnimationFrame(() => {
                if (!stopped) place(lastDelta);
              });
            });
            const timeoutId = setTimeout(stop, 10_000);
            ro.observe(container);
            // later commits (replies loading) can still clobber the scroll
            // via the router's restore-copy path; re-anchor a few times
            retryIds = [300, 900, 2000].map((ms) =>
              setTimeout(() => {
                if (!stopped) place(lastDelta);
              }, ms),
            );
            window.addEventListener("wheel", stop, { passive: true });
            window.addEventListener("touchstart", stop, { passive: true });
            window.addEventListener("keydown", stop);
            window.addEventListener("pointerdown", stop);
            stopReanchorRef.current = stop;
          }
        }
      }
      // console.log("SCROLLINTOVIEW")
      // const id1 = requestAnimationFrame(() => {
      //   const id2 = requestAnimationFrame(() => {
      //     // Effectively one full rendered frame later.
      //     mainPostRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
      //   })
      //   cleanupId = id2
      // })
      // let cleanupId: number | undefined
      // return () => {
      //   cancelAnimationFrame(id1)
      //   if (cleanupId !== undefined) {
      //     cancelAnimationFrame(cleanupId)
      //   }
      // }
    }
  }, [parents]);

  const loadablePrefs = useAtomValue(loadable(enableAppViewAtom));
  React.useEffect(() => {
    console.log("why is this fucked isAppviewEnabled?:", isAppviewEnabled);
  }, [isAppviewEnabled]);
  const [appviewUrl] = useAtom(appviewUrlAtom);
  //const [slingshoturl] = useAtom(slingshotURLAtom)

  // React.useEffect(() => {
  //   if (parentsLoading || !showMainPostRoute) {
  //     setLayoutReady(false);
  //   }

  //   if (!mainPost?.value?.reply?.parent?.uri && !parentsLoading) {
  //     setLayoutReady(true);
  //     //hasPerformedInitialLayout.current = true;
  //   }
  // }, [parentsLoading, mainPost, showMainPostRoute]);

  const directparent = mainPost?.value.reply?.parent.uri;

  React.useEffect(() => {
    console.log("parent fetching useeffect called!");
    // if (loadablePrefs.state !== "hasData") {
    //   setParentsLoading(true);
    //   return;
    // }
    if (!mainPost?.value) return;
    if (!mainPost.value?.reply?.parent?.uri) {
      // console.log("!mainPost?.value?.reply?.parent?.uri")
      setParents([]);
      setNoParents(true);
      return;
    }

    let ignore = false;
    const fetchParents = async () => {
      setParentsLoading(true);
      // console.log("setParentsLoading(true);")
      const parentChain: (
        { uri: string; cid: string; value: any } | undefined
      )[] = [];
      let currentParentUri = mainPost?.value.reply?.parent.uri;
      const MAX_PARENTS = 25;
      let safetyCounter = 0;

      while (currentParentUri && safetyCounter < MAX_PARENTS) {
        try {
          const parentPost = await getProfilePostTryFail({
            isAppviewEnabled,
            appviewUrl,
            queryClient,
            currentParentUri,
            slingshoturl,
          });
          if (!parentPost) break;
          parentChain.push(parentPost);
          currentParentUri = parentPost.value?.reply?.parent?.uri;
        } catch (error) {
          console.error("Failed to fetch a parent post:", error);
          // its okay to always add one invalid parent then stop
          if (currentParentUri) {
            parentChain.push({
              uri: currentParentUri,
              cid: "sorry",
              value: "sorry",
            });
          }
          break;
        }
        safetyCounter++;
      }

      if (!ignore) {
        setParents(parentChain.reverse());
        setParentsLoading(false);
        // console.log("setParentsLoading(false);")
      }
    };

    fetchParents();
    return () => {
      ignore = true;
    };
  }, [
    appviewUrl,
    isAppviewEnabled,
    loadablePrefs.state,
    mainPost,
    queryClient,
    slingshoturl,
  ]);

  if ((!did || !rkey) && showMainPostRoute) return <div>Invalid post URI</div>;
  if (needsIdentity && isIdentityLoading && showMainPostRoute)
    return <div>Resolving handle...</div>;
  if (needsIdentity && identityError && showMainPostRoute)
    return <div style={{ color: "red" }}>{identityError.message}</div>;
  if (!atUri && showMainPostRoute)
    return <div>Could not construct post URI.</div>;

  return (
    <>
      <Outlet />
      {showMainPostRoute && (
        <>
          <Header
            title={`Post`}
            backButtonCallback={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                window.location.assign("/");
              }
            }}
          />

          {parentsLoading && (
            <div className="text-center text-gray-500 dark:text-gray-400 flex flex-row">
              <div className="ml-4 w-[42px] flex justify-center">
                <div
                  style={{ width: 2, height: "100%", opacity: 0.5 }}
                  className="bg-gray-500 dark:bg-gray-400"
                ></div>
              </div>
              Loading conversation...
            </div>
          )}

          {/* we should use the reply lines here thats provided by UPR*/}
          <div ref={parentsRef} style={{ maxWidth: 600, padding: 0 }}>
            {parents.map((parent, index) => (
              <UniversalPostRendererATURILoader
                key={parent.uri}
                atUri={parent.uri}
                topReplyLine={index > 0}
                bottomReplyLine={true}
                bottomBorder={false}
              />
            ))}
          </div>
          <div ref={mainPostRef} className="scroll-mt-[70px]">
            <UniversalPostRendererATURILoader
              atUri={atUri!}
              detailed={true}
              topReplyLine={
                parentsLoading || parents.length > 0 || !!directparent
              }
              nopics={!!nopics}
              lightboxCallback={lightboxCallback}
            />
          </div>
          <div
            style={{
              maxWidth: 600,
              //margin: "0px auto 0",
              padding: 0,
              minHeight: "80dvh",
              paddingBottom: "20dvh",
            }}
          >
            <div style={{ margin: "12px 16px 12px 16px" }}>
              <PostInteractionsMenu
                did={did}
                rkey={rkey}
                counts={interactionCounts}
                trigger={<PostInteractionsHeadingTrigger />}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
              {replyAturis.length > 0 &&
                replyAturis.map((reply) => {
                  //const replyAtUri = `at://${reply.did}/app.bsky.feed.post/${reply.rkey}`;
                  return (
                    <UniversalPostRendererATURILoader
                      key={reply}
                      atUri={reply}
                      maxReplies={4}
                    />
                  );
                })}
              {hasNextPage && (
                <button
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="w-[calc(100%-2rem)] mx-4 my-4 px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 font-semibold disabled:opacity-50"
                >
                  {isFetchingNextPage ? "Loading..." : "Load More"}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}

async function getProfilePostTryFail({
  isAppviewEnabled,
  appviewUrl,
  queryClient,
  currentParentUri,
  slingshoturl,
}: {
  isAppviewEnabled?: boolean;
  appviewUrl?: string;
  queryClient: QueryClient;
  currentParentUri: string;
  slingshoturl: string;
}): Promise<
  | {
      uri: string;
      cid: string;
      value: any;
    }
  | undefined
> {
  try {
    if (isAppviewEnabled && appviewUrl) {
      console.log(
        "why is this called? isAppviewEnabled:",
        isAppviewEnabled,
        " appviewUrl:",
        appviewUrl,
      );
      const result = await queryClient.fetchQuery(
        constructSingularAVPostQuery({
          aturi: currentParentUri,
          avurl: appviewUrl,
          instantBypass: true,
        }),
      );
      if (result?.uri && result?.cid && result?.record) {
        return {
          uri: result?.uri,
          cid: result?.cid,
          value: result?.record as any,
        };
      } else {
        throw "whatever";
      }
    } else {
      throw "sure";
    }
  } catch {
    console.log(
      "whatever why is this called? isAppviewEnabled:",
      isAppviewEnabled,
      " appviewUrl:",
      appviewUrl,
    );
    return await queryClient.fetchQuery(
      constructPostQuery(currentParentUri, slingshoturl),
    );
  }
}
