export function TripleToggle<T extends string>({
  value,
  onChange,
  options,
  labels,
}: {
  value: T;
  options: readonly T[];
  labels?: Partial<Record<T, string>>;
  onChange?: (newValue: T) => void;
}) {
  return (
    <div className="flex rounded-full bg-gray-200 dark:bg-gray-800 p-1 text-sm">
      {options.map((opt) => {
        const isActive = opt === value;
        return (
          <button
            key={opt}
            onClick={() => onChange?.(opt)}
            className={`flex-1 px-3 py-1.5 rounded-full transition-colors ${
              isActive
                ? "bg-gray-400 dark:bg-gray-600 text-white"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-700"
            }`}
          >
            {" "}
            {labels?.[opt] ?? opt.charAt(0).toUpperCase() + opt.slice(1)}
          </button>
        );
      })}
    </div>
  );
}
