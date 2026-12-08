// COMMUNITY CONNECT V1.2 — TASK 8.4.8
// For the media-only portion of an already separated profile patch.
import { z } from "zod";
import { communityIdSchema } from "../community/community.validator.js";
import { CommunityError } from "../../errors/community.error.js";
import type { ProfileMediaPatch } from "./profile-media.types.js";

const profileMediaPatchSchema = z.strictObject({
  avatarMediaId: communityIdSchema.nullable().optional(),
  coverMediaId: communityIdSchema.nullable().optional(),
}).refine(value => value.avatarMediaId !== undefined || value.coverMediaId !== undefined,
  "Cần ít nhất một trường media.");

export function parseProfileMediaPatch(input: unknown): ProfileMediaPatch {
  const result = profileMediaPatchSchema.safeParse(input);
  if (!result.success) throw new CommunityError("INVALID_REQUEST_BODY");
  const { avatarMediaId, coverMediaId } = result.data;
  if (typeof avatarMediaId === "string" && avatarMediaId === coverMediaId) {
    throw new CommunityError("MEDIA_UNAVAILABLE");
  }
  return Object.freeze({
    ...(avatarMediaId === undefined ? {} : { avatarMediaId: avatarMediaId === null ? null : BigInt(avatarMediaId) }),
    ...(coverMediaId === undefined ? {} : { coverMediaId: coverMediaId === null ? null : BigInt(coverMediaId) }),
  });
}
