import {
  S3Client,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";

import {
  getCommunityStoragePurpose,
} from "./media-storage-key.js";

import {
  parseStorageManifest,
  MAX_MANIFEST_BYTES,
} from "./media-storage-manifest.js";

import type {
  MediaRepositoryCandidate,
} from "./media-repository.types.js";

// PROD-02.5.4C
// Audit-backed deletion queue. No file contents or backup copies.

const QUEUED = "R2_MEDIA_DELETE_QUEUED";
const COMPLETED = "R2_MEDIA_DELETE_COMPLETED";

type DeletePayload = {
  account: string;
  bucket: string;
  key: string;
  ownerId: string;
  sha256: string;
};

function enabled(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.PROD_R2_WRITE_ENABLED === "true" &&
    process.env.PROD_R2_READ_ENABLED === "true" && process.env.PROD_R2_DELETE_QUEUE_ENABLED === "true"
  );
}

function unavailable(): never {
  throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
}

function validPayload(value: unknown): value is DeletePayload {

  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) return false;

  const x = value as Partial<DeletePayload>;

  return (
    typeof x.account === "string" &&
    /^[a-f0-9]{32}$/i.test(x.account) &&
    typeof x.bucket === "string" &&
    /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(x.bucket) &&
    typeof x.key === "string" &&
    getCommunityStoragePurpose(x.key) != null &&
    typeof x.ownerId === "string" &&
    /^[1-9][0-9]{0,19}$/.test(x.ownerId) &&
    typeof x.sha256 === "string" &&
    /^[a-f0-9]{64}$/.test(x.sha256)
  );
}

// Call from the authorized deletion transaction AFTER
// the media_files row is deleted, BEFORE transaction commit.
// verifiedHash must come from verified storage bytes.

export async function enqueueR2MediaDelete(
  tx: Prisma.TransactionClient,
  candidate: MediaRepositoryCandidate,
  actorId: bigint,
  verifiedHash: string,
): Promise<void> {

  if (!enabled()) unavailable();

  if (candidate.storage.provider !== "LOCAL") {
    unavailable();
  }

  const details: DeletePayload = {
    account: process.env.R2_ACCOUNT_ID ?? "",
    bucket: process.env.R2_BUCKET_NAME ?? "",
    key: candidate.storage.key,
    ownerId: String(candidate.facts.uploader.id),
    sha256: verifiedHash,
  };

  if (
    !validPayload(details) ||
    getCommunityStoragePurpose(details.key) !== candidate.purpose
  ) unavailable();

  const existing = await tx.media_files.findFirst({
    where: {
      OR: [
        { id: candidate.facts.id },
        { storage_key: details.key },
      ],
    },
    select: { id: true },
  });

  if (existing !== null) {
    throw new CommunityError("CONFLICT");
  }

  await tx.audit_logs.create({
    data: {
      actor_id: actorId,
      action: QUEUED,
      entity_type: "R2_MEDIA_DELETE",
      entity_id: candidate.facts.id,
      details,
    },
    select: { id: true },
  });
}

function missing(error: unknown): boolean {

  const e = error as {
    name?: string;
    $metadata?: {
      httpStatusCode?: number;
    };
  };

  return (
    e?.$metadata?.httpStatusCode === 404 ||
    e?.name === "NotFound" ||
    e?.name === "NoSuchKey"
  );
}

function writerConfig() {

  const account = process.env.R2_ACCOUNT_ID;
  const bucket = process.env.R2_BUCKET_NAME;
  const accessKeyId = process.env.R2_WRITE_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_WRITE_SECRET_ACCESS_KEY;

  if (
    !account ||
    !/^[a-f0-9]{32}$/i.test(account) ||
    !bucket ||
    !accessKeyId ||
    !secretAccessKey
  ) unavailable();

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${account}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: true,
    maxAttempts: 2,
  });

  return { client, bucket };
}

type QueueRow = {
  id: bigint;
  entity_id: bigint | null;
  details: Prisma.JsonValue | null;
};

let running = false;

// Internal worker only. Never expose as a public API.
// The startup scheduler is connected in the next integration.

