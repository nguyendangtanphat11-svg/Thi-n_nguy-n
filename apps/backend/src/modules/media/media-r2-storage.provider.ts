// PROD-02.5.1-FIX
// Private read-only R2 provider.

import { Buffer } from "node:buffer";
import { Readable } from "node:stream";

import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import { CommunityError } from "../../errors/community.error.js";

import {
  communityIdSchema,
} from "../community/community.validator.js";

import {
  COMMUNITY_LOCAL_STORAGE_PROVIDER,
  getCommunityStoragePurpose,
  createCommunityStorageKey,
} from "./media-storage-key.js";

import {
  getMediaFileLimits,
  isStoredMediaMime,
  MEDIA_UPLOAD_LIMITS,
} from "./media-file.limits.js";

import {
  detectMediaImageMimeType,
  requireMediaImageStructure,
} from "./media-file.signature.js";

import { isMp4 } from "./media-video.validator.js";

import {
  parseStorageManifest,
  buildStorageManifest,
  requireMatchingManifest,
  sha256,
  MAX_MANIFEST_BYTES,
} from "./media-storage-manifest.js";

import type {
  PersistedCommunityUpload,
} from "./media-repository.types.js";

import type {
  CommunityStorageProvider,
  StorageUploadReceipt,
} from "./media-storage.types.js";

import {
  snapshotValidatedFile,
} from "./media-local-storage.provider.js";

function unavailable(): never {
  throw new CommunityError(
    "COMMUNITY_SERVICE_UNAVAILABLE"
  );
}

function mediaFailure(): never {
  throw new CommunityError("MEDIA_UNAVAILABLE");
}

