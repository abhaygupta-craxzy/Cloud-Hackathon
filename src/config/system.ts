/**
 * Centralized CampusDrive System Parameters (Problem 3)
 * Keep all required hackathon parameters in this single file.
 */

export const TENANT_QUOTA_MB = 15;
export const TENANT_QUOTA_BYTES = TENANT_QUOTA_MB * 1024 * 1024; // 15 MB (15,728,640 bytes)
export const MAX_FILE_SIZE_BYTES = TENANT_QUOTA_BYTES;

export const SHARE_LINK_EXPIRY_MINUTES = 10;
export const SHARE_LINK_EXPIRY_SECONDS = SHARE_LINK_EXPIRY_MINUTES * 60;
export const SHARE_LINK_EXPIRY_MS = SHARE_LINK_EXPIRY_SECONDS * 1000;

export const MAX_FILE_VERSIONS = 3;

export const ALLOWED_FILE_EXTENSIONS = [
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".docx",
] as const;

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
