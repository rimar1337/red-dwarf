import { useState } from "react";

import { ActionSheet, ActionSheetItem } from "../ActionSheet";
import { POLL_BACKENDS, type PollBackendId, type PollDraft } from "./embeds";

const OPTIONS = [
  { key: "a", label: "Option 1" },
  { key: "b", label: "Option 2" },
  { key: "c", label: "Option 3 (Optional)" },
  { key: "d", label: "Option 4 (Optional)" },
] as const;

const HOUR_MS = 60 * 60 * 1000;
const EXPIRY_PRESETS = [
  { id: "1h", label: "1 hr", ms: HOUR_MS },
  { id: "2h", label: "2 hr", ms: 2 * HOUR_MS },
  { id: "6h", label: "6 hr", ms: 6 * HOUR_MS },
  { id: "12h", label: "12 hr", ms: 12 * HOUR_MS },
  { id: "1d", label: "a day", ms: 24 * HOUR_MS },
  { id: "7d", label: "a week", ms: 7 * 24 * HOUR_MS },
] as const;

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function PollDraftEditor({
  disabled,
  onChange,
  onRemove,
  value,
}: {
  disabled: boolean;
  onChange: (value: PollDraft) => void;
  onRemove: () => void;
  value: PollDraft;
}) {
  const currentBackend = POLL_BACKENDS.find(
    (backend) => backend.id === value.backend,
  );
  const [backendSheetOpen, setBackendSheetOpen] = useState(false);
  const [expirySheetOpen, setExpirySheetOpen] = useState(false);
  const expiryDisabled = value.backend === "reddwarf-v1";

  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const remainingMs = value.expiry ? value.expiry.getTime() - now : null;
  const activePreset =
    remainingMs === null
      ? null
      : EXPIRY_PRESETS.reduce((best, preset) =>
          Math.abs(preset.ms - remainingMs) < Math.abs(best.ms - remainingMs)
            ? preset
            : best,
        );
  const exactExpiryText = value.expiry?.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  // show the next option once the ones before it are filled
  const visibleOptions = OPTIONS.filter(({ key }) => {
    if (key === "c")
      return (
        (value.a.trim().length > 0 && value.b.trim().length > 0) ||
        value.c.length > 0
      );
    if (key === "d") return value.c.length > 0 || value.d.length > 0;
    return true;
  });

  const handleBackendChange = (backend: PollBackendId) => {
    // expiry doesn't transfer
    onChange({
      ...value,
      backend,
      expiry: backend === "reddwarf-v1" ? null : new Date(now + 24 * HOUR_MS),
      expiryCustom: false,
    });
  };

  return (
    <>
      <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-100 p-4 dark:border-gray-800 dark:bg-gray-900/50">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border-gray-300 bg-gray-50 pl-2 pr-2.5 py-1 text-sm font-medium uppercase tracking-wide text-gray-700 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300">
              {currentBackend?.visibility === "public" ? (
                <IconMdiGlobe />
              ) : (
                <IconMdiLock />
              )}
              <span>{currentBackend?.visibility} Poll</span>
            </div>
            <span className="flex flex-row items-center gap-1 text-sm font-normal text-gray-500 dark:text-gray-400">
              {currentBackend?.multiple ? (
                <IconMdiCheckboxMultipleMarked />
              ) : (
                <IconMdiCheckCircle />
              )}
              <span>
                {currentBackend?.multiple
                  ? "Multiple choice poll"
                  : "Single choice poll"}
              </span>
            </span>
          </div>
          <button
            type="button"
            aria-label="Remove poll"
            onClick={onRemove}
            disabled={disabled}
            className="flex h-7 w-7 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-200 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-800"
          >
            <IconMdiClose className="h-4 w-4" />
          </button>
        </div>

        {visibleOptions.map(({ key, label }) => (
          <div key={key} className="relative">
            <input
              type="text"
              placeholder={label}
              className="peer block w-full rounded-t-lg border-b-2 border-gray-300 bg-white px-3 pt-5 pb-2 text-sm text-gray-900 placeholder-transparent focus:border-gray-600 focus:outline-none disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 dark:focus:border-gray-400"
              value={value[key]}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
              disabled={disabled}
            />
            <label className="pointer-events-none absolute top-4 left-3 z-10 origin-[0] -translate-y-3 scale-75 text-xs text-gray-500 duration-300 peer-placeholder-shown:translate-y-0 peer-placeholder-shown:scale-100 peer-focus:-translate-y-3 peer-focus:scale-75 dark:text-gray-400">
              {label}
            </label>
          </div>
        ))}

        <div
          className={`flex items-center gap-3 ${expiryDisabled ? "opacity-50" : ""}`}
        >
          <span className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <IconMdiClockOutline className="h-5 w-5 shrink-0" />
            Ends in:
          </span>
          <ActionSheet
            open={expirySheetOpen}
            onOpenChange={setExpirySheetOpen}
            title={"Poll expiry"}
            trigger={
              <button
                type="button"
                aria-label="Poll expiry"
                aria-expanded={expirySheetOpen}
                disabled={disabled || expiryDisabled}
                className="-ml-2 flex items-center gap-1 rounded-full px-2 py-1 text-sm font-medium text-gray-900 transition-colors hover:bg-black/8 focus:outline-none focus-visible:outline-2 focus-visible:outline-gray-500 disabled:opacity-50 dark:text-gray-100 dark:hover:bg-white/8 dark:focus-visible:outline-gray-400"
              >
                <span>
                  {expiryDisabled
                    ? "Never expires"
                    : value.expiryCustom
                      ? "Custom"
                      : (activePreset?.label ?? "Never expires")}
                </span>
                <IconMdiChevronDown
                  className={`h-5 w-5 shrink-0 text-gray-500 transition-transform dark:text-gray-400 ${expirySheetOpen ? "rotate-180" : ""}`}
                />
              </button>
            }
          >
            {EXPIRY_PRESETS.map((preset) => (
              <ActionSheetItem
                key={preset.id}
                icon={
                  !value.expiryCustom && preset.id === activePreset?.id ? (
                    <IconMdiCheck className="h-5 w-5" />
                  ) : undefined
                }
                label={preset.label}
                onSelect={() =>
                  onChange({
                    ...value,
                    expiry: new Date(Date.now() + preset.ms),
                    expiryCustom: false,
                  })
                }
              />
            ))}
            <ActionSheetItem
              icon={
                value.expiryCustom ? (
                  <IconMdiCheck className="h-5 w-5" />
                ) : undefined
              }
              label="Custom"
              onSelect={() =>
                onChange({
                  ...value,
                  expiry: value.expiry ?? new Date(Date.now() + 24 * HOUR_MS),
                  expiryCustom: true,
                })
              }
            />
          </ActionSheet>
          {!expiryDisabled && exactExpiryText && (
            <span className="hidden text-xs text-gray-500 sm:inline dark:text-gray-400">
              {exactExpiryText}
            </span>
          )}
        </div>

        {!expiryDisabled && value.expiryCustom && (
          <div className="m3input-field m3input-label m3input-border size-md">
            <input
              type="datetime-local"
              placeholder=" "
              aria-label="Custom poll expiry"
              value={toLocalInputValue(
                value.expiry ?? new Date(now + 24 * HOUR_MS),
              )}
              min={toLocalInputValue(new Date(now + HOUR_MS))}
              max={toLocalInputValue(new Date(now + 7 * 24 * HOUR_MS))}
              onChange={(e) => {
                const expiry = new Date(e.target.value);
                if (!Number.isNaN(expiry.getTime())) {
                  onChange({ ...value, expiry });
                }
              }}
              disabled={disabled}
            />
            <label>Custom expiry</label>
          </div>
        )}

        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <IconMdiVoteOutline className="h-5 w-5 shrink-0" />
            Backend:
          </span>
          <ActionSheet
            open={backendSheetOpen}
            onOpenChange={setBackendSheetOpen}
            title={"Poll backend"}
            trigger={
              <button
                type="button"
                aria-label="Poll backend"
                aria-expanded={backendSheetOpen}
                disabled={disabled}
                className="-ml-2 flex items-center gap-1 rounded-full px-2 py-1 text-sm font-medium text-gray-900 transition-colors hover:bg-black/8 focus:outline-none focus-visible:outline-2 focus-visible:outline-gray-500 disabled:opacity-50 dark:text-gray-100 dark:hover:bg-white/8 dark:focus-visible:outline-gray-400"
              >
                <span>{currentBackend?.label}</span>
                <IconMdiChevronDown
                  className={`h-5 w-5 shrink-0 text-gray-500 transition-transform dark:text-gray-400 ${backendSheetOpen ? "rotate-180" : ""}`}
                />
              </button>
            }
          >
            {POLL_BACKENDS.map((backend) => (
              <ActionSheetItem
                key={backend.id}
                icon={
                  backend.id === value.backend ? (
                    <IconMdiCheck className="h-5 w-5" />
                  ) : undefined
                }
                label={backend.label}
                description={`${backend.visibility.charAt(0).toUpperCase() + backend.visibility.slice(1)} · ${backend.multiple ? "multi-choice" : "single-choice"}`}
                onSelect={() => handleBackendChange(backend.id)}
              />
            ))}
          </ActionSheet>
        </div>
      </div>
    </>
  );
}
