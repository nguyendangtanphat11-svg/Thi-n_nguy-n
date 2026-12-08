import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  getAuthenticatedPrincipal,
} from "../../middlewares/authentication.middleware.js";

import {
  validateListPermissionsQuery,

  validateUpdateRolePermissionsInput,
} from "./permissions.validator.js";

import {
  listPermissions,

  updateRolePermissions,
} from "./permissions.service.js";

// ==================================================
// GET PERMISSIONS CONTROLLER
// ==================================================

export async function listPermissionsController(
  req: Request,

  res: Response,

  next: NextFunction,
): Promise<void> {
  try {
    const principal =
      getAuthenticatedPrincipal(req);

    validateListPermissionsQuery(
      req.query,
    );

    const result =
      await listPermissions(
        principal,
      );

    res.status(200).json(
      result,
    );
  } catch (error: unknown) {
    next(error);
  }
}

// ==================================================
// UPDATE ROLE PERMISSIONS CONTROLLER
// ==================================================

export async function updateRolePermissionsController(
  req: Request,

  res: Response,

  next: NextFunction,
): Promise<void> {
  try {
    const principal =
      getAuthenticatedPrincipal(req);

    validateListPermissionsQuery(
      req.query,
    );

    const input =
      validateUpdateRolePermissionsInput(
        req.params,

        req.body,
      );

    const result =
      await updateRolePermissions(
        principal,

        input,
      );

    res.status(200).json(
      result,
    );
  } catch (error: unknown) {
    next(error);
  }
}