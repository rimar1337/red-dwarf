export const POST_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "nl", name: "Dutch" },
  { code: "sv", name: "Swedish" },
  { code: "pl", name: "Polish" },
  { code: "ru", name: "Russian" },
  { code: "uk", name: "Ukrainian" },
  { code: "ar", name: "Arabic" },
  { code: "hi", name: "Hindi" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "zh", name: "Chinese" },
  { code: "id", name: "Indonesian" },
  { code: "vi", name: "Vietnamese" },
  { code: "th", name: "Thai" },
  { code: "tr", name: "Turkish" },
] as const;

export function defaultPostLanguage(): string {
  if (typeof navigator === "undefined") return "en";
  const code = navigator.language.split("-")[0];
  return POST_LANGUAGES.some((language) => language.code === code)
    ? code
    : "en";
}

export type ThreadgateValue =
  "everyone" | "mentioned" | "followers" | "following" | "nobody";

export const THREADGATE_OPTIONS: {
  value: ThreadgateValue;
  label: string;
  description: string;
}[] = [
  {
    value: "everyone",
    label: "Everybody",
    description: "Anyone can reply",
  },
  {
    value: "mentioned",
    label: "Mentioned users",
    description: "Only people you mention",
  },
  {
    value: "followers",
    label: "Followers",
    description: "Only people who follow you",
  },
  {
    value: "following",
    label: "People you follow",
    description: "Only people you follow",
  },
  {
    value: "nobody",
    label: "Nobody",
    description: "No one can reply",
  },
];

export function threadgateAllow(
  value: ThreadgateValue,
): Record<string, string>[] {
  switch (value) {
    case "mentioned":
      return [{ $type: "app.bsky.feed.threadgate#mentionRule" }];
    case "followers":
      return [{ $type: "app.bsky.feed.threadgate#followerRule" }];
    case "following":
      return [{ $type: "app.bsky.feed.threadgate#followingRule" }];
    case "nobody":
      return [];
    default:
      return [];
  }
}
