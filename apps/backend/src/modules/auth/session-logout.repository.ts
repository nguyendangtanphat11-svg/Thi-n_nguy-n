import { getPrismaClient } from "../../config/prisma.js";
import { isValidTokenHash } from "./token.service.js";
import { revokeLoginSession } from "./session.repository.js";

export async function revokeSessionByRefreshHash(tokenHash: string): Promise<void> {
  if (!isValidTokenHash(tokenHash)) return;
  const prisma = getPrismaClient();
  const session = await prisma.user_sessions.findUnique({
    where: { refresh_token_hash: tokenHash },
    select: { id: true, user_id: true, revoked_at: true },
  });
  if (!session || session.revoked_at !== null) return;
  // Candidate lookup is not authorization: recheck the hash under row locks.
  await revokeLoginSession(session.user_id, session.id, tokenHash);
}
