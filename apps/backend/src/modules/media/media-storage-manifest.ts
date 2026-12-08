// COMMUNITY CONNECT V1.2 — TASK 8.4.5
// A private manifest is independent of the DB row but relies on trusted OS ACLs.
import { createHash } from "node:crypto";
import { Buffer } from "node:buffer";
import { z } from "zod";
import { communityIdSchema } from "../community/community.validator.js";
import { mediaOriginalNameSchema, mediaPurposeSchema } from "./media.validator.js";
import { getCommunityStoragePurpose } from "./media-storage-key.js";
import { getMediaFileLimits, isStoredMediaMime } from "./media-file.limits.js";
import type { PersistedCommunityUpload } from "./media-repository.types.js";
import { storageFailure } from "./media-storage-path.js";

export const MAX_MANIFEST_BYTES = 8192;
const manifestSchema = z.strictObject({
  version: z.literal(1), provider: z.literal("LOCAL"), key: z.string().max(500),
  ownerId: communityIdSchema, purpose: mediaPurposeSchema,
  originalName: mediaOriginalNameSchema, mimeType: z.enum(["image/jpeg", "image/png", "video/mp4"]),
  fileSize: z.string().regex(/^[1-9][0-9]{0,8}(?![\s\S])/u),
  sha256: z.string().regex(/^[0-9a-f]{64}(?![\s\S])/u),
});
export type StorageManifest = z.infer<typeof manifestSchema>;

export function sha256(bytes: Buffer): string { return createHash("sha256").update(bytes).digest("hex"); }

export function buildStorageManifest(ownerId: bigint, upload: PersistedCommunityUpload, bytes: Buffer): StorageManifest {
  return parseStorageManifest(Buffer.from(JSON.stringify({ version: 1, provider: upload.provider, key: upload.key,
    ownerId: ownerId.toString(), purpose: upload.purpose, originalName: upload.originalName,
    mimeType: upload.mimeType, fileSize: upload.fileSize.toString(), sha256: sha256(bytes) }), "utf8"));
}

export function parseStorageManifest(bytes: Buffer): StorageManifest {
  if (bytes.length === 0 || bytes.length > MAX_MANIFEST_BYTES) storageFailure();
  const decoded: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  const parsed = manifestSchema.safeParse(decoded);
  if (!parsed.success) storageFailure();
  const value = parsed.data;
  if (getCommunityStoragePurpose(value.key) !== value.purpose ||
      !isStoredMediaMime(value.purpose,value.mimeType) || BigInt(value.fileSize) > BigInt(getMediaFileLimits(value.purpose,value.mimeType).maxBytes)) storageFailure();
  return value;
}

export function requireMatchingManifest(manifest: StorageManifest, ownerId: bigint, upload: PersistedCommunityUpload): void {
  if (manifest.provider !== upload.provider || manifest.key !== upload.key || manifest.ownerId !== ownerId.toString() ||
      manifest.purpose !== upload.purpose || manifest.originalName !== upload.originalName || manifest.mimeType !== upload.mimeType ||
      manifest.fileSize !== upload.fileSize.toString()) storageFailure();
}
