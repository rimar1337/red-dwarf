import {
  type $Typed,
  type Agent,
  type AppBskyEmbedExternal,
  type AppBskyFeedPost,
} from "@atproto/api";

// backends: options transfer between them, expiry doesn't (v1 has none)
// reddwarf-v1: public, multi-choice, never expires
// tokimeki: public, single-choice, expires (1hr-7d)
// reddwarf-v2: private, multi/single undecided. not designed yet
export const POLL_BACKENDS = [
  {
    id: "reddwarf-v1",
    label: "Legacy Red Dwarf Polls (deprecated)",
    visibility: "public",
    multiple: true,
  },
] as const;
export type PollBackendId = (typeof POLL_BACKENDS)[number]["id"];

export type PollDraft = {
  backend: PollBackendId;
  a: string;
  b: string;
  c: string;
  d: string;
  // null = never expires (forced for backends without a deadline)
  expiry: Date | null;
  expiryCustom: boolean;
};

export type ComposerEmbedDraft = { kind: "poll"; poll: PollDraft };

export type PollImageGenerator = (props: {
  a: string;
  b: string;
  c?: string;
  d?: string;
  expiry?: Date;
  multiple?: boolean;
}) => Promise<string | null>;

export type PreparedEmbed = {
  embed?: AppBskyFeedPost.Record["embed"];
  /** Runs after the post record exists, for embeds that need the post's CID. */
  afterPost?: (post: { uri: string; cid: string }) => Promise<void>;
};

export function emptyPollDraft(): PollDraft {
  return {
    backend: "reddwarf-v1",
    a: "",
    b: "",
    c: "",
    d: "",
    expiry: null,
    expiryCustom: false,
  };
}

export function isPollDraftValid(poll: PollDraft): boolean {
  const hasOptions = poll.a.trim().length > 0 && poll.b.trim().length > 0;
  if (!hasOptions) return false;
  // v1 expiry doesn't count
  return (
    poll.backend === "reddwarf-v1" ||
    (poll.expiry !== null && poll.expiry.getTime() > Date.now())
  );
}

export async function prepareEmbed({
  agent,
  authorDisplayName,
  draft,
  domain,
  generate,
  rkey,
}: {
  agent: Agent;
  authorDisplayName?: string;
  draft: ComposerEmbedDraft;
  domain: string;
  generate: PollImageGenerator;
  rkey: string;
}): Promise<PreparedEmbed> {
  switch (draft.poll.backend) {
    case "reddwarf-v1":
      return preparePoll({
        agent,
        authorDisplayName,
        did: agent.assertDid,
        domain,
        draft: draft.poll,
        generate,
        rkey,
      });
  }
}

async function preparePoll({
  agent,
  authorDisplayName,
  did,
  domain,
  draft,
  generate,
  rkey,
}: {
  agent: Agent;
  authorDisplayName?: string;
  did: string;
  domain: string;
  draft: PollDraft;
  generate: PollImageGenerator;
  rkey: string;
}): Promise<PreparedEmbed> {
  if (!isPollDraftValid(draft)) return {};

  const dataUrl = await generate({
    a: draft.a,
    b: draft.b,
    c: draft.c || undefined,
    d: draft.d || undefined,
    // v1 has no expiry
    expiry: undefined,
    multiple: true,
  });
  if (!dataUrl) return {};

  const blob = await fetch(dataUrl).then((res) => res.blob());
  const { data } = await agent.uploadBlob(blob, { encoding: "image/png" });

  const embed: $Typed<AppBskyEmbedExternal.Main> = {
    $type: "app.bsky.embed.external",
    external: {
      uri: `https://${domain}/profile/${did}/post/${rkey}`,
      title: "Poll created by " + (authorDisplayName?.trim() || did),
      description: "Click to participate in this poll",
      thumb: data.blob,
    },
  };

  return {
    embed,
    afterPost: async (post) => {
      try {
        await agent.com.atproto.repo.createRecord({
          collection: "app.reddwarf.embed.poll",
          repo: did,
          rkey,
          record: {
            $type: "app.reddwarf.embed.poll",
            subject: {
              $type: "com.atproto.repo.strongRef",
              uri: post.uri,
              cid: post.cid,
            },
            a: draft.a,
            b: draft.b,
            c: draft.c || undefined,
            d: draft.d || undefined,
            multiple: true,
            createdAt: new Date().toISOString(),
          },
        });
      } catch (pollError) {
        console.error("Failed to create poll embed record:", pollError);
      }
    },
  };
}
