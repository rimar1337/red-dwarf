import * as ATPAPI from "@atproto/api";
import {
  AppBskyEmbedDefs,
  AppBskyEmbedExternal,
  AppBskyEmbedGallery,
  AppBskyEmbedImages,
  AppBskyEmbedRecord,
  AppBskyEmbedRecordWithMedia,
  AppBskyEmbedVideo,
  AppBskyFeedDefs,
  AppBskyFeedPost,
  AppBskyGraphDefs,
  AtUri,
  ModerationDecision,
} from "@atproto/api";
import { atom, useAtom, useSetAtom } from "jotai";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactPlayer from "react-player";

import { FeedItemRenderAturiLoader } from "~/routes/profile.$did";
import { parseGifAlt, parseGifUri } from "~/utils/gif";

import { ExternalLinkEmbed } from "./ExternalLinkEmbed";
import { GifEmbed } from "./GifEmbed";
import { LegacyRedDwarfPollEmbed } from "./LegacyRedDwarfPoll";
import { TokimekiPollEmbed } from "./TokimekiPoll";
import {
  UniversalPostRenderer,
  UniversalPostRendererATURILoader,
} from "./UniversalPostRenderer";

type Embed =
  | AppBskyEmbedRecord.View
  | AppBskyEmbedGallery.View
  | AppBskyEmbedImages.View
  | AppBskyEmbedVideo.View
  | AppBskyEmbedExternal.View
  | AppBskyEmbedRecordWithMedia.View
  | { $type: string; [k: string]: unknown };

export enum PostEmbedViewContext {
  Anchor = "anchor",
  Normal = "normal",
  Quote = "quote",
}

export type LightboxProps = {
  images: { src: string; alt?: string }[];
};

export const pendingLightboxAtom = atom<{ rkey: string; index: number } | null>(
  null,
);

export const lightboxAtom = atom<{
  images: LightboxProps["images"];
  index: number;
} | null>(null);

export function LightboxOverlay({
  images,
  index,
  onClose,
  onIndexChange,
}: {
  images: LightboxProps["images"];
  index: number;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    const disabled =
      "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";
    meta?.setAttribute("content", "width=device-width, initial-scale=1.0");
    return () => {
      const vv = window.visualViewport;
      if (vv && vv.scale > 1.01) {
        const onResize = () => {
          if (vv.scale <= 1.01) {
            meta?.setAttribute("content", disabled);
            vv.removeEventListener("resize", onResize);
          }
        };
        vv.addEventListener("resize", onResize);
        return;
      }
      meta?.setAttribute("content", disabled);
    };
  }, []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndexChange((index + 1) % images.length);
      if (e.key === "ArrowLeft")
        onIndexChange((index - 1 + images.length) % images.length);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [index, images.length, onClose, onIndexChange]);

  const image = images[index];
  const [showAlt, setShowAlt] = useState(false);

  return createPortal(
    <div
      className="disablescroll fixed inset-0 z-50 flex items-center justify-center bg-black/80 overscroll-none"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <img
        src={image?.src}
        alt={image?.alt}
        className="max-h-[90%] max-w-[90%] object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      <button
        type="button"
        aria-label="Close"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-gray-900 text-white"
      >
        <IconMdiClose className="h-5 w-5" />
      </button>
      {image?.alt ? (
        <>
          <button
            type="button"
            aria-label={showAlt ? "Hide alt text" : "Show alt text"}
            aria-pressed={showAlt}
            onClick={(e) => {
              e.stopPropagation();
              setShowAlt((v) => !v);
            }}
            className="absolute top-4 left-4 flex h-8 w-8 items-center justify-center rounded-full bg-gray-900 text-white"
          >
            <IconMdiInformationOutline className="h-5 w-5" />
          </button>
          {showAlt ? (
            <div
              className="absolute bottom-16 left-1/2 max-w-[85%] -translate-x-1/2 rounded-lg bg-black/70 px-4 py-2 text-center text-sm text-white sm:max-w-[600px]"
              onClick={(e) => e.stopPropagation()}
            >
              {image.alt}
            </div>
          ) : null}
        </>
      ) : null}
      {images.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous image"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange((index - 1 + images.length) % images.length);
            }}
            className="absolute left-4 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-gray-900 text-white"
          >
            <IconMdiChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Next image"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange((index + 1) % images.length);
            }}
            className="absolute right-4 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-gray-900 text-white"
          >
            <IconMdiChevronRight className="h-6 w-6" />
          </button>
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
            {index + 1}/{images.length}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}

