import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import * as React from "react";

import { useAuth } from "~/providers/UnifiedAuthProvider";
import { renderSnack } from "~/routes/__root";
import { devModeAtom } from "~/utils/atoms";
import { toggleBlock } from "~/utils/blockState";
import IconMdiAccountCancelOutline from "~icons/mdi/account-cancel-outline.jsx";
import IconMdiAccountCheckOutline from "~icons/mdi/account-check-outline.jsx";
import IconMdiContentCopy from "~icons/mdi/content-copy.jsx";
import IconMdiIdentifier from "~icons/mdi/identifier.jsx";
import IconMdiLinkVariant from "~icons/mdi/link-variant.jsx";
import IconMdiMoreHoriz from "~icons/mdi/more-horiz.jsx";

import { ActionSheet, ActionSheetItem } from "./ActionSheet";
import { BlockConfirmDialog } from "./BlockConfirmDialog";
import { btnstyle, HitSlopButton } from "./UtilityFunctions";

export function PostActionsMenu({
  uri,
  text,
  authorDid,
  authorHandle,
  blockUri,
}: {
  uri: string;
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
