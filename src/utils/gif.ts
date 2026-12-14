const TENOR_PROXY = "https://t.gifs.bsky.app";
const KLIPY_PROXY = "https://k.gifs.bsky.app";

// alt text rides in the external embed description with a prefix, so the
// author's own alt can be told apart from the provider's description
const USER_ALT_PREFIX = "Alt: ";
const DEFAULT_ALT_PREFIX = "ALT: ";

export type GifMedia = {
  provider: "tenor" | "klipy";
  width: number;
  height: number;
  playerUri: string;
  sources: { src: string; type: string }[];
};
function gifDimensions(url: URL) {
  const width = Number(url.searchParams.get("ww"));
  const height = Number(url.searchParams.get("hh"));
  if (!width || !height || Number.isNaN(width) || Number.isNaN(height)) {
    return null;
  }
  return { width, height };
}

// safari gets mp4 first: some versions claim webm support but stall on it
function preferredSources({ webm, mp4 }: { webm?: string; mp4?: string }) {
  const sources: { src: string; type: string }[] = [];
  if (webm) sources.push({ src: webm, type: "video/webm" });
  if (mp4) sources.push({ src: mp4, type: "video/mp4" });
  const ua = navigator.userAgent;
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua)) {
    sources.reverse();
  }
  return sources;
}

function parseTenor(url: URL): GifMedia | null {
  if (url.hostname !== "media.tenor.com") return null;
  const [, id, filename] = url.pathname.split("/");
  if (!id || !filename || !id.includes("AAAAC")) return null;
  const dimensions = gifDimensions(url);
  if (!dimensions) return null;
  // the format is encoded in the id prefix: AAAP3 = webm, AAAP1 = mp4
  const webm = `${TENOR_PROXY}/${id.replace("AAAAC", "AAAP3")}/${filename.replace(".gif", ".webm")}`;
  const mp4 = `${TENOR_PROXY}/${id.replace("AAAAC", "AAAP1")}/${filename.replace(".gif", ".mp4")}`;
  return {
    provider: "tenor",
    ...dimensions,
    playerUri: mp4,
    sources: preferredSources({ webm, mp4 }),
  };
}

function parseKlipy(url: URL): GifMedia | null {
  if (url.hostname !== "static.klipy.com") return null;
  if (!url.pathname.startsWith("/ii/")) return null;
  const dimensions = gifDimensions(url);
  if (!dimensions) return null;

  // klipy uses a different filename per format, so the slugs travel as params
  const webmSlug = url.searchParams.get("webm");
  const mp4Slug = url.searchParams.get("mp4");
  if (!webmSlug && !mp4Slug) return null;

  const base = new URL(url.href);
  base.hostname = new URL(KLIPY_PROXY).hostname;
  for (const param of ["hh", "ww", "mp4", "webm"]) {
    base.searchParams.delete(param);
  }
  const videoUrl = (slug: string, extension: string) => {
    const video = new URL(base.href);
    const parts = video.pathname.split("/");
    parts[parts.length - 1] = `${slug}.${extension}`;
    video.pathname = parts.join("/");
    return video.href;
  };

  const webm = webmSlug ? videoUrl(webmSlug, "webm") : undefined;
  const mp4 = mp4Slug ? videoUrl(mp4Slug, "mp4") : undefined;
  return {
    provider: "klipy",
    ...dimensions,
    playerUri: mp4 ?? webm!,
    sources: preferredSources({ webm, mp4 }),
  };
}

export function parseGifUri(uri: string): GifMedia | null {
  try {
    const url = new URL(uri);
    return parseTenor(url) ?? parseKlipy(url);
  } catch {
    return null;
  }
}

export function parseGifAlt(description: string) {
  if (description.startsWith(USER_ALT_PREFIX)) {
    return { preferred: true, alt: description.slice(USER_ALT_PREFIX.length) };
  }
  if (description.startsWith(DEFAULT_ALT_PREFIX)) {
    return {
      preferred: false,
      alt: description.slice(DEFAULT_ALT_PREFIX.length),
    };
  }
  return { preferred: false, alt: description };
}