export async function drainR2MediaDeletes(
  afterId: bigint = 0n,
) {

  if (!enabled() || running) {
    return {
      processed: 0,
      completed: 0,
      failed: 0,
      nextId: afterId,
    };
  }

  running = true;

  let processed = 0;
  let completed = 0;
  let failed = 0;
  let nextId = afterId;

  let client: S3Client | undefined;

  try {

    const db = getPrismaClient();
    const writer = writerConfig();

    client = writer.client;

    const bucket = writer.bucket;

    const jobs = await db.$queryRaw<QueueRow[]>`
      SELECT q.id, q.entity_id, q.details
      FROM audit_logs q
      WHERE q.action = ${QUEUED}
        AND q.entity_type = 'R2_MEDIA_DELETE'
        AND q.id > ${afterId}
        AND NOT EXISTS (
          SELECT 1
          FROM audit_logs c
          WHERE c.action = ${COMPLETED}
            AND c.entity_type = 'R2_MEDIA_DELETE_JOB'
            AND c.entity_id = q.id
        )
      ORDER BY q.id
      LIMIT 20
    `;

    async function exists(key: string): Promise<boolean> {

      try {

        await writer.client.send(
          new HeadObjectCommand({
            Bucket: bucket,
            Key: key,
          }),
          { abortSignal: AbortSignal.timeout(20000) },
        );

        return true;

      } catch (error) {

        if (missing(error)) return false;

        throw error;
      }
    }

    async function remove(key: string): Promise<void> {

      await writer.client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
        { abortSignal: AbortSignal.timeout(20000) },
      );

      if (await exists(key)) unavailable();
    }

    for (const job of jobs) {

      nextId = job.id;
      processed++;

      try {

        if (
          job.entity_id === null ||
          !validPayload(job.details)
        ) unavailable();

        const mediaId = job.entity_id;
        const payload = job.details;

        if (
          payload.account !== process.env.R2_ACCOUNT_ID ||
          payload.bucket !== bucket
        ) {
          unavailable();
        }

        async function assertUnreferenced() {

          const row = await db.media_files.findFirst({
            where: {
              OR: [
                { id: mediaId },
                { storage_key: payload.key },
              ],
            },
            select: { id: true },
          });

          if (row !== null) {
            throw new CommunityError("CONFLICT");
          }
        }

        await assertUnreferenced();

        const key = payload.key;
        const manifestKey = `${key}.manifest.json`;

        const dataExists = await exists(key);
        const manifestExists = await exists(manifestKey);

        // Refuse an unidentified object.
        if (dataExists && !manifestExists) {
          unavailable();
        }

        if (manifestExists) {

          const response = await writer.client.send(
            new GetObjectCommand({
              Bucket: bucket,
              Key: manifestKey,
            }),
            { abortSignal: AbortSignal.timeout(20000) },
          );

          if (
            !response.Body ||
            typeof response.ContentLength !== "number" ||
            response.ContentLength < 1 ||
            response.ContentLength > MAX_MANIFEST_BYTES
          ) unavailable();

          const bytes = Buffer.from(
            await response.Body.transformToByteArray()
          );

          const manifest = parseStorageManifest(bytes);

          if (
            manifest.key !== key ||
            manifest.ownerId !== payload.ownerId ||
            manifest.sha256 !== payload.sha256 ||
            manifest.provider !== "LOCAL" ||
            manifest.purpose !== getCommunityStoragePurpose(key)
          ) unavailable();

          if (dataExists) {

            // Verify actual content against the queued hash.
            const data = await writer.client.send(
              new GetObjectCommand({
                Bucket: bucket,
                Key: key,
              }),
              { abortSignal: AbortSignal.timeout(30000) },
            );

            if (
              !data.Body ||
              typeof data.ContentLength !== "number" ||
              BigInt(data.ContentLength) !== BigInt(manifest.fileSize)
            ) unavailable();

            const { createHash } = await import("node:crypto");

            const actual = Buffer.from(
              await data.Body.transformToByteArray()
            );

            if (
              BigInt(actual.length) !== BigInt(manifest.fileSize) ||
              createHash("sha256").update(actual).digest("hex")
                !== payload.sha256
            ) unavailable();

            await assertUnreferenced();
            await remove(key);
          }

          await assertUnreferenced();
          await remove(manifestKey);
        }

        await db.audit_logs.create({
          data: {
            actor_id: null,
            action: COMPLETED,
            entity_type: "R2_MEDIA_DELETE_JOB",
            entity_id: job.id,
            details: {
              mediaId: String(mediaId),
              status: "DELETED",
            },
          },
          select: { id: true },
        });

        completed++;

      } catch {

        failed++;

        console.error(
          "[R2_DELETE] Pending reconciliation.",
          { jobId: String(job.id) },
        );
      }
    }

    return {
      processed,
      completed,
      failed,
      nextId,
    };

  } finally {

    client?.destroy();

    running = false;
  }
}

// FIX-PROD-02.5.4D.1
export function startR2MediaDeleteWorker(): () => void {

  if (!enabled()) return () => {};

  let stopped = false;
  let cursor = 0n;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function tick() {

    if (stopped) return;

    try {

      const result = await drainR2MediaDeletes(cursor);

      cursor = result.processed < 20
        ? 0n
        : result.nextId;

      if (result.processed > 0) {
        console.info("[R2_DELETE_WORKER]", {
          processed: result.processed,
          completed: result.completed,
          failed: result.failed,
        });
      }

    } catch {

      cursor = 0n;
      console.error("[R2_DELETE_WORKER] Queue unavailable.");

    } finally {

      if (!stopped) {

        timer = setTimeout(
          () => void tick(),
          60_000
        );

        timer.unref();
      }
    }
  }

  timer = setTimeout(() => void tick(), 10_000);
  timer.unref();

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
