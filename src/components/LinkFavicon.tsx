import { useState } from "react";

import { faviconSources } from "~/utils/favicon";
import IconMdiGlobe from "~icons/mdi/globe.jsx";

export function LinkFavicon({ url }: { url: string }) {
  const sources = faviconSources(url);
  const [index, setIndex] = useState(0);
  const src = sources[index];

  if (!src) {
    return (
      <IconMdiGlobe className="h-4 w-4 shrink-0 text-gray-500 dark:text-gray-400" />
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className="h-4 w-4 shrink-0 rounded-[2px] object-contain"
      onError={() => setIndex((current) => current + 1)}
    />
  );
}
