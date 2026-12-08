// COMMUNITY CONNECT V1.2 — TASK 8.4.3
// Parser-neutral counters and process-local admission gate. The future HTTP
// boundary MUST hold a slot before reading a body and until processing settles.
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityMediaPurpose } from "./media.types.js";
import { getMediaUploadMaxBytes, getMediaMaxRequestBytes, MEDIA_UPLOAD_LIMITS } from "./media-file.limits.js";

let activeUploads = 0;

export async function withMediaUploadSlot<T>(work: () => Promise<T>): Promise<T> {
  if (activeUploads >= MEDIA_UPLOAD_LIMITS.MAX_ACTIVE_UPLOADS) throw new CommunityError("RATE_LIMIT_EXCEEDED");
  activeUploads += 1;
  try { return await work(); }
  finally { activeUploads -= 1; }
}

export interface MediaUploadBudget {
  addBodyBytes(count: number): void;
  beginFile(fieldName: string): void;
  addFileBytes(count: number): void;
  rejectField(): never;
  finish(): void;
}

function invalid(): never { throw new CommunityError("INVALID_REQUEST_BODY"); }

export function createMediaUploadBudget(purpose: CommunityMediaPurpose): MediaUploadBudget {
  const maxFile = getMediaUploadMaxBytes(purpose);
  const maxBody = getMediaMaxRequestBytes(purpose);
  let bodyBytes = 0;
  let fileBytes = 0;
  let started = false;
  let finished = false;
  let failed = false;
  function fail(): never { failed = true; return invalid(); }
  function oversized(): never { failed = true; throw new CommunityError("PAYLOAD_TOO_LARGE"); }
  function checkOpen(): void { if (failed || finished) fail(); }
  function checkCount(count: number): void {
    checkOpen();
    if (!Number.isSafeInteger(count) || count < 0) fail();
  }
  return Object.freeze({
    addBodyBytes(count: number): void {
      checkCount(count);
      if (count > maxBody - bodyBytes) oversized();
      bodyBytes += count;
    },
    beginFile(fieldName: string): void {
      checkOpen();
      if (started || fieldName !== MEDIA_UPLOAD_LIMITS.FILE_FIELD) fail();
      started = true;
    },
    addFileBytes(count: number): void {
      checkCount(count);
      if (!started) fail();
      if (count > maxFile - fileBytes) oversized();
      fileBytes += count;
    },
    rejectField(): never { return fail(); },
    finish(): void {
      checkOpen();
      if (!started || fileBytes === 0 || bodyBytes < fileBytes || bodyBytes - fileBytes > MEDIA_UPLOAD_LIMITS.MULTIPART_OVERHEAD_BYTES) fail();
      finished = true;
    },
  });
}
