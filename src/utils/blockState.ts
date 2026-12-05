import { AtUri, type Agent } from "@atproto/api";
import { TID } from "@atproto/common-web";
import type { QueryClient } from "@tanstack/react-query";

import { type linksRecordsResponse } from "./useQuery";

const pendingBlockOperations = new Set<string>();

function blockLinksKey(authorDid: string, userDid: string) {
  return [
    "constellation",
    "/links",
    authorDid,
    "app.bsky.graph.block",
    ".subject",
    undefined,
    [userDid],
    undefined,
  ] as const;
}

export function toggleBlock({
  agent,
  targetDid,
  blockUri,
  queryClient,
}: {
  agent?: Agent;
  targetDid?: string;
  blockUri?: string;
  queryClient: QueryClient;
}) {
  if (!agent?.did || !targetDid) return;

  const operationKey = `${agent.did}->${targetDid}`;
  if (pendingBlockOperations.has(operationKey)) return;
  pendingBlockOperations.add(operationKey);

  const queryKey = blockLinksKey(targetDid, agent.did);
  const updateCache = (
    updater: (
      old: linksRecordsResponse | undefined,
    ) => linksRecordsResponse | undefined,
  ) => queryClient.setQueryData(queryKey, updater);

  if (!blockUri) {
    const rkey = TID.next().toString();

    updateCache((old) => ({
      ...old,
      total: String(Number(old?.total ?? 0) + 1),
      linking_records: [
        { did: agent.did!, collection: "app.bsky.graph.block", rkey },
        ...(old?.linking_records ?? []),
      ],
    }));

    return agent.com.atproto.repo
      .createRecord({
        repo: agent.did,
        collection: "app.bsky.graph.block",
        rkey,
        record: {
          $type: "app.bsky.graph.block",
          subject: targetDid,
          createdAt: new Date().toISOString(),
        },
      })
      .catch((err) => {
        console.error("Block failed, reverting cache:", err);
        updateCache((old) => {
          if (!old) return old;
          return {
            ...old,
            total: String(Math.max(0, Number(old.total ?? 1) - 1)),
            linking_records: old.linking_records.filter(
              (record) => record.rkey !== rkey,
            ),
          };
        });
        throw err;
      })
      .finally(() => pendingBlockOperations.delete(operationKey));
  }

  const rkey = new AtUri(blockUri).rkey;
  updateCache((old) => {
    if (!old) return old;
    return {
      ...old,
      total: String(Math.max(0, Number(old.total ?? 1) - 1)),
      linking_records: old.linking_records.filter(
        (record) => record.rkey !== rkey,
      ),
    };
  });

  return agent.com.atproto.repo
    .deleteRecord({
      repo: agent.did,
      collection: "app.bsky.graph.block",
      rkey,
    })
    .catch((err) => {
      console.error("Unblock failed, refetching block state:", err);
      queryClient.invalidateQueries({ queryKey });
      throw err;
    })
    .finally(() => pendingBlockOperations.delete(operationKey));
}
