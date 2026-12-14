// held in composer state only; compressed at pick time, uploaded at send time
export type HeldImage = {
  id: string;
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  alt: string;
  processing: boolean;
};

export const MAX_IMAGES = 10;
export const LEGACY_IMAGES_MAX = 4;
export const MAX_DIMENSION = 2000;
export const MAX_BYTES = 1_000_000;
export const MAX_ALT_TEXT = 2000;

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create a canvas");
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

async function decodeWithImage(file: Blob): Promise<ImageBitmap> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { canvas, context } = makeCanvas(
      image.naturalWidth || 1000,
      image.naturalHeight || 1000,
    );
    try {
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return await createImageBitmap(canvas);
    } finally {
      releaseCanvas(canvas);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodeImage(file: File): Promise<ImageBitmap> {
  if (file.type === "image/svg+xml") return decodeWithImage(file);
  try {
    return await createImageBitmap(file, {
      imageOrientation: "from-image",
    } as ImageBitmapOptions);
  } catch {
    // older Safari/Chrome/Firefox reject the option and may ignore EXIF orientation
    return decodeWithImage(file);
  }
}

function drawScaled(
  source: ImageBitmap | HTMLCanvasElement,
  width: number,
  height: number,
  whiteBackground: boolean,
): HTMLCanvasElement {
  let current: ImageBitmap | HTMLCanvasElement = source;
  let currentWidth = source.width;
  let currentHeight = source.height;
  // halve first while overshooting: single-step big shrinks sample badly in Firefox
  while (currentWidth / 2 >= width && currentHeight / 2 >= height) {
    const halfWidth = Math.round(currentWidth / 2);
    const halfHeight = Math.round(currentHeight / 2);
    const half = makeCanvas(halfWidth, halfHeight);
    half.context.drawImage(current, 0, 0, halfWidth, halfHeight);
    if (current instanceof HTMLCanvasElement) releaseCanvas(current);
    current = half.canvas;
    currentWidth = halfWidth;
    currentHeight = halfHeight;
  }
  const out = makeCanvas(width, height);
  if (whiteBackground) {
    out.context.fillStyle = "#ffffff";
    out.context.fillRect(0, 0, width, height);
  }
  out.context.drawImage(current, 0, 0, width, height);
  if (current instanceof HTMLCanvasElement) releaseCanvas(current);
  return out.canvas;
}

function encode(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Could not encode the image")),
      type,
      quality,
    );
  });
}

async function findJpegFit(
  canvas: HTMLCanvasElement,
  maxBytes: number,
): Promise<Blob | undefined> {
  let lo = 40;
  let hi = 95;
  let best: Blob | undefined;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const blob = await encode(canvas, "image/jpeg", mid / 100);
    if (blob.size <= maxBytes) {
      best = blob;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

export async function compressImageFile(file: File): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> {
  if (file.type === "image/gif") {
    throw new Error(
      "GIFs aren't supported yet. Convert it to MP4 or a still image.",
    );
  }
  const image = await decodeImage(file);
  try {
    const keepPng = file.type === "image/png";
    let longSide = Math.min(Math.max(image.width, image.height), MAX_DIMENSION);
    for (let attempt = 0; attempt < 4; attempt++) {
      const scale = Math.min(longSide / Math.max(image.width, image.height), 1);
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = drawScaled(image, width, height, !keepPng);
      try {
        if (keepPng) {
          const png = await encode(canvas, "image/png");
          if (png.size <= MAX_BYTES) {
            return { blob: png, width: canvas.width, height: canvas.height };
          }
        }
        const fit = await findJpegFit(canvas, MAX_BYTES);
        if (fit) {
          return { blob: fit, width: canvas.width, height: canvas.height };
        }
        longSide = Math.floor(Math.max(canvas.width, canvas.height) * 0.8);
      } finally {
        releaseCanvas(canvas);
      }
    }
    throw new Error("Couldn't compress that image under 1 MB.");
  } finally {
    image.close();
  }
}
