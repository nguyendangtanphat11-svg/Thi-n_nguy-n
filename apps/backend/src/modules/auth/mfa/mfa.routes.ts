import { requireAuthentication } from "../../../middlewares/authentication.middleware.js";
import { provisionAdminController } from "./admin-provision.controller.js";
import express, { Router } from "express";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { isAllowedOrigin } from "../../../config/allowed-origins.js";
import { isAdminMfaEnabled, MfaConfigurationError } from "../../../config/mfa.js";
import { AuthError } from "../../../errors/auth.error.js";
import { AccountRateLimitError } from "../account-rate-limit.service.js";
import { noAuthCache, protectCookieRequest } from "../session-http.middleware.js";
import {
  mfaEnrollmentStartController, mfaEnrollmentConfirmController,
  mfaLoginController, mfaLoginVerifyController,
  mfaRecoveryStartController, mfaRecoveryConfirmController,
} from "./mfa.controller.js";

export const mfaRouter = Router();
const fail = (res: Parameters<RequestHandler>[1], status: number, code: string, message: string): void => {
  res.status(status).json({ error: { code, message } });
};
const unavailable = (res: Parameters<RequestHandler>[1]): void => {
  fail(res, 503, "MFA_SERVICE_UNAVAILABLE", "Dịch vụ MFA chưa khả dụng.");
};

// One IP budget shared by all MFA actions. Existing account limiter and DB
// failure counters remain authoritative for password and factor verification.
// The default store is process-local; shared durable limits are needed at scale.
const mfaIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30,
  statusCode: 429, standardHeaders: "draft-8", legacyHeaders: false,
  skipSuccessfulRequests: false, skipFailedRequests: false,
  passOnStoreError: false, validate: true,
  handler: (_req, res) => fail(res, 429, "RATE_LIMIT_EXCEEDED", "Quá nhiều yêu cầu. Vui lòng thử lại sau."),
});

const gate: RequestHandler = (req, res, next) => {
  // Only HTTPS except local development/test with a direct loopback peer.
  const peer = req.socket.remoteAddress;
  const loopback = peer === "127.0.0.1" || peer === "::1" || peer === "::ffff:127.0.0.1";
  const localHost = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(req.hostname);
  const localMode = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
  if (!req.secure && !(localMode && loopback && localHost)) {
    fail(res, 403, "AUTH_REQUEST_FORBIDDEN", "Yêu cầu xác thực không được phép."); return;
  }
  // MFA v1 is Web-only. Require an exact configured browser Origin, in
  // addition to the existing custom header and fetch-site checks.
  if (!isAllowedOrigin(req.get("Origin"))) {
    fail(res, 403, "AUTH_REQUEST_FORBIDDEN", "Yêu cầu xác thực không được phép."); return;
  }
  if (!isAdminMfaEnabled()) { unavailable(res); return; }
  if (Object.keys(req.query).length !== 0) {
    fail(res, 400, "VALIDATION_ERROR", "API MFA không nhận query parameters."); return;
  }
  next();
};
const requireJson: RequestHandler = (req, res, next) => {
  if (!req.is("application/json")) {
    fail(res, 415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type phải là application/json."); return;
  }
  next();
};
const parseJson = express.json({ limit: "16kb", strict: true, inflate: false });

mfaRouter.use(noAuthCache);
mfaRouter.use((_req, res, next) => { res.vary("Origin"); next(); });
mfaRouter.use(mfaIpLimiter);
mfaRouter.use(gate, protectCookieRequest);
mfaRouter.post("/enrollment/start", requireJson, parseJson, mfaEnrollmentStartController);
mfaRouter.post("/enrollment/confirm", requireJson, parseJson, mfaEnrollmentConfirmController);
mfaRouter.post("/login", requireJson, parseJson, mfaLoginController);
mfaRouter.post("/login/verify", requireJson, parseJson, mfaLoginVerifyController);
mfaRouter.post("/recovery/start", requireJson, parseJson, mfaRecoveryStartController);
mfaRouter.post("/recovery/confirm", requireJson, parseJson, mfaRecoveryConfirmController);
mfaRouter.post("/admin-accounts", requireAuthentication, requireJson, parseJson, provisionAdminController);
// No public bootstrap issuance endpoint; no fallback into other authentication routes.
mfaRouter.use((_req, res) => fail(res, 404, "NOT_FOUND", "Không tìm thấy API MFA."));

const handleMfaError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) { next(error); return; }
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  if (error instanceof AccountRateLimitError) {
    res.setHeader("Retry-After", String(error.retryAfter));
    fail(res, 429, "RATE_LIMIT_EXCEEDED", "Quá nhiều yêu cầu. Vui lòng thử lại sau."); return;
  }
  if (error instanceof MfaConfigurationError) { unavailable(res); return; }
  if (error instanceof ZodError) {
    // Do not expose issue input, unknown keys, request content or secret values.
    fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ."); return;
  }
  if (error instanceof AuthError) {
    if (error.statusCode === 401) {
      fail(res, 401, "INVALID_CREDENTIALS", "Thông tin xác thực không hợp lệ hoặc đã hết hạn."); return;
    }
    if (error.statusCode === 403) {
      fail(res, 403, "FORBIDDEN", "Yêu cầu xác thực không được phép."); return;
    }
    fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ."); return;
  }
  const type = typeof error === "object" && error !== null && "type" in error ? error.type : undefined;
  if (type === "entity.parse.failed") { fail(res, 400, "INVALID_JSON", "JSON không hợp lệ."); return; }
  if (type === "request.aborted" || type === "request.size.invalid") {
    fail(res, 400, "INVALID_REQUEST_BODY", "Request body không hợp lệ."); return;
  }
  if (type === "entity.too.large") { fail(res, 413, "PAYLOAD_TOO_LARGE", "Dữ liệu vượt quá giới hạn."); return; }
  if (type === "encoding.unsupported" || type === "charset.unsupported") {
    fail(res, 415, "UNSUPPORTED_MEDIA_TYPE", "Định dạng mã hóa không được hỗ trợ."); return;
  }
  // Do not log error objects, stack traces, request bodies, headers or URL query.
  fail(res, 500, "INTERNAL_SERVER_ERROR", "Đã xảy ra lỗi máy chủ.");
};
mfaRouter.use(handleMfaError);
