export const COVER_ASPECT_RATIO = 16 / 10;
export const COVER_MAX_OUTPUT_WIDTH = 1600;
const COVER_JPEG_QUALITY = 0.92;
const CROPPABLE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type CropArea = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function isCroppableCoverImage(file: File): boolean {
  return CROPPABLE_MIME_TYPES.has(file.type.toLowerCase());
}

export function computeCoverOutputSize(area: CropArea): { width: number; height: number } {
  const width = Math.max(1, Math.min(Math.round(area.width), COVER_MAX_OUTPUT_WIDTH));

  return { width, height: Math.max(1, Math.round(width / COVER_ASPECT_RATIO)) };
}

export function buildCroppedFileName(originalName: string): string {
  const dotIndex = originalName.lastIndexOf(".");
  const baseName = dotIndex > 0 ? originalName.slice(0, dotIndex) : originalName;

  return `${baseName}.jpg`;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to load the image for cropping."));
    image.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Unable to export the cropped image."))),
      "image/jpeg",
      COVER_JPEG_QUALITY,
    );
  });
}

export async function cropImageToCoverFile(
  file: File,
  imageUrl: string,
  area: CropArea,
): Promise<File> {
  const image = await loadImage(imageUrl);
  const { width, height } = computeCoverOutputSize(area);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available in this browser.");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, width, height);

  const blob = await canvasToBlob(canvas);

  return new File([blob], buildCroppedFileName(file.name), {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
}
