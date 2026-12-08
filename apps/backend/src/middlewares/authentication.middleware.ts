import type { Request, RequestHandler } from "express";
import { AuthError } from "../errors/auth.error.js";
import { getSessionAccessPolicyFailure } from "../modules/auth/session.repository.js";
import { readBearerToken } from "../modules/auth/session-http.middleware.js";
import { authenticateSession } from "../modules/auth/session.service.js";
import type { SessionPrincipal } from "../modules/auth/session.repository.js";
import type { CommunityActor } from "../modules/community/community.types.js";

const authenticatedRequests = new WeakMap<Request, SessionPrincipal>();
const optionalGuestRequests = new WeakSet<Request>();

function authenticationRequired(): AuthError {
  return new AuthError(
    "INVALID_ACCESS_TOKEN", 401,
    "Phiên xác thực không hợp lệ hoặc đã hết hạn.",
  );
}

export function validatePrincipalAccess(principal: SessionPrincipal): void {
  if (getSessionAccessPolicyFailure(principal) !== null) {
    throw authenticationRequired();
  }
}

export function getAuthenticatedPrincipal(req: Request): SessionPrincipal {
  const principal = authenticatedRequests.get(req);
  if (!principal) throw authenticationRequired();
  return principal;
}

export function isAuthenticated(req: Request): boolean {
  return authenticatedRequests.has(req);
}

export const requireAuthentication: RequestHandler = async (req, res, next): Promise<void> => {
  try {
    res.setHeader("Cache-Control", "no-store");
    optionalGuestRequests.delete(req);
    authenticatedRequests.delete(req);
    const accessToken = readBearerToken(req);
    const principal = await authenticateSession(accessToken);
    validatePrincipalAccess(principal);
    authenticatedRequests.set(req, principal);
  } catch (error: unknown) {
    authenticatedRequests.delete(req);
    next(error);
    return;
  }
  next();
};

// ==================================================
// TASK 8.2.6 — OPTIONAL AUTHENTICATION
// ==================================================

// Only a request with no Authorization header may become a guest.
// Reject duplicate headers before Node's normalized header view can hide them.
// A supplied credential always uses the existing mandatory session pipeline.
export const optionalAuthentication: RequestHandler = (req, res, next) => {
  optionalGuestRequests.delete(req);
  authenticatedRequests.delete(req);
  res.setHeader("Cache-Control", "no-store");
  res.vary("Authorization");

  let authorizationHeaderCount = 0;
  for (let index = 0; index < req.rawHeaders.length; index += 2) {
    if (req.rawHeaders[index]?.toLowerCase() === "authorization") {
      authorizationHeaderCount += 1;
    }
  }

  if (authorizationHeaderCount > 1) {
    next(authenticationRequired());
    return;
  }

  const authorization = req.headers.authorization;
  if (authorizationHeaderCount === 0 && authorization === undefined) {
    optionalGuestRequests.add(req);
    next();
    return;
  }

  if (typeof authorization !== "string" || authorization.trim().length === 0) {
    next(authenticationRequired());
    return;
  }

  // Forward authentication failures and infrastructure errors as-is.
  // Never downgrade an invalid credential or an MFA-required account to guest.
  return requireAuthentication(req, res, next);
};

// Use only after requireAuthentication or optionalAuthentication.
// A route that forgot to mount either middleware fails closed.
export function getCommunityActor(req: Request): CommunityActor {
  const principal = authenticatedRequests.get(req);
  if (principal !== undefined) {
    return { kind: "AUTHENTICATED", principal };
  }
  if (optionalGuestRequests.has(req)) {
    return { kind: "GUEST" };
  }
  throw authenticationRequired();
}
