import {
  type $Typed,
  AppBskyActorDefs,
  AppBskyActorProfile,
  AppBskyEmbedExternal,
  AppBskyEmbedGallery,
  AppBskyEmbedImages,
  AppBskyEmbedRecord,
  AppBskyEmbedRecordWithMedia,
  AppBskyEmbedVideo,
  AppBskyFeedGenerator,
  AppBskyFeedPost,
  AtUri,
  BlobRef,
} from "@atproto/api";
import { useAtom } from "jotai";
import { useMemo } from "react";

import { imgCDNAtom, videoCDNAtom } from "./atoms";
import { useQueryIdentity, useQueryPost, useQueryProfile } from "./useQuery";

type QueryResultData<T extends (...args: any) => any> =
  ReturnType<T> extends { data: infer D } | undefined ? D : never;

function asTyped<T extends { $type: string }>(obj: T): $Typed<T> {
  return obj as $Typed<T>;
}

// todo: use jsonToLex in favor of accessing of $link directly (type mismatch between actual raw json and library types)
export function getHackyCIDFromRef(item?: BlobRef["ref"]): string | undefined {
  const maybeCID = (item as { $link?: string })?.["$link"];
  return maybeCID;
}

export function getAvatarUrl(
  imgcdn: string,
  p?: AppBskyActorProfile.Main | AppBskyFeedGenerator.Main,
  resolvedDid?: string,
) {
  const link = getHackyCIDFromRef(p?.avatar?.ref);
  if (!link || !resolvedDid) return null;
  return `https://${imgcdn}/img/avatar/plain/${resolvedDid}/${link}@jpeg`;
}
export function getBannerUrl(
  imgcdn: string,
  p?: AppBskyActorProfile.Main,
  resolvedDid?: string,
) {
  const link = getHackyCIDFromRef(p?.banner?.ref);
  if (!link || !resolvedDid) return null;
  return `https://${imgcdn}/img/banner/plain/${resolvedDid}/${link}@jpeg`;
}

export function hydrateEmbedImages(
  embed: AppBskyEmbedImages.Main,
  did: string,
  cdn: string,
): $Typed<AppBskyEmbedImages.View> {
  return asTyped({
    $type: "app.bsky.embed.images#view" as const,
    images: embed.images
      .map((img) => {
        const link = getHackyCIDFromRef(img.image.ref);
        if (!link) return null;
        return {
          thumb: `https://${cdn}/img/feed_thumbnail/plain/${did}/${link}@jpeg`,
          fullsize: `https://${cdn}/img/feed_fullsize/plain/${did}/${link}@jpeg`,
          alt: img.alt || "",
          aspectRatio: img.aspectRatio,
        };
      })
      .filter(Boolean) as AppBskyEmbedImages.ViewImage[],
  });
}

export function hydrateEmbedGallery(
  embed: AppBskyEmbedGallery.Main,
  did: string,
  cdn: string,
): $Typed<AppBskyEmbedGallery.View> {
  return asTyped({
    $type: "app.bsky.embed.gallery#view" as const,
    items: embed.items
      .filter(AppBskyEmbedGallery.isImage)
      .map((item) => {
        const link = getHackyCIDFromRef(item.image.ref);
        if (!link) return null;
        return {
          $type: "app.bsky.embed.gallery#viewImage" as const,
          thumbnail: `https://${cdn}/img/feed_thumbnail/plain/${did}/${link}@jpeg`,
          fullsize: `https://${cdn}/img/feed_fullsize/plain/${did}/${link}@jpeg`,
          alt: item.alt || "",
          aspectRatio: item.aspectRatio,
        };
      })
      .filter(Boolean) as $Typed<AppBskyEmbedGallery.ViewImage>[],
  });
}

export function hydrateEmbedExternal(
  embed: AppBskyEmbedExternal.Main,
  did: string,
  cdn: string,
): $Typed<AppBskyEmbedExternal.View> {
  const maybeCID = getHackyCIDFromRef(embed.external.thumb?.ref);
  return asTyped({
    $type: "app.bsky.embed.external#view" as const,
    external: {
      uri: embed.external.uri,
      title: embed.external.title,
      description: embed.external.description,
      thumb: maybeCID
        ? `https://${cdn}/img/feed_thumbnail/plain/${did}/${maybeCID}@jpeg`
        : undefined,
      associatedRefs: embed.external.associatedRefs,
    },
  });
}

export function hydrateEmbedVideo(
  embed: AppBskyEmbedVideo.Main,
  did: string,
  videocdn: string,
): $Typed<AppBskyEmbedVideo.View> {
  const videoLink = getHackyCIDFromRef(embed.video.ref)!;
  return asTyped({
    $type: "app.bsky.embed.video#view" as const,
    playlist: `https://${videocdn}/watch/${did}/${videoLink}/playlist.m3u8`,
    thumbnail: `https://${videocdn}/watch/${did}/${videoLink}/thumbnail.jpg`,
    aspectRatio: embed.aspectRatio,
    cid: videoLink,
  });
}

