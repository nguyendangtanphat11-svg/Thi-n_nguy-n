import { isWholePackage as isAidWholePackage } from "./whole-package.js";

// QA-MA-005.6B
import {assertLegacyAidV1}
  from '../mutual-aid/aid-workflow-v2.guard.js';

import { z } from "zod";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

import {
  CommunityError,
} from "../../errors/community.error.js";

import {
  communityIdSchema,
} from "../community/community.validator.js";

import {
  createMessengerConversationRepository,
} from "../messenger/messenger-conversation.repository.js";

import type {
  AgreementScope,
} from "./aid-agreement.repository.js";

import type {
  AgreementKind,
} from "./aid-agreement.policy.js";

type Tx = Prisma.TransactionClient;

// ==========================================
// REQUEST VALIDATION
// ==========================================

const targetSchema = z.strictObject({
  conversationId: communityIdSchema,

  registrationId: communityIdSchema,

  kind: z.enum([
    "SUPPORT",
    "RESOURCE",
  ]),
});

export interface AgreementTarget {
  conversationId: bigint;
  registrationId: bigint;
  kind: AgreementKind;
}

export interface AuthorizedAgreement {
  scope: AgreementScope;

  sourceId: bigint;

  actorId: bigint;

  peerId: bigint;

  isOwner: boolean;
}

// ==========================================
// PARSE INPUT
// ==========================================

export function parseAgreementTarget(
  input: unknown,
): AgreementTarget {
  const parsed = targetSchema.safeParse(input);

  if (!parsed.success) {
    throw new CommunityError(
      "INVALID_REQUEST_BODY",
    );
  }

  return {
    conversationId:
      BigInt(parsed.data.conversationId),

    registrationId:
      BigInt(parsed.data.registrationId),

    kind: parsed.data.kind,
  };
}

// ==========================================
// RUNTIME FEATURE VALIDATION
// ==========================================

function requireAidAgreementSource(
  kind: AgreementKind,
): void {
  const enabled =
    kind === "SUPPORT"
      ? process.env.SUPPORT_MANAGEMENT_ENABLED
      : process.env.RESOURCE_MANAGEMENT_ENABLED;

  if (enabled !== "true") {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE",
    );
  }
}

// ==========================================
// PARTICIPANT VALIDATION
// ==========================================

function assertParticipantPair(
  actorId: bigint,
  peerId: bigint,
  ownerId: bigint,
  applicantId: bigint,
): void {
  if (
    actorId === peerId ||
    ownerId === applicantId
  ) {
    throw new CommunityError("NOT_FOUND");
  }

  const matches =
    (
      actorId === ownerId &&
      peerId === applicantId
    ) ||
    (
      actorId === applicantId &&
      peerId === ownerId
    );

  if (!matches) {
    throw new CommunityError("NOT_FOUND");
  }
}

// ==========================================
// LEGACY WORKFLOW PROTECTION
// ==========================================

async function assertNoActiveLegacyHandover(
  tx: Tx,
  target: AgreementTarget,
): Promise<void> {
  const where =
    target.kind === "SUPPORT"
      ? {
          support_pledge_id:
            target.registrationId,
        }
      : {
          resource_request_id:
            target.registrationId,
        };

  const existing =
    await tx.resource_handovers.findFirst({
      where: {
        ...where,

        status: {
          not: "CANCELLED",
        },
      },

      select: {
        id: true,
      },
    });

  if (existing) {
    throw new CommunityError("CONFLICT");
  }
}

// ==========================================
// AUTHORIZE AGREEMENT
//
// Must run inside the existing authenticated
// Serializable Messenger transaction.
//
// Never trust client-supplied participant IDs.
// ==========================================

