import { AuthError } from "../../errors/auth.error.js";
import type { SessionPrincipal } from "./session.repository.js";
import type {
  SessionListResponseDto,
  RevokeOtherSessionsResponseDto,
} from "./session-management.dto.js";
import {
  validateManagedSessionId,
  validateSessionListQuery,
} from "./session-management.validator.js";
import {
  listManagedSessions,
  revokeManagedSession,
  revokeOtherManagedSessions,
} from "./session-management.repository.js";

function invalidCurrentSession(): AuthError {
  return new AuthError(
    "INVALID_ACCESS_TOKEN",
    401,
    "Phiên xác thực không hợp lệ hoặc đã hết hạn.",
  );
}

// Identity comes exclusively from the authenticated request principal.
function callerIds(principal: SessionPrincipal) {
  return {
    userId: BigInt(principal.user.id),
    currentSessionId: BigInt(principal.session.id),
  };
}

export async function getManagedSessions(
  principal: SessionPrincipal,
  input: unknown,
): Promise<SessionListResponseDto> {
  const query = validateSessionListQuery(input);
  const { userId, currentSessionId } = callerIds(principal);
  const result = await listManagedSessions(userId, currentSessionId, query);
  if (result === null) throw invalidCurrentSession();
  return result;
}

export async function revokeManagedSessionById(
  principal: SessionPrincipal,
  input: unknown,
): Promise<void> {
  const targetSessionId = BigInt(validateManagedSessionId(input));
  const { userId, currentSessionId } = callerIds(principal);
  const result = await revokeManagedSession(
    userId, currentSessionId, targetSessionId,
  );
  switch (result) {
    case "INVALID_CURRENT_SESSION":
      throw invalidCurrentSession();
    case "CURRENT_SESSION":
      throw new AuthError(
        "CURRENT_SESSION_LOGOUT_REQUIRED",
        409,
        "Vui lòng sử dụng chức năng đăng xuất cho phiên hiện tại.",
      );
    case "DONE":
      return;
  }
}

export async function revokeOtherSessions(
  principal: SessionPrincipal,
): Promise<RevokeOtherSessionsResponseDto> {
  const { userId, currentSessionId } = callerIds(principal);
  const result = await revokeOtherManagedSessions(userId, currentSessionId);
  if (result === null) throw invalidCurrentSession();
  return result;
}
