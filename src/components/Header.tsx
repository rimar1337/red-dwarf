import { Link } from "@tanstack/react-router";
import { useAtom } from "jotai";

import { isAtTopAtom } from "~/utils/atoms";

export function Header({
  backButtonCallback,
  title,
  subtitle,
  bottomBorderDisabled,
}: {
  backButtonCallback?: () => void;
  title?: string;
  subtitle?: string;
  bottomBorderDisabled?: boolean;
}) {
  // const router = useRouter();
  const [isAtTop] = useAtom(isAtTopAtom);
  //const what = router.history.
  return (
    <div
      className={`flex items-center gap-3 px-3 h-[52px] sticky top-0 bg-[var(--header-bg-light)] dark:bg-[var(--header-bg-dark)] z-10 border-0 ${subtitle ? "py-1" : "py-3"} ${!bottomBorderDisabled && "sm:border-b"} ${!isAtTop && !bottomBorderDisabled && "shadow-sm"} sm:shadow-none sm:dark:bg-[var(--column-bg-dark)] sm:bg-white border-gray-200 dark:border-gray-700`}
    >
      {backButtonCallback ? (
        <Link
          to=".."
          //className="px-3 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-900 font-bold text-lg"
          className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-900 font-bold text-lg"
          onClick={(e) => {
            e.preventDefault();
            backButtonCallback();
          }}
          aria-label="Go back"
        >
          <IconMaterialSymbolsArrowBack className="w-6 h-6" />
        </Link>
      ) : (
        <div className="w-[0px]" />
      )}
      <div className="min-w-0 flex-1">
        <span className="block truncate text-[21px] sm:text-[19px] sm:font-semibold font-roboto">
          {title}
        </span>
        {subtitle ? (
          <span className="block truncate text-xs leading-tight text-gray-500 dark:text-gray-400">
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}
