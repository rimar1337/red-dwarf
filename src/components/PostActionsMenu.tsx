import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import * as React from "react";

import { useAuth } from "~/providers/UnifiedAuthProvider";
import { renderSnack } from "~/routes/__root";
import { devModeAtom } from "~/utils/atoms";
import { toggleBlock } from "~/utils/blockState";
import type { BookmarkState } from "~/utils/bookmarks";
import { useQueryProfile } from "~/utils/useQuery";
import IconMdiAccountCancelOutline from "~icons/mdi/account-cancel-outline.jsx";
import IconMdiAccountCheckOutline from "~icons/mdi/account-check-outline.jsx";
import IconMdiBookmark from "~icons/mdi/bookmark.jsx";
import IconMdiBookmarkOutline from "~icons/mdi/bookmark-outline.jsx";
import IconMdiContentCopy from "~icons/mdi/content-copy.jsx";
import IconMdiIdentifier from "~icons/mdi/identifier.jsx";
import IconMdiLinkVariant from "~icons/mdi/link-variant.jsx";
import IconMdiMoreHoriz from "~icons/mdi/more-horiz.jsx";
import IconMdiPin from "~icons/mdi/pin.jsx";
import IconMdiPinOff from "~icons/mdi/pin-off.jsx";

import { ActionSheet, ActionSheetItem } from "./ActionSheet";
import { BlockConfirmDialog } from "./BlockConfirmDialog";
import { btnstyle, HitSlopButton } from "./UtilityFunctions";

export function PostActionsMenu({
  bookmark,
  uri,
  cid,
  text,
  authorDid,
  authorHandle,
  blockUri,
}: {
  bookmark: BookmarkState;
  uri: string;
  cid: string;
  text: string;
  authorDid: string;
  authorHandle: string;
  blockUri?: string;
}) {
  const { agent } = useAuth();
  const queryClient = useQueryClient();
  const devMode = useAtomValue(devModeAtom);
  const [open, setOpen] = React.useState(false);
  const [confirmBlockOpen, setConfirmBlockOpen] = React.useState(false);

  const isOwn = !!agent?.did && agent.did === authorDid;
  const profileUri = `at://${authorDid}/app.bsky.actor.profile/self`;
  const { data: profileRecord } = useQueryProfile(
    isOwn ? profileUri : undefined,
  );
  const pinned = profileRecord?.value.pinnedPost?.uri === uri;

  const setPin = async (pin: boolean) => {
    if (!agent?.did) return;
    if (!profileRecord) {
      renderSnack({
        title: pin ? "Could not pin post" : "Could not unpin post",
      });
      return;
    }
    const next: Record<string, unknown> = { ...profileRecord.value };
    if (pin) next.pinnedPost = { uri, cid };
    else delete next.pinnedPost;
    try {
      const res = await agent.com.atproto.repo.putRecord({
        repo: agent.did,
        collection: "app.bsky.actor.profile",
        rkey: "self",
        record: next,
      });
      queryClient.setQueryData(["profile", profileUri], {
        uri: res.data.uri,
        cid: res.data.cid,
        value: next,
      });
      renderSnack({ title: pin ? "Pinned to profile" : "Unpinned" });
    } catch {
      renderSnack({
        title: pin ? "Could not pin post" : "Could not unpin post",
      });
    }
  };

  const copy = async (value: string, title: string) => {
    try {
      await navigator.clipboard.writeText(value);
      renderSnack({ title });
    } catch {
      renderSnack({ title: "Could not copy to clipboard" });
    }
  };

  const toggle = async () => {
    try {
      await toggleBlock({
        agent: agent ?? undefined,
        targetDid: authorDid,
        blockUri,
        queryClient,
      });
      renderSnack({
        title: blockUri
          ? `Unblocked @${authorHandle}`
          : `Blocked @${authorHandle}`,
      });
    } catch {
      renderSnack({
        title: blockUri
          ? `Could not unblock @${authorHandle}`
          : `Could not block @${authorHandle}`,
      });
    }
  };

  return (
    <>
      <ActionSheet
        open={open}
        onOpenChange={setOpen}
        title="Post actions"
        trigger={
          <HitSlopButton aria-label="Post actions">
            <span style={btnstyle}>
              <IconMdiMoreHoriz />
            </span>
          </HitSlopButton>
        }
      >
        {bookmark.enabled ? (
          <ActionSheetItem
            icon={
              bookmark.bookmarked ? (
                <IconMdiBookmark />
              ) : (
                <IconMdiBookmarkOutline />
              )
            }
            label={
              bookmark.bookmarked ? "Remove from saved posts" : "Save post"
            }
            onSelect={bookmark.toggle}
          />
        ) : null}
        {text ? (
          <ActionSheetItem
            icon={<IconMdiContentCopy />}
            label="Copy post text"
            onSelect={() => copy(text, "Post text copied")}
          />
        ) : null}
        {devMode ? (
          <>
            <ActionSheetItem
              icon={<IconMdiLinkVariant />}
              label="Copy post AT-URI"
              onSelect={() => copy(uri, "AT-URI copied")}
            />
            <ActionSheetItem
              icon={<IconMdiIdentifier />}
              label="Copy author DID"
              onSelect={() => copy(authorDid, "DID copied")}
            />
          </>
        ) : null}
        {isOwn ? (
          <ActionSheetItem
            icon={pinned ? <IconMdiPinOff /> : <IconMdiPin />}
            label={pinned ? "Unpin from profile" : "Pin to profile"}
            onSelect={() => void setPin(!pinned)}
          />
        ) : null}
        {!isOwn && agent ? (
          <ActionSheetItem
            icon={
              blockUri ? (
                <IconMdiAccountCheckOutline />
              ) : (
                <IconMdiAccountCancelOutline />
              )
            }
            label={
              blockUri ? `Unblock @${authorHandle}` : `Block @${authorHandle}`
            }
            onSelect={
              blockUri
                ? toggle
                : // the sheet closes on select, so let it unmount before the
                  // dialog takes focus
                  () => window.setTimeout(() => setConfirmBlockOpen(true), 0)
            }
          />
        ) : null}
      </ActionSheet>

      <BlockConfirmDialog
        open={confirmBlockOpen}
        onOpenChange={setConfirmBlockOpen}
        handle={authorHandle}
        onConfirm={() => void toggle()}
      />
    </>
  );
}
