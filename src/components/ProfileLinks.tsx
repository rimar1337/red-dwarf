import { useQueries } from "@tanstack/react-query";
import { useAtom } from "jotai";

import { slingshotURLAtom } from "~/utils/atoms";
import { getSupportProvider, linkLabel } from "~/utils/profileLinks";
import { constructArbitraryQuery } from "~/utils/useQuery";
import IconMdiArrowTopRight from "~icons/mdi/arrow-top-right.jsx";

import { LinkIcon } from "./LinkFavicon";

type StrongRef = {
  uri: string;
  cid: string;
};

function strongRefs(value: unknown): StrongRef[] {
  if (!Array.isArray(value)) return [];
  return value.filter((ref): ref is StrongRef => {
    if (ref === null || typeof ref !== "object") return false;
    const record = ref as Record<string, unknown>;
    return typeof record.uri === "string" && typeof record.cid === "string";
  });
}

export function ProfileLinks({ links }: { links: unknown }) {
  const [slingshoturl] = useAtom(slingshotURLAtom);
  const refs = strongRefs(links);
  const results = useQueries({
    queries: refs.map((ref) => constructArbitraryQuery(ref.uri, slingshoturl)),
  });

  const resolved = results
    .map((result) => result.data?.value as Record<string, unknown> | undefined)
    .filter((value): value is Record<string, unknown> => value !== undefined)
    .map((value) => ({
      url: typeof value.url === "string" ? value.url : undefined,
      title: typeof value.title === "string" ? value.title.trim() : "",
    }))
    .filter(
      (link): link is { url: string; title: string } => link.url !== undefined,
    );

  if (resolved.length === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {resolved.map((link) => {
        const provider = getSupportProvider(link.url);
        return (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm transition-colors ${
              provider
                ? "bg-[#258000] text-white hover:bg-[#1E6A00]"
                : "bg-gray-100 text-gray-800 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            }`}
          >
            <LinkIcon url={link.url} />
            <span className="max-w-[220px] truncate">
              {linkLabel(link.url, link.title)}
            </span>
            <IconMdiArrowTopRight
              className={`h-3.5 w-3.5 shrink-0 ${
                provider ? "text-white" : "text-gray-500 dark:text-gray-400"
              }`}
            />
          </a>
        );
      })}
    </div>
  );
}
