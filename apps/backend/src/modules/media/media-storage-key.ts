// COMMUNITY CONNECT V1.2 — TASK 8.4.4
// Internal namespace contract shared with the future Storage Service.
// A valid key is NOT proof of origin or authorization.
import { randomUUID } from "node:crypto";
import type { CommunityMediaPurpose } from "./media.types.js";

export const COMMUNITY_LOCAL_STORAGE_PROVIDER = "LOCAL" as const;
const keyPattern = /^media\/community\/(avatar|cover|post)\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?![\s\S])/u;

export function getCommunityStoragePurpose(key: unknown): CommunityMediaPurpose | null {
  if (typeof key !== "string" || key.length > 500) return null;
  const match = keyPattern.exec(key);
  switch (match?.[1]) {
    case "avatar": return "AVATAR";
    case "cover": return "COVER";
    case "post": return "POST";
    default: return null;
  }
}

export function createCommunityStorageKey(purpose: CommunityMediaPurpose): string {
  switch (purpose) {
    case "AVATAR": return `media/community/avatar/${randomUUID()}`;
    case "COVER": return `media/community/cover/${randomUUID()}`;
    case "POST": return `media/community/post/${randomUUID()}`;
    default: throw new RangeError("Invalid internal media purpose.");
  }
}
