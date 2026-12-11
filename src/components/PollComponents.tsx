import { useAtom } from "jotai";
import type { ReactNode } from "react";

import { imgCDNAtom } from "~/utils/atoms";
import { getAvatarUrl } from "~/utils/useHydrated";
import { useQueryProfile } from "~/utils/useQuery";

function PollSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-6 w-20 bg-gray-300 dark:bg-gray-600 rounded"></div>
        <div className="h-6 w-32 bg-gray-300 dark:bg-gray-600 rounded"></div>
      </div>
      <div className="space-y-2">
        <div className="h-12 bg-gray-300 dark:bg-gray-600 rounded-lg"></div>
        <div className="h-12 bg-gray-300 dark:bg-gray-600 rounded-lg w-3/4"></div>
      </div>
    </div>
  );
}

function PollFailed() {
  return <div className="text-red-500 text-sm p-2">Failed to load poll</div>;
}

export function PollPendingUI({
  loading,
  fallback,
  failedFallback,
}: {
  loading: boolean;
  fallback?: ReactNode;
  failedFallback?: ReactNode;
}) {
  if (loading) return fallback ?? <PollSkeleton />;
  return failedFallback ?? fallback ?? <PollFailed />;
}

export function PollDisplay({
  visibility,
  multiple,
  options,
  counts,
  myVotes,
  totalVotes,
  endsAt,
  voterDids,
  onVote,
  onRefresh,
  onViewAll,
  provider,
  onProviderClick,
  immutable,
  redactedLoading,
}: {
  visibility: "public" | "private";
  multiple: boolean;
  options: string[];
  counts: number[];
  myVotes: number[];
  totalVotes: number;
  endsAt?: Date | null;
  voterDids?: string[][];
  onVote: (index: number) => void;
  onRefresh?: () => void;
  onViewAll?: () => void;
  provider?: { did: string; handle: string };
  onProviderClick?: () => void;
  // first vote counts and can't be changed: no withdraw, rows lock after voting
  immutable?: boolean;
  redactedLoading?: boolean;
}) {
  const hasEndsAt = !!endsAt && !Number.isNaN(endsAt.getTime());
  // eslint-disable-next-line react-hooks/purity
  const isExpired = hasEndsAt && endsAt.getTime() <= Date.now();
  const endsAtText = hasEndsAt
    ? endsAt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;
  const votingLocked = isExpired || (!!immutable && myVotes.length > 0);

  return (
    <>
      <div className={`${redactedLoading ? "pointer-events-none" : ""} my-4`}>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-lg border-gray-300 dark:border-gray-600 pl-2 pr-2.5 py-1 text-sm font-medium uppercase tracking-wide text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-800">
            {visibility === "public" ? <IconMdiGlobe /> : <IconMdiLock />}
            <span>{visibility} Poll</span>
          </div>

          <span className="text-sm font-normal text-gray-500 dark:text-gray-400 flex flex-row items-center gap-1">
            {multiple ? (
              <IconMdiCheckboxMultipleMarked />
            ) : (
              <IconMdiCheckCircle />
            )}
            <span className="md:flex hidden">
              {multiple ? "Select one or more options" : "Select one option"}
            </span>
          </span>

          {onRefresh && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRefresh();
              }}
              className="ml-auto rounded-full h-8 outline outline-gray-200 text-gray-700 dark:outline-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors px-3 py-1 text-[12px] flex items-center gap-1"
              title="Refresh poll data"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
              </svg>
              Refresh
            </button>
          )}
        </div>

        <div className="space-y-3">
          {options.map((optionText, index) => {
            const topVoterDids = (voterDids?.[index] ?? []).slice(0, 5);
            const hasVotedForOption = myVotes.includes(index);
            const count = counts[index] ?? 0;
            const votePercentage =
              totalVotes > 0 ? (count / totalVotes) * 100 : 0;

            return (
              <div
                key={index}
                className={`group relative h-12 items-center justify-between rounded-lg border px-4 flex overflow-hidden ${
                  !votingLocked
                    ? hasVotedForOption
                      ? "bg-gray-100 dark:bg-gray-950 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-900 cursor-pointer outline-2 outline-gray-500 dark:outline-gray-400"
                      : "bg-gray-100 dark:bg-gray-950 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-900 cursor-pointer"
                    : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!votingLocked) {
                    onVote(index);
                  }
                }}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-gray-300 dark:bg-gray-700 group-hover:bg-gray-400 dark:group-hover:bg-gray-600 transition-[width]"
                  style={{ width: `${votePercentage}%` }}
                />

                <span className="relative z-[2] text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                  {optionText}
                  {hasVotedForOption && (
                    <span className="ml-2 text-gray-600 dark:text-gray-400">
                      {multiple || immutable ? "✓" : "✓ (click to remove)"}
                    </span>
                  )}
                </span>

                <div className="relative z-[2] flex items-center gap-2">
                  {topVoterDids.length > 0 && (
                    <div className="flex -space-x-2">
                      {topVoterDids.map((did, idx) => (
                        <div
                          key={did}
                          className="w-5 h-5 rounded-full border-2 border-white dark:border-gray-900 overflow-hidden bg-gray-200"
                          style={{ zIndex: 5 - idx }}
                        >
                          <PollOptionAvatar did={did} />
                        </div>
                      ))}
                    </div>
                  )}

                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    {votePercentage.toFixed(0)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
          <div className="flex items-center gap-2">
            <IconMdiClockOutline />
            <span>
              {endsAtText
                ? isExpired
                  ? `Ended ${endsAtText}`
                  : `Ends ${endsAtText}`
                : "Never expires"}
            </span>
          </div>

          {provider ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onProviderClick?.();
              }}
              className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-gray-400"
              title={`Private voting via @${provider.handle}`}
            >
              <span className="block h-5 w-5 overflow-hidden rounded-full bg-gray-200">
                <PollOptionAvatar did={provider.did} />
              </span>
              <span>@{provider.handle}</span>
            </button>
          ) : (
            onViewAll && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onViewAll();
                }}
                className="rounded-full h-10 bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors px-4 py-2 text-[14px]"
              >
                View all {totalVotes} votes
              </button>
            )
          )}
        </div>
      </div>
    </>
  );
}

export function PollOptionAvatar({ did }: { did: string }) {
  const [imgcdn] = useAtom(imgCDNAtom);
  const { data: profileRecord } = useQueryProfile(
    `at://${did}/app.bsky.actor.profile/self`,
  );

  const avatarUrl = getAvatarUrl(imgcdn, profileRecord?.value, did);

  if (!avatarUrl) {
    return <div className="w-full h-full bg-gray-500" />;
  }

  return (
    <img
      src={avatarUrl}
      alt="voter"
      className="w-full h-full object-cover"
      onError={(e) => {
        const target = e.target as HTMLImageElement;
        target.style.display = "none";
        target.parentElement!.style.backgroundColor = "#6b7280";
      }}
    />
  );
}