function hydrateEmbedRecord(
  embed: AppBskyEmbedRecord.Main,
  quotedPost: QueryResultData<typeof useQueryPost>,
  quotedProfile: QueryResultData<typeof useQueryProfile>,
  quotedIdentity: QueryResultData<typeof useQueryIdentity>,
  cdn: string,
  videocdn: string,
): $Typed<AppBskyEmbedRecord.View> | undefined {
  // if (!quotedPost || !quotedProfile || !quotedIdentity) {
  //   return undefined;
  // }
  if (!quotedPost || !quotedProfile || !quotedIdentity) {
    const failureViewRecord: $Typed<AppBskyEmbedRecord.ViewNotFound> = asTyped({
      $type: "app.bsky.embed.record#viewNotFound" as const,
      uri: embed.record.uri,
      notFound: true as const,
    });

    return asTyped({
      $type: "app.bsky.embed.record#view" as const,
      record: failureViewRecord,
    });
  }

  const maybeAvatarCID = getHackyCIDFromRef(quotedProfile.value.avatar?.ref);

  const author: $Typed<AppBskyActorDefs.ProfileViewBasic> = asTyped({
    $type: "app.bsky.actor.defs#profileViewBasic" as const,
    did: quotedIdentity.did,
    handle: quotedIdentity.handle,
    displayName: quotedProfile.value.displayName ?? quotedIdentity.handle,
    avatar: maybeAvatarCID
      ? `https://${cdn}/img/avatar/plain/${quotedIdentity.did}/${maybeAvatarCID}@jpeg`
      : undefined,
    viewer: {},
    labels: [],
  });

  const quotedEmbed = quotedPost.value.embed;
  const hydratedQuotedEmbed:
    | $Typed<AppBskyEmbedImages.View>
    | $Typed<AppBskyEmbedGallery.View>
    | $Typed<AppBskyEmbedVideo.View>
    | $Typed<AppBskyEmbedExternal.View>
    | undefined =
    quotedEmbed && AppBskyEmbedImages.isMain(quotedEmbed)
      ? hydrateEmbedImages(quotedEmbed, quotedIdentity.did, cdn)
      : quotedEmbed && AppBskyEmbedGallery.isMain(quotedEmbed)
        ? hydrateEmbedGallery(quotedEmbed, quotedIdentity.did, cdn)
        : quotedEmbed && AppBskyEmbedVideo.isMain(quotedEmbed)
          ? hydrateEmbedVideo(quotedEmbed, quotedIdentity.did, videocdn)
          : quotedEmbed && AppBskyEmbedExternal.isMain(quotedEmbed)
            ? hydrateEmbedExternal(quotedEmbed, quotedIdentity.did, cdn)
            : undefined;

  const viewRecord: $Typed<AppBskyEmbedRecord.ViewRecord> = asTyped({
    $type: "app.bsky.embed.record#viewRecord" as const,
    uri: quotedPost.uri,
    cid: quotedPost.cid,
    author,
    value: quotedPost.value,
    indexedAt: quotedPost.value.createdAt,
    embeds: hydratedQuotedEmbed ? [hydratedQuotedEmbed] : undefined,
  });

  return asTyped({
    $type: "app.bsky.embed.record#view" as const,
    record: viewRecord,
  });
}

function hydrateEmbedRecordWithMedia(
  embed: AppBskyEmbedRecordWithMedia.Main,
  mediaHydratedEmbed:
    | $Typed<AppBskyEmbedImages.View>
    | $Typed<AppBskyEmbedGallery.View>
    | $Typed<AppBskyEmbedVideo.View>
    | $Typed<AppBskyEmbedExternal.View>,
  quotedPost: QueryResultData<typeof useQueryPost>,
  quotedProfile: QueryResultData<typeof useQueryProfile>,
  quotedIdentity: QueryResultData<typeof useQueryIdentity>,
  cdn: string,
  videocdn: string,
): $Typed<AppBskyEmbedRecordWithMedia.View> | undefined {
  const hydratedRecord = hydrateEmbedRecord(
    embed.record,
    quotedPost,
    quotedProfile,
    quotedIdentity,
    cdn,
    videocdn,
  );

  if (!hydratedRecord) return undefined;

  return asTyped({
    $type: "app.bsky.embed.recordWithMedia#view" as const,
    record: hydratedRecord,
    media: mediaHydratedEmbed,
  });
}

