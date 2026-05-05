import { parseExif } from "./exif";
import type { PhotoAsset } from "../types";

const MAX_THUMBNAIL_EDGE = 760;

function createId(file: File, index: number) {
  const safeName = file.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
  return `upload-${Date.now()}-${index}-${safeName || "photo"}`;
}

function scorePhoto(width: number, height: number, hasGps: boolean, fileName: string) {
  const megapixels = (width * height) / 1_000_000;
  const aspect = width / Math.max(1, height);
  const portraitBonus = aspect > 0.55 && aspect < 0.95 ? 12 : 0;
  const landscapeBonus = aspect >= 1.1 && aspect < 1.8 ? 7 : 0;
  const gpsBonus = hasGps ? 12 : 0;
  const nameSeed = [...fileName].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 11;
  return Math.round(Math.min(98, 40 + megapixels * 5 + portraitBonus + landscapeBonus + gpsBonus + nameSeed));
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("无法读取图片像素。"));
    image.src = url;
  });
}

async function createThumbnail(previewUrl: string) {
  const image = await loadImage(previewUrl);
  const scale = Math.min(1, MAX_THUMBNAIL_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("当前浏览器不支持画布。");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);

  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
    thumbnailUrl: canvas.toDataURL("image/jpeg", 0.78)
  };
}

export async function fileToPhotoAsset(file: File, index: number): Promise<PhotoAsset> {
  const buffer = await file.arrayBuffer();
  const exif = parseExif(buffer);
  const previewUrl = URL.createObjectURL(file);

  try {
    const thumbnail = await createThumbnail(previewUrl);
    const capturedAt =
      exif.capturedAt || new Date(file.lastModified || Date.now()).toISOString().slice(0, 19);
    return {
      id: createId(file, index),
      fileName: file.name,
      thumbnailUrl: thumbnail.thumbnailUrl,
      previewUrl,
      capturedAt,
      gps: exif.gps,
      width: thumbnail.width,
      height: thumbnail.height,
      localScore: scorePhoto(thumbnail.width, thumbnail.height, Boolean(exif.gps), file.name),
      selected: false,
      candidate: false,
      source: "upload"
    };
  } catch {
    URL.revokeObjectURL(previewUrl);
    throw new Error(`${file.name} 无法被当前浏览器解码。`);
  }
}

export async function filesToPhotoAssets(files: FileList | File[]) {
  const accepted = [...files].filter((file) => file.type.startsWith("image/"));
  const assets: PhotoAsset[] = [];
  const errors: string[] = [];

  for (let index = 0; index < accepted.length; index += 1) {
    try {
      assets.push(await fileToPhotoAsset(accepted[index], index));
    } catch (error) {
      errors.push(error instanceof Error ? error.message : `无法读取 ${accepted[index].name}`);
    }
  }

  return { assets, errors };
}
