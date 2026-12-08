import type {
  Prisma,
} from "../../generated/prisma/client.js";

import {
  CommunityError,
} from "../../errors/community.error.js";

import type {
  AgreementKind,
} from "./aid-agreement.policy.js";

type Tx = Prisma.TransactionClient;

// Call only after existing registration
// authorization and inside its transaction.

export async function onAidRegistrationWithdrawn(
  tx: Tx,
  kind: AgreementKind,
  registrationId: bigint,
  actorId: bigint,
): Promise<void> {

  const where = kind === "SUPPORT"
    ? { support_pledge_id: registrationId }
    : { resource_request_id: registrationId };

  const row = await tx.aid_agreements.findFirst({
    where,
    select: {
      id: true,
      status: true,
      version: true,
      owner_id: true,
      applicant_id: true,
    },
  });

  if (!row || row.status === "CANCELLED") {
    return;
  }

  if (
    actorId !== row.owner_id &&
    actorId !== row.applicant_id
  ) {
    throw new CommunityError("FORBIDDEN");
  }

  const now = new Date();

  if (row.status === "WAITING") {

    const nextVersion =
      Math.min(row.version + 1, 4294967295);

    const changed =
      await tx.aid_agreements.updateMany({
        where: {
          id: row.id,
          status: "WAITING",
          version: row.version,
        },
        data: {
          status: "CANCELLED",
          version: nextVersion,
          updated_at: now,
        },
      });

    if (changed.count !== 1) {
      throw new CommunityError("CONFLICT");
    }
  }

  // AGREED remains historical evidence.
  // Current registration status determines
  // whether that agreement is still effective.

  await tx.audit_logs.create({
    data: {
      actor_id: actorId,

      entity_type: "AID_AGREEMENT",

      entity_id: row.id,

      action:
        "AID_AGREEMENT_WITHDRAW",

      details: {
        kind,
        registrationId: String(registrationId),
        previousStatus: row.status,
        effective: false,
      },
    },

    select: {
      id: true,
    },
  });
}