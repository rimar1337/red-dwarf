import { AtUri } from "@atproto/api";
import { TID } from "@atproto/common-web";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtom } from "jotai";
import { type ReactNode, useMemo, useState } from "react";

import { useAuth } from "~/providers/UnifiedAuthProvider";
import { renderSnack } from "~/routes/__root";
import { slingshotURLAtom } from "~/utils/atoms";
import { useGetOneToOneState } from "~/utils/followState";
import {
  constructArbitraryQuery,
  useQueryArbitrary,
  useQueryConstellation,
} from "~/utils/useQuery";

import { PollDisplay, PollPendingUI } from "./PollComponents";

type TokimekiPollView = {
  poll: {
    uri: string;
    cid: string;
    authorDid: string;
    options: string[];
    createdAt: string;
    endsAt: string;
  };
  options: Array<{ index: number; text: string; count: number }>;
  totalVotes: number;
  isEnded: boolean;
  myVote?: number;
  myVoteUri?: string;
};

async function fetchTokimekiPoll(
  pollUri: string,
  viewer: string,
): Promise<TokimekiPollView> {
  const res = await fetch(
    `https://poll.tokimeki.tech/xrpc/tech.tokimeki.poll.getPoll?uri=${encodeURIComponent(pollUri)}&viewer=${encodeURIComponent(viewer)}`,
  );
  if (!res.ok) throw new Error(`Tokimeki poll responded ${res.status}`);
  return (await res.json()) as TokimekiPollView;
}

