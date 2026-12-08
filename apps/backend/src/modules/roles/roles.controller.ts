import type {
  Request,

  Response,

  NextFunction,
} from "express";

import {
  getAuthenticatedPrincipal,
} from "../../middlewares/authentication.middleware.js";

import {
  validateListRolesQuery,

  validateAssignRoleInput,
} from "./roles.validator.js";

import {
  listRoles,

  assignUserRole,
} from "./roles.service.js";

// ==================================================
// GET ROLE LIST CONTROLLER
// ==================================================

export async function listRolesController(
  req: Request,

  res: Response,

  next: NextFunction,
): Promise<void> {
  try {
    const principal =
      getAuthenticatedPrincipal(req);

    validateListRolesQuery(
      req.query,
    );

    const result =
      await listRoles(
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
// ASSIGN USER ROLE CONTROLLER
// ==================================================

export async function assignUserRoleController(
  req: Request,

  res: Response,

  next: NextFunction,
): Promise<void> {
  try {
    const principal =
      getAuthenticatedPrincipal(req);

    // Reject unsupported query parameters.
    validateListRolesQuery(
      req.query,
    );

    const input =
      validateAssignRoleInput(
        req.params,

        req.body,
      );

    const result =
      await assignUserRole(
        principal,

        input,
      );

    res
      .status(
        result.created ? 201 : 200,
      )
      .json(result);
  } catch (error: unknown) {
    next(error);
  }
}