export async function authorizeAgreement(
  tx: Tx,
  actorId: bigint,
  target: AgreementTarget,
): Promise<AuthorizedAgreement> {
  requireAidAgreementSource(target.kind);

  const conversation =
    await createMessengerConversationRepository(
      tx,
    ).detail(
      actorId,
      target.conversationId,
    );

  if (!conversation) {
    throw new CommunityError("NOT_FOUND");
  }

  const peerId = conversation.peerUserId;

  // ========================================
  // SUPPORT REGISTRATION
  // ========================================

  if (target.kind === "SUPPORT") {
    const pledge =
      await tx.support_pledges.findFirst({
        where: {
          id: target.registrationId,

          organization_id: null,

          status: "APPROVED",
        },

        select: {
          id: true,

          pledger_id: true,

          support_requests: {
            select: {
              id: true,

              requester_id: true,

              status: true,
            },
          },
        },
      });

    if (!pledge) {
      throw new CommunityError("NOT_FOUND");
    }

    const parent = pledge.support_requests;

    await assertLegacyAidV1(
      tx,'SUPPORT',parent.id
    );

    if (
      !["APPROVED", "IN_PROGRESS"]
        .includes(parent.status)
    ) {
      throw new CommunityError("NOT_FOUND");
    }

    const ownerId = parent.requester_id;

    const applicantId = pledge.pledger_id;

    assertParticipantPair(
      actorId,
      peerId,
      ownerId,
      applicantId,
    );

    await assertNoActiveLegacyHandover(
      tx,
      target,
    );

    return {
      scope: {
        kind: "SUPPORT",

        registrationId: pledge.id,

        conversationId:
          target.conversationId,

        ownerId,

        applicantId,
      },

      sourceId: parent.id,

      actorId,

      peerId,

      isOwner: actorId === ownerId,
    };
  }

  // ========================================
  // RESOURCE REGISTRATION
  // ========================================

  const registration =
    await tx.resource_requests.findFirst({
      where: {
        id: target.registrationId,

        status: "APPROVED",

        donation_resources: {
          organization_id: null,

          sponsor_id: null,
        },
      },

      select: {
        id: true,

        requester_id: true,

        donation_resources: {
          select: {
            id: true,

            donor_id: true,

            status: true,

            available_until: true,
          },
        },
      },
    });

  if (!registration) {
    throw new CommunityError("NOT_FOUND");
  }

  const resource =
    registration.donation_resources;

  await assertLegacyAidV1(
    tx,'RESOURCE',resource.id
  );

  if (
    !["AVAILABLE", "RESERVED", "IN_PROGRESS"]
      .includes(resource.status)
  ) {
    throw new CommunityError("NOT_FOUND");
  }

  if (
    resource.available_until !== null &&
    resource.available_until <= new Date()
  ) {
    throw new CommunityError("CONFLICT");
  }

  const ownerId = resource.donor_id;

  if (ownerId === null) {
    throw new CommunityError("NOT_FOUND");
  }

  const applicantId =
    registration.requester_id;

  assertParticipantPair(
    actorId,
    peerId,
    ownerId,
    applicantId,
  );

  await assertNoActiveLegacyHandover(
    tx,
    target,
  );

  return {
    scope: {
      kind: "RESOURCE",

      registrationId: registration.id,

      conversationId:
        target.conversationId,

      ownerId,

      applicantId,
    },

    sourceId: resource.id,

    actorId,

    peerId,

    isOwner: actorId === ownerId,
  };
}

// PROD-02.9D
export async function authorizeAgreementForWrite(
  tx: Prisma.TransactionClient,
  actorId: bigint,
  target: AgreementTarget
): Promise<AuthorizedAgreement> {

  if (process.env.NODE_ENV !== "production") {
    return authorizeAgreement(tx, actorId, target);
  }

  if (
    process.env.PROD_AID_REGISTRATION_ENABLED !== "true" ||
    process.env.PROD_AID_AGREEMENT_ENABLED !== "true"
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }

  // Validate participants before acquiring resource locks.
  const initial = await authorizeAgreement(
    tx, actorId, target
  );

  const whole = await isAidWholePackage(
    tx,
    target.kind === "SUPPORT"
      ? "SUPPORT_REQUEST"
      : "RESOURCE",
    initial.sourceId
  );

  if (!whole) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }

  // Use the same parent row locks as registration.
  const locked = target.kind === "SUPPORT"
    ? await tx.$queryRaw<{ id: bigint }[]>`
        SELECT id
        FROM support_requests
        WHERE id = ${initial.sourceId}
        FOR UPDATE
      `
    : await tx.$queryRaw<{ id: bigint }[]>`
        SELECT id
        FROM donation_resources
        WHERE id = ${initial.sourceId}
        FOR UPDATE
      `;

  if (locked.length !== 1) {
    throw new CommunityError("CONFLICT");
  }

  // Revalidate after obtaining the lock.
  const current = await authorizeAgreement(
    tx, actorId, target
  );

  if (
    current.sourceId !== initial.sourceId ||
    current.actorId !== initial.actorId ||
    current.peerId !== initial.peerId ||
    current.isOwner !== initial.isOwner
  ) {
    throw new CommunityError("CONFLICT");
  }

  if (
    !await isAidWholePackage(
      tx,
      target.kind === "SUPPORT"
        ? "SUPPORT_REQUEST"
        : "RESOURCE",
      current.sourceId
    )
  ) {
    throw new CommunityError("CONFLICT");
  }

  return current;
}
