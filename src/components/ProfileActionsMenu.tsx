import { type Agent } from "@atproto/api";
import { TID } from "@atproto/common-web";
import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import * as React from "react";

import { useAuth } from "~/providers/UnifiedAuthProvider";
import { renderSnack } from "~/routes/__root";
import { devModeAtom, enableBitesAtom } from "~/utils/atoms";
import { toggleBlock } from "~/utils/blockState";
import { useQueryIdentity } from "~/utils/useQuery";
import IconMdiAccountCancelOutline from "~icons/mdi/account-cancel-outline.jsx";
import IconMdiAccountCheckOutline from "~icons/mdi/account-check-outline.jsx";
import IconMdiAt from "~icons/mdi/at.jsx";
import IconMdiIdentifier from "~icons/mdi/identifier.jsx";
import IconMdiLinkVariant from "~icons/mdi/link-variant.jsx";
import IconMdiMoreHoriz from "~icons/mdi/more-horiz.jsx";

import { ActionSheet, ActionSheetItem } from "./ActionSheet";
import { BlockConfirmDialog } from "./BlockConfirmDialog";

export function ProfileActionsMenu({
  did,
  handle,
  blockUri,
}: {
  did: string;
  handle: string;
  blockUri?: string;
}) {
  const { agent } = useAuth();
  const queryClient = useQueryClient();
  const devMode = useAtomValue(devModeAtom);
  const bitesEnabled = useAtomValue(enableBitesAtom);
  const { data: identity } = useQueryIdentity(did);
  const [open, setOpen] = React.useState(false);
  const [confirmBlockOpen, setConfirmBlockOpen] = React.useState(false);

  const isOwn = !!agent?.did && agent.did === did;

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
        targetDid: did,
        blockUri,
        queryClient,
      });
      renderSnack({
        title: blockUri ? `Unblocked @${handle}` : `Blocked @${handle}`,
      });
    } catch {
      renderSnack({
        title: blockUri
          ? `Could not unblock @${handle}`
          : `Could not block @${handle}`,
      });
    }
  };

  return (
    <>
      <ActionSheet
        open={open}
        onOpenChange={setOpen}
        title="Profile actions"
        trigger={
          <button
            type="button"
            aria-label="Profile actions"
            onClick={(e) => e.stopPropagation()}
            className="rounded-full h-10 w-10 text-[15px] flex justify-center items-center bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500 transition-colors"
          >
            <IconMdiMoreHoriz />
          </button>
        }
      >
        <ActionSheetItem
          icon={<IconMdiLinkVariant />}
          label="Copy link to profile"
          onSelect={() =>
            copy(`${window.location.origin}/profile/${did}`, "Link copied")
          }
        />
        <ActionSheetItem
          icon={<IconMdiAt />}
          label="Copy handle"
          onSelect={() => copy(`@${handle}`, "Handle copied")}
        />
        {bitesEnabled ? (
          <ActionSheetItem
            label="Bite"
            onSelect={() =>
              void sendBite({
                agent: agent ?? undefined,
                targetDid: identity?.did,
              })
            }
          />
        ) : null}
        {devMode ? (
          <>
            <ActionSheetItem
              icon={<IconMdiLinkVariant />}
              label="Copy profile AT-URI"
              onSelect={() =>
                copy(`at://${did}/app.bsky.actor.profile/self`, "AT-URI copied")
              }
            />
            <ActionSheetItem
              icon={<IconMdiIdentifier />}
              label="Copy DID"
              onSelect={() => copy(did, "DID copied")}
            />
          </>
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
            label={blockUri ? `Unblock @${handle}` : `Block @${handle}`}
            onSelect={
              blockUri
                ? toggle
                : () => window.setTimeout(() => setConfirmBlockOpen(true), 0)
            }
          />
        ) : null}
      </ActionSheet>

      <BlockConfirmDialog
        open={confirmBlockOpen}
        onOpenChange={setConfirmBlockOpen}
        handle={handle}
        onConfirm={() => void toggle()}
      />
    </>
  );
}

async function sendBite({
  agent,
  targetDid,
}: {
  agent?: Agent;
  targetDid?: string;
}) {
  if (!agent?.did || !targetDid) {
    renderSnack({
      title: "Bite Failed",
      description: "You must be logged-in to bite someone.",
    });
    return;
  }
  const newRecord = {
    repo: agent.did,
    collection: "net.wafrn.feed.bite",
    rkey: TID.next().toString(),
    record: {
      $type: "net.wafrn.feed.bite",
      subject: "at://" + targetDid,
      createdAt: new Date().toISOString(),
    },
  };

  try {
    await agent.com.atproto.repo.createRecord(newRecord);
    renderSnack({
      title: "Bite Sent",
      description: "Your bite was delivered.",
    });
  } catch (err) {
    console.error("Bite failed:", err);
    renderSnack({
      title: "Bite Failed",
      description: "Your bite failed to be delivered.",
    });
  }
}
