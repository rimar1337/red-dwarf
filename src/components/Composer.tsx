import { AppBskyRichtextFacet, AtUri, RichText } from "@atproto/api";
import { TID } from "@atproto/common-web";
import { useAtom } from "jotai";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "~/providers/UnifiedAuthProvider";
import { composerAtom, type ComposerState, imgCDNAtom } from "~/utils/atoms";
import { getAvatarUrl } from "~/utils/useHydrated";
import { useQueryPost, useQueryProfile } from "~/utils/useQuery";

import { ActionSheetItem, ModalSheet } from "./ActionSheet";
import { Button } from "./Button";
import {
  type ComposerEmbedDraft,
  emptyPollDraft,
  isPollDraftValid,
  prepareEmbed,
} from "./composer/embeds";
import { PollDraftEditor } from "./composer/PollDraftEditor";
import {
  defaultPostLanguage,
  POST_LANGUAGES,
  THREADGATE_OPTIONS,
  threadgateAllow,
  type ThreadgateValue,
} from "./composer/settings";
import { useOGGenerator } from "./OGPoll";
import { UniversalPostRendererATURILoader } from "./UniversalPostRenderer";

const MAX_POST_GRAPHEMES = 300;
const GUTTER_COLUMN = "42px";

type StrongRef = { uri: string; cid: string };
type ReplyRef = { root: StrongRef; parent: StrongRef };
type Draft = {
  id: string;
  text: string;
  embed: ComposerEmbedDraft | null;
};
type OpenComposerState = Exclude<ComposerState, { kind: "closed" }>;

export function Composer() {
  const [composerState, setComposerState] = useAtom(composerAtom);

  if (composerState.kind === "closed") return null;

  return (
    <ComposerDialog
      key={composerState.kind}
      state={composerState}
      onClose={() => setComposerState({ kind: "closed" })}
    />
  );
}

