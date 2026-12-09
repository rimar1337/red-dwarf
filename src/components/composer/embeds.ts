import {
  type $Typed,
  type Agent,
  type AppBskyEmbedExternal,
  type AppBskyFeedPost,
} from "@atproto/api";

export type PollDraft = {
  a: string;
  b: string;
  c: string;
  d: string;
  expiry: Date;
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
    a: "",
    b: "",
    c: "",
    d: "",
    expiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
  };
}

export function isPollDraftValid(poll: PollDraft): boolean {
  return poll.a.trim().length > 0 && poll.b.trim().length > 0;
}

export async function prepareEmbed({
  agent,
  draft,
  domain,
  generate,
  rkey,
}: {
  agent: Agent;
  draft: ComposerEmbedDraft;
  domain: string;
  generate: PollImageGenerator;
  rkey: string;
}): Promise<PreparedEmbed> {
  return preparePoll({
    agent,
    did: agent.assertDid,
    domain,
    draft: draft.poll,
    generate,
    rkey,
  });
}

async function preparePoll({
  agent,
  did,
  domain,
  draft,
  generate,
  rkey,
}: {
  agent: Agent;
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
    expiry: draft.expiry,
    multiple: true,
  });
  if (!dataUrl) return {};

  const blob = await fetch(dataUrl).then((res) => res.blob());
  const { data } = await agent.uploadBlob(blob, { encoding: "image/png" });

  const embed: $Typed<AppBskyEmbedExternal.Main> = {
    $type: "app.bsky.embed.external",
    external: {
      uri: `https://${domain}/profile/${did}/post/${rkey}`,
      title: "Poll created by " + did,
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
