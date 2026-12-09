import * as ATPAPI from "@atproto/api";
import { AtUri, RichText } from "@atproto/api";
import { TID } from "@atproto/common-web";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtom } from "jotai";
import {
  type InputHTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { useAuth } from "~/providers/UnifiedAuthProvider";
import { renderSnack } from "~/routes/__root";
import { imgCDNAtom } from "~/utils/atoms";
import { getSupportProvider, linkLabel } from "~/utils/profileLinks";
import { getAvatarUrl, getBannerUrl } from "~/utils/useHydrated";
import { useQueryProfile } from "~/utils/useQuery";
import IconMdiAccountOutline from "~icons/mdi/account-outline.jsx";
import IconMdiCameraOutline from "~icons/mdi/camera-outline.jsx";
import IconMdiDragVertical from "~icons/mdi/drag-vertical.jsx";
import IconMdiImageOutline from "~icons/mdi/image-outline.jsx";
import IconMdiPlus from "~icons/mdi/plus.jsx";

import { ModalSheet } from "./ActionSheet";
import { Button } from "./Button";
import { LinkIcon } from "./LinkFavicon";

type ProfileLinkRecord = {
  url: string;
  title?: string;
  createdAt?: string;
  [key: string]: unknown;
};

type StrongRef = {
  uri: string;
  cid: string;
};

type LinkRow = {
  key: string;
  uri?: string;
  cid?: string;
  url: string;
  title: string;
  originalUrl: string;
  originalTitle: string;
  record?: ProfileLinkRecord;
};

type LinkDraft = {
  key: string;
  url: string;
  title: string;
};

type LinkDrag = {
  key: string;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  target: number;
};

type EditableProfile = ATPAPI.AppBskyActorProfile.Record & {
  links?: unknown;
};

const LIMITS = {
  displayName: 64,
  description: 256,
  pronouns: 20,
  linkTitle: 40,
};

export function ProfileEditDialog({
  open,
  onOpenChange,
  did,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  did: string;
}) {
  const [saving, setSaving] = useState(false);
  const close = () => {
    setSaving(false);
    onOpenChange(false);
  };

  return (
    <ModalSheet
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Edit Profile"
      size="md"
      topAligned
      footer={
        <div className="flex gap-2">
          <Button className="flex-1" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="profile-edit-form"
            className="flex-1"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      }
    >
      {open ? (
        <ProfileEditForm
          did={did}
          onSavingChange={setSaving}
          onDone={() => onOpenChange(false)}
        />
      ) : null}
    </ModalSheet>
  );
}

function ProfileEditForm({
  did,
  onSavingChange,
  onDone,
}: {
  did: string;
  onSavingChange: (saving: boolean) => void;
  onDone: () => void;
}) {
  const { agent } = useAuth();
  const profileUri = `at://${did}/app.bsky.actor.profile/self`;
  const profileQuery = useQueryProfile(profileUri);

  const linksQuery = useQuery({
    queryKey: ["profileLinks", did],
    queryFn: async () => {
      if (!agent) throw new Error("Not signed in");
      const res = await agent.com.atproto.repo.listRecords({
        repo: did,
        collection: "app.bsky.actor.link",
        limit: 100,
      });
      return res.data.records as {
        uri: string;
        cid: string;
        value: ProfileLinkRecord;
      }[];
    },
    enabled: !!agent?.did,
  });

  if (!agent?.did) {
    return (
      <p className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
        Sign in to edit your profile.
      </p>
    );
  }

  if (profileQuery.isLoading || linksQuery.isLoading) {
    return (
      <p className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
        Loading profile...
      </p>
    );
  }

  if (!profileQuery.data || linksQuery.isError) {
    return (
      <p className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
        Could not load your profile.
      </p>
    );
  }

  return (
    <ProfileEditFields
      did={agent.did}
      profileUri={profileUri}
      profile={profileQuery.data.value}
      linkRecords={linksQuery.data ?? []}
      onSavingChange={onSavingChange}
      onDone={onDone}
    />
  );
}

function ProfileEditFields({
  did,
  profileUri,
  profile,
  linkRecords,
  onSavingChange,
  onDone,
}: {
  did: string;
  profileUri: string;
  profile: EditableProfile;
  linkRecords: { uri: string; cid: string; value: ProfileLinkRecord }[];
  onSavingChange: (saving: boolean) => void;
  onDone: () => void;
}) {
  const { agent } = useAuth();
  const queryClient = useQueryClient();
  const [imgcdn] = useAtom(imgCDNAtom);
  const [displayName, setDisplayName] = useState(profile.displayName ?? "");
  const [description, setDescription] = useState(profile.description ?? "");
  const [pronouns, setPronouns] = useState(profile.pronouns ?? "");
  const [rows, setRows] = useState<LinkRow[]>(() =>
    rowsFromProfile(profile, linkRecords),
  );
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>();
  const [bannerPreview, setBannerPreview] = useState<string | undefined>();
  const [editing, setEditing] = useState<LinkDraft | null>(null);
  const [drag, setDrag] = useState<LinkDrag | null>(null);
  const pillRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    },
    [avatarPreview],
  );
  useEffect(
    () => () => {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    },
    [bannerPreview],
  );

  const avatarSrc =
    avatarPreview ?? getAvatarUrl(imgcdn, profile, did) ?? undefined;
  const bannerSrc =
    bannerPreview ?? getBannerUrl(imgcdn, profile, did) ?? undefined;
  const bioUsed = graphemeCount(description);
  const draggedRow = drag
    ? rows.find((row) => row.key === drag.key)
    : undefined;
  const draggedProvider = draggedRow
    ? getSupportProvider(draggedRow.url)
    : undefined;

  const chooseImage = (file: File, kind: "avatar" | "banner") => {
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setError("Images must be PNG or JPEG.");
      return;
    }
    if (file.size > 1_000_000) {
      setError("Images must be under 1 MB.");
      return;
    }
    setError(null);
    if (kind === "avatar") {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    } else {
      setBannerFile(file);
      setBannerPreview(URL.createObjectURL(file));
    }
  };

  const saveDraft = (draft: LinkDraft) => {
    setRows((current) =>
      current.some((row) => row.key === draft.key)
        ? current.map((row) =>
            row.key === draft.key
              ? { ...row, url: draft.url, title: draft.title }
              : row,
          )
        : [
            ...current,
            {
              key: draft.key,
              url: draft.url,
              title: draft.title,
              originalUrl: "",
              originalTitle: "",
            },
          ],
    );
    setEditing(null);
  };

  const deleteDraft = (key: string) => {
    setRows((current) => current.filter((row) => row.key !== key));
    setEditing(null);
  };

  const startDrag =
    (key: string) => (event: ReactPointerEvent<HTMLSpanElement>) => {
      const element = pillRef.current.get(key);
      if (!element) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      const rect = element.getBoundingClientRect();
      setDrag({
        key,
        x: event.clientX,
        y: event.clientY,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        width: rect.width,
        target: rows.findIndex((row) => row.key === key),
      });
    };

  const moveDrag = (event: ReactPointerEvent<HTMLSpanElement>) => {
    setDrag((current) =>
      current
        ? {
            ...current,
            x: event.clientX,
            y: event.clientY,
            target: insertionIndex(
              rows,
              current.key,
              event.clientX,
              event.clientY,
              pillRef.current,
            ),
          }
        : current,
    );
  };

  const endDrag = () => {
    if (drag) setRows((current) => moveRow(current, drag.key, drag.target));
    setDrag(null);
  };

  const handleSave = async () => {
    setError(null);

    const textFields = [
      ["Display name", displayName, LIMITS.displayName],
      ["Bio", description, LIMITS.description],
      ["Pronouns", pronouns, LIMITS.pronouns],
    ] as const;
    for (const [name, value, max] of textFields) {
      if (graphemeCount(value) > max) {
        setError(
          `${name} is too long. The maximum number of characters is ${max}.`,
        );
        return;
      }
    }

    const cleaned = rows
      .filter((row) => row.url)
      .map((row) => ({ ...row, url: row.url.trim(), title: row.title.trim() }));

    if (!agent?.did) return;

    onSavingChange(true);
    try {
      const refs: StrongRef[] = [];

      for (const row of cleaned) {
        if (row.uri) {
          if (row.url === row.originalUrl && row.title === row.originalTitle) {
            refs.push({ uri: row.uri, cid: row.cid ?? "" });
            continue;
          }
          const record: Record<string, unknown> = {
            ...(row.record ?? {}),
            url: row.url,
            createdAt: row.record?.createdAt ?? new Date().toISOString(),
          };
          if (row.title) record.title = row.title;
          else delete record.title;
          const res = await agent.com.atproto.repo.putRecord({
            repo: agent.did,
            collection: "app.bsky.actor.link",
            rkey: new AtUri(row.uri).rkey,
            record,
          });
          queryClient.setQueryData(["arbitrary", res.data.uri], {
            uri: res.data.uri,
            cid: res.data.cid,
            value: record,
          });
          refs.push({ uri: res.data.uri, cid: res.data.cid });
        } else {
          const record: Record<string, unknown> = {
            $type: "app.bsky.actor.link",
            url: row.url,
            createdAt: new Date().toISOString(),
          };
          if (row.title) record.title = row.title;
          const res = await agent.com.atproto.repo.createRecord({
            repo: agent.did,
            collection: "app.bsky.actor.link",
            record,
          });
          queryClient.setQueryData(["arbitrary", res.data.uri], {
            uri: res.data.uri,
            cid: res.data.cid,
            value: record,
          });
          refs.push({ uri: res.data.uri, cid: res.data.cid });
        }
      }

      const next: Record<string, unknown> = { ...profile };
      const name = displayName.trim();
      const bio = description.trim();
      const pn = pronouns.trim();
      if (name) next.displayName = name;
      else delete next.displayName;
      if (bio) next.description = bio;
      else delete next.description;
      if (pn) next.pronouns = pn;
      else delete next.pronouns;
      if (refs.length > 0) next.links = refs;
      else delete next.links;

      if (avatarFile) {
        const upload = await agent.uploadBlob(avatarFile, {
          encoding: avatarFile.type,
        });
        next.avatar = upload.data.blob;
      }
      if (bannerFile) {
        const upload = await agent.uploadBlob(bannerFile, {
          encoding: bannerFile.type,
        });
        next.banner = upload.data.blob;
      }

      const profileRes = await agent.com.atproto.repo.putRecord({
        repo: agent.did,
        collection: "app.bsky.actor.profile",
        rkey: "self",
        record: next,
      });
      queryClient.setQueryData(["profile", profileUri], {
        uri: profileRes.data.uri,
        cid: profileRes.data.cid,
        value: next,
      });

      const kept = new Set(
        cleaned.map((row) => row.uri).filter((uri) => uri !== undefined),
      );
      for (const ref of strongRefsFromProfile(profile)) {
        if (kept.has(ref.uri)) continue;
        await agent.com.atproto.repo
          .deleteRecord({
            repo: agent.did,
            collection: "app.bsky.actor.link",
            rkey: new AtUri(ref.uri).rkey,
          })
          .catch((err) => {
            console.error("Link cleanup failed:", err);
          });
      }

      await queryClient.invalidateQueries({
        queryKey: ["profileLinks", did],
      });
      renderSnack({ title: "Profile updated" });
      onDone();
    } catch (err) {
      console.error("Profile update failed:", err);
      setError("Could not save your profile.");
    } finally {
      onSavingChange(false);
    }
  };

  return (
    <>
      <form
        id="profile-edit-form"
        className="flex flex-col gap-4 px-6 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
      >
        <ProfileMediaPicker
          avatarSrc={avatarSrc}
          bannerSrc={bannerSrc}
          onAvatar={(file) => chooseImage(file, "avatar")}
          onBanner={(file) => chooseImage(file, "banner")}
        />

        <M3Field
          label="Display name"
          value={displayName}
          maxLength={640}
          max={LIMITS.displayName}
          onChange={setDisplayName}
        />

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between gap-2">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Bio
            </span>
            <CharCount used={bioUsed} max={LIMITS.description} />
          </span>
          <textarea
            className="min-h-24 w-full resize-y rounded-[6px] border border-[var(--m3input-border-color)] bg-[var(--m3input-bg)] px-3 py-2 text-base text-[var(--m3input-text-color)] outline-none transition focus:border-[var(--m3input-focus-color)] focus:shadow-[0_0_0_1px_var(--m3input-focus-color)]"
            value={description}
            maxLength={2560}
            rows={4}
            onChange={(e) => setDescription(e.target.value)}
          />
          {bioUsed > LIMITS.description ? (
            <span className="text-xs text-red-500 dark:text-red-400">
              Bio is too long. The maximum number of characters is{" "}
              {LIMITS.description}.
            </span>
          ) : null}
        </label>

        <M3Field
          label="Pronouns"
          value={pronouns}
          maxLength={200}
          max={LIMITS.pronouns}
          onChange={setPronouns}
        />

        <div className="flex flex-col gap-2">
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Links
          </span>
          <div className="flex flex-wrap gap-2">
            {rows.map((row) => {
              const provider = getSupportProvider(row.url);
              return (
                <div
                  key={row.key}
                  ref={(el) => {
                    if (el) pillRef.current.set(row.key, el);
                    else pillRef.current.delete(row.key);
                  }}
                  className={`inline-flex max-w-[280px] items-center gap-1.5 rounded-full py-1 pl-2.5 pr-1 text-sm ${
                    provider
                      ? "bg-[#258000] text-white"
                      : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
                  } ${drag?.key === row.key ? "opacity-30" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        key: row.key,
                        url: row.url,
                        title: row.title,
                      })
                    }
                    className="inline-flex min-w-0 items-center gap-1.5"
                  >
                    <LinkIcon url={row.url} />
                    <span className="truncate">
                      {linkLabel(row.url, row.title)}
                    </span>
                  </button>
                  <span
                    aria-hidden="true"
                    onPointerDown={startDrag(row.key)}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className={`shrink-0 cursor-grab touch-none rounded-full p-1 active:cursor-grabbing ${
                      provider
                        ? "text-white/70 hover:bg-white/15"
                        : "text-gray-400 hover:bg-gray-200 dark:text-gray-500 dark:hover:bg-gray-700"
                    }`}
                  >
                    <IconMdiDragVertical className="h-4 w-4" />
                  </span>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                setEditing({ key: TID.next().toString(), url: "", title: "" })
              }
              disabled={rows.length >= 10}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-gray-300 px-2.5 py-1 text-sm text-gray-500 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800"
            >
              <IconMdiPlus className="h-3.5 w-3.5" />
              Add link
            </button>
          </div>
        </div>

        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </form>

      {editing ? (
        <LinkEditSheet
          key={editing.key}
          draft={editing}
          existing={rows.some((row) => row.key === editing.key)}
          onOpenChange={(next) => {
            if (!next) setEditing(null);
          }}
          onSave={saveDraft}
          onDelete={deleteDraft}
        />
      ) : null}

      {drag
        ? createPortal(
            <div
              style={{
                left: drag.x - drag.offsetX,
                top: drag.y - drag.offsetY,
                width: drag.width,
              }}
              className={`pointer-events-none fixed z-[60] flex max-w-[280px] items-center gap-1.5 rounded-full py-1 pl-2.5 pr-1 text-sm shadow-lg ring-1 ring-black/5 dark:ring-white/10 ${
                draggedProvider
                  ? "bg-[#258000] text-white"
                  : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
              }`}
            >
              <LinkIcon url={draggedRow?.url ?? ""} />
              <span className="truncate">
                {draggedRow ? linkLabel(draggedRow.url, draggedRow.title) : ""}
              </span>
              <IconMdiDragVertical
                className={`h-4 w-4 shrink-0 p-1 ${
                  draggedProvider
                    ? "text-white/70"
                    : "text-gray-400 dark:text-gray-500"
                }`}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function absoluteUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const absolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    return new URL(absolute).protocol === "https:" ? absolute : null;
  } catch {
    return null;
  }
}

function LinkEditSheet({
  draft,
  existing,
  onOpenChange,
  onSave,
  onDelete,
}: {
  draft: LinkDraft;
  existing: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (draft: LinkDraft) => void;
  onDelete: (key: string) => void;
}) {
  const [url, setUrl] = useState(draft.url);
  const [title, setTitle] = useState(draft.title);
  const [error, setError] = useState<string | null>(null);
  // todo: show list of supported domains for support links
  const provider = getSupportProvider(absoluteUrl(url) ?? "");

  const submit = () => {
    if (graphemeCount(title) > LIMITS.linkTitle) {
      setError(
        `Title is too long. The maximum number of characters is ${LIMITS.linkTitle}.`,
      );
      return;
    }
    const value = url.trim();
    if (!value) {
      setError("Enter a link URL.");
      return;
    }
    const absolute = absoluteUrl(value);
    if (!absolute) {
      setError("Enter a valid https link.");
      return;
    }
    onSave({ ...draft, url: absolute, title: title.trim() });
  };

  return (
    <ModalSheet
      open
      onOpenChange={onOpenChange}
      title={existing ? "Edit link" : "Add link"}
      topAligned
      footer={
        <div className="flex gap-2">
          {existing ? (
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => onDelete(draft.key)}
            >
              Delete
            </Button>
          ) : null}
          <Button className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={provider ? "support" : "primary"}
            type="submit"
            form="link-edit-form"
            className="flex-1"
          >
            {existing ? "Save" : "Add"}
          </Button>
        </div>
      }
    >
      <form
        id="link-edit-form"
        className="flex flex-col gap-4 px-6 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <M3Field
          label="Link"
          value={url}
          inputMode="url"
          onChange={(value) => {
            setUrl(value);
            setError(null);
          }}
        />
        <M3Field
          label="Title (optional)"
          value={title}
          maxLength={320}
          max={LIMITS.linkTitle}
          maxName="Title"
          onChange={(value) => {
            setTitle(value);
            setError(null);
          }}
        />
        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : null}
      </form>
    </ModalSheet>
  );
}

function ProfileMediaPicker({
  avatarSrc,
  bannerSrc,
  onAvatar,
  onBanner,
}: {
  avatarSrc?: string;
  bannerSrc?: string;
  onAvatar: (file: File) => void;
  onBanner: (file: File) => void;
}) {
  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);

  return (
    <div className="relative mb-8">
      <button
        type="button"
        onClick={() => bannerInput.current?.click()}
        aria-label={bannerSrc ? "Change banner" : "Add banner"}
        className="relative block h-40 w-full overflow-hidden rounded-3xl bg-gray-100 dark:bg-gray-800"
      >
        {bannerSrc ? (
          <img src={bannerSrc} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-gray-400 dark:text-gray-600">
            <IconMdiImageOutline className="h-7 w-7" />
          </span>
        )}
        <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white">
          <IconMdiCameraOutline className="h-4 w-4" />
        </span>
      </button>

      <div className="absolute -bottom-8 left-4 h-24 w-24">
        <button
          type="button"
          onClick={() => avatarInput.current?.click()}
          aria-label={
            avatarSrc ? "Change profile picture" : "Add profile picture"
          }
          className="block h-full w-full overflow-hidden rounded-full border-4 border-white bg-gray-200 dark:border-gray-900 dark:bg-gray-700"
        >
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-gray-500 dark:text-gray-400">
              <IconMdiAccountOutline className="h-8 w-8" />
            </span>
          )}
        </button>
        <span className="pointer-events-none absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white">
          <IconMdiCameraOutline className="h-3.5 w-3.5" />
        </span>
      </div>

      <input
        ref={avatarInput}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onAvatar(file);
          e.target.value = "";
        }}
      />
      <input
        ref={bannerInput}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onBanner(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function M3Field({
  label,
  value,
  onChange,
  maxLength,
  max,
  maxName,
  inputMode,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  max?: number;
  maxName?: string;
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  className?: string;
}) {
  const used = max === undefined ? 0 : graphemeCount(value);
  const over = max !== undefined && used > max;

  return (
    <div className="flex flex-col gap-1">
      <div
        className={`m3input-field m3input-label m3input-border size-md ${max === undefined ? "" : "has-suffix"} ${className ?? ""}`}
      >
        <input
          value={value}
          maxLength={maxLength}
          inputMode={inputMode}
          placeholder=" "
          onChange={(e) => onChange(e.target.value)}
        />
        <label>{label}</label>
        {max === undefined ? null : (
          <CharCount
            used={used}
            max={max}
            className="absolute right-3 top-1/2 -translate-y-1/2"
          />
        )}
      </div>
      {over ? (
        <span className="text-xs text-red-500 dark:text-red-400">
          {maxName ?? label} is too long. The maximum number of characters is{" "}
          {max}.
        </span>
      ) : null}
    </div>
  );
}

function CharCount({
  used,
  max,
  className,
}: {
  used: number;
  max: number;
  className?: string;
}) {
  return (
    <span
      className={`text-xs tabular-nums ${
        used > max
          ? "text-red-500 dark:text-red-400"
          : "text-gray-400 dark:text-gray-500"
      } ${className ?? ""}`}
    >
      {max - used}
    </span>
  );
}

function graphemeCount(text: string): number {
  return new RichText({ text }).graphemeLength;
}

function moveRow(rows: LinkRow[], key: string, to: number): LinkRow[] {
  const from = rows.findIndex((row) => row.key === key);
  if (from < 0) return rows;
  const next = [...rows];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

function insertionIndex(
  rows: LinkRow[],
  key: string,
  x: number,
  y: number,
  elements: Map<string, HTMLDivElement>,
): number {
  const others = rows.filter((row) => row.key !== key);
  for (let index = 0; index < others.length; index++) {
    const rect = elements.get(others[index].key)?.getBoundingClientRect();
    if (!rect) continue;
    const sameRow = y >= rect.top && y <= rect.bottom;
    const before = sameRow ? x < rect.left + rect.width / 2 : y < rect.top;
    if (before) return index;
  }
  return others.length;
}

function strongRefsFromProfile(profile: Record<string, unknown>): StrongRef[] {
  const links = profile.links;
  if (!Array.isArray(links)) return [];
  return links.filter((ref): ref is StrongRef => {
    if (ref === null || typeof ref !== "object") return false;
    const record = ref as Record<string, unknown>;
    return typeof record.uri === "string" && typeof record.cid === "string";
  });
}

function rowsFromProfile(
  profile: Record<string, unknown>,
  linkRecords: { uri: string; cid: string; value: ProfileLinkRecord }[],
): LinkRow[] {
  const records = new Map(linkRecords.map((record) => [record.uri, record]));
  const rows: LinkRow[] = [];
  for (const ref of strongRefsFromProfile(profile)) {
    const record = records.get(ref.uri);
    if (!record) continue;
    const url = record.value.url;
    const title = record.value.title ?? "";
    rows.push({
      key: ref.uri,
      uri: ref.uri,
      cid: ref.cid,
      url,
      title,
      originalUrl: url,
      originalTitle: title,
      record: record.value,
    });
  }
  return rows;
}
