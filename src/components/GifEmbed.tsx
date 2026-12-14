import * as React from "react";

import { type GifMedia } from "~/utils/gif";

export function GifEmbed({
  media,
  thumb,
  alt,
  redactedLoading,
}: {
  media: GifMedia;
  thumb?: string;
  alt?: string;
  redactedLoading?: boolean;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [reducedMotion] = React.useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  const [playing, setPlaying] = React.useState(!reducedMotion);

  // safari pauses backgrounded video and leaves it frozen when the tab returns
  React.useEffect(() => {
    const resume = () => {
      if (document.visibilityState !== "visible" || reducedMotion) return;
      const video = videoRef.current;
      if (video?.paused) void video.play().catch(() => setPlaying(false));
    };
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [reducedMotion]);

  // autoplay can be refused; fall back to the play overlay instead of a
  // poster that silently never moves
  React.useEffect(() => {
    if (reducedMotion) return;
    void videoRef.current?.play().catch(() => setPlaying(false));
  }, [reducedMotion]);

  const toggle = (event: React.MouseEvent) => {
    event.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  };

  const aspectRatio = Math.max(media.width / media.height, 1 / 2);

  return (
    <div
      style={{ aspectRatio: String(aspectRatio), borderRadius: 12 }}
      className="relative w-full overflow-hidden border border-gray-200 bg-gray-200 dark:border-gray-800 dark:bg-gray-900"
    >
      {redactedLoading ? (
        <div className="absolute inset-0 animate-pulse bg-gray-300 blur dark:bg-gray-600" />
      ) : (
        <>
          <video
            ref={videoRef}
            poster={thumb}
            autoPlay={!reducedMotion}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onClick={toggle}
            muted
            loop
            playsInline
            preload={reducedMotion ? "metadata" : "auto"}
            aria-label={alt || "Animated GIF"}
            className="absolute inset-0 h-full w-full object-contain"
          >
            {media.sources.length > 0 ? (
              media.sources.map((source) => (
                <source key={source.src} src={source.src} type={source.type} />
              ))
            ) : (
              <source src={media.playerUri} />
            )}
          </video>
          {!playing && (
            <button
              type="button"
              aria-label="Play GIF"
              onClick={toggle}
              className="absolute inset-0 flex items-center justify-center bg-black/30"
            >
              <IconMdiPlay className="h-10 w-10 text-white" />
            </button>
          )}
        </>
      )}
    </div>
  );
}
