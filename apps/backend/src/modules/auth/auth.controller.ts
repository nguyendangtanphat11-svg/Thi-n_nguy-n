
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  registerUser,
  verifyEmail,
  resendVerification,
} from "./auth.service.js";

import {
  createVerificationMailer,
} from "../../integrations/email/email.service.js";

// ==================================================
// REGISTER CONTROLLER
// ==================================================

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {

    // 1. Initialize email service

    const mailer = await createVerificationMailer();

    // 2. Execute registration

    const result = await registerUser(req.body);

    // 3. Send verification email

    let emailDelivery: "ACCEPTED" | "FAILED" =
      "ACCEPTED";

    try {

      await mailer(result.verification);

    } catch {

      emailDelivery = "FAILED";

      console.error(
        "[AUTH] Registration email delivery failed."
      );
    }

    // 4. Return safe registration response

    res.status(201).json({
      ...result.response,
      emailDelivery,
    });

  } catch (error) {
    next(error);
  }
}

// ==================================================
// VERIFY EMAIL CONTROLLER
// ==================================================

export async function verifyEmailController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {

    // 1. Execute email verification

    const result = await verifyEmail(req.body);

    // 2. Return verification response

    res.status(200).json(result);

  } catch (error) {
    next(error);
  }
}

// ==================================================
// RESEND VERIFICATION CONTROLLER
// ==================================================

export async function resendVerificationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {

    // 1. Initialize email service

    const mailer = await createVerificationMailer();

    // 2. Execute resend verification

    const result = await resendVerification(req.body);

    // 3. Send verification email if eligible

    if (result.verification !== null) {

      try {

        await mailer(result.verification);

      } catch {

        // Never expose tokens or account information

        console.error(
          "[AUTH] Resend verification email delivery failed."
        );
      }
    }

    // 4. Return generic response

    res.status(202).json(result.response);

  } catch (error) {
    next(error);
  }
}
