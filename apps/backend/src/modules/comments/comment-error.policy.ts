// COMMUNITY CONNECT V1.2 — TASK 8.6.4
import { DatabaseConfigurationError } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";

// Match known Prisma errors by type name and code only. Do not inspect raw
// messages, metadata, queries or credentials. Unknown errors go to global handler.
export function mapCommentDatabaseError(error: unknown): unknown {
  if (error instanceof DatabaseConfigurationError ||
      (error instanceof Error && error.name === "PrismaClientInitializationError")) {
    return new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
  if (!(error instanceof Error) || error.name !== "PrismaClientKnownRequestError" ||
      !("code" in error) || typeof error.code !== "string") return error;
  switch (error.code) {
    case "P2002":
    case "P2003":
    case "P2034":
      return new CommunityError("CONFLICT");
    case "P2025":
      return new CommunityError("NOT_FOUND");
    case "P1000":
    case "P1001":
    case "P1002":
    case "P1008":
    case "P1010":
    case "P1017":
    case "P2024":
    case "P2028":
    case "P2037":
      return new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    default:
      return error;
  }
}
