// COMMUNITY CONNECT V1.2 — TASK 8.3.6
// Profile-specific boundary. Reuse the existing Community Access Policy.
// Only call with context and snapshots obtained from the same transaction.
import type { CommunityOwnProfileDto, CommunityPublicProfileDto } from "@community-connect/api-contracts";
import { PERMISSIONS, type PermissionCode } from "../../constants/permissions.js";
import { CommunityError } from "../../errors/community.error.js";
import { recordAuthorizationDenied } from "../../services/security-audit.service.js";
import {
  canReadCommunityProfile,
  canUpdateCommunityProfile,
  getCommunityViewerId,
  requireCommunityViewer,
  requireCommunityResourceAccess,
  requireCommunityActionAccess,
} from "../community/community-access.policy.js";
import type { CommunityAccessContext } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import {
  HIDDEN_PROFILE_MEDIA,
  toCommunityOwnProfileDto,
  toCommunityPublicProfileDto,
  toUserProfileFacts,
} from "./user-profile.dto.js";
import type { UserProfileSnapshot, UserProfileMediaProjection } from "./user-profile.types.js";

type ProfileOperation = "PUBLIC_READ" | "OWN_READ" | "OWN_UPDATE";

// Internal marker only; the HTTP error handler still emits the fixed
// CommunityError message. Do not expose permission codes to callers.
class ProfilePermissionDenied extends CommunityError {
  constructor(
    operation: ProfileOperation,
    readonly requiredCodes: readonly PermissionCode[],
  ) {
    super(operation === "PUBLIC_READ" ? "NOT_FOUND" : "FORBIDDEN");
  }
}

// Public reads support a genuine guest, never an invalid authenticated
// principal. Owner operations require a fresh active verified viewer.
export function requireProfileOperation(
  context: CommunityAccessContext,
  operation: "PUBLIC_READ",
): bigint | null;
export function requireProfileOperation(
  context: CommunityAccessContext,
  operation: "OWN_READ" | "OWN_UPDATE",
): bigint;
export function requireProfileOperation(
  context: CommunityAccessContext,
  operation: ProfileOperation,
): bigint | null {
  if (operation !== "PUBLIC_READ" && operation !== "OWN_READ" && operation !== "OWN_UPDATE") {
    throw new CommunityError("FORBIDDEN");
  }
  const viewerId = operation === "PUBLIC_READ"
    ? getCommunityViewerId(context)
    : requireCommunityViewer(context);

  if (viewerId === null) return null;

  const requiredCodes: readonly PermissionCode[] = operation === "OWN_UPDATE"
    ? [PERMISSIONS.PROFILE_READ, PERMISSIONS.PROFILE_UPDATE]
    : [PERMISSIONS.PROFILE_READ];

  if (context.actor.kind !== "AUTHENTICATED") {
    throw new ProfilePermissionDenied(operation, requiredCodes);
  }
  const permissions = context.actor.principal.permissions;
  if (!requiredCodes.every(code => permissions.includes(code))) {
    throw new ProfilePermissionDenied(operation, requiredCodes);
  }
  return viewerId;
}

function verifiedFacts(snapshot: UserProfileSnapshot, expectedId: bigint) {
  // A mismatched row is an internal integrity error, not permission to
  // disclose or modify an unexpected user's profile.
  if (snapshot.account.id !== expectedId || snapshot.profile.user_id !== expectedId) {
    throw new Error("Unexpected profile identity returned by repository.");
  }
  return toUserProfileFacts(snapshot);
}

export function assertOwnProfileUpdate(
  context: CommunityAccessContext,
  snapshot: UserProfileSnapshot,
  expectedId: bigint,
): void {
  const viewerId = requireProfileOperation(context, "OWN_UPDATE");
  requireCommunityActionAccess(viewerId === expectedId);
  const facts = verifiedFacts(snapshot, expectedId);
  requireCommunityActionAccess(canUpdateCommunityProfile(context, facts));
  requireCommunityResourceAccess(canReadCommunityProfile(context, facts));
}

// All profile responses cross this guarded projection boundary. Owner media
// must come from the final transactional media recheck. Public IDs stay hidden.
export function projectOwnProfile(
  context: CommunityAccessContext,
  snapshot: UserProfileSnapshot,
  expectedId: bigint,
  media: UserProfileMediaProjection = HIDDEN_PROFILE_MEDIA,
  contact?: Pick<CommunityOwnProfileDto, "email" | "phone">,
): CommunityOwnProfileDto {
  const viewerId = requireProfileOperation(context, "OWN_READ");
  requireCommunityResourceAccess(viewerId === expectedId);
  requireCommunityResourceAccess(canReadCommunityProfile(context, verifiedFacts(snapshot, expectedId)));
  return toCommunityOwnProfileDto(snapshot.profile, media, contact);
}

export function projectPublicProfile(
  context: CommunityAccessContext,
  snapshot: UserProfileSnapshot,
  expectedId: bigint,
): CommunityPublicProfileDto {
  requireProfileOperation(context, "PUBLIC_READ");
  requireCommunityResourceAccess(canReadCommunityProfile(context, verifiedFacts(snapshot, expectedId)));
  return toCommunityPublicProfileDto(snapshot.profile, HIDDEN_PROFILE_MEDIA);
}

// Classify only recognizable Prisma error types/codes. Never inspect or
// expose raw SQL, connection strings, driver messages or error metadata.
// Unknown exceptions continue to the existing sanitized global handler.
function mapProfileDatabaseError(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  if (error.name === "PrismaClientInitializationError") {
    return new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
  if (error.name !== "PrismaClientKnownRequestError" ||
      !("code" in error) || typeof error.code !== "string") return error;

  switch (error.code) {
    case "P2025":
      return new CommunityError("NOT_FOUND");
    case "P2002":
    case "P2003":
    case "P2034":
      return new CommunityError("CONFLICT");
    case "P1000":
    case "P1001":
    case "P1002":
    case "P1008":
    case "P1010":
    case "P1017":
    case "P2024":
    case "P2037":
      return new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    default:
      return error;
  }
}

// Execute outside the transaction so a denial audit never participates
// in, or prevents rollback of, the profile operation. Audit only explicit
// missing-permission decisions; do not log target IDs or profile values.
// The existing security audit writer is best effort.
export async function runProfileOperation<T>(
  actor: CommunityActor,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error: unknown) {
    if (error instanceof ProfilePermissionDenied && actor.kind === "AUTHENTICATED") {
      try {
        await recordAuthorizationDenied(actor.principal, {
          type: "PERMISSION",
          mode: "ALL",
          codes: error.requiredCodes,
        });
      } catch {
        // Never convert an audit failure into permission or another HTTP error.
      }
    }
    throw mapProfileDatabaseError(error);
  }
}
