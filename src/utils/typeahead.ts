/**
 * Actor suggestions through the Bluesky typeahead method.
 *
 * The community services (typeahead.waow.tech, typeahead.cove.town) serve
 * `app.bsky.actor.searchActorsTypeahead` as a drop in replacement for the
 * AppView, so the only thing a setting has to carry is the base URL.
 */

export interface TypeaheadActor {
  did: string;
  handle?: string;
  displayName?: string;
  avatar?: string;
}

const TIMEOUT_MS = 6_000;

/** Normalises a service base. Empty and unparseable values disable search. */
export function typeaheadBase(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
  } catch {
    return undefined;
  }
}

export async function searchActorsTypeahead(
  base: string,
  query: string,
  limit = 8,
): Promise<TypeaheadActor[]> {
  const root = typeaheadBase(base);
  if (root === undefined) return [];
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  const res = await fetch(
    `${root}/xrpc/app.bsky.actor.searchActorsTypeahead?${params}`,
    {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!res.ok) throw new Error(`Typeahead request failed: ${res.status}`);
  return actorsFrom(await res.json());
}

function actorsFrom(value: unknown): TypeaheadActor[] {
  if (value === null || typeof value !== "object") return [];
  const actors = (value as { actors?: unknown }).actors;
  if (!Array.isArray(actors)) return [];
  const results: TypeaheadActor[] = [];
  for (const actor of actors) {
    if (actor === null || typeof actor !== "object") continue;
    const record = actor as Record<string, unknown>;
    if (typeof record.did !== "string") continue;
    results.push({
      did: record.did,
      handle: optionalString(record.handle),
      displayName: optionalString(record.displayName),
      avatar: optionalString(record.avatar),
    });
  }
  return results;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
