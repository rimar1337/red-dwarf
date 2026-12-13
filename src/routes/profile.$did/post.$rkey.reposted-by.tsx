import { useInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useAtom } from "jotai";
import React from "react";

import { Header } from "~/components/Header";
import { LoadMore } from "~/components/LoadMore";
import { constellationURLAtom } from "~/utils/atoms";
import {
  useQueryIdentity,
  yknowIReallyHateThisButWhateverGuardedConstructConstellationInfiniteQueryLinks,
} from "~/utils/useQuery";

import {
  EmptyState,
  ErrorState,
  LoadingState,
  NotificationItem,
} from "../notifications";

export const Route = createFileRoute("/profile/$did/post/$rkey/reposted-by")({
  component: RouteComponent,
});

function RouteComponent() {
  const { did, rkey } = Route.useParams();
  const { data: identity } = useQueryIdentity(did);
  const atUri =
    identity?.did && rkey
      ? `at://${decodeURIComponent(identity.did)}/app.bsky.feed.post/${rkey}`
      : "";

  const [constellationurl] = useAtom(constellationURLAtom);
  const infinitequeryresults = useInfiniteQuery({
    ...yknowIReallyHateThisButWhateverGuardedConstructConstellationInfiniteQueryLinks(
      {
        constellation: constellationurl,
        method: "/links",
        target: atUri,
        collection: "app.bsky.feed.repost",
        path: ".subject.uri",
      },
    ),
    enabled: !!atUri,
  });

  const {
    data: infiniteRepostsData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    error,
  } = infinitequeryresults;

  const repostsAturis = React.useMemo(() => {
    // Get all replies from the standard infinite query
    return (
      infiniteRepostsData?.pages.flatMap(
        (page) =>
          page?.linking_records.map(
            (r) => `at://${r.did}/${r.collection}/${r.rkey}`,
          ) ?? [],
      ) ?? []
    );
  }, [infiniteRepostsData]);

  const total = infiniteRepostsData?.pages[0]?.total;
  const totalNumber = total === undefined ? undefined : Number(total);

  return (
    <>
      <Header
        title="Reposts"
        subtitle={
          totalNumber === undefined
            ? undefined
            : `${totalNumber.toLocaleString()} ${
                totalNumber === 1 ? "repost" : "reposts"
              }`
        }
        backButtonCallback={() => {
          if (window.history.length > 1) {
            window.history.back();
          } else {
            window.location.assign("/");
          }
        }}
      />

      <>
        {(() => {
          if (isLoading) return <LoadingState text="Loading reposts..." />;
          if (isError) return <ErrorState error={error} />;

          if (!repostsAturis?.length)
            return <EmptyState text="No reposts yet." />;
        })()}
      </>

      {repostsAturis.map((m) => (
        <NotificationItem key={m} notification={m} />
      ))}

      <LoadMore
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        isError={isError}
        onLoadMore={() => fetchNextPage()}
      />
    </>
  );
}
