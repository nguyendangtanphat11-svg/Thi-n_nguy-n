import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import {
  getAuthenticatedPrincipal,
} from "../../middlewares/authentication.middleware.js";
import {
  getManagedSessions,
  revokeManagedSessionById,
  revokeOtherSessions,
} from "./session-management.service.js";

// DELETE endpoints accept no query parameters.
const emptyQuerySchema = z.object({}).strict();

export async function listSessionsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.setHeader("Cache-Control", "no-store");
    const principal = getAuthenticatedPrincipal(req);
    const result = await getManagedSessions(principal, req.query);
    res.status(200).json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function revokeSessionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.setHeader("Cache-Control", "no-store");
    const principal = getAuthenticatedPrincipal(req);
    emptyQuerySchema.parse(req.query);
    await revokeManagedSessionById(principal, req.params.sessionId);
    // Do not touch the caller's refresh cookie.
    res.status(204).end();
  } catch (error: unknown) {
    next(error);
  }
}

export async function revokeOtherSessionsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.setHeader("Cache-Control", "no-store");
    const principal = getAuthenticatedPrincipal(req);
    emptyQuerySchema.parse(req.query);
    const result = await revokeOtherSessions(principal);
    res.status(200).json(result);
  } catch (error: unknown) {
    next(error);
  }
}
