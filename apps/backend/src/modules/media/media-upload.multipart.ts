// COMMUNITY CONNECT V1.2 — TASK 8.4.6
// Deliberately narrow multipart subset: exactly one browser FormData file part.
import { Buffer } from "node:buffer";
import { TextDecoder } from "node:util";
import type { Request } from "express";
import { CommunityError } from "../../errors/community.error.js";
import { getMediaMaxRequestBytes, MEDIA_UPLOAD_LIMITS } from "./media-file.limits.js";
import { createMediaUploadBudget } from "./media-upload-budget.js";
import { mediaDeclaredFileMetadataSchema, type MediaDeclaredFileMetadata } from "./media.validator.js";
import type { CommunityMediaPurpose } from "./media.types.js";

export interface ParsedMediaUpload {
  readonly metadata: MediaDeclaredFileMetadata;
  readonly bytes: Buffer;
}
function invalid(): never { throw new CommunityError("INVALID_REQUEST_BODY"); }
function unsupported(): never { throw new CommunityError("UNSUPPORTED_MEDIA_TYPE"); }

function boundaryOf(req: Request): string {
  if (req.headers["content-encoding"] !== undefined && req.headers["content-encoding"] !== "identity") unsupported();
  const value = req.headers["content-type"];
  if (typeof value !== "string" || value.length > 256) unsupported();
  const match = /^multipart\/form-data[ \t]*;[ \t]*boundary=(?:"([A-Za-z0-9'()+_,.\/:=?-]{1,70})"|([A-Za-z0-9'()+_.-]{1,70}))[ \t]*$/i.exec(value);
  const boundary = match?.[1] ?? match?.[2];
  if (!boundary) unsupported();
  return boundary;
}

// Never concatenate unbounded chunks or keep reading after a rejection.
// The route uses Connection: close for this endpoint, including early errors.
function readBody(req: Request, purpose: CommunityMediaPurpose, signal: AbortSignal,
  budget: ReturnType<typeof createMediaUploadBudget>): Promise<Buffer> {
  const max = getMediaMaxRequestBytes(purpose);
  const length = req.headers["content-length"];
  if (length !== undefined) {
    if (!/^[0-9]{1,16}$/.test(length)) invalid();
    if (Number(length) > max) throw new CommunityError("PAYLOAD_TOO_LARGE");
    if (Number(length) === 0) invalid();
  }
  if (signal.aborted || req.destroyed || req.readableEnded) invalid();
  return new Promise((resolve, reject) => {
    const body = Buffer.allocUnsafe(length === undefined ? max : Number(length));
    let offset = 0;
    let settled = false;
    const timer = setTimeout(() => fail(new CommunityError("INVALID_REQUEST_BODY")), MEDIA_UPLOAD_LIMITS.MAX_BODY_DURATION_MS);
    function cleanup(): void {
      clearTimeout(timer);
      req.off("data", onData); req.off("end", onEnd); req.off("aborted", onAbort); req.off("error", onError); req.off("close", onClose);
      signal.removeEventListener("abort", onAbort);
    }
    function fail(error: unknown): void {
      if (settled) return;
      settled = true; req.pause(); cleanup(); reject(error);
    }
    function onAbort(): void { fail(new CommunityError("INVALID_REQUEST_BODY")); }
    function onError(): void { onAbort(); }
    function onClose(): void { if (!req.complete) onAbort(); }
    function onData(chunk: unknown): void {
      try {
        if (!Buffer.isBuffer(chunk)) invalid();
        budget.addBodyBytes(chunk.length);
        if (chunk.length > body.length - offset) throw new CommunityError("PAYLOAD_TOO_LARGE");
        chunk.copy(body, offset); offset += chunk.length;
      } catch (error) { fail(error); }
    }
    function onEnd(): void {
      if (settled) return;
      if (!req.complete || (length !== undefined && Number(length) !== offset)) { onAbort(); return; }
      settled = true; cleanup(); resolve(body.subarray(0, offset));
    }
    req.on("error", onError); req.on("aborted", onAbort); req.on("close", onClose);
    req.on("end", onEnd); signal.addEventListener("abort", onAbort, { once: true });
    req.on("data", onData);
    if (signal.aborted) onAbort();
  });
}

export async function parseMediaMultipart(req: Request, purpose: CommunityMediaPurpose, signal: AbortSignal): Promise<ParsedMediaUpload> {
  const boundary = boundaryOf(req);
  const budget = createMediaUploadBudget(purpose);
  const body = await readBody(req, purpose, signal, budget);
  const start = Buffer.from(`--${boundary}\r\n`, "ascii");
  const end = Buffer.from(`\r\n--${boundary}--`, "ascii");
  if (!body.subarray(0, start.length).equals(start)) invalid();
  // Some clients omit the optional final CRLF. No epilogue is accepted.
  const last = body.subarray(-2).equals(Buffer.from("\r\n")) ? body.length - 2 : body.length;
  const endAt = last - end.length;
  if (endAt < start.length || !body.subarray(endAt, last).equals(end)) invalid();
  const headersEnd = body.indexOf("\r\n\r\n", start.length, "ascii");
  if (headersEnd < start.length || headersEnd - start.length > MEDIA_UPLOAD_LIMITS.MAX_PART_HEADER_BYTES || headersEnd + 4 >= endAt) invalid();
  const bytes = body.subarray(headersEnd + 4, endAt);
  // Reject any extra part/closing delimiter, even malformed ones. Conservative
  // rejection of boundary-like bytes inside an image is intentional.
  if (bytes.includes(Buffer.from(`\r\n--${boundary}`, "ascii"))) invalid();
  let headers: string;
  try { headers = new TextDecoder("utf-8", { fatal: true }).decode(body.subarray(start.length, headersEnd)); }
  catch { return invalid(); }
  const lines = headers.split("\r\n");
  if (lines.length !== 2 || lines.length > MEDIA_UPLOAD_LIMITS.MAX_PART_HEADER_PAIRS) invalid();
  const map = new Map<string, string>();
  for (const line of lines) {
    const match = /^([A-Za-z-]+):[ \t]*([^\r\n]+)$/.exec(line);
    if (!match?.[1] || match[2] === undefined) invalid();
    const key = match[1].toLowerCase();
    if (map.has(key) || (key !== "content-disposition" && key !== "content-type")) invalid();
    map.set(key, match[2]);
  }
  const disposition = map.get("content-disposition") ?? "";
  const name = /^form-data;[ \t]*name="file";[ \t]*filename="([^"\r\n]+)"$/i.exec(disposition)?.[1];
  if (!name) invalid();
  const parsed = mediaDeclaredFileMetadataSchema.safeParse({ originalName: name, declaredMimeType: map.get("content-type") });
  if (!parsed.success) invalid();
  budget.beginFile(MEDIA_UPLOAD_LIMITS.FILE_FIELD); budget.addFileBytes(bytes.length); budget.finish();
  return { metadata: parsed.data, bytes };
}