function ComposerDialog({
  onClose,
  state,
}: {
  onClose: () => void;
  state: OpenComposerState;
}) {
  const { generate, element: generatorElement } = useOGGenerator();
  const { agent } = useAuth();

  const idRef = useRef(0);
  const nextDraftId = () => `draft-${++idRef.current}`;

  const [drafts, setDrafts] = useState<Draft[]>(() => [
    { id: "draft-0", text: "", embed: null },
  ]);
  const [activeId, setActiveId] = useState("draft-0");
  const [language, setLanguage] = useState(defaultPostLanguage);
  const [threadGate, setThreadGate] = useState<ThreadgateValue>("everyone");
  const [publishedHead, setPublishedHead] = useState<{
    root: StrongRef;
    head: StrongRef;
    first: StrongRef;
  } | null>(null);
  const [posting, setPosting] = useState(false);
  const [postSuccess, setPostSuccess] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [languageSheetOpen, setLanguageSheetOpen] = useState(false);
  const [threadgateSheetOpen, setThreadgateSheetOpen] = useState(false);

  const [imgcdn] = useAtom(imgCDNAtom);
  const { data: myProfile } = useQueryProfile(
    agent?.assertDid
      ? `at://${agent.assertDid}/app.bsky.actor.profile/self`
      : undefined,
  );
  const avatarUrl = getAvatarUrl(imgcdn, myProfile?.value, agent?.assertDid);

  const activeDraft =
    drafts.find((draft) => draft.id === activeId) ?? drafts[0];
  const isReply = state.kind === "reply";
  const isQuote = state.kind === "quote";

  const parentUri = isReply
    ? state.parent
    : isQuote
      ? state.subject
      : undefined;

  const { data: parentPost, isLoading: isParentLoading } =
    useQueryPost(parentUri);

  const isParentMissing =
    (isReply || isQuote) && !isParentLoading && !parentPost;

  const updateDraft = (id: string, patch: Partial<Draft>) => {
    setDrafts((prev) =>
      prev.map((draft) => (draft.id === id ? { ...draft, ...patch } : draft)),
    );
  };

  const addDraft = () => {
    const index = drafts.findIndex((draft) => draft.id === activeId);
    const id = nextDraftId();
    const next = [...drafts];
    next.splice((index >= 0 ? index : drafts.length - 1) + 1, 0, {
      id,
      text: "",
      embed: null,
    });
    setDrafts(next);
    setActiveId(id);
  };

  const removeDraft = (id: string) => {
    if (drafts.length <= 1) return;
    const index = drafts.findIndex((draft) => draft.id === id);
    const next = drafts.filter((draft) => draft.id !== id);
    setDrafts(next);
    if (activeId === id) {
      setActiveId(next[Math.max(0, index - 1)].id);
    }
  };

  const graphemes = (text: string) => new RichText({ text }).graphemeLength;

  const hasContent = drafts.some(
    (draft) => draft.text.trim().length > 0 || draft.embed !== null,
  );
  const hasInvalidDraft = drafts.some(
    (draft) =>
      graphemes(draft.text) > MAX_POST_GRAPHEMES ||
      (draft.embed !== null && !isPollDraftValid(draft.embed.poll)),
  );
  const activeCharsLeft = MAX_POST_GRAPHEMES - graphemes(activeDraft.text);

  const requestClose = () => {
    if (posting) return;
    if (postSuccess || !hasContent) {
      onClose();
      return;
    }
    setConfirmDiscardOpen(true);
  };

  async function publishDraft({
    draft,
    langs,
    quote,
    reply,
  }: {
    draft: Draft;
    langs: string[];
    quote?: StrongRef;
    reply?: ReplyRef;
  }): Promise<StrongRef> {
    if (!agent) throw new Error("Not signed in");

    const rkey = TID.nextStr();
    const rt = new RichText({ text: draft.text });
    await rt.detectFacets(agent);

    if (rt.facets?.length) {
      const filtered = rt.facets.flatMap((facet) => {
        if (facet.$type !== "app.bsky.richtext.facet") return [facet];

        const features = facet.features.filter((feature) => {
          if (!AppBskyRichtextFacet.isMention(feature)) return true;
          return (
            typeof feature.did === "string" && feature.did.startsWith("did:")
          );
        });

        return features.length > 0 ? [{ ...facet, features }] : [];
      });

      rt.facets = filtered.length > 0 ? filtered : undefined;
    }

    const prepared = draft.embed
      ? await prepareEmbed({
          agent,
          authorDisplayName: myProfile?.value?.displayName,
          draft: draft.embed,
          domain: window.location.hostname,
          generate,
          rkey,
        })
      : undefined;

    const record: Record<string, unknown> = {
      $type: "app.bsky.feed.post",
      text: rt.text,
      facets: rt.facets,
      langs,
      createdAt: new Date().toISOString(),
    };

    if (reply) record.reply = reply;

    if (quote) {
      const quoteEmbed = {
        $type: "app.bsky.embed.record",
        record: quote,
      };

      record.embed = prepared?.embed
        ? {
            $type: "app.bsky.embed.recordWithMedia",
            media: prepared.embed,
            record: quoteEmbed,
          }
        : quoteEmbed;
    } else if (prepared?.embed) {
      record.embed = prepared.embed;
    }

    const postResponse = await agent.com.atproto.repo.createRecord({
      collection: "app.bsky.feed.post",
      repo: agent.assertDid,
      record,
      rkey,
    });

    const post = {
      uri: postResponse.data.uri,
      cid: postResponse.data.cid,
    };

    await prepared?.afterPost?.(post);

    return post;
  }

  async function createThreadgate(post: StrongRef) {
    if (!agent) return;

    try {
      await agent.com.atproto.repo.createRecord({
        collection: "app.bsky.feed.threadgate",
        repo: agent.assertDid,
        rkey: new AtUri(post.uri).rkey,
        record: {
          $type: "app.bsky.feed.threadgate",
          post: post.uri,
          allow: threadgateAllow(threadGate),
          createdAt: new Date().toISOString(),
        },
      });
    } catch (gateError) {
      console.error("Failed to create threadgate:", gateError);
    }
  }

  async function handlePost() {
    if (!agent || !hasContent || hasInvalidDraft || isParentMissing) return;
    if (isParentLoading) return;

    const queue = drafts.filter(
      (draft) => draft.text.trim().length > 0 || draft.embed !== null,
    );
    if (queue.length === 0) return;

    setPosting(true);
    setPostError(null);

    let conversationRoot: StrongRef | undefined = publishedHead?.root;
    let replyParent: StrongRef | undefined = publishedHead?.head;
    let gateTarget: StrongRef | undefined = publishedHead?.first;

    if (!publishedHead && isReply && parentPost) {
      const target = {
        uri: parentPost.uri,
        cid: parentPost.cid,
      };
      replyParent = target;
      conversationRoot = parentPost.value?.reply?.root ?? target;
    }

    let posted = 0;

    try {
      for (const [index, draft] of queue.entries()) {
        const reply =
          replyParent && conversationRoot
            ? { root: conversationRoot, parent: replyParent }
            : undefined;

        const post = await publishDraft({
          draft,
          langs: [language],
          quote:
            index === 0 && !publishedHead && isQuote && parentPost
              ? { uri: parentPost.uri, cid: parentPost.cid }
              : undefined,
          reply,
        });

        conversationRoot ??= post;
        replyParent = post;
        gateTarget ??= post;
        posted += 1;
      }

      if (gateTarget && threadGate !== "everyone") {
        await createThreadgate(gateTarget);
      }

      setPostSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (e: any) {
      if (posted > 0 && conversationRoot && replyParent && gateTarget) {
        const postedIds = new Set(queue.slice(0, posted).map((d) => d.id));
        const remaining = drafts.filter((draft) => !postedIds.has(draft.id));
        setPublishedHead({
          root: conversationRoot,
          head: replyParent,
          first: gateTarget,
        });
        if (remaining.length > 0) {
          setDrafts(remaining);
          setActiveId(remaining[0].id);
        }
      }
      setPostError(e?.message || "Failed to post");
    } finally {
      setPosting(false);
    }
  }

  const getPlaceholder = (index: number) => {
    if (index > 0) return "Add another post";
    if (isReply) return "Post your reply";
    if (isQuote) return "Add a comment...";
    return "What's happening?!";
  };

  const isPostButtonDisabled =
    posting ||
    !hasContent ||
    isParentLoading ||
    isParentMissing ||
    hasInvalidDraft;

  const isPollOpen = activeDraft.embed?.kind === "poll";

  const toolButton = (active = false) =>
    `flex h-9 w-9 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
      active
        ? "bg-gray-200 text-gray-900 dark:bg-gray-800 dark:text-gray-100"
        : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
    }`;

  return (
    <>
      <ModalSheet
        open
        onOpenChange={(open) => {
          if (!open) requestClose();
        }}
        title={"Compose"}
        dismissible={false}
        fullHeight
        topAligned
        size={"md"}
        header={
          <div className="flex items-center justify-between px-4 py-2">
            <button
              type="button"
              aria-label="Close"
              onClick={requestClose}
              disabled={posting}
              className="flex h-10 w-10 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              <IconMdiClose className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-3">
              <span
                className={`text-sm tabular-nums ${
                  activeCharsLeft < 0
                    ? "text-red-500"
                    : "text-gray-500 dark:text-gray-400"
                }`}
              >
                {activeCharsLeft}
              </span>
              <Button
                variant="primary"
                size="sm"
                className="px-5"
                onClick={handlePost}
                disabled={isPostButtonDisabled}
              >
                {posting ? "Posting..." : "Post"}
              </Button>
            </div>
          </div>
        }
        footer={
          postSuccess ? undefined : (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={isPollOpen ? "Remove poll" : "Add poll"}
                  title={isPollOpen ? "Remove poll" : "Add poll"}
                  onClick={() =>
                    updateDraft(activeDraft.id, {
                      embed: isPollOpen
                        ? null
                        : { kind: "poll", poll: emptyPollDraft() },
                    })
                  }
                  disabled={posting}
                  className={toolButton(isPollOpen)}
                >
                  {isPollOpen ? (
                    <IconMdiBallot className="h-5 w-5" />
                  ) : (
                    <IconMdiBallotOutline className="h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Add post to thread"
                  title="Add post"
                  onClick={addDraft}
                  disabled={posting}
                  className={toolButton()}
                >
                  <IconMdiPlus className="h-5 w-5" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Post language"
                  title={`Post language: ${
                    POST_LANGUAGES.find((entry) => entry.code === language)
                      ?.name ?? language
                  }`}
                  onClick={() => setLanguageSheetOpen(true)}
                  disabled={posting}
                  className={toolButton()}
                >
                  <IconMdiTranslate className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Who can reply"
                  title={`Who can reply: ${
                    THREADGATE_OPTIONS.find(
                      (entry) => entry.value === threadGate,
                    )?.label
                  }`}
                  onClick={() => setThreadgateSheetOpen(true)}
                  disabled={posting}
                  className={toolButton(threadGate !== "everyone")}
                >
                  <IconMdiShieldOutline className="h-5 w-5" />
                </button>
              </div>
            </div>
          )
        }
        footerClassName="border-t border-gray-200 px-4 py-2 dark:border-gray-800"
      >
        {postSuccess ? (
          <div className="flex flex-col items-center justify-center py-16">
            <span className="mb-4 text-6xl text-gray-500">✓</span>
            <span className="text-xl font-bold text-gray-900 dark:text-gray-100">
              Posted!
            </span>
          </div>
        ) : (
          <div className="pb-2">
            {isReply &&
              (isParentLoading ? (
                <div className="animate-pulse px-4 pb-2 text-sm text-gray-500">
                  Loading parent post...
                </div>
              ) : parentUri ? (
                <UniversalPostRendererATURILoader
                  atUri={parentUri}
                  bottomReplyLine
                  bottomBorder={false}
                  nopics
                  readOnly
                />
              ) : null)}

            {drafts.map((draft, index) => {
              const showTopStub = index > 0 || isReply;
              const isLast = index === drafts.length - 1;
              const draftPoll =
                draft.embed?.kind === "poll" ? draft.embed.poll : null;

              return (
                <div
                  key={draft.id}
                  className="grid gap-x-3 px-4"
                  style={{
                    gridTemplateColumns: `${GUTTER_COLUMN} minmax(0,1fr)`,
                  }}
                  onFocusCapture={() => setActiveId(draft.id)}
                  onClick={() => setActiveId(draft.id)}
                >
                  <div className="flex flex-col items-center">
                    {showTopStub && (
                      <div className="h-4 w-[2px] bg-gray-500/50 dark:bg-gray-400/50" />
                    )}
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt=""
                        className="h-[42px] w-[42px] rounded-full object-cover"
                      />
                    ) : (
                      <div className="h-[42px] w-[42px] rounded-full bg-gray-300 dark:bg-gray-700" />
                    )}
                    {!isLast && (
                      <div className="w-[2px] flex-1 bg-gray-500/50 dark:bg-gray-400/50" />
                    )}
                  </div>

                  <div
                    className={`min-w-0 ${showTopStub ? "pt-4" : ""} ${
                      index > 0 ? "pb-2" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <AutoGrowTextarea
                        className="min-w-0 flex-1 resize-none bg-transparent pb-2 text-lg leading-7 text-gray-900 placeholder:text-gray-500 focus:outline-none dark:text-gray-100"
                        rows={3}
                        placeholder={getPlaceholder(index)}
                        value={draft.text}
                        onChange={(e) =>
                          updateDraft(draft.id, { text: e.target.value })
                        }
                        disabled={posting}
                        autoFocus={draft.id === activeId}
                      />
                      {drafts.length > 1 && (
                        <button
                          type="button"
                          aria-label="Remove post"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeDraft(draft.id);
                          }}
                          disabled={posting}
                          className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-800"
                        >
                          <IconMdiClose className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {index === 0 && isQuote && (
                      <div className="mb-2 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
                        {isParentLoading ? (
                          <div className="animate-pulse p-4 text-sm text-gray-500">
                            Loading parent post...
                          </div>
                        ) : parentUri ? (
                          <UniversalPostRendererATURILoader
                            atUri={parentUri}
                            isQuote
                            readOnly
                          />
                        ) : null}
                      </div>
                    )}

                    {draftPoll && (
                      <div className="mb-2">
                        <PollDraftEditor
                          value={draftPoll}
                          onChange={(poll) =>
                            updateDraft(draft.id, {
                              embed: { kind: "poll", poll },
                            })
                          }
                          onRemove={() =>
                            updateDraft(draft.id, { embed: null })
                          }
                          disabled={posting}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {postError && (
              <div className="px-4 pt-3">
                <div className="rounded-lg bg-red-50 p-2 text-center text-sm text-red-500 dark:bg-red-900/10">
                  {postError}
                </div>
              </div>
            )}
          </div>
        )}
      </ModalSheet>

      <ModalSheet
        open={languageSheetOpen}
        onOpenChange={setLanguageSheetOpen}
        title={"Post language"}
        size={"sm"}
      >
        {POST_LANGUAGES.map((entry) => (
          <ActionSheetItem
            key={entry.code}
            icon={
              entry.code === language ? (
                <IconMdiCheck className="h-5 w-5" />
              ) : undefined
            }
            label={entry.name}
            onSelect={() => setLanguage(entry.code)}
          />
        ))}
      </ModalSheet>

      <ModalSheet
        open={threadgateSheetOpen}
        onOpenChange={setThreadgateSheetOpen}
        title={"Who can reply"}
        size={"sm"}
      >
        {THREADGATE_OPTIONS.map((entry) => (
          <ActionSheetItem
            key={entry.value}
            icon={
              entry.value === threadGate ? (
                <IconMdiCheck className="h-5 w-5" />
              ) : undefined
            }
            label={entry.label}
            description={entry.description}
            onSelect={() => setThreadGate(entry.value)}
          />
        ))}
      </ModalSheet>

      <ModalSheet
        open={confirmDiscardOpen}
        onOpenChange={setConfirmDiscardOpen}
        title={"Discard post?"}
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setConfirmDiscardOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={onClose}>
              Discard
            </Button>
          </div>
        }
      >
        <p className="px-6 pb-2 text-sm text-gray-600 dark:text-gray-400">
          This draft will be lost.
        </p>
      </ModalSheet>

      {generatorElement}
    </>
  );
}

function AutoGrowTextarea({
  value,
  className,
  onChange,
  ...props
}: React.DetailedHTMLProps<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  HTMLTextAreaElement
>) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }, [value]);

  return (
    <textarea
      ref={ref}
      className={className}
      value={value}
      onChange={onChange}
      {...props}
    />
  );
}
