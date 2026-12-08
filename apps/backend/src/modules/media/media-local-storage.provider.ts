// COMMUNITY CONNECT V1.2 — TASK 8.4.5
// Single-process development provider. No HTTP routes, no DB access, no public URLs.
import { Buffer } from "node:buffer";
import { constants } from "node:fs";
import { lstat, open, link, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { CommunityError } from "../../errors/community.error.js";
import type { LocalStorageConfig } from "../../config/storage.js";
import { communityIdSchema } from "../community/community.validator.js";
import { mediaOriginalNameSchema, mediaPurposeSchema } from "./media.validator.js";
import { getMediaFileLimits, isStoredMediaMime, MEDIA_UPLOAD_LIMITS } from "./media-file.limits.js";
import { detectMediaImageMimeType, requireMediaImageStructure } from "./media-file.signature.js";
import { isMp4 } from "./media-video.validator.js";
import type { ValidatedMediaFile } from "./media-file.validator.js";
import type { MediaRepositoryCandidate, PersistedCommunityUpload } from "./media-repository.types.js";
import { COMMUNITY_LOCAL_STORAGE_PROVIDER, createCommunityStorageKey } from "./media-storage-key.js";
import { initializeStorageDirectories, resolveStoragePaths, assertPrivateRegularFile, storageFailure } from "./media-storage-path.js";
import { buildStorageManifest, parseStorageManifest, requireMatchingManifest, sha256, MAX_MANIFEST_BYTES } from "./media-storage-manifest.js";
import type { CommunityStorageProvider, StorageUploadReceipt } from "./media-storage.types.js";

async function readBounded(file: string, max: number, expected?: number): Promise<Buffer> {
  const before = await lstat(file);
  assertPrivateRegularFile(before);
  if (before.size < 1 || before.size > max || (expected !== undefined && before.size !== expected)) storageFailure();
  const handle = await open(file, constants.O_RDONLY | (process.platform === "win32" ? 0 : constants.O_NOFOLLOW));
  try {
    const info = await handle.stat();
    assertPrivateRegularFile(info);
    if (info.dev !== before.dev || info.ino !== before.ino || info.size !== before.size) storageFailure();
    const result = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < result.length) {
      const { bytesRead } = await handle.read(result, offset, result.length - offset, offset);
      if (bytesRead === 0) storageFailure();
      offset += bytesRead;
    }
    const extra = await handle.read(Buffer.alloc(1), 0, 1, offset);
    const after = await handle.stat();
    assertPrivateRegularFile(after);
    if (extra.bytesRead !== 0 || after.size !== info.size || after.mtimeMs !== info.mtimeMs || after.ctimeMs !== info.ctimeMs) storageFailure();
    return result;
  } finally { await handle.close(); }
}

async function stage(file: string, bytes: Buffer, owned: Set<string>): Promise<void> {
  const handle = await open(file, "wx", 0o600);
  owned.add(file); // only unlink paths that this operation actually created
  try { await handle.writeFile(bytes); await handle.sync(); }
  finally { await handle.close(); }
}

async function cleanupOwned(owned: Set<string>): Promise<void> {
  // Best effort only. Leftovers require operator reconciliation; never scan and
  // automatically delete unrecognized files or ambiguous DB commits.
  for (const file of [...owned].reverse()) {
    try { await unlink(file); owned.delete(file); } catch { /* retain orphan */ }
  }
}

function assertOwner(ownerId: bigint): void {
  if (typeof ownerId !== "bigint" || !communityIdSchema.safeParse(ownerId.toString()).success) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}

export function snapshotValidatedFile(file: ValidatedMediaFile): Buffer {
  const purpose = mediaPurposeSchema.safeParse(file.purpose);
  if (!purpose.success || !mediaOriginalNameSchema.safeParse(file.originalName).success ||
      !Buffer.isBuffer(file.bytes) || file.bytes.length === 0 || file.fileSize !== BigInt(file.bytes.length)) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
  if(!isStoredMediaMime(purpose.data,file.mimeType)) throw new CommunityError("UNSUPPORTED_MEDIA_TYPE");
  const limits = getMediaFileLimits(purpose.data,file.mimeType);
  if (file.bytes.length > limits.maxBytes || !Number.isSafeInteger(file.width) || !Number.isSafeInteger(file.height) ||
      file.width < 1 || file.height < 1 || file.width > limits.maxWidth || file.height > limits.maxHeight ||
      file.width * file.height > limits.maxPixels) throw new CommunityError("PAYLOAD_TOO_LARGE");
  const bytes = Buffer.from(file.bytes);
  if(file.mimeType==="video/mp4"){if(!isMp4(bytes))throw new CommunityError("UNSUPPORTED_MEDIA_TYPE");return bytes;}
  const mime = detectMediaImageMimeType(bytes);
  if (mime !== file.mimeType) throw new CommunityError("UNSUPPORTED_MEDIA_TYPE");
  requireMediaImageStructure(bytes, mime);
  return bytes;
}

