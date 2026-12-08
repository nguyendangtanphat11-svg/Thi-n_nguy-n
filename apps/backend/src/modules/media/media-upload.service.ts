// COMMUNITY CONNECT V1.2 — TASK 8.4.6
import type { CommunityMediaUploadResponseDto } from "@community-connect/api-contracts";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { toCommunityMediaUploadResponseDto } from "./media.dto.js";
import { withMediaAuthorizedRead, withMediaWrite } from "./media.repository.js";
import { authorizeMediaUpload } from "./media-upload.authorization.js";
import type { ParsedMediaUpload } from "./media-upload.multipart.js";
import type { CommunityMediaPurpose } from "./media.types.js";

import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { requireMediaUploadEnabled } from "./media-write.config.js";
export { requireMediaUploadEnabled } from "./media-write.config.js";

function ensureConnected(signal: AbortSignal): void {
  if (signal.aborted) throw new CommunityError("INVALID_REQUEST_BODY");
}
export async function uploadCommunityMedia(actor: CommunityActor, purpose: CommunityMediaPurpose,
  read: () => Promise<ParsedMediaUpload>, signal: AbortSignal): Promise<CommunityMediaUploadResponseDto> {
  requireMediaUploadEnabled();
  const ownerId = await withMediaAuthorizedRead(actor, (repo, freshActor) => authorizeMediaUpload(repo, freshActor, purpose));
  ensureConnected(signal);
  const file = await read();
  ensureConnected(signal);
  // Multipart parsing can take time; recheck the session before disk/decode work.
  requireMediaUploadEnabled();
  const confirmedOwnerId = await withMediaAuthorizedRead(actor, (repo, freshActor) => authorizeMediaUpload(repo, freshActor, purpose));
  if (confirmedOwnerId !== ownerId) throw new CommunityError("FORBIDDEN");
  ensureConnected(signal);
  // Load native decoder/storage only after opt-in and authorization.
  const { persistCommunityUpload, retainCommunityUpload, discardUncommittedCommunityUpload } = await import("./media-storage.service.js");
  const receipt = await persistCommunityUpload(ownerId, purpose, file.metadata, file.bytes, signal);
  let writeAttempted = false;
  try {
    ensureConnected(signal);
    const response = await withMediaWrite(actor, async (repo, freshActor) => {
      const freshOwnerId = await authorizeMediaUpload(repo, freshActor, purpose);
      if (freshOwnerId !== ownerId || receipt.ownerId !== ownerId) throw new CommunityError("FORBIDDEN");
      ensureConnected(signal);
      // Once create may have executed, any transaction rejection is treated as
      // uncertain. Never delete bytes that might be referenced by a committed row.
      writeAttempted = true;
      const mediaId = await repo.createPendingUpload(ownerId, receipt.upload);
      if (purpose === "POST") requirePostWriteEnabled();
      ensureConnected(signal);
      return toCommunityMediaUploadResponseDto(mediaId);
    });
    await retainCommunityUpload(receipt);
    return response;
  } catch (error) {
    try {
      if (writeAttempted) await retainCommunityUpload(receipt);
      else await discardUncommittedCommunityUpload(receipt, "CONFIRMED_NOT_COMMITTED");
    } catch {
      console.error("[MEDIA] Upload cleanup requires reconciliation.");
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }
    if (writeAttempted) console.error("[MEDIA] Upload database outcome requires reconciliation.");
    throw error;
  }
}