type HydratedEmbedView =
  | $Typed<AppBskyEmbedImages.View>
  | $Typed<AppBskyEmbedGallery.View>
  | $Typed<AppBskyEmbedExternal.View>
  | $Typed<AppBskyEmbedVideo.View>
  | $Typed<AppBskyEmbedRecord.View>
  | $Typed<AppBskyEmbedRecordWithMedia.View>;

export function useHydratedEmbed(
  embed: AppBskyFeedPost.Record["embed"],
  postAuthorDid: string | undefined,
) {
  const recordInfo = useMemo(() => {
    if (AppBskyEmbedRecordWithMedia.isMain(embed)) {
      const recordUri = embed.record.record.uri;
      const quotedAuthorDid = new AtUri(recordUri).hostname;
      return { recordUri, quotedAuthorDid, isRecordType: true };
    } else if (AppBskyEmbedRecord.isMain(embed)) {
      const recordUri = embed.record.uri;
      const quotedAuthorDid = new AtUri(recordUri).hostname;
      return { recordUri, quotedAuthorDid, isRecordType: true };
    }
    return {
      recordUri: undefined,
      quotedAuthorDid: undefined,
      isRecordType: false,
    };
  }, [embed]);

  const { isRecordType, recordUri, quotedAuthorDid } = recordInfo;

  const usequerypostresults = useQueryPost(recordUri);

  const profileUri = quotedAuthorDid
    ? `at://${quotedAuthorDid}/app.bsky.actor.profile/self`
    : undefined;

  const {
    data: quotedProfile,
    isLoading: isLoadingProfile,
    error: profileError,
  } = useQueryProfile(profileUri);

  const [imgcdn] = useAtom(imgCDNAtom);
  const [videocdn] = useAtom(videoCDNAtom);

  const queryidentityresult = useQueryIdentity(quotedAuthorDid);

  const hydratedEmbed: HydratedEmbedView | undefined = (() => {
    if (!embed || !postAuthorDid) return undefined;

    // if (
    //   isRecordType &&
    //   (!usequerypostresults?.data ||
    //     !quotedProfile ||
    //     !queryidentityresult?.data)
    // ) {
    //   return undefined;
    // }
    try {
      if (AppBskyEmbedImages.isMain(embed)) {
        return hydrateEmbedImages(embed, postAuthorDid, imgcdn);
      } else if (AppBskyEmbedGallery.isMain(embed)) {
        return hydrateEmbedGallery(embed, postAuthorDid, imgcdn);
      } else if (AppBskyEmbedExternal.isMain(embed)) {
        return hydrateEmbedExternal(embed, postAuthorDid, imgcdn);
      } else if (AppBskyEmbedVideo.isMain(embed)) {
        return hydrateEmbedVideo(embed, postAuthorDid, videocdn);
      } else if (AppBskyEmbedRecord.isMain(embed)) {
        return hydrateEmbedRecord(
          embed,
          usequerypostresults?.data,
          quotedProfile,
          queryidentityresult?.data,
          imgcdn,
          videocdn,
        );
      } else if (AppBskyEmbedRecordWithMedia.isMain(embed)) {
        let hydratedMedia:
          | $Typed<AppBskyEmbedImages.View>
          | $Typed<AppBskyEmbedGallery.View>
          | $Typed<AppBskyEmbedVideo.View>
          | $Typed<AppBskyEmbedExternal.View>
          | undefined;

        if (AppBskyEmbedImages.isMain(embed.media)) {
          hydratedMedia = hydrateEmbedImages(
            embed.media,
            postAuthorDid,
            imgcdn,
          );
        } else if (AppBskyEmbedGallery.isMain(embed.media)) {
          hydratedMedia = hydrateEmbedGallery(
            embed.media,
            postAuthorDid,
            imgcdn,
          );
        } else if (AppBskyEmbedExternal.isMain(embed.media)) {
          hydratedMedia = hydrateEmbedExternal(
            embed.media,
            postAuthorDid,
            imgcdn,
          );
        } else if (AppBskyEmbedVideo.isMain(embed.media)) {
          hydratedMedia = hydrateEmbedVideo(
            embed.media,
            postAuthorDid,
            videocdn,
          );
        }

        if (hydratedMedia) {
          return hydrateEmbedRecordWithMedia(
            embed,
            hydratedMedia,
            usequerypostresults?.data,
            quotedProfile,
            queryidentityresult?.data,
            imgcdn,
            videocdn,
          );
        }
      }
    } catch (e) {
      console.error("Error hydrating embed", e);
      return undefined;
    }
  })();

  const isLoading = isRecordType
    ? usequerypostresults?.isLoading ||
      isLoadingProfile ||
      queryidentityresult?.isLoading
    : false;

  const error =
    usequerypostresults?.error || profileError || queryidentityresult?.error;

  return { data: hydratedEmbed, isLoading, error };
}