export async function createLocalStorageProvider(config: LocalStorageConfig): Promise<CommunityStorageProvider> {
  const root = config.root;
  try { await initializeStorageDirectories(root); }
  catch { throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE"); }
  const pendingReceipts = new WeakSet<StorageUploadReceipt>();
  let active = 0;
  async function limited<T>(operation: () => Promise<T>): Promise<T> {
    if (active >= MEDIA_UPLOAD_LIMITS.MAX_ACTIVE_UPLOADS) throw new CommunityError("RATE_LIMIT_EXCEEDED");
    active += 1;
    try { return await operation(); } finally { active -= 1; }
  }

  async function verify(ownerId: bigint, upload: PersistedCommunityUpload) {
    assertOwner(ownerId);
    if (upload.provider !== COMMUNITY_LOCAL_STORAGE_PROVIDER || !mediaPurposeSchema.safeParse(upload.purpose).success ||
        typeof upload.fileSize !== "bigint" || upload.fileSize < 1n ||
        !isStoredMediaMime(upload.purpose,upload.mimeType) || upload.fileSize > BigInt(getMediaFileLimits(upload.purpose,upload.mimeType).maxBytes)) storageFailure();
    const paths = await resolveStoragePaths(root, upload.key);
    const manifest = parseStorageManifest(await readBounded(paths.manifest, MAX_MANIFEST_BYTES));
    requireMatchingManifest(manifest, ownerId, upload);
    const bytes = await readBounded(paths.data, getMediaFileLimits(upload.purpose,upload.mimeType).maxBytes, Number(upload.fileSize));
    if (sha256(bytes) !== manifest.sha256) storageFailure();
    if(manifest.mimeType==="video/mp4"){if(!isMp4(bytes))storageFailure();}
    else {if(detectMediaImageMimeType(bytes)!==manifest.mimeType)storageFailure();requireMediaImageStructure(bytes,manifest.mimeType);}
    return { paths, bytes };
  }

  const provider: CommunityStorageProvider = {
    provider: COMMUNITY_LOCAL_STORAGE_PROVIDER,
    async persist(ownerId, file, signal) {
      assertOwner(ownerId);
      return limited(async () => {
        const bytes = snapshotValidatedFile(file);
        const upload: PersistedCommunityUpload = Object.freeze({ provider: COMMUNITY_LOCAL_STORAGE_PROVIDER,
          key: createCommunityStorageKey(file.purpose), purpose: file.purpose, originalName: file.originalName,
          mimeType: file.mimeType, fileSize: BigInt(bytes.length) });
        const owned = new Set<string>();
        try {
          signal?.throwIfAborted();
          const paths = await resolveStoragePaths(root, upload.key);
          const nonce = randomUUID();
          const stagedData = path.join(paths.tmp, `${nonce}.data`);
          const stagedManifest = path.join(paths.tmp, `${nonce}.manifest`);
          const manifest = buildStorageManifest(ownerId, upload, bytes);
          await stage(stagedData, bytes, owned);
          signal?.throwIfAborted();
          await stage(stagedManifest, Buffer.from(JSON.stringify(manifest), "utf8"), owned);
          signal?.throwIfAborted();
          // Hard-link publication is exclusive: no overwrite and no cross-volume fallback.
          // Publish manifest last; incomplete/crashed uploads remain unreadable.
          await resolveStoragePaths(root, upload.key);
          await link(stagedData, paths.data); owned.add(paths.data);
          await unlink(stagedData); owned.delete(stagedData);
          signal?.throwIfAborted();
          await link(stagedManifest, paths.manifest); owned.add(paths.manifest);
          await unlink(stagedManifest); owned.delete(stagedManifest);
          signal?.throwIfAborted();
          const receipt: StorageUploadReceipt = Object.freeze({ ownerId, upload });
          pendingReceipts.add(receipt);
          return receipt;
        } catch {
          await cleanupOwned(owned);
          throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
        }
      });
    },
    async readVerifiedCandidate(candidate: MediaRepositoryCandidate) {
      return limited(async () => {
        try {
          if (candidate.metadata.id !== candidate.facts.id || candidate.facts.deletedAt !== null ||
              candidate.facts.uploader.status !== "ACTIVE" || candidate.facts.uploader.deletedAt !== null) storageFailure();
          const upload: PersistedCommunityUpload = { ...candidate.storage, purpose: candidate.purpose,
            originalName: candidate.metadata.original_name, mimeType: candidate.metadata.mime_type,
            fileSize: candidate.metadata.file_size };
          return (await verify(candidate.facts.uploader.id, upload)).bytes;
        } catch { throw new CommunityError("MEDIA_UNAVAILABLE"); }
      });
    },
    async deleteCommittedCandidate(candidate) {
      return limited(async () => {
        try {
          if (
            candidate.metadata.id !== candidate.facts.id ||
            candidate.purpose !== "POST" ||
            candidate.facts.deletedAt !== null
          ) {
            storageFailure();
          }

          const upload: PersistedCommunityUpload = {
            ...candidate.storage,
            purpose: candidate.purpose,
            originalName: candidate.metadata.original_name,
            mimeType: candidate.metadata.mime_type,
            fileSize: candidate.metadata.file_size
          };

          const { paths } = await verify(
            candidate.facts.uploader.id,
            upload
          );

          // Remove the manifest first to prevent further delivery.
          await unlink(paths.manifest);
          await unlink(paths.data);

        } catch {
          throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
        }
      });
    },

    retainUpload(receipt) { pendingReceipts.delete(receipt); },
    async discardUncommittedUpload(receipt, outcome) {
      return limited(async () => {
        if (outcome !== "CONFIRMED_NOT_COMMITTED" || !pendingReceipts.has(receipt)) {
          throw new CommunityError("MEDIA_UNAVAILABLE");
        }
        // Consume the exact process-local receipt before awaiting. Caller is
        // responsible for definitive DB non-commit and exclusive workflow ownership.
        pendingReceipts.delete(receipt);
        try {
          const { paths } = await verify(receipt.ownerId, receipt.upload);
          // Marker first: any interruption leaves unreadable data, not an active marker.
          await unlink(paths.manifest);
          await unlink(paths.data);
        } catch { throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE"); }
      });
    },
  };
  return Object.freeze(provider);
}