const stopgap = {
  display: "flex",
  justifyContent: "center",
  padding: "32px 12px",
  borderRadius: 12,
  border: "1px solid rgba(161, 170, 174, 0.38)",
};

export function PostEmbeds({
  embed,
  moderation,
  onOpen,
  // defer allowNestedQuotes,
  viewContext,
  salt,
  navigate,
  postid,
  nopics,
  constellationLinks,
  redactedLoading,
  inert,
}: {
  embed?: Embed;
  moderation?: ModerationDecision;
  onOpen?: () => void;
  // defer allowNestedQuotes?: boolean;
  viewContext?: PostEmbedViewContext;
  salt: string;
  navigate: (_: any) => void;
  postid?: { did: string; rkey: string };
  nopics?: boolean;
  lightboxCallback?: (d: LightboxProps) => void;
  constellationLinks?: any;
  redactedLoading?: boolean;
  referral?: string[];
  // inert embeds (composer quote preview): no navigation/lightbox, gallery still scrolls
  inert?: boolean;
}) {
  const setLightbox = useSetAtom(lightboxAtom);

  function openLightbox(images: LightboxProps["images"], index: number) {
    setLightbox({ images, index });
  }

  const embedLightboxImages: LightboxProps["images"] | null =
    AppBskyEmbedImages.isView(embed)
      ? embed.images.map((img) => ({ src: img.fullsize, alt: img.alt }))
      : AppBskyEmbedGallery.isView(embed)
        ? embed.items
            .filter(AppBskyEmbedGallery.isViewImage)
            .map((img) => ({ src: img.fullsize, alt: img.alt }))
        : null;
  const [pendingLightbox, setPendingLightbox] = useAtom(pendingLightboxAtom);
  useEffect(() => {
    if (
      inert ||
      !pendingLightbox ||
      !embedLightboxImages ||
      postid?.rkey !== pendingLightbox.rkey
    )
      return;
    setLightbox({
      images: embedLightboxImages,
      index: Math.min(pendingLightbox.index, embedLightboxImages.length - 1),
    });
    setPendingLightbox(null);
  }, [
    pendingLightbox,
    embedLightboxImages,
    postid?.rkey,
    inert,
    setLightbox,
    setPendingLightbox,
  ]);

  if (
    AppBskyEmbedRecordWithMedia.isView(embed) &&
    AppBskyEmbedRecord.isViewRecord(embed.record.record) &&
    AppBskyFeedPost.isRecord(embed.record.record.value)
  ) {
    const post: AppBskyFeedDefs.PostView = {
      $type: "app.bsky.feed.defs#postView",
      uri: embed.record.record.uri,
      cid: embed.record.record.cid,
      author: embed.record.record.author,
      record: embed.record.record.value as { [key: string]: unknown },
      embed: embed.record.record.embeds
        ? embed.record.record.embeds?.[0]
        : undefined,
      replyCount: embed.record.record.replyCount,
      repostCount: embed.record.record.repostCount,
      likeCount: embed.record.record.likeCount,
      quoteCount: embed.record.record.quoteCount,
      indexedAt: embed.record.record.indexedAt,
      labels: embed.record.record.labels,
    };

    return (
      <div>
        <PostEmbeds
          embed={embed.media}
          moderation={moderation}
          onOpen={onOpen}
          viewContext={viewContext}
          salt={salt}
          navigate={navigate}
          postid={postid}
          nopics={nopics}
          constellationLinks={constellationLinks}
          redactedLoading={redactedLoading}
          inert={inert}
        />
        <div style={{ height: 12 }} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderRadius: 12,
            overflow: "hidden",
          }}
          className="shadow border border-gray-200 dark:border-gray-800 was7"
        >
          <UniversalPostRenderer
            post={post}
            isQuote
            salt={salt}
            onPostClick={(e) => {
              e.stopPropagation();
              const parsed = new AtUri(post.uri);
              if (parsed) {
                navigate({
                  to: "/profile/$did/post/$rkey",
                  params: { did: parsed.host, rkey: parsed.rkey },
                  resetScroll: false,
                });
              }
            }}
            depth={1}
          />
        </div>
      </div>
    );
  }

  if (AppBskyEmbedRecord.isView(embed)) {
    const reallybaduri = (embed?.record as any)?.uri as string | undefined;
    const reallybadaturi = reallybaduri ? new AtUri(reallybaduri) : undefined;

    if (AppBskyFeedDefs.isGeneratorView(embed.record)) {
      return (
        <div
          style={stopgap}
          className={redactedLoading ? " blur animate-pulse" : undefined}
        >
          feedgen placeholder
        </div>
      );
    } else if (
      !!reallybaduri &&
      !!reallybadaturi &&
      reallybadaturi.collection === "app.bsky.feed.generator"
    ) {
      return (
        <div
          className={
            `rounded-xl border` +
            (redactedLoading ? " blur animate-pulse" : undefined)
          }
        >
          <FeedItemRenderAturiLoader aturi={reallybaduri} disableBottomBorder />
        </div>
      );
    }

    if (AppBskyGraphDefs.isListView(embed.record)) {
      return (
        <div
          style={stopgap}
          className={redactedLoading ? " blur animate-pulse" : undefined}
        >
          list placeholder
        </div>
      );
    } else if (
      !!reallybaduri &&
      !!reallybadaturi &&
      reallybadaturi.collection === "app.bsky.graph.list"
    ) {
      return (
        <div
          className={
            "rounded-xl border" +
            (redactedLoading ? " blur animate-pulse" : undefined)
          }
        >
          <FeedItemRenderAturiLoader
            aturi={reallybaduri}
            disableBottomBorder
            listmode
            disablePropagation
          />
        </div>
      );
    }

    if (AppBskyGraphDefs.isStarterPackViewBasic(embed.record)) {
      return (
        <div
          style={stopgap}
          className={redactedLoading ? " blur animate-pulse" : undefined}
        >
          starter pack card placeholder
        </div>
      );
    } else if (
      !!reallybaduri &&
      !!reallybadaturi &&
      reallybadaturi.collection === "app.bsky.graph.starterpack"
    ) {
      return (
        <div
          className={
            "rounded-xl border" +
            (redactedLoading ? " blur animate-pulse" : undefined)
          }
        >
          <FeedItemRenderAturiLoader
            aturi={reallybaduri}
            disableBottomBorder
            listmode
            disablePropagation
          />
        </div>
      );
    }

    if (
      AppBskyEmbedRecord.isViewRecord(embed.record) &&
      AppBskyFeedPost.isRecord(embed.record.value)
    ) {
      const post: AppBskyFeedDefs.PostView = {
        $type: "app.bsky.feed.defs#postView",
        uri: embed.record.uri,
        cid: embed.record.cid,
        author: embed.record.author,
        record: embed.record.value as { [key: string]: unknown },
        embed: embed.record.embeds ? embed.record.embeds?.[0] : undefined,
        replyCount: embed.record.replyCount,
        repostCount: embed.record.repostCount,
        likeCount: embed.record.likeCount,
        quoteCount: embed.record.quoteCount,
        indexedAt: embed.record.indexedAt,
        labels: embed.record.labels,
      };

      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderRadius: 12,
            overflow: "hidden",
          }}
          className={
            "shadow border border-gray-200 dark:border-gray-800 was7" +
            (redactedLoading ? " blur animate-pulse" : undefined)
          }
        >
          <UniversalPostRenderer
            post={post}
            isQuote
            salt={salt}
            onPostClick={(e) => {
              e.stopPropagation();
              const parsed = new AtUri(post.uri);
              if (parsed) {
                navigate({
                  to: "/profile/$did/post/$rkey",
                  params: { did: parsed.host, rkey: parsed.rkey },
                  resetScroll: false,
                });
              }
            }}
            depth={0}
          />
        </div>
      );
    }
    if (AppBskyEmbedRecord.isViewNotFound(embed.record)) {
      return (
        <UniversalPostRendererATURILoader atUri={embed.record.uri} isQuote />
      );
    } else {
      console.log("what the hell is a ", embed);
      return <>sorry</>;
    }
  }

  if (AppBskyEmbedGallery.isView(embed)) {
    const { items } = embed;

    // tied to an assumption that images will be the only gallery item type
    const { lightboxImages, images } = items.reduce(
      (acc, item) => {
        if (!AppBskyEmbedGallery.isViewImage(item)) return acc;

        acc.lightboxImages.push({
          src: item.fullsize,
          alt: item.alt,
        });

        acc.images.push(item);

        return acc;
      },
      {
        lightboxImages: [] as { src: string; alt: string }[],
        images: [] as ATPAPI.$Typed<AppBskyEmbedGallery.ViewImage>[],
      },
    );

    if (nopics) return;

    const offset = viewContext === PostEmbedViewContext.Quote ? 12 : 16;
    const gutter = viewContext === PostEmbedViewContext.Normal ? 42 + 12 : 0;
    //const height = viewContext === PostEmbedViewContext.Quote ? 220 : 300
    //const heightMobile = viewContext === PostEmbedViewContext.Quote ? 190 : 260

    if (images.length > 0) {
      return (
        <div className=" flex w-full">
          <div
            style={{
              display: "flex",
              gap: 6,
              marginTop: 0,
              //width: "100%",
              // 300 normally, 220 in quotes
              // mobile: 260 normally, 190 in quotes.
              // height: viewContext === PostEmbedViewContext.Quote ? 220 : 300,
              // 16 normally, 12 quotes, +42 with gutter
              marginLeft: -16 - gutter,
              marginRight: -offset,
              paddingLeft: 16 + gutter,
              paddingRight: offset,
              // borderRadius: 12,
              //overflow: "hidden",
            }}
            className={`overflow-x-auto overflow-y-hidden scrollbar-none  ${viewContext === PostEmbedViewContext.Quote ? "h-47.5 sm:h-55" : "h-65 sm:h-75"} ${inert ? "pointer-events-auto" : ""}`}
          >
            <div className="tailwind-cache-stimulator hidden opacity-0 absolute h-65 sm:h-75" />
            <div className="tailwind-cache-stimulator hidden opacity-0 absolute h-47.5 sm:h-55" />
            {images.map((img, i) => (
              <div
                key={i}
                style={{
                  position: "relative",
                  //width: "100%",
                  height: "100%",
                  aspectRatio: img.aspectRatio
                    ? (() => {
                        const { width, height } = img.aspectRatio;
                        const ratio = width / height;
                        return ratio < 0.5 ? "1 / 2" : `${width} / ${height}`;
                      })()
                    : "1 / 1",
                  borderRadius: 12,
                  overflow: "hidden",
                }}
                className="shrink-0 border border-gray-200 dark:border-gray-800 was7 bg-gray-200 dark:bg-gray-900"
              >
                {redactedLoading ? (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                    }}
                    className="bg-gray-300 dark:bg-gray-600 blur animate-pulse "
                  />
                ) : (
                  <>
                    <div className=" top-1 right-1 bg-gray-800/60 rounded-lg absolute z-10 py-0.5 px-1 text-center items-center flex">
                      <span className=" text-gray-100 text-[8px] text-center">
                        {i + 1}/{images.length}
                      </span>
                    </div>
                    <img
                      src={img.fullsize}
                      alt={img.alt}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (inert) return;
                        openLightbox(lightboxImages, i);
                      }}
                    />
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    console.log("what the hell is a ", embed);
    return <>Unknown Gallery Type</>;
  }

  if (AppBskyEmbedImages.isView(embed)) {
    const { images } = embed;

    const lightboxImages = images.map((img) => ({
      src: img.fullsize,
      alt: img.alt,
    }));

    if (nopics) return;

    if (images.length > 0) {
      if (images.length === 1) {
        const image = images[0];
        return (
          <div style={{ marginTop: 0 }}>
            <div
              style={{
                position: "relative",
                width: "100%",
                aspectRatio: image.aspectRatio
                  ? (() => {
                      const { width, height } = image.aspectRatio;
                      const ratio = width / height;
                      return ratio < 0.5 ? "1 / 2" : `${width} / ${height}`;
                    })()
                  : "1 / 1",
                borderRadius: 12,
                overflow: "hidden",
              }}
              className="border border-gray-200 dark:border-gray-800 was7 bg-gray-200 dark:bg-gray-900"
            >
              {redactedLoading ? (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                  }}
                  className="bg-gray-300 dark:bg-gray-600 blur animate-pulse "
                />
              ) : (
                <img
                  src={image.fullsize}
                  alt={image.alt}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    openLightbox(lightboxImages, 0);
                  }}
                />
              )}
            </div>
          </div>
        );
      }

      if (images.length === 2) {
        return (
          <div
            style={{
              display: "flex",
              gap: 4,
              marginTop: 0,
              width: "100%",
              borderRadius: 12,
              overflow: "hidden",
            }}
            className="border border-gray-200 dark:border-gray-800 was7"
          >
            {images.map((img, i) => (
              <div
                key={i}
                style={{ flex: 1, aspectRatio: "1 / 1", position: "relative" }}
              >
                {redactedLoading ? (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius: i === 0 ? "12px 0 0 12px" : "0 12px 12px 0",
                    }}
                    className="bg-gray-300 dark:bg-gray-600 blur animate-pulse "
                  />
                ) : (
                  <img
                    src={img.fullsize}
                    alt={img.alt}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius: i === 0 ? "12px 0 0 12px" : "0 12px 12px 0",
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openLightbox(lightboxImages, i);
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        );
      }

      if (images.length === 3) {
        return (
          <div
            style={{
              display: "flex",
              gap: 4,
              marginTop: 0,
              width: "100%",
              borderRadius: 12,
              overflow: "hidden",
            }}
            className="border border-gray-200 dark:border-gray-800 was7"
          >
            <div
              style={{ flex: 1, aspectRatio: "1 / 1", position: "relative" }}
            >
              {redactedLoading ? (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    borderRadius: "12px 0 0 12px",
                  }}
                  className="bg-gray-300 dark:bg-gray-600 blur animate-pulse "
                />
              ) : (
                <img
                  src={images[0].fullsize}
                  alt={images[0].alt}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    borderRadius: "12px 0 0 12px",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    openLightbox(lightboxImages, 0);
                  }}
                />
              )}
            </div>
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              {[1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    aspectRatio: "2 / 1",
                    position: "relative",
                  }}
                >
                  {redactedLoading ? (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        borderRadius: i === 1 ? "0 12px 0 0" : "0 0 12px 0",
                      }}
                      className="bg-gray-300 dark:bg-gray-600 blur animate-pulse "
                    />
                  ) : (
                    <img
                      src={images[i].fullsize}
                      alt={images[i].alt}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        borderRadius: i === 1 ? "0 12px 0 0" : "0 0 12px 0",
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        openLightbox(lightboxImages, i);
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      }

      if (images.length === 4) {
        return (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gridTemplateRows: "1fr 1fr",
              gap: 4,
              marginTop: 0,
              width: "100%",
              borderRadius: 12,
              overflow: "hidden",
            }}
            className="border border-gray-200 dark:border-gray-800 was7"
          >
            {images.map((img, i) => (
              <div
                key={i}
                style={{
                  width: "100%",
                  height: "100%",
                  aspectRatio: "3 / 2",
                  position: "relative",
                }}
              >
                {redactedLoading ? (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius:
                        i === 0
                          ? "12px 0 0 0"
                          : i === 1
                            ? "0 12px 0 0"
                            : i === 2
                              ? "0 0 0 12px"
                              : "0 0 12px 0",
                    }}
                    className="bg-gray-300 dark:bg-gray-600 blur animate-pulse "
                  />
                ) : (
                  <img
                    src={img.fullsize}
                    alt={img.alt}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius:
                        i === 0
                          ? "12px 0 0 0"
                          : i === 1
                            ? "0 12px 0 0"
                            : i === 2
                              ? "0 0 0 12px"
                              : "0 0 12px 0",
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openLightbox(lightboxImages, i);
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        );
      }

      return <div style={stopgap}>image count more than one placeholder</div>;
    }
  }

  if (AppBskyEmbedExternal.isView(embed)) {
    // v1 poll heuristic, so link cards skip LegacyRedDwarfPollEmbed's constellation queries
    let hostname = "";
    try {
      hostname = new URL(embed.external.uri).hostname;
    } catch {
      // not a url, whatever
    }

    const linkNormal = (
      <ExternalLinkEmbed
        link={embed.external}
        onOpen={onOpen}
        style={{ marginTop: 0 }}
        redactedLoading={redactedLoading}
      />
    );

    // tenor/klipy picker gifs are external embeds with a known media host
    const gif = parseGifUri(embed.external.uri);
    if (gif) {
      return (
        <GifEmbed
          media={gif}
          thumb={embed.external.thumb}
          alt={parseGifAlt(embed.external.description).alt}
          redactedLoading={redactedLoading}
        />
      );
    }

    const tokimekiRef = embed.external.associatedRefs?.find((ref) => {
      try {
        return new AtUri(ref.uri).collection === "tech.tokimeki.poll.poll";
      } catch {
        return false;
      }
    });
    let tokimekiPollUri = tokimekiRef?.uri;
    if (!tokimekiPollUri && hostname === "poll.tokimeki.tech") {
      const match = new URL(embed.external.uri).pathname.match(
        /^\/p\/([^/]+)\/([^/]+)$/,
      );
      if (match) {
        tokimekiPollUri = `at://${decodeURIComponent(match[1])}/tech.tokimeki.poll.poll/${decodeURIComponent(match[2])}`;
      }
    }

    // same-host link loops back to this post: say so instead of silently looping
    const selfLink = hostname !== "" && hostname === window.location.hostname;
    const failedButtonClass =
      "inline-flex h-10 items-center rounded-full bg-gray-200 px-4 py-2 text-[14px] text-gray-700 transition-colors hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600";
    const legacyFailedFallback = selfLink ? (
      <>
        {linkNormal}
        <div className="mt-2 flex flex-col items-start gap-2">
          <div className="text-sm text-gray-500 dark:text-gray-400">
            Couldn&apos;t load this poll on our end — it may be invalid or
            deleted. This link points back to this site.
          </div>
          {postid && (
            <a
              href={`https://pdsls.dev/at://${postid.did}/app.reddwarf.embed.poll/${postid.rkey}#backlinks`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
              }}
              className={failedButtonClass}
            >
              View record on PDSLS
            </a>
          )}
        </div>
      </>
    ) : undefined;
    let tokimekiCanonicalUrl: string | undefined;
    if (selfLink && tokimekiPollUri) {
      try {
        const parsed = new AtUri(tokimekiPollUri);
        tokimekiCanonicalUrl = `https://poll.tokimeki.tech/p/${parsed.host}/${parsed.rkey}`;
      } catch {
        tokimekiCanonicalUrl = undefined;
      }
    }
    const tokimekiFailedFallback = tokimekiCanonicalUrl ? (
      <>
        {linkNormal}
        <div className="mt-2 flex flex-col items-start gap-2">
          <div className="text-sm text-gray-500 dark:text-gray-400">
            Couldn&apos;t load this poll on our end — it may be invalid or
            deleted.
          </div>
          <a
            href={tokimekiCanonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              e.stopPropagation();
            }}
            className={failedButtonClass}
          >
            View poll on Tokimeki
          </a>
        </div>
      </>
    ) : undefined;

    if (tokimekiPollUri) {
      return (
        <div className={redactedLoading ? " blur animate-pulse " : undefined}>
          <TokimekiPollEmbed
            pollUri={tokimekiPollUri}
            fallback={linkNormal}
            failedFallback={tokimekiFailedFallback}
            redactedLoading={redactedLoading}
          />
        </div>
      );
    }
    const maybeReddwarfPoll =
      (hostname === "reddwarf.app" || hostname.endsWith(".reddwarf.app")) &&
      /poll/i.test(embed.external.title ?? "");

    if (maybeReddwarfPoll && postid) {
      // warning: i gave up and warpped it in a div lmao
      return (
        <div className={redactedLoading ? " blur animate-pulse " : undefined}>
          <LegacyRedDwarfPollEmbed
            did={postid.did}
            rkey={postid.rkey}
            fallback={linkNormal}
            failedFallback={legacyFailedFallback}
            redactedLoading={redactedLoading}
          />
        </div>
      );
    }

    return linkNormal;
  }

  if (AppBskyEmbedVideo.isView(embed)) {
    if (nopics) return;
    const playlist = embed.playlist;
    return (
      <SmartHLSPlayer
        url={playlist}
        thumbnail={embed.thumbnail}
        aspect={embed.aspectRatio}
        redactedLoading={redactedLoading}
      />
    );
  }

  return <div />;
}

