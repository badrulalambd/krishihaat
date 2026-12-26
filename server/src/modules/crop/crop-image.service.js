import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const DATA_URL_PATTERN =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/;

const EXTENSION_BY_MIME = {
  jpeg: "jpg",
  jpg: "jpg",
  png: "png",
  webp: "webp",
  gif: "gif",
};

export const CROP_UPLOAD_DIR = path.resolve(
  fileURLToPath(new URL("../../../uploads/crops", import.meta.url))
);

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function hasValidImageSignature(buffer, mime) {
  if (mime === "jpeg" || mime === "jpg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mime === "png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mime === "gif") {
    const header = buffer.subarray(0, 6).toString("ascii");
    return header === "GIF87a" || header === "GIF89a";
  }

  if (mime === "webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }

  return false;
}

export async function saveCropImageDataUrl(dataUrl) {
  if (typeof dataUrl !== "string" || !dataUrl.trim()) {
    throw createServiceError("Image data is required", 400);
  }

  const match = DATA_URL_PATTERN.exec(dataUrl.replace(/\s+/g, ""));
  if (!match) {
    throw createServiceError(
      "Image must be a base64 JPEG, PNG, WebP, or GIF data URL",
      400
    );
  }

  const [, mime, base64] = match;
  if (base64.length > Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 4) {
    throw createServiceError("Image must be 4 MB or smaller", 400);
  }

  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw createServiceError("Image must be 4 MB or smaller", 400);
  }

  if (!hasValidImageSignature(buffer, mime)) {
    throw createServiceError("Image content does not match its declared type", 400);
  }

  const filename = `${randomUUID()}.${EXTENSION_BY_MIME[mime]}`;
  await mkdir(CROP_UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(CROP_UPLOAD_DIR, filename), buffer);

  return { filename, size: buffer.length, mime: `image/${mime === "jpg" ? "jpeg" : mime}` };
}
