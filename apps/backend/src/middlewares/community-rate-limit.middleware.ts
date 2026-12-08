// COMMUNITY CONNECT V1.2 — TASK 8.2.8
// Community rate limits. Existing authentication limiters remain unchanged.
// Mount a group's ip middleware BEFORE authentication/body parsing, and its
// account middleware AFTER authentication, before validation or controllers.
import type { RequestHandler } from "express";
import { isIP } from "node:net";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import type { ApiErrorResponseDto } from "@community-connect/api-contracts";
import { COMMUNITY_ERROR_DEFINITIONS } from "../errors/community.error.js";
import {
  getAuthenticatedPrincipal,
  getCommunityActor,
} from "./authentication.middleware.js";

interface CommunityRateLimitRule {
  readonly windowMs: number;
  readonly ipLimit: number;
  readonly accountLimit: number;
  readonly allowGuest: boolean;
}

const MINUTE = 60_000;

// Application defaults, not database constraints. Review in Task 8.11.
// Each group shares its budget across every route using the same instance.
export const COMMUNITY_RATE_LIMIT_CONFIG = Object.freeze({
  messengerRead: Object.freeze({ windowMs: MINUTE, ipLimit: 240, accountLimit: 120, allowGuest: false }),
  messengerStart: Object.freeze({ windowMs: MINUTE, ipLimit: 60, accountLimit: 20, allowGuest: false }),
  messengerSend: Object.freeze({ windowMs: MINUTE, ipLimit: 180, accountLimit: 60, allowGuest: false }),
  read: Object.freeze({ windowMs: MINUTE, ipLimit: 180, accountLimit: 90, allowGuest: true }),
  search: Object.freeze({ windowMs: MINUTE, ipLimit: 60, accountLimit: 30, allowGuest: true }),
  profileWrite: Object.freeze({ windowMs: 15 * MINUTE, ipLimit: 60, accountLimit: 15, allowGuest: false }),
  postWrite: Object.freeze({ windowMs: 15 * MINUTE, ipLimit: 60, accountLimit: 15, allowGuest: false }),
  commentWrite: Object.freeze({ windowMs: MINUTE, ipLimit: 60, accountLimit: 15, allowGuest: false }),
  interaction: Object.freeze({ windowMs: MINUTE, ipLimit: 180, accountLimit: 60, allowGuest: false }),
  relationship: Object.freeze({ windowMs: MINUTE, ipLimit: 90, accountLimit: 30, allowGuest: false }),
  mediaUpload: Object.freeze({ windowMs: 15 * MINUTE, ipLimit: 60, accountLimit: 15, allowGuest: false }),
  moderation: Object.freeze({ windowMs: 15 * MINUTE, ipLimit: 60, accountLimit: 30, allowGuest: false }),
  reportWrite: Object.freeze({ windowMs: 15 * MINUTE, ipLimit: 40, accountLimit: 10, allowGuest: false }),
} satisfies Record<string, CommunityRateLimitRule>);

export type CommunityRateLimitGroup = keyof typeof COMMUNITY_RATE_LIMIT_CONFIG;

export interface CommunityRateLimitPair {
  readonly ip: RequestHandler;
  readonly account: RequestHandler;
}

// No raw errors, IP addresses, tokens, or account identifiers in the response.
const rateLimitResponse: RequestHandler = (_request, response): void => {
  const definition = COMMUNITY_ERROR_DEFINITIONS.RATE_LIMIT_EXCEEDED;
  const body: ApiErrorResponseDto = {
    error: { code: "RATE_LIMIT_EXCEEDED", message: definition.message },
  };
  response.setHeader("Cache-Control", "no-store");
  // express-rate-limit supplies Retry-After when the request is blocked.
  response.status(definition.statusCode).json(body);
};

function createCommunityRateLimitPair(
  group: CommunityRateLimitGroup,
): CommunityRateLimitPair {
  const rule: CommunityRateLimitRule = COMMUNITY_RATE_LIMIT_CONFIG[group];
  const common = {
    windowMs: rule.windowMs,
    statusCode: 429,
    standardHeaders: "draft-8" as const,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
    passOnStoreError: false,
    validate: true,
    handler: rateLimitResponse,
  };

  // Prefer Express's trusted-proxy-resolved IP. Fall back to the actual socket peer.
  // Requests with no valid address share a conservative bucket; never skip the limiter.
  // Never trust X-Forwarded-For directly or change app trust proxy here.
  // Development only: retain both independent budgets; production/test defaults unchanged.
  const readMultiplier = group === "read" && process.env.NODE_ENV === "development" ? 2 : 1;
  const ip = rateLimit({
    ...common,
    limit: rule.ipLimit * readMultiplier,
    identifier: `community-${group}-ip`,
    keyGenerator: (request): string => {
      const resolved = request.ip;
      if (typeof resolved === "string" && isIP(resolved) !== 0) {
        return ipKeyGenerator(resolved);
      }
      const peer = request.socket?.remoteAddress;
      if (typeof peer === "string" && isIP(peer) !== 0) {
        return ipKeyGenerator(peer);
      }
      return "community-ip:unresolved";
    },
  });

  // Use a separate in-memory store per group and per dimension.
  // The account key comes only from a server-verified session, never input.
  const account = rateLimit({
    ...common,
    limit: rule.accountLimit * readMultiplier,
    identifier: `community-${group}-account`,
    skip: (request): boolean => {
      if (rule.allowGuest) {
        // A missing authentication middleware is an error, not guest access.
        return getCommunityActor(request).kind === "GUEST";
      }
      // Write groups require a verified principal even if mounted incorrectly.
      getAuthenticatedPrincipal(request);
      return false;
    },
    keyGenerator: (request): string => {
      const principal = getAuthenticatedPrincipal(request);
      return `community-user:${principal.user.id}`;
    },
  });

  return Object.freeze({ ip, account });
}

// Instantiate once per process. Reuse these instances, never create one
// limiter per request or separate instances for aliases of the same action.
// These memory stores are intentionally single-process defaults; a distributed
// store and edge protections require a separate deployment decision.
export const communityRateLimits = Object.freeze({
  messengerRead: createCommunityRateLimitPair("messengerRead"),
  messengerStart: createCommunityRateLimitPair("messengerStart"),
  messengerSend: createCommunityRateLimitPair("messengerSend"),
  read: createCommunityRateLimitPair("read"),
  search: createCommunityRateLimitPair("search"),
  profileWrite: createCommunityRateLimitPair("profileWrite"),
  postWrite: createCommunityRateLimitPair("postWrite"),
  commentWrite: createCommunityRateLimitPair("commentWrite"),
  interaction: createCommunityRateLimitPair("interaction"),
  relationship: createCommunityRateLimitPair("relationship"),
  mediaUpload: createCommunityRateLimitPair("mediaUpload"),
  moderation: createCommunityRateLimitPair("moderation"),
  reportWrite: createCommunityRateLimitPair("reportWrite"),
});
