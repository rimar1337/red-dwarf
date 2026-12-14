import { useEffect, useRef, useState } from "react";

import { ModalSheet } from "../ActionSheet";
import { Button } from "../Button";
import { graphemeLength, HitSlopButton } from "../UtilityFunctions";
import { type HeldImage, MAX_ALT_TEXT } from "./images";

export function ImageDraftEditor({
  disabled,
  images,
  onChange,
}: {
  disabled: boolean;
  images: HeldImage[];
  onChange: (images: HeldImage[]) => void;
}) {
  const [editingAltId, setEditingAltId] = useState<string | null>(null);
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  });

  useEffect(
    () => () => {
      imagesRef.current.forEach((image) =>
        URL.revokeObjectURL(image.previewUrl),
      );
    },
    [],
  );

  const removeImage = (id: string) => {
    const removed = images.find((image) => image.id === id);
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    if (editingAltId === id) setEditingAltId(null);
    onChange(images.filter((image) => image.id !== id));
  };

  const setAlt = (id: string, alt: string) => {
    onChange(
      images.map((image) => (image.id === id ? { ...image, alt } : image)),
    );
  };

  const editingImage =
    editingAltId !== null
      ? (images.find((image) => image.id === editingAltId) ?? null)
      : null;
  const altCharsLeft = editingImage
    ? MAX_ALT_TEXT - graphemeLength(editingImage.alt)
    : MAX_ALT_TEXT;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {images.map((image) => (
          <div
            key={image.id}
            className="relative aspect-square overflow-hidden rounded-lg border border-gray-300 bg-gray-200 dark:border-gray-700 dark:bg-gray-800"
          >
            <button
              type="button"
              aria-label={image.alt ? "Edit alt text" : "Add alt text"}
              onClick={() => setEditingAltId(image.id)}
              disabled={disabled || image.processing}
              className="absolute inset-0 block h-full w-full cursor-pointer disabled:cursor-default"
            >
              <img
                src={image.previewUrl}
                alt=""
                className={`h-full w-full object-cover ${
                  image.processing ? "opacity-60" : ""
                }`}
              />
            </button>
            {image.processing && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              </div>
            )}
            <button
              type="button"
              aria-label="Remove image"
              onClick={() => removeImage(image.id)}
              disabled={disabled}
              className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white transition-opacity hover:bg-black/80 disabled:opacity-50"
            >
              <IconMdiClose className="h-3.5 w-3.5" />
            </button>
            <HitSlopButton
              aria-label={image.alt ? "Edit alt text" : "Add alt text"}
              aria-pressed={editingAltId === image.id}
              onClick={() =>
                setEditingAltId(editingAltId === image.id ? null : image.id)
              }
              disabled={disabled || image.processing}
              style={{ position: "absolute", bottom: 4, left: 4 }}
              className="group disabled:opacity-50"
            >
              <span className="flex items-center gap-0.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white transition-colors group-hover:bg-black/80">
                {image.alt ? (
                  <IconMdiCheck className="h-3 w-3" />
                ) : (
                  <IconMdiPlus className="h-3 w-3" />
                )}
                ALT
              </span>
            </HitSlopButton>
          </div>
        ))}
      </div>

      <ModalSheet
        open={editingImage !== null}
        onOpenChange={(open) => {
          if (!open) setEditingAltId(null);
        }}
        title={"Alt text"}
        size="lg"
        showClose
        footer={
          <div className="flex items-center justify-end gap-3">
            <span
              className={`text-sm tabular-nums ${
                altCharsLeft < 0
                  ? "text-red-500"
                  : "text-gray-500 dark:text-gray-400"
              }`}
            >
              {altCharsLeft}
            </span>
            <Button
              variant="primary"
              onClick={() => setEditingAltId(null)}
              disabled={altCharsLeft < 0}
            >
              Done
            </Button>
          </div>
        }
      >
        {editingImage && (
          <div className="space-y-3 px-4 pb-2">
            <img
              src={editingImage.previewUrl}
              alt=""
              className="max-h-[50vh] w-full rounded-lg border border-gray-300 bg-gray-200 object-contain dark:border-gray-700 dark:bg-gray-800 sm:max-h-[65vh]"
            />
            <textarea
              autoFocus
              rows={3}
              aria-label="Alt text"
              placeholder="Describe this image for people who can't see it"
              value={editingImage.alt}
              onChange={(e) => setAlt(editingImage.id, e.target.value)}
              disabled={disabled}
              className="block w-full resize-none rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-600 focus:outline-none disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-gray-400"
            />
          </div>
        )}
      </ModalSheet>
    </div>
  );
}
