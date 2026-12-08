// B03.9 — no-store responses; no sensitive tokens in URLs.
import type { RequestHandler } from "express";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { loadModerationCandidateSnapshot, applyModerationDecision } from "./moderation.service.js";
export const createModerationReviewController: RequestHandler = async (req, res, next): Promise<void> => {
  try {
    res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
    communityEmptyBodySchema.parse(req.query); communityEmptyBodySchema.parse(req.params);
    res.status(200).json(await loadModerationCandidateSnapshot(getCommunityActor(req), req.body));
  } catch (error: unknown) { next(error); }
};
export const applyModerationDecisionController: RequestHandler = async (req, res, next): Promise<void> => {
  try {
    res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
    communityEmptyBodySchema.parse(req.query); communityEmptyBodySchema.parse(req.params);
    res.status(200).json(await applyModerationDecision(getCommunityActor(req), req.body));
  } catch (error: unknown) { next(error); }
};
