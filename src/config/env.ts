import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

const requiredEnv = ["DATABASE_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const;

for (const key of requiredEnv) {
  if (!process.env[key]?.trim()) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}

const port = process.env.PORT === undefined ? 5000 : Number(process.env.PORT);
const nodeEnv = process.env.NODE_ENV || "development";
const configuredApiBaseUrl = process.env.API_BASE_URL?.trim();
const apiBaseUrl = configuredApiBaseUrl || `http://localhost:${port}`;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

let parsedApiBaseUrl: URL;
try {
  parsedApiBaseUrl = new URL(apiBaseUrl);
} catch {
  throw new Error("API_BASE_URL must be an absolute HTTP or HTTPS URL");
}

if (
  !["http:", "https:"].includes(parsedApiBaseUrl.protocol) ||
  parsedApiBaseUrl.username ||
  parsedApiBaseUrl.password ||
  parsedApiBaseUrl.search ||
  parsedApiBaseUrl.hash
) {
  throw new Error("API_BASE_URL must be an absolute HTTP or HTTPS URL without credentials, query, or fragment");
}

const apiHostname = parsedApiBaseUrl.hostname
  .toLowerCase()
  .replace(/^\[|\]$/g, "");
const isLoopbackHost =
  apiHostname === "localhost" ||
  apiHostname.endsWith(".localhost") ||
  apiHostname === "::1" ||
  /^127(?:\.\d{1,3}){3}$/.test(apiHostname);

if (
  nodeEnv === "production" &&
  (!configuredApiBaseUrl ||
    parsedApiBaseUrl.protocol !== "https:" ||
    isLoopbackHost)
) {
  throw new Error(
    "API_BASE_URL must be configured as a publicly accessible HTTPS URL in production"
  );
}

const smtpHost = process.env.SMTP_HOST?.trim();
const smtpUser = process.env.SMTP_USER?.trim();
const smtpPassword = process.env.SMTP_PASSWORD;
const emailFrom = process.env.EMAIL_FROM?.trim();
const smtpConfigured = Boolean(smtpHost || smtpUser || smtpPassword || emailFrom);
const smtpPort = process.env.SMTP_PORT === undefined
  ? 587
  : Number(process.env.SMTP_PORT);
const smtpSecureValue = process.env.SMTP_SECURE?.trim().toLowerCase();
const localUploadDirectory =
  process.env.LOCAL_UPLOAD_DIRECTORY?.trim() ||
  process.env.LOCAL_MEDIA_DIRECTORY?.trim();
const mediaStoragePath =
  process.env.MEDIA_STORAGE_PATH?.trim() || localUploadDirectory;

if (smtpConfigured && (!smtpHost || !emailFrom)) {
  throw new Error("SMTP_HOST and EMAIL_FROM are required when SMTP is configured");
}

if (smtpConfigured && (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535)) {
  throw new Error("SMTP_PORT must be an integer between 1 and 65535");
}

if (Boolean(smtpUser) !== Boolean(smtpPassword)) {
  throw new Error("SMTP_USER and SMTP_PASSWORD must be configured together");
}

if (smtpSecureValue !== undefined && !["true", "false"].includes(smtpSecureValue)) {
  throw new Error("SMTP_SECURE must be true or false");
}

export const env = {
  NODE_ENV: nodeEnv,
  PORT: port,
  DATABASE_URL: process.env.DATABASE_URL!,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET!,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET!,
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",
  API_BASE_URL: apiBaseUrl,
  MEDIA_STORAGE_PATH: mediaStoragePath
    ? path.resolve(mediaStoragePath)
    : path.resolve(__dirname, "../../uploads"),
  LOCAL_UPLOAD_DIRECTORY: mediaStoragePath
    ? path.resolve(mediaStoragePath)
    : path.resolve(__dirname, "../../uploads"),
  SMTP: smtpConfigured
    ? {
        host: smtpHost!,
        port: smtpPort,
        secure: smtpSecureValue === "true" || (smtpSecureValue === undefined && smtpPort === 465),
        auth: smtpUser ? { user: smtpUser, pass: smtpPassword! } : undefined,
        from: emailFrom!,
      }
    : null,
};