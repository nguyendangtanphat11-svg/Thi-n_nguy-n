// COMMUNITY CONNECT V1.2 — TASK 8.4.3
// Cheap format and structural checks before native decoding. Not a decoder,
// malware scanner or proof that every input byte is safe.
import { Buffer } from "node:buffer";
import { CommunityError } from "../../errors/community.error.js";
import { MEDIA_UPLOAD_LIMITS, type MediaImageMimeType } from "./media-file.limits.js";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function detectMediaImageMimeType(bytes: Buffer): MediaImageMimeType {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return "image/png";
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  throw new CommunityError("UNSUPPORTED_MEDIA_TYPE");
}

function invalid(): never {
  throw new CommunityError("INVALID_REQUEST_BODY");
}

function checkStaticPng(bytes: Buffer): void {
  let offset = PNG_SIGNATURE.length;
  let chunks = 0;
  let seenData = false;
  while (offset < bytes.length) {
    if (++chunks > MEDIA_UPLOAD_LIMITS.MAX_PNG_CHUNKS || bytes.length - offset < 12) invalid();
    const size = bytes.readUInt32BE(offset);
    if (size > bytes.length - offset - 12) invalid();
    const type = bytes.toString("latin1", offset + 4, offset + 8);
    if (!/^[A-Za-z]{4}$/.test(type)) invalid();
    const end = offset + 12 + size;
    if (chunks === 1 && (type !== "IHDR" || size !== 13)) invalid();
    if (chunks !== 1 && type === "IHDR") invalid();
    if (type === "acTL" || type === "fcTL" || type === "fdAT") {
      throw new CommunityError("UNSUPPORTED_MEDIA_TYPE");
    }
    if (type === "IDAT") seenData = true;
    if (type === "IEND") {
      if (size !== 0 || !seenData || end !== bytes.length) invalid();
      return;
    }
    // CRC and compressed data are validated by the decoder, not by this scan.
    offset = end;
  }
  invalid();
}

export function requireMediaImageStructure(bytes: Buffer, mime: MediaImageMimeType): void {
  if (mime === "image/png") {
    checkStaticPng(bytes);
    return;
  }
  if (mime !== "image/jpeg" || bytes.length < 4 ||
      bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) invalid();
  // JPEG end marker is a coarse check; actual pixel decoding and re-encoding
  // are mandatory. Never persist the input, even if both markers are valid.
}
