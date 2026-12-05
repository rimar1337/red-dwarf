import { AtUri } from "@atproto/api";
import { useNavigate, type UseNavigateResult } from "@tanstack/react-router";
import { useAtom } from "jotai";
import { useEffect, useId, useRef, useState } from "react";

import { useAuth } from "~/providers/UnifiedAuthProvider";
import { lycanURLAtom } from "~/utils/atoms";
import type { TypeaheadActor } from "~/utils/typeahead";
import { useActorTypeahead, useQueryLycanStatus } from "~/utils/useQuery";

/**
 * Basically the best equivalent to Search that i can do
 */
export function Import({
  optionaltextstring,
}: {
  optionaltextstring?: string;
}) {
  const [textInput, setTextInput] = useState<string | undefined>(
    optionaltextstring,
  );
  const [open, setOpen] = useState(false);
  const [activeDid, setActiveDid] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const optionId = useId();
  const navigate = useNavigate();

  const { status } = useAuth();
  const [lycandomain] = useAtom(lycanURLAtom);
  const lycanExists = lycandomain !== "";
  const { data: lycanstatusdata } = useQueryLycanStatus();
  const lycanIndexed = lycanstatusdata?.status === "finished" || false;
  const lycanIndexing = lycanstatusdata?.status === "in_progress" || false;
  const lycanIndexingProgress = lycanIndexing
    ? lycanstatusdata?.progress
    : undefined;
  const authed = status === "signedIn";

  const lycanReady = lycanExists && lycanIndexed && authed;

  const trimmed = (textInput ?? "").trim();
  const search = useActorTypeahead(trimmed, open);
  const suggestions = search.data ?? [];
  const show =
    open &&
    trimmed.length >= 2 &&
    (search.isFetching || search.data !== undefined);
  const activeIndex = suggestions.findIndex((actor) => actor.did === activeDid);
  const canChoose = activeIndex >= 0;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current?.contains(event.target as Node)) return;
      setOpen(false);
      setActiveDid(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const handleEnter = () => {
    if (!textInput) return;
    handleImport({
      text: textInput,
      navigate,
      fullTextSearch:
        lycanReady || (!!lycanIndexingProgress && lycanIndexingProgress > 0),
    });
  };

  const choose = (actor: TypeaheadActor) => {
    const handle = actor.handle?.trim();
    const text = handle ? `@${handle}` : actor.did;
    setTextInput(text);
    setOpen(false);
    setActiveDid(null);
    handleImport({ text, navigate });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (show) {
        e.preventDefault();
        setOpen(false);
        setActiveDid(null);
      }
      return;
    }

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!show || suggestions.length === 0) return;
      e.preventDefault();
      const next =
        e.key === "ArrowDown"
          ? activeIndex < 0 || activeIndex >= suggestions.length - 1
            ? 0
            : activeIndex + 1
          : activeIndex <= 0
            ? suggestions.length - 1
            : activeIndex - 1;
      setActiveDid(suggestions[next].did);
      return;
    }

    if (e.key === "Enter") {
      if (canChoose) {
        e.preventDefault();
        choose(suggestions[activeIndex]);
        return;
      }
      handleEnter();
    }
  };

  const placeholder = lycanReady ? "Search..." : "Import...";

  return (
    <div ref={containerRef} className="w-full relative">
      <IconMaterialSymbolsSearch className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />

      <input
        ref={inputRef}
        type="text"
        placeholder={placeholder}
        aria-label="Search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={listId}
        aria-activedescendant={
          canChoose ? `${optionId}-${activeIndex}` : undefined
        }
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        value={textInput}
        onChange={(e) => {
          setTextInput(e.target.value);
          setOpen(true);
          setActiveDid(null);
        }}
        onFocus={() => {
          if (trimmed.length >= 2) setOpen(true);
        }}
        onBlur={(e) => {
          const next = e.relatedTarget;
          if (next === null) return;
          if (containerRef.current?.contains(next)) return;
          setOpen(false);
        }}
        onKeyDown={handleKeyDown}
        className="w-full h-12 pl-12 pr-4 rounded-full  bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-400 dark:focus:ring-gray-500 box-border transition"
      />

      {show ? (
        <div
          id={listId}
          role="listbox"
          aria-label="People"
          aria-busy={search.isFetching}
          className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-lg"
        >
          {suggestions.length === 0 ? (
            <p className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
              {search.isFetching
                ? "Searching..."
                : search.isError
                  ? "Search unavailable"
                  : "No matches"}
            </p>
          ) : (
            suggestions.map((actor, index) => {
              const displayName = actor.displayName?.trim();
              const name =
                displayName !== undefined && displayName.length > 0
                  ? displayName
                  : (actor.handle ?? actor.did);
              const secondary =
                displayName === undefined
                  ? undefined
                  : actor.handle === undefined
                    ? actor.did
                    : `@${actor.handle}`;
              return (
                <button
                  key={actor.did}
                  id={`${optionId}-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveDid(actor.did)}
                  onClick={() => choose(actor)}
                  className={`flex w-full items-center gap-3 px-4 py-2 text-left transition ${
                    index === activeIndex ? "bg-gray-100 dark:bg-gray-800" : ""
                  }`}
                >
                  <SuggestionAvatar actor={actor} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm text-gray-900 dark:text-gray-100">
                      {name}
                    </span>
                    {secondary !== undefined ? (
                      <span className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {secondary}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}

function SuggestionAvatar({ actor }: { actor: TypeaheadActor }) {
  if (actor.avatar !== undefined) {
    return (
      <img
        src={actor.avatar}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-8 w-8 flex-none rounded-full object-cover border border-gray-200 dark:border-gray-800 bg-gray-200 dark:bg-gray-800"
      />
    );
  }
  const initial = (actor.displayName ?? actor.handle ?? actor.did)
    .slice(0, 1)
    .toUpperCase();
  return (
    <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-gray-200 dark:bg-gray-800 text-sm text-gray-600 dark:text-gray-300">
      {initial}
    </div>
  );
}

function handleImport({
  text,
  navigate,
  fullTextSearch,
}: {
  text: string;
  navigate: UseNavigateResult<string>;
  fullTextSearch?: boolean;
}) {
  const trimmed = text.trim();
  // parse text
  /**
   * text might be
   * 1. bsky dot app url (reddwarf link segments might be uri encoded,)
   * 2. aturi
   * 3. plain handle
   * 4. plain did
   */

  // 1. Check if it’s a URL
  try {
    const url = new URL(trimmed);
    const knownHosts = [
      "bsky.app",
      "social.daniela.lol",
      "deer.social",
      "reddwarf.whey.party",
      "reddwarf.app",
      "main.bsky.dev",
      "catsky.social",
      "blacksky.community",
      "red-dwarf-social-app.whey.party",
      "zeppelin.social",
    ];
    if (knownHosts.includes(url.hostname)) {
      // parse path to get URI or handle
      const path = decodeURIComponent(url.pathname.slice(1)); // remove leading /
      console.log("BSky URL path:", path);
      navigate({
        to: `/${path}`,
      });
      return;
    }
  } catch {
    // not a URL, continue
  }

  // 2. Check if text looks like an at-uri
  try {
    if (trimmed.startsWith("at://")) {
      console.log("AT URI detected:", trimmed);
      const aturi = new AtUri(trimmed);
      switch (aturi.collection) {
        case "app.bsky.feed.post": {
          navigate({
            to: "/profile/$did/post/$rkey",
            params: {
              did: aturi.host,
              rkey: aturi.rkey,
            },
            resetScroll: false,
          });
          return;
        }
        case "app.bsky.actor.profile": {
          navigate({
            to: "/profile/$did",
            params: {
              did: aturi.host,
            },
          });
          return;
        }
        // todo add more handlers as more routes are added. like feeds, lists, etc etc thanks!
        default: {
          // continue
        }
      }
    }
  } catch {
    // continue
  }

  // 3. Plain handle (starts with @)
  try {
    if (trimmed.startsWith("@")) {
      const handle = trimmed.slice(1);
      console.log("Handle detected:", handle);
      navigate({ to: "/profile/$did", params: { did: handle } });
      return;
    }
  } catch {
    // continue
  }

  // 4. Plain DID (starts with did:)
  try {
    if (trimmed.startsWith("did:")) {
      console.log("did detected:", trimmed);
      navigate({ to: "/profile/$did", params: { did: trimmed } });
      return;
    }
  } catch {
    // continue
  }

  // Plain text only becomes a search when a full text index is available.
  if (fullTextSearch) {
    navigate({ to: "/search", search: { q: trimmed } });
  }
}
