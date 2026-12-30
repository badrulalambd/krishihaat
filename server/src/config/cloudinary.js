import { v2 as cloudinary } from "cloudinary";

const REQUIRED_CLOUDINARY_ENV_VARS = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

let isConfigured = false;

function readRequiredEnv(name) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

export function getMissingCloudinaryEnvVars() {
  return REQUIRED_CLOUDINARY_ENV_VARS.filter((name) => !readRequiredEnv(name));
}

export function getConfiguredCloudinary() {
  const missing = getMissingCloudinaryEnvVars();
  if (missing.length > 0) {
    const error = new Error(
      "Image upload service is not configured. Please set the required Cloudinary environment variables."
    );
    error.statusCode = 500;
    throw error;
  }

  if (!isConfigured) {
    cloudinary.config({
      cloud_name: readRequiredEnv("CLOUDINARY_CLOUD_NAME"),
      api_key: readRequiredEnv("CLOUDINARY_API_KEY"),
      api_secret: readRequiredEnv("CLOUDINARY_API_SECRET"),
      secure: true,
    });
    isConfigured = true;
  }

  return cloudinary;
}

export default getConfiguredCloudinary;
