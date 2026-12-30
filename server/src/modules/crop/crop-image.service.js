import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getConfiguredCloudinary } from "../../config/cloudinary.js";

// Kept at 3 MB to stay safely under common Vercel serverless request-body limits
// after base64 data URL expansion in a JSON payload.
const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
const MAX_BASE64_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
const DATA_URL_PATTERN =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/;

const EXTENSION_BY_MIME = {
  jpeg: "jpg",
  jpg: "jpg",
  png: "png",
  webp: "webp",
  gif: "gif",
};

// Kept for backward-compatible static serving of legacy local uploads.
export const CROP_UPLOAD_DIR = path.resolve(
  fileURLToPath(new URL("../../../uploads/crops", import.meta.url))
);

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function hasValidBase64Structure(payload) {
  if (payload.length % 4 !== 0) {
    return false;
  }

  const paddingMatch = /=+$/.exec(payload);
  const paddingLength = paddingMatch ? paddingMatch[0].length : 0;
  const dataLength = payload.length - paddingLength;
  const expectedPadding = (4 - (dataLength % 4)) % 4;

  return paddingLength === expectedPadding;
}

function isTrustedCloudinaryUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }

  try {
    const url = new URL(value.trim());
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.port === "" &&
      url.username === "" &&
      url.password === ""
    );
  } catch {
    return false;
  }
}

function sanitizeDiagnosticText(value) {
  if (typeof value !== "string") {
    return typeof value === "number" ? value : undefined;
  }

  return value
    .replace(/(api_key|api_secret|signature)=[^\s&,"']+/gi, "$1=***")
    .replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/gi, "data:image/***")
    .slice(0, 300);
}

function buildCloudinaryErrorDiagnostic(error) {
  if (!error || typeof error !== "object") {
    return { name: "UnknownError" };
  }

  const providerError = error.error && typeof error.error === "object" ? error.error : null;
  const diagnostic = {
    name: sanitizeDiagnosticText(error.name),
    message: sanitizeDiagnosticText(error.message),
    httpCode: sanitizeDiagnosticText(error.http_code),
    httpStatus: sanitizeDiagnosticText(error.http_status),
    statusCode: sanitizeDiagnosticText(error.statusCode),
  };

  if (providerError) {
    diagnostic.provider = {
      name: sanitizeDiagnosticText(providerError.name),
      message: sanitizeDiagnosticText(providerError.message),
      httpCode: sanitizeDiagnosticText(providerError.http_code),
      code: sanitizeDiagnosticText(providerError.code),
    };
  }

  return diagnostic;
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
    return (
      buffer.length >= 6 &&
      buffer[0] === 0x47 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x38 &&
      (buffer[4] === 0x37 || buffer[4] === 0x39) &&
      buffer[5] === 0x61
    );
  }

  if (mime === "webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

export async function saveCropImageDataUrl(dataUrl) {
  if (typeof dataUrl !== "string" || !dataUrl.trim()) {
    throw createServiceError("Crop image is required", 400);
  }

  const match = DATA_URL_PATTERN.exec(dataUrl.trim());
  const mime = match ? match[1].toLowerCase() : "";
  const base64Payload = match ? match[2] : "";

  if (!match || !mime) {
    throw createServiceError(
      "Invalid image format. Please upload a JPG, PNG, WEBP, or GIF image.",
      400
    );
  }

  if (base64Payload.length > MAX_BASE64_LENGTH) {
    throw createServiceError("Image is too large. Maximum size is 3 MB.", 400);
  }

  if (!hasValidBase64Structure(base64Payload)) {
    throw createServiceError(
      "Invalid image format. Please upload a JPG, PNG, WEBP, or GIF image.",
      400
    );
  }

  const buffer = Buffer.from(base64Payload, "base64");
  if (buffer.toString("base64") !== base64Payload) {
    throw createServiceError("Uploaded image data is invalid or corrupted.", 400);
  }

  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    throw createServiceError("Image is too large. Maximum size is 3 MB.", 400);
  }

  if (!hasValidImageSignature(buffer, mime)) {
    throw createServiceError("Uploaded image data is invalid or corrupted.", 400);
  }

  const extension = EXTENSION_BY_MIME[mime];
  const filename = `${randomUUID()}.${extension}`;
  const publicId = filename.replace(/\.[^.]+$/, "");

  const cloudinary = getConfiguredCloudinary();

  let uploadResult;
  try {
    uploadResult = await cloudinary.uploader.upload(dataUrl.trim(), {
      folder: "krishihaat/crops",
      public_id: publicId,
      resource_type: "image",
      overwrite: false,
      unique_filename: false,
      secure: true,
    });
  } catch (error) {
    // Log sanitized provider diagnostics only (never credentials or image data).
    console.error("Cloudinary crop image upload failed", buildCloudinaryErrorDiagnostic(error));
    throw createServiceError("Failed to upload image. Please try again.", 502);
  }

  const url = typeof uploadResult?.secure_url === "string" ? uploadResult.secure_url.trim() : "";
  if (!isTrustedCloudinaryUrl(url)) {
    throw createServiceError("Failed to upload image. Please try again.", 502);
  }

  return {
    url,
    filename,
    size: buffer.length,
    mime: `image/${mime === "jpg" ? "jpeg" : mime}`,
  };
}
