import { AtUri } from "@atproto/api";

// client instances whose arbitrary paths Import navigates to;
// post links (findPostLink below) accept any host
export const KNOWN_BSKY_HOSTS = [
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

export function isKnownBskyHost(hostname: string): boolean {
  return KNOWN_BSKY_HOSTS.includes(hostname);
}

const POST_PATH = /^\/profile\/([^/]+)\/post\/([^/]+)\/?$/;

// first post link in text: a /profile/<segment>/post/<rkey> URL on any host
// or an at:// post URI. segment is a handle or DID, resolved by the caller.
export function findPostLink(
  text: string,
): { segment: string; rkey: string } | null {
  const candidates =
    text.match(/https?:\/\/[^\s<>"']+|at:\/\/[^\s<>"']+/gi) ?? [];
  for (const raw of candidates) {
    const candidate = raw.replace(/[.,;:!?)\]}]+$/, "");
    if (candidate.startsWith("at://")) {
      let uri: AtUri | null = null;
      try {
        uri = new AtUri(candidate);
      } catch {
        uri = null;
      }
      if (uri?.collection === "app.bsky.feed.post" && uri.rkey) {
        return { segment: uri.host, rkey: uri.rkey };
      }
      continue;
    }
    let url: URL;
    try {
      url = new URL(candidate);
    } catch {
      continue;
    }
    let pathname = url.pathname;
    try {
      pathname = decodeURIComponent(pathname);
    } catch {
      // keep the encoded pathname
    }
    const match = pathname.match(POST_PATH);
    if (!match) continue;
    const [, segment, rkey] = match;
    try {
      new AtUri(`at://${segment}/app.bsky.feed.post/${rkey}`);
    } catch {
      continue;
    }
    return { segment, rkey };
  }
  return null;
}
