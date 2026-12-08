import type { RequestHandler } from "express";
import { getAuthConfig } from "../../../config/auth.js";
import { setRefreshCookie } from "../session-http.middleware.js";
import { beginAdminMfaEnrollment, confirmAdminMfaEnrollment } from "./mfa-enrollment.service.js";
import { beginAdminMfaLogin } from "./mfa-login.service.js";
import { completeAdminMfaLogin } from "./mfa-session.service.js";
import { beginAdminMfaRecovery, confirmAdminMfaRecovery } from "./mfa-recovery.service.js";

// Express 5 forwards rejected promises to the MFA router error handler.
export const mfaEnrollmentStartController: RequestHandler = async (req, res) => {
  const result = await beginAdminMfaEnrollment(req.body);
  res.status(200).json({ enrollmentToken: result.enrollmentToken,
    expiresAt: result.expiresAt, secret: result.secret, authenticatorUri: result.authenticatorUri });
};
export const mfaEnrollmentConfirmController: RequestHandler = async (req, res) => {
  const result = await confirmAdminMfaEnrollment(req.body);
  res.status(200).json({ status: result.status, recoveryCodes: result.recoveryCodes,
    signInRequired: result.signInRequired });
};
export const mfaLoginController: RequestHandler = async (req, res) => {
  const result = await beginAdminMfaLogin(req.body);
  res.status(200).json({ status: result.status, challengeToken: result.challengeToken,
    expiresAt: result.expiresAt, method: result.method });
};
export const mfaLoginVerifyController: RequestHandler = async (req, res) => {
  const config = getAuthConfig();
  const result = await completeAdminMfaLogin(req.body, {
    ipAddress: req.ip ?? null, userAgent: req.get("User-Agent") ?? null,
  });
  // Only a committed, MFA-verified login may set the existing HttpOnly cookie.
  // Never serialize internal LoginResult or its refresh token.
  setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt, config);
  const { user, session, accessToken, tokenType, expiresIn } = result.response;
  res.status(200).json({ user, session, accessToken, tokenType, expiresIn });
};
export const mfaRecoveryStartController: RequestHandler = async (req, res) => {
  const result = await beginAdminMfaRecovery(req.body);
  res.status(200).json({ status: result.status, challengeToken: result.challengeToken,
    expiresAt: result.expiresAt, method: result.method });
};
export const mfaRecoveryConfirmController: RequestHandler = async (req, res) => {
  const result = await confirmAdminMfaRecovery(req.body);
  res.status(200).json({ status: result.status, enrollmentToken: result.enrollmentToken,
    expiresAt: result.expiresAt, secret: result.secret, authenticatorUri: result.authenticatorUri });
};