export function createR2StorageProvider():
  CommunityStorageProvider {

  if (
    process.env.NODE_ENV !== "production" ||
    process.env.PROD_R2_READ_ENABLED !== "true"
  ) {
    unavailable();
  }

  const accountId = process.env.R2_ACCOUNT_ID ?? "";
  const bucket = process.env.R2_BUCKET_NAME ?? "";
  const accessKeyId =
    process.env.R2_ACCESS_KEY_ID ?? "";
  const secretAccessKey =
    process.env.R2_SECRET_ACCESS_KEY ?? "";

  if (
    !/^[a-f0-9]{32}$/i.test(accountId) ||
    !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) ||
    !accessKeyId ||
    !secretAccessKey
  ) {
    unavailable();
  }

  const client = new S3Client({
    region: "auto",
    endpoint:
      `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: true,
    maxAttempts: 2,
  });

  let active = 0;

  async function limited<T>(
    work: () => Promise<T>
  ): Promise<T> {

    if (
      active >= MEDIA_UPLOAD_LIMITS.MAX_ACTIVE_UPLOADS
    ) {
      throw new CommunityError("RATE_LIMIT_EXCEEDED");
    }

    active++;

    try {
      return await work();
    } finally {
      active--;
    }
  }

  async function readBounded(
    key: string,
    maxBytes: number,
    expected?: number
  ): Promise<Buffer> {

    const signal = AbortSignal.timeout(20000);

    const result = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
      { abortSignal: signal }
    );

    const body = result.Body;

    if (!(body instanceof Readable)) {
      return mediaFailure();
    }

    const abort = () => {
      body.destroy(new Error("R2 read timeout"));
    };

    signal.addEventListener("abort", abort, {
      once: true
    });

    try {

      signal.throwIfAborted();

      const declared = result.ContentLength;

      if (
        typeof declared !== "number" ||
        !Number.isSafeInteger(declared) ||
        declared < 1 ||
        declared > maxBytes ||
        (
          expected !== undefined &&
          declared !== expected
        )
      ) {
        mediaFailure();
      }

      const chunks: Buffer[] = [];
      let size = 0;

      for await (const chunk of body) {

        signal.throwIfAborted();

        if (!(chunk instanceof Uint8Array)) {
          mediaFailure();
        }

        size += chunk.byteLength;

        if (
          size > maxBytes ||
          size > declared
        ) {
          mediaFailure();
        }

        chunks.push(Buffer.from(chunk));
      }

      if (size !== declared) {
        mediaFailure();
      }

      return Buffer.concat(chunks, size);

    } finally {
      signal.removeEventListener("abort", abort);
      body.destroy();
    }
  }

  // PROD-02.5.3A: separate write credentials.
  // Reads continue to use the existing read-only client.

  let writeClient: S3Client | undefined;

  const pendingReceipts = new WeakMap<
    StorageUploadReceipt,
    string
  >();

  function getWriteClient(): S3Client {

    if (
      process.env.NODE_ENV !== "production" ||
      process.env.PROD_R2_READ_ENABLED !== "true" ||
      process.env.PROD_R2_WRITE_ENABLED !== "true"
    ) {
      unavailable();
    }

    const accessKeyId =
      process.env.R2_WRITE_ACCESS_KEY_ID ?? "";

    const secretAccessKey =
      process.env.R2_WRITE_SECRET_ACCESS_KEY ?? "";

    if (!accessKeyId || !secretAccessKey) {
      unavailable();
    }

    writeClient ??= new S3Client({
      region: "auto",
      endpoint:
        `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
      forcePathStyle: true,
      maxAttempts: 1,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });

    return writeClient;
  }

  async function putExclusive(
    key: string,
    bytes: Buffer,
    mimeType: string,
    callerSignal?: AbortSignal,
  ): Promise<void> {

    const writer = getWriteClient();

    const timeout = AbortSignal.timeout(60000);

    const signal = callerSignal
      ? AbortSignal.any([callerSignal, timeout])
      : timeout;

    signal.throwIfAborted();

    await writer.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: bytes,
        ContentLength: bytes.length,
        ContentType: mimeType,
        IfNoneMatch: "*",
      }),
      { abortSignal: signal },
    );

    signal.throwIfAborted();
  }

  async function removeObject(
    key: string,
  ): Promise<void> {

    await getWriteClient().send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
      {
        abortSignal: AbortSignal.timeout(20000),
      },
    );
  }

  const provider: CommunityStorageProvider = {

    provider: "R2",

    async readVerifiedCandidate(candidate) {

      return limited(async () => {

        try {

          if (
            candidate.metadata.id !== candidate.facts.id ||
            candidate.facts.deletedAt !== null ||
            candidate.facts.uploader.status !== "ACTIVE" ||
            candidate.facts.uploader.deletedAt !== null
          ) {
            mediaFailure();
          }

          const ownerId = candidate.facts.uploader.id;

          if (
            !communityIdSchema.safeParse(
              ownerId.toString()
            ).success
          ) {
            mediaFailure();
          }

          const upload: PersistedCommunityUpload = {
            ...candidate.storage,
            purpose: candidate.purpose,
            originalName:
              candidate.metadata.original_name,
            mimeType:
              candidate.metadata.mime_type,
            fileSize:
              candidate.metadata.file_size,
          };

          if (
            upload.provider !==
              COMMUNITY_LOCAL_STORAGE_PROVIDER ||
            getCommunityStoragePurpose(upload.key) !==
              upload.purpose ||
            !isStoredMediaMime(
              upload.purpose,
              upload.mimeType
            )
          ) {
            mediaFailure();
          }

          const limits = getMediaFileLimits(
            upload.purpose,
            upload.mimeType
          );

          if (
            typeof upload.fileSize !== "bigint" ||
            upload.fileSize < 1n ||
            upload.fileSize > BigInt(limits.maxBytes)
          ) {
            mediaFailure();
          }

          const manifest = parseStorageManifest(
            await readBounded(
              `${upload.key}.manifest.json`,
              MAX_MANIFEST_BYTES
            )
          );

          requireMatchingManifest(
            manifest,
            ownerId,
            upload
          );

          const bytes = await readBounded(
            upload.key,
            limits.maxBytes,
            Number(upload.fileSize)
          );

          if (sha256(bytes) !== manifest.sha256) {
            mediaFailure();
          }

          if (manifest.mimeType === "video/mp4") {

            if (!isMp4(bytes)) {
              mediaFailure();
            }

          } else {

            const mime = detectMediaImageMimeType(bytes);

            if (mime !== manifest.mimeType) {
              mediaFailure();
            }

            requireMediaImageStructure(bytes, mime);
          }

          return bytes;

        } catch {
          throw new CommunityError("MEDIA_UNAVAILABLE");
        }

      });
    },

    // Controlled writes; committed deletion remains disabled.

    async persist(ownerId, file, signal) {

      return limited(async () => {

        getWriteClient();

        if (
          typeof ownerId !== "bigint" ||
          !communityIdSchema.safeParse(
            ownerId.toString()
          ).success
        ) {
          throw new CommunityError(
            "INVALID_REQUEST_BODY"
          );
        }

        // Reuse the original LOCAL validation,
        // including dimensions, MIME and signatures.

        const bytes = snapshotValidatedFile(file);

        const upload: PersistedCommunityUpload =
          Object.freeze({
            provider: COMMUNITY_LOCAL_STORAGE_PROVIDER,
            key: createCommunityStorageKey(file.purpose),
            purpose: file.purpose,
            originalName: file.originalName,
            mimeType: file.mimeType,
            fileSize: BigInt(bytes.length),
          });

        const manifest = buildStorageManifest(
          ownerId,
          upload,
          bytes,
        );

        const manifestBytes = Buffer.from(
          JSON.stringify(manifest),
          "utf8",
        );

        try {

          signal?.throwIfAborted();

          // Exclusive create, never overwrite.

          await putExclusive(
            upload.key,
            bytes,
            upload.mimeType,
            signal,
          );

          signal?.throwIfAborted();

          // Publish the manifest last.

          await putExclusive(
            `${upload.key}.manifest.json`,
            manifestBytes,
            "application/json",
            signal,
          );

          const remoteManifest = parseStorageManifest(
            await readBounded(
              `${upload.key}.manifest.json`,
              MAX_MANIFEST_BYTES,
            ),
          );

          requireMatchingManifest(
            remoteManifest,
            ownerId,
            upload,
          );

          const remoteBytes = await readBounded(
            upload.key,
            bytes.length,
            bytes.length,
          );

          if (
            remoteManifest.sha256 !== manifest.sha256 ||
            sha256(remoteBytes) !== manifest.sha256
          ) {
            mediaFailure();
          }

          signal?.throwIfAborted();

          const receipt: StorageUploadReceipt =
            Object.freeze({
              ownerId,
              upload,
            });

          pendingReceipts.set(
            receipt,
            manifest.sha256,
          );

          return receipt;

        } catch {

          // An interrupted remote PUT may have committed.
          // Do not delete on ambiguous outcomes.
          // Retain possible orphan for reconciliation.

          console.warn(
            "[R2] Upload requires reconciliation."
          );

          unavailable();
        }
      });
    },

    retainUpload(receipt) {

      // Seal on successful or uncertain DB commit.
      pendingReceipts.delete(receipt);
    },

    async discardUncommittedUpload(receipt, outcome) {

      return limited(async () => {

        getWriteClient();

        const expectedHash =
          pendingReceipts.get(receipt);

        if (
          outcome !== "CONFIRMED_NOT_COMMITTED" ||
          expectedHash === undefined
        ) {
          mediaFailure();
        }

        // Consume exact process-local receipt.
        pendingReceipts.delete(receipt);

        try {

          const upload = receipt.upload;

          if (
            upload.provider !==
              COMMUNITY_LOCAL_STORAGE_PROVIDER ||
            getCommunityStoragePurpose(upload.key) !==
              upload.purpose
          ) {
            mediaFailure();
          }

          const manifest = parseStorageManifest(
            await readBounded(
              `${upload.key}.manifest.json`,
              MAX_MANIFEST_BYTES,
            ),
          );

          requireMatchingManifest(
            manifest,
            receipt.ownerId,
            upload,
          );

          const bytes = await readBounded(
            upload.key,
            getMediaFileLimits(
              upload.purpose,
              upload.mimeType,
            ).maxBytes,
            Number(upload.fileSize),
          );

          if (
            manifest.sha256 !== expectedHash ||
            sha256(bytes) !== expectedHash
          ) {
            mediaFailure();
          }

          // Only remove a verified uncommitted upload.
          // Manifest first, data second.

          await removeObject(
            `${upload.key}.manifest.json`,
          );

          await removeObject(upload.key);

        } catch {

          console.warn(
            "[R2] Uncommitted cleanup requires reconciliation."
          );

          unavailable();
        }
      });
    },

    // FIX TS2741:
    // Required by the current storage interface.
    // Never delete using a read-only provider.

    async deleteCommittedCandidate() {
      // Production committed deletion must use the durable queue.
      unavailable();
    },

  };

  return Object.freeze(provider);
}