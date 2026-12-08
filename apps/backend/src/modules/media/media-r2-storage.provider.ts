// PROD-02.5.1-FIX
// Private read-only R2 provider.

import { Buffer } from "node:buffer";
import { Readable } from "node:stream";

import {
  S3Client,
  GetObjectCommand,
} from "@aws-sdk/client-s3";

import { CommunityError } from "../../errors/community.error.js";

import {
  communityIdSchema,
} from "../community/community.validator.js";

import {
  COMMUNITY_LOCAL_STORAGE_PROVIDER,
  getCommunityStoragePurpose,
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
  requireMatchingManifest,
  sha256,
  MAX_MANIFEST_BYTES,
} from "./media-storage-manifest.js";

import type {
  PersistedCommunityUpload,
} from "./media-repository.types.js";

import type {
  CommunityStorageProvider,
} from "./media-storage.types.js";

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

    // Write operations remain unavailable.

    async persist() {
      return unavailable();
    },

    retainUpload() {
      unavailable();
    },

    async discardUncommittedUpload() {
      return unavailable();
    },

    // FIX TS2741:
    // Required by the current storage interface.
    // Never delete using a read-only provider.

    async deleteCommittedCandidate() {
      return unavailable();
    },

  };

  return Object.freeze(provider);
}