export function TokimekiPollEmbed({
  pollUri,
  redactedLoading,
  fallback,
  failedFallback,
}: {
  pollUri: string;
  redactedLoading?: boolean;
  fallback?: ReactNode;
  failedFallback?: ReactNode;
}) {
  const { agent } = useAuth();
  const viewer = agent?.did ?? "";
  const [voting, setVoting] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["tokimekiPoll", pollUri, viewer],
    queryFn: () => fetchTokimekiPoll(pollUri, viewer),
  });

  const { data: voteLinks } = useQueryConstellation({
    method: "/links",
    target: pollUri,
    collection: "tech.tokimeki.poll.vote",
    path: ".poll.uri",
    customkey: "constellation-polls",
    enabled: !!data,
  });

  const queryClient = useQueryClient();
  const [slingshoturl] = useAtom(slingshotURLAtom);

  // immutable: if constellation already has a vote of ours, voting is done
  const { uris: myVoteRecords } = useGetOneToOneState(
    agent?.did && data
      ? {
          target: pollUri,
          user: agent.did,
          collection: "tech.tokimeki.poll.vote",
          path: ".poll.uri",
          enabled: true,
        }
      : undefined,
  );
  const oldestOwnVoteUri =
    myVoteRecords.length > 0 ? [...myVoteRecords].sort()[0] : undefined;
  const { data: ownVoteRecord } = useQueryArbitrary(oldestOwnVoteUri);
  const constellationMyVote = ownVoteRecord?.value?.optionIndex as
    number | undefined;
  const effectiveMyVote =
    data?.myVote !== undefined && data.myVote >= 0
      ? data.myVote
      : constellationMyVote;

  // /links only gives did/collection/rkey, no optionIndex. appview counts
  // each voter's first vote, so keep the oldest record per did
  const voteCandidates = useMemo(() => {
    const records = ((voteLinks as any)?.linking_records ?? []) as Array<{
      did: string;
      collection: string;
      rkey: string;
    }>;
    const oldestByDid = new Map<string, (typeof records)[number]>();
    for (const record of records) {
      const prev = oldestByDid.get(record.did);
      if (!prev || record.rkey < prev.rkey) oldestByDid.set(record.did, record);
    }
    return [...oldestByDid.values()].sort((a, b) =>
      b.rkey.localeCompare(a.rkey),
    );
  }, [voteLinks]);

  // fetch vote records until each option has min(5, appview count) avatars
  // (self counts toward the quota); failures just skip that voter
  const { data: fetchedVoterDids } = useQuery({
    queryKey: [
      "tokimekiVoteRecords",
      pollUri,
      voteCandidates.map((candidate) => candidate.rkey).join(","),
      data?.totalVotes ?? 0,
    ],
    enabled: !!data && voteCandidates.length > 0,
    queryFn: async () => {
      const pollData = data;
      if (!pollData) return [];
      const byOption = pollData.options.map(() => [] as string[]);
      const needed = pollData.options.map((option, index) =>
        Math.max(
          0,
          Math.min(5, option.count) - (effectiveMyVote === index ? 1 : 0),
        ),
      );
      const CHUNK = 10;
      for (let start = 0; start < voteCandidates.length; start += CHUNK) {
        if (needed.every((count, index) => byOption[index].length >= count))
          break;
        const chunk = voteCandidates.slice(start, start + CHUNK);
        const settled = await Promise.allSettled(
          chunk.map((candidate) =>
            queryClient.fetchQuery(
              constructArbitraryQuery(
                `at://${candidate.did}/${candidate.collection}/${candidate.rkey}`,
                slingshoturl,
              ),
            ),
          ),
        );
        settled.forEach((result, chunkIndex) => {
          if (result.status !== "fulfilled") return;
          const optionIndex = (result.value as any)?.value?.optionIndex;
          const did = chunk[chunkIndex].did;
          if (
            typeof optionIndex !== "number" ||
            did === viewer ||
            !byOption[optionIndex] ||
            byOption[optionIndex].length >= needed[optionIndex] ||
            byOption[optionIndex].includes(did)
          )
            return;
          byOption[optionIndex].push(did);
        });
      }
      return byOption;
    },
  });

  if (isLoading || isError || !data) {
    return (
      <PollPendingUI
        loading={isLoading}
        fallback={fallback}
        failedFallback={failedFallback}
      />
    );
  }

  const alreadyVoted =
    (effectiveMyVote !== undefined && effectiveMyVote >= 0) ||
    myVoteRecords.length > 0;

  // self pfp always shows on your own pick, even if the fetches above failed
  const voterDids = data.options.map((_, index) => {
    const fetched = (fetchedVoterDids?.[index] ?? []).filter(
      (did) => did !== viewer,
    );
    return effectiveMyVote === index && viewer ? [viewer, ...fetched] : fetched;
  });

  const handleVote = async (index: number) => {
    if (!agent?.did) {
      renderSnack({
        title: "Please log in to vote",
        description: "You need to be authenticated to participate in polls",
      });
      return;
    }
    if (voting || alreadyVoted) return;
    setVoting(true);
    try {
      await agent.com.atproto.repo.createRecord({
        collection: "tech.tokimeki.poll.vote",
        repo: agent.assertDid,
        rkey: TID.nextStr(),
        record: {
          $type: "tech.tokimeki.poll.vote",
          poll: { uri: pollUri, cid: data.poll.cid },
          optionIndex: index,
          createdAt: new Date().toISOString(),
        },
      });
    } catch (e) {
      console.error("Tokimeki vote failed", e);
      renderSnack({ title: "Vote failed" });
    } finally {
      setVoting(false);
      refetch();
    }
  };

  const parsed = new AtUri(pollUri);

  return (
    <PollDisplay
      visibility="public"
      multiple={false}
      options={data.options.map((option) => option.text)}
      counts={data.options.map((option) => option.count)}
      myVotes={
        effectiveMyVote !== undefined && effectiveMyVote >= 0
          ? [effectiveMyVote]
          : []
      }
      immutable
      totalVotes={data.totalVotes}
      endsAt={new Date(data.poll.endsAt)}
      voterDids={voterDids}
      onVote={(index) => {
        void handleVote(index);
      }}
      onRefresh={() => {
        void refetch();
      }}
      onViewAll={() => {
        window.open(
          `https://poll.tokimeki.tech/p/${parsed.host}/${parsed.rkey}`,
          "_blank",
        );
      }}
      redactedLoading={redactedLoading}
    />
  );
}
