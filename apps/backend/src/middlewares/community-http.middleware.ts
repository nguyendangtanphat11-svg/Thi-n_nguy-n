// COMMUNITY CONNECT V1.2 — TASK 8.2.9
// Route-scoped HTTP boundary. Do not mount these parsers globally.
import express from "express";
import type { Request, RequestHandler } from "express";
import { CommunityError } from "../errors/community.error.js";
import {
  optionalAuthentication,
  requireAuthentication,
} from "./authentication.middleware.js";
import {
  communityRateLimits,
  type CommunityRateLimitGroup,
} from "./community-rate-limit.middleware.js";

// Application-level limit: accommodates the validated 10,000-code-point post
// even when supplementary characters are encoded as JSON surrogate escapes.
// Binary uploads require a separately reviewed parser in Task 8.4.
export const COMMUNITY_JSON_LIMIT_BYTES = 128 * 1024;

const jsonParser = express.json({
  limit: COMMUNITY_JSON_LIMIT_BYTES,
  strict: true,
  inflate: false,
  type: "application/json",
});

const noStore: RequestHandler = (_request, response, next): void => {
  response.setHeader("Cache-Control", "no-store");
  response.vary("Authorization");
  next();
};

function hasBody(request: Request): boolean {
  const length = request.headers["content-length"];
  return request.headers["transfer-encoding"] !== undefined ||
    (length !== undefined && !/^0+$/.test(length));
}

const requireJson: RequestHandler = (request, _response, next): void => {
  if (!hasBody(request)) {
    next(new CommunityError("INVALID_REQUEST_BODY"));
    return;
  }
  if (!request.is("application/json")) {
    next(new CommunityError("UNSUPPORTED_MEDIA_TYPE"));
    return;
  }
  next();
};

const requireParsedObject: RequestHandler = (request, _response, next): void => {
  const body: unknown = request.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    next(new CommunityError("INVALID_REQUEST_BODY"));
    return;
  }
  next();
};

const requireNoBody: RequestHandler = (request, _response, next): void => {
  if (hasBody(request) || request.body !== undefined) {
    next(new CommunityError("INVALID_REQUEST_BODY"));
    return;
  }
  next();
};

export type CommunityReadGroup = Extract<CommunityRateLimitGroup, "read" | "search" | "messengerRead">;
export type CommunityWriteGroup = Exclude<CommunityRateLimitGroup, CommunityReadGroup | "mediaUpload">;
export type CommunityReadAuthentication = "required" | "optional";
export type CommunityWriteBody = "json" | "none";

// Explicit opt-in to guest access. The caller must still apply resource policy.
export function communityReadMiddleware(
  group: CommunityReadGroup,
  authentication: CommunityReadAuthentication = "required",
): RequestHandler[] {
  if (group !== "read" && group !== "search" && group !== "messengerRead") throw new Error("Invalid community read group.");
  if (authentication !== "required" && authentication !== "optional") throw new Error("Invalid community authentication mode.");
  if (group === "messengerRead" && authentication !== "required") throw new Error("Messenger reads require authentication.");
  const limits = communityRateLimits[group];
  return [noStore, limits.ip,
    authentication === "optional" ? optionalAuthentication : requireAuthentication,
    limits.account, requireNoBody];
}

// All JSON/bodyless writes require a verified principal. These functions do
// not grant resource-level permissions. Append validators and service checks.
export function communityWriteMiddleware(
  group: CommunityWriteGroup,
  body: CommunityWriteBody,
): RequestHandler[] {
  if (group !== "profileWrite" && group !== "postWrite" && group !== "commentWrite" &&
      group !== "messengerStart" && group !== "messengerSend" && group !== "interaction" && group !== "relationship" && group !== "reportWrite" && group !== "moderation") {
    throw new Error("Invalid community write group.");
  }
  if (body !== "json" && body !== "none") throw new Error("Invalid community body mode.");
  const limits = communityRateLimits[group];
  const boundary = [noStore, limits.ip, requireAuthentication, limits.account];
  return body === "json"
    ? [...boundary, requireJson, jsonParser, requireParsedObject]
    : [...boundary, requireNoBody];
}
