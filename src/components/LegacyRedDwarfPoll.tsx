import type { ReactNode } from "react";

import {
  usePollData,
  usePollMutationQueue,
} from "~/providers/PollMutationQueueProvider";
import { renderSnack } from "~/routes/__root";
import { useQueryArbitrary, useQueryConstellation } from "~/utils/useQuery";

import { PollDisplay, PollPendingUI } from "./PollComponents";

export function LegacyRedDwarfPollEmbed({
  did,
  rkey,
  redactedLoading,
  fallback,
  failedFallback,
}: {
  did: string;
  rkey: string;
  redactedLoading?: boolean;
  fallback?: ReactNode;
  failedFallback?: ReactNode;
}) {
  //const { agent } = useAuth();
  const { refreshPollData } = usePollMutationQueue();
  const pollUri = `at://${did}/app.reddwarf.embed.poll/${rkey}`;
  const { data: pollRecord, isLoading, error } = useQueryArbitrary(pollUri);
  const dontLoadPolls =
    (fallback && (isLoading || pollRecord === undefined || error !== null)) ||
    false;

  const { data: voteCountsA } = useQueryConstellation({
    method: "/links/count/distinct-dids",
    target: pollUri,
    collection: "app.reddwarf.poll.vote.a",
    path: ".subject.uri",
    customkey: "constellation-polls",
    enabled: !dontLoadPolls,
  });

  const { data: voteCountsB } = useQueryConstellation({
    method: "/links/count/distinct-dids",
    target: pollUri,
    collection: "app.reddwarf.poll.vote.b",
    path: ".subject.uri",
    customkey: "constellation-polls",
    enabled: !dontLoadPolls,
  });

  const { data: voteCountsC } = useQueryConstellation({
    method: "/links/count/distinct-dids",
    target: pollUri,
    collection: "app.reddwarf.poll.vote.c",
    path: ".subject.uri",
    customkey: "constellation-polls",
    enabled: !dontLoadPolls,
  });

  const { data: voteCountsD } = useQueryConstellation({
    method: "/links/count/distinct-dids",
    target: pollUri,
    collection: "app.reddwarf.poll.vote.d",
    path: ".subject.uri",
    customkey: "constellation-polls",
    enabled: !dontLoadPolls,
  });

  const poll = {
    ...(pollRecord?.value ?? {}),
    multiple: true,
  } as {
    a: string;
    b: string;
    c?: string;
    d?: string;
    expiry?: string;
    multiple?: boolean;
    createdAt: string;
  };

  const options = [poll.a, poll.b, poll.c, poll.d].filter(
    (option): option is string => Boolean(option),
  );

  const serverCounts = {
    a: parseInt((voteCountsA as any)?.total || "0"),
    b: parseInt((voteCountsB as any)?.total || "0"),
    c: parseInt((voteCountsC as any)?.total || "0"),
    d: parseInt((voteCountsD as any)?.total || "0"),
  };

  const { results, totalVotes, handleVote } = usePollData(
    pollUri,
    pollRecord?.cid,
    !!poll.multiple,
    serverCounts,
    !dontLoadPolls,
  );
  if (isLoading || error || !pollRecord?.value) {
    return (
      <PollPendingUI
        loading={isLoading}
        fallback={fallback}
        failedFallback={failedFallback}
      />
    );
  }

  const optionKeys = ["a", "b", "c", "d"] as const;

  return (
    <PollDisplay
      visibility="public"
      multiple={!!poll.multiple}
      options={options}
      counts={options.map((_, index) => results[optionKeys[index]].count)}
      myVotes={options
        .map((_, index) => index)
        .filter((index) => results[optionKeys[index]].hasVoted)}
      totalVotes={totalVotes}
      endsAt={poll.expiry ? new Date(poll.expiry) : undefined}
      voterDids={options.map(
        (_, index) => results[optionKeys[index]].topVoterDids,
      )}
      onVote={(index) => handleVote(optionKeys[index])}
      onRefresh={() => refreshPollData(pollUri)}
      onViewAll={() => {
        renderSnack({
          title: "Not implemented yet...",
          description: "Opening PDSLS",
        });
        const pdslsUrl = `https://pdsls.dev/at://${did}/app.reddwarf.embed.poll/${rkey}#backlinks`;
        window.open(pdslsUrl, "_blank");
      }}
      redactedLoading={redactedLoading}
    />
  );
}