export const SmartHLSPlayer = ({
  url,
  thumbnail,
  aspect,
  redactedLoading,
}: {
  url: string;
  thumbnail?: string;
  aspect?: AppBskyEmbedDefs.AspectRatio;
  redactedLoading?: boolean;
}) => {
  const [playing, setPlaying] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting && playing) {
          setPlaying(false);
        }
      },
      {
        root: null,
        threshold: 0.25,
      },
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      if (containerRef.current) {
        observer.unobserve(containerRef.current);
      }
    };
  }, [playing]);

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 640,
        cursor: "pointer",
      }}
    >
      {!playing && (
        <>
          {redactedLoading ? (
            <div
              style={{
                width: "100%",
                display: "block",
                aspectRatio: aspect ? aspect?.width / aspect?.height : 16 / 9,
                borderRadius: 12,
              }}
              className="border border-gray-200 dark:border-gray-800 was7 bg-gray-300 dark:bg-gray-600 blur animate-pulse "
            />
          ) : (
            <img
              src={thumbnail}
              alt="Video thumbnail"
              style={{
                width: "100%",
                display: "block",
                aspectRatio: aspect ? aspect?.width / aspect?.height : 16 / 9,
                borderRadius: 12,
              }}
              className="border border-gray-200 dark:border-gray-800 was7"
              onClick={async (e) => {
                e.stopPropagation();
                if (redactedLoading) return;
                setPlaying(true);
              }}
            />
          )}
          <div
            onClick={async (e) => {
              e.stopPropagation();
              if (redactedLoading) return;
              setPlaying(true);
            }}
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              color: "white",
              pointerEvents: "none",
              userSelect: "none",
            }}
            //className="text-shadow-md"
          >
            <IconMdiPlayCircle className="h-14 w-14 drop-shadow-xl drop-shadow-gray-950/10 text-gray-50" />
          </div>
        </>
      )}
      {playing && (
        <div
          style={{
            position: "relative",
            width: "100%",
            borderRadius: 12,
            overflow: "hidden",
            paddingTop: `${
              100 / (aspect ? aspect.width / aspect.height : 16 / 9)
            }%`,
          }}
          className="border border-gray-200 dark:border-gray-800 was7"
        >
          <ReactPlayer
            src={url}
            playing={true}
            controls={true}
            width="100%"
            height="100%"
            style={{ position: "absolute", top: 0, left: 0 }}
          />
        </div>
      )}
    </div>
  );
};
