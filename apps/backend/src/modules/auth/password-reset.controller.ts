import type { RequestHandler } from "express";
import { passwordResetService } from "./password-reset.service.js";
import { AccountRateLimitError } from "./account-rate-limit.service.js";

export const requestPasswordResetController: RequestHandler = (req, res, next) => {
  try {
    res.status(202).json(passwordResetService.request(req.body));
  } catch (error) { next(error); }
};

export const confirmPasswordResetController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await passwordResetService.confirm(req.body));
  } catch (error) {
    if (error instanceof AccountRateLimitError) {
      res.setHeader("Retry-After", error.retryAfter);
      res.status(429).json({ error: { code: error.code, message: "Quá nhiều yêu cầu. Vui lòng thử lại sau." } });
      return;
    }
    next(error);
  }
};

export const verifyPasswordResetOtpController: RequestHandler = async (req, res, next) => {
  try { res.status(200).json(await passwordResetService.verifyOtp(req.body)); }
  catch (error) {
    if (error instanceof AccountRateLimitError) {
      res.setHeader("Retry-After", error.retryAfter);
      res.status(429).json({ error: { code: error.code, message: "Quá nhiều yêu cầu. Vui lòng thử lại sau." } });
      return;
    }
    next(error);
  }
};
