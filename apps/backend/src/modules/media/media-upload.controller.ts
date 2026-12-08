// COMMUNITY CONNECT V1.2 — TASK 8.4.6
import type { RequestHandler } from "express";
import { AuthError } from "../../errors/auth.error.js";
import { CommunityError } from "../../errors/community.error.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { mediaUploadParamsSchema } from "./media.validator.js";
import { parseMediaMultipart } from "./media-upload.multipart.js";
import { withMediaUploadSlot } from "./media-upload-budget.js";
import { uploadCommunityMedia } from "./media-upload.service.js";

export const uploadMediaController: RequestHandler = async (req, res, next): Promise<void> => {
  const abort = new AbortController();
  const onClose = () => { if (!res.writableFinished) abort.abort(); };
  const onAbort = () => abort.abort();
  res.once("close", onClose); req.once("aborted", onAbort);
  let stage = "request-parameters";
  try {
    if (req.destroyed || res.destroyed) abort.abort();
    const parsed = mediaUploadParamsSchema.safeParse(req.params);
    if (!parsed.success || Object.keys(req.query).length !== 0 || req.body !== undefined) {
      throw new CommunityError("INVALID_REQUEST_BODY");
    }
    const actor = getCommunityActor(req);
    const purpose = parsed.data.purpose;
    stage = "authorization-or-budget";
    const receipt = await withMediaUploadSlot(() => uploadCommunityMedia(actor, purpose,
      async () => {
        stage = "multipart";
        const file = await parseMediaMultipart(req, purpose, abort.signal);
        stage = "validation-storage-or-database";
        return file;
      }, abort.signal));
    if (!res.destroyed && !abort.signal.aborted) res.status(201).json(receipt);
  } catch (error) {
    // Development diagnostics contain only fixed stage and error codes.
    if (process.env.NODE_ENV === "development" && error instanceof CommunityError) {
      console.warn("[MEDIA_UPLOAD]", { stage, code: error.code });
    }
    if (!res.destroyed && !res.headersSent) {
      next(error instanceof CommunityError || error instanceof AuthError
        ? error : new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE"));
    }
  } finally {
    res.off("close", onClose); req.off("aborted", onAbort);
  }
};
