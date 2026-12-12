import {
  type $Typed,
  type Agent,
  type AppBskyEmbedExternal,
  type AppBskyFeedPost,
} from "@atproto/api";
import { TID } from "@atproto/common-web";

import { type HeldImage,LEGACY_IMAGES_MAX } from "./images";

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
  {
    id: "tokimeki",
    label: "Tokimeki Poll",
    visibility: "public",
    multiple: false,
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

export type ComposerEmbedDraft =
  { kind: "poll"; poll: PollDraft } | { kind: "images"; images: HeldImage[] };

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
    backend: "tokimeki",
    a: "",
    b: "",
    c: "",
    d: "",
    expiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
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
  switch (draft.kind) {
    case "images":
      return prepareImages({ agent, images: draft.images });
    case "poll":
      switch (draft.poll.backend) {
        case "tokimeki":
          return prepareTokimekiPoll({
            agent,
            authorDisplayName,
            did: agent.assertDid,
            draft: draft.poll,
            generate,
            rkey,
          });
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
}

async function prepareImages({
  agent,
  images,
}: {
  agent: Agent;
  images: HeldImage[];
}): Promise<PreparedEmbed> {
  const uploaded = [];
  for (const image of images) {
    const { data } = await agent.uploadBlob(image.blob, {
      encoding: image.blob.type,
    });
    uploaded.push({
      image: data.blob,
      alt: image.alt,
      aspectRatio: { width: image.width, height: image.height },
    });
  }
  // <=4 stays on the legacy images embed so older clients render it;
  // 5+ promotes to gallery (alt + aspectRatio required there)
  if (uploaded.length <= LEGACY_IMAGES_MAX) {
    return {
      embed: { $type: "app.bsky.embed.images", images: uploaded },
    } as PreparedEmbed;
  }
  return {
    embed: {
      $type: "app.bsky.embed.gallery",
      items: uploaded.map((item) => ({
        $type: "app.bsky.embed.gallery#image",
        ...item,
      })),
    },
  } as PreparedEmbed;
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

// poll record has to land before the post so the embed can point at it via
// associatedRefs. failures throw so the post isn't published with a dead card.
async function prepareTokimekiPoll({
  agent,
  authorDisplayName,
  did,
  draft,
  generate,
  rkey,
}: {
  agent: Agent;
  authorDisplayName?: string;
  did: string;
  draft: PollDraft;
  generate: PollImageGenerator;
  rkey: string;
}): Promise<PreparedEmbed> {
  if (!isPollDraftValid(draft) || !draft.expiry) return {};

  const options = [draft.a, draft.b, draft.c, draft.d]
    .map((option) => option.trim())
    .filter((option) => option.length > 0);

  const dataUrl = await generate({
    a: options[0],
    b: options[1],
    c: options[2],
    d: options[3],
    expiry: draft.expiry,
    multiple: false,
  });
  if (!dataUrl) throw new Error("Failed to generate poll image");

  const blob = await fetch(dataUrl).then((res) => res.blob());
  const { data } = await agent.uploadBlob(blob, { encoding: "image/png" });

  const pollRkey = TID.nextStr();
  const postUri = `at://${did}/app.bsky.feed.post/${rkey}`;
  const { data: pollRecord } = await agent.com.atproto.repo.createRecord({
    collection: "tech.tokimeki.poll.poll",
    repo: did,
    rkey: pollRkey,
    record: {
      $type: "tech.tokimeki.poll.poll",
      subject: { uri: postUri },
      options,
      endsAt: draft.expiry.toISOString(),
      createdAt: new Date().toISOString(),
    },
  });

  const embed: $Typed<AppBskyEmbedExternal.Main> = {
    $type: "app.bsky.embed.external",
    external: {
      uri: `https://poll.tokimeki.tech/p/${did}/${pollRkey}`,
      title: (authorDisplayName?.trim() || did) + "'s poll",
      description: options.join(" / "),
      thumb: data.blob,
      associatedRefs: [{ uri: pollRecord.uri, cid: pollRecord.cid }],
    },
  };

  return { embed };
}
