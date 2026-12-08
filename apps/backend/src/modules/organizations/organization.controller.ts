import type { Request, RequestHandler } from 'express';
import { getCommunityActor } from '../../middlewares/authentication.middleware.js';
import { communityEmptyInputSchema } from '../community/community-router.js';
import { organizationIdSchema } from './foundation.validator.js';

export const actor = getCommunityActor;
export function id(req: Request, key = 'organizationId'): bigint {
  return BigInt(organizationIdSchema.parse(req.params[key]));
}
export function action(run: (req: Request) => Promise<unknown>,
  options: { query?: boolean; created?: boolean } = {}): RequestHandler {
  return async (req, res, next) => {
    try {
      if (!options.query) communityEmptyInputSchema.parse(req.query);
      const result = await run(req);
      res.status(options.created ? 201 : 200).json(result);
    } catch (error) { next(error); }
  };
}
