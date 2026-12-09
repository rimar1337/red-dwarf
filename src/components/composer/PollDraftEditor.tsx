import type { PollDraft } from "./embeds";

const OPTIONS = [
  { key: "a", label: "Option 1 (Required)" },
  { key: "b", label: "Option 2 (Required)" },
  { key: "c", label: "Option 3 (Optional)" },
  { key: "d", label: "Option 4 (Optional)" },
] as const;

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
  return (
    <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-100 p-4 dark:border-gray-800 dark:bg-gray-900/50">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
          Poll
        </span>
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

      {OPTIONS.map(({ key, label }) => (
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
    </div>
  );
}
