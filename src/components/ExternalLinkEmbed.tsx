import { type AppBskyEmbedExternal } from "@atproto/api";
import * as React from "react";

import { getDomain } from "./UtilityFunctions";

export function ExternalLinkEmbed({
  link,
  onOpen,
  style,
  redactedLoading,
  referral,
}: {
  link: AppBskyEmbedExternal.ViewExternal;
  onOpen?: () => void;
  style?: React.CSSProperties;
  redactedLoading?: boolean;
  referral?: string[];
}) {
  //const fromappview = referral?.includes("appview")
  //const []
  const { uri, title, description, thumb } = link;
  const thumbAspectRatio = 1.91;

  const titleStyle = {
    fontSize: 16,
    fontWeight: 700,
    marginBottom: 4,
    wordBreak: "break-word",
    textAlign: "left",
    maxHeight: "4em",
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    WebkitLineClamp: 2,
  };

  const descriptionStyle = {
    fontSize: 14,
    marginBottom: 8,
    wordBreak: "break-word",
    textAlign: "left",
    maxHeight: "5em",
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    WebkitLineClamp: 3,
  };

  const linkStyle = {
    textDecoration: "none",
    wordBreak: "break-all",
    textAlign: "left",
  };

  const containerStyle = {
    display: "flex",
    flexDirection: "column",
    borderRadius: 12,
    maxWidth: "100%",
    overflow: "hidden",
    ...style,
  };

  return (
    <a
      href={redactedLoading ? undefined : uri}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.stopPropagation();
        if (onOpen) onOpen();
      }}
      style={linkStyle as React.CSSProperties}
      className="text-gray-500 dark:text-gray-400"
    >
      <div
        style={containerStyle as React.CSSProperties}
        className="border border-gray-200 dark:border-gray-800 was7"
      >
        {thumb && (
          <div
            style={{
              position: "relative",
              width: "100%",
              aspectRatio: thumbAspectRatio,
              overflow: "hidden",
              borderTopLeftRadius: 12,
              borderTopRightRadius: 12,
              marginBottom: 8,
            }}
            className="border-b border-gray-200 dark:border-gray-800 was7"
          >
            {redactedLoading ? (
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
                className="bg-gray-300 dark:bg-gray-600 blur animate-pulse "
              />
            ) : (
              <img
                src={thumb}
                alt={description}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            )}
          </div>
        )}
        <div
          style={{
            paddingBottom: 12,
            paddingLeft: 12,
            paddingRight: 12,
            paddingTop: thumb ? 0 : 12,
          }}
        >
          <div
            style={titleStyle as React.CSSProperties}
            className={
              "text-gray-900 dark:text-gray-100 " +
              (redactedLoading ? " blur animate-pulse " : undefined)
            }
          >
            {title}
          </div>
          <div
            style={descriptionStyle as React.CSSProperties}
            className={
              "text-gray-500 dark:text-gray-400 " +
              (redactedLoading ? " blur animate-pulse " : undefined)
            }
          >
            {description}
          </div>
          <div
            style={{
              height: 1,
              marginBottom: 8,
            }}
            className="bg-gray-200 dark:bg-gray-700"
          />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <div className={redactedLoading ? "blur animate-pulse" : undefined}>
              <IconMdiGlobe />
            </div>
            <span
              style={{
                fontSize: 12,
              }}
              className={
                "text-gray-500 dark:text-gray-400 " +
                (redactedLoading ? " blur animate-pulse " : undefined)
              }
            >
              {getDomain(uri)}
            </span>
          </div>
        </div>
      </div>
    </a>
  );
}
