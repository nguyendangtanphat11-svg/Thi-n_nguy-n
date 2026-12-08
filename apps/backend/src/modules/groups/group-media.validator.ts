import { z } from "zod";
import { communityIdSchema } from "../community/community.validator.js";

export const groupMediaSlotSchema = z.enum(["avatar", "cover"]);
export type GroupMediaSlot = z.output<typeof groupMediaSlotSchema>;

export const groupMediaParamsSchema = z.strictObject({
  id: communityIdSchema,
  slot: groupMediaSlotSchema,
});

export const groupMediaReadParamsSchema = z.strictObject({
  id: communityIdSchema,
  slot: groupMediaSlotSchema,
  mediaId: communityIdSchema,
});

// String: attach a verified upload. Null: remove the existing reference.
export const groupMediaPatchSchema = z.strictObject({
  mediaId: communityIdSchema.nullable(),
});
export const groupMediaEmptyQuerySchema = z.strictObject({});
export type GroupMediaPatch = z.output<typeof groupMediaPatchSchema>;
export type GroupMediaPurpose = "AVATAR" | "COVER";

export function getGroupMediaPurpose(slot: GroupMediaSlot): GroupMediaPurpose {
  return slot === "avatar" ? "AVATAR" : "COVER";
}
