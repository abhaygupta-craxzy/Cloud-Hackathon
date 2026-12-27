import crypto from "node:crypto";
import path from "node:path";
import {
  ALLOWED_FILE_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
} from "@/config/system";

const EXTENSION_MIME_MAP: Record<string, Set<string>> = {
  ".pdf": new Set(["application/pdf"]),
  ".png": new Set(["image/png"]),
  ".jpg": new Set(["image/jpeg"]),
  ".jpeg": new Set(["image/jpeg"]),
  ".docx": new Set([
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]),
};

export interface FileValidationResult {
  ok: true;
  extension: string;
  mimeType: string;
}

export interface FileValidationError {
  ok: false;
  status: number;
  error: string;
}

/**
 * Inspects a ZIP buffer's End-of-Central-Directory (EOCD) and Central Directory
 * headers without decompressing any entries (safe against zip bombs), and
 * verifies that required DOCX entries exist.
 */
function isValidDocxContainer(buffer: Buffer): boolean {
  // Minimum ZIP EOCD size is 22 bytes
  if (buffer.length < 22) return false;

  // Locate EOCD signature (0x06054b50) scanning backwards from the end (max 64KB comment)
  const minOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x05 &&
      buffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return false;

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  // Guard against malformed offsets or absurd entry counts
  if (totalEntries === 0 || totalEntries > 10000) return false;
  if (cdOffset + cdSize > eocdOffset) return false;

  let offset = cdOffset;
  let hasContentTypes = false;
  let hasWordDocument = false;

  for (let idx = 0; idx < totalEntries; idx++) {
    if (offset + 46 > cdOffset + cdSize) return false;
    // Central Directory File Header signature: 0x02014b50
    if (
      buffer[offset] !== 0x50 ||
      buffer[offset + 1] !== 0x4b ||
      buffer[offset + 2] !== 0x01 ||
      buffer[offset + 3] !== 0x02
    ) {
      return false;
    }

    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const headerEnd = offset + 46 + nameLen + extraLen + commentLen;
    if (headerEnd > cdOffset + cdSize) return false;

    const entryName = buffer
      .subarray(offset + 46, offset + 46 + nameLen)
      .toString("utf8");

    if (entryName === "[Content_Types].xml") hasContentTypes = true;
    if (entryName === "word/document.xml") hasWordDocument = true;
    if (hasContentTypes && hasWordDocument) return true;

    offset = headerEnd;
  }

  return hasContentTypes && hasWordDocument;
}

function matchesMagicBytes(extension: string, buffer: Buffer): boolean {
  if (buffer.length < 4) return false;

  switch (extension) {
    case ".pdf":
      return (
        buffer.length >= 5 &&
        buffer[0] === 0x25 && // %
        buffer[1] === 0x50 && // P
        buffer[2] === 0x44 && // D
        buffer[3] === 0x46 && // F
        buffer[4] === 0x2d // -
      );
    case ".png":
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
    case ".jpg":
    case ".jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case ".docx":
      return (
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 0x03 &&
        buffer[3] === 0x04 &&
        isValidDocxContainer(buffer)
      );
    default:
      return false;
  }
}

/**
 * Validates file size, extension, MIME type, extension-to-MIME consistency,
 * and binary magic bytes on the server.
 */
export function validateUploadedFile(
  fileName: string,
  mimeTypeRaw: string,
  fileSize: number,
  buffer: Buffer
): FileValidationResult | FileValidationError {
  if (!fileName || !fileName.trim()) {
    return { ok: false, status: 400, error: "File name is required." };
  }

  if (!Number.isFinite(fileSize) || fileSize <= 0 || buffer.length <= 0) {
    return { ok: false, status: 400, error: "File is empty." };
  }

  if (fileSize > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      status: 413,
      error: `File exceeds the 15 MB maximum upload size (${fileSize} bytes > ${MAX_FILE_SIZE_BYTES} bytes).`,
    };
  }

  const extension = path.extname(fileName.trim()).toLowerCase();
  if (
    !extension ||
    !(ALLOWED_FILE_EXTENSIONS as readonly string[]).includes(extension)
  ) {
    return {
      ok: false,
      status: 415,
      error: `Unsupported file extension "${extension || "(none)"}". Allowed: PDF, PNG, JPG, JPEG, DOCX.`,
    };
  }

  const mimeType = (mimeTypeRaw || "").split(";")[0].trim().toLowerCase();
  if (!mimeType || !ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      status: 415,
      error: `Unsupported MIME type "${mimeType || "unknown"}". Allowed: PDF, PNG, JPG, DOCX.`,
    };
  }

  const expectedMimes = EXTENSION_MIME_MAP[extension];
  if (!expectedMimes || !expectedMimes.has(mimeType)) {
    return {
      ok: false,
      status: 415,
      error: `File extension "${extension}" does not match MIME type "${mimeType}".`,
    };
  }

  if (!matchesMagicBytes(extension, buffer)) {
    return {
      ok: false,
      status: 415,
      error: `File content does not match declared ${extension.toUpperCase()} format.`,
    };
  }

  return { ok: true, extension, mimeType };
}

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}
