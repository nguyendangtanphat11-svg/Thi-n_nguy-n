import type {
  Prisma,
} from "../../generated/prisma/client.js";

import {
  CommunityError,
} from "../../errors/community.error.js";

import {
  hashAgreementTerms,
} from "./aid-agreement.repository.js";

import {
  replayCompletionLedger,
} from "./aid-completion.ledger.js";

import {
  aidMillis,
} from "./aid-reconciliation.policy.js";

type Tx = Prisma.TransactionClient;

type Kind = "SUPPORT" | "RESOURCE";

function conflict(): never {
  throw new CommunityError("CONFLICT");
}

// Called only inside an existing authenticated
// registration cancellation transaction.

export async function prepareAidWithdrawal(
  tx: Tx,
  kind: Kind,
  registrationId: bigint,
  sourceId: bigint,
  actorId: bigint,
) {

  const where =
    kind === "SUPPORT"
      ? {
          support_pledge_id: registrationId,
          resource_request_id: null,
        }
      : {
          resource_request_id: registrationId,
          support_pledge_id: null,
        };

  const initial =
    await tx.aid_agreements.findFirst({
      where,

      select: { id: true },
    });

  // Legacy registration without a new agreement.
  if (!initial) return null;

  const locks = await tx.$queryRaw<
    {id: bigint}[]
  >`
    SELECT id
    FROM aid_agreements
    WHERE id = ${initial.id}
    FOR UPDATE
  `;

  if (locks.length !== 1) {
    conflict();
  }

  const agreement =
    await tx.aid_agreements.findFirst({
      where: {
        id: initial.id,

        ...where,
      },
    });

  if (
    !agreement ||
    (
      actorId !== agreement.owner_id &&
      actorId !== agreement.applicant_id
    )
  ) {
    conflict();
  }

  const rounds =
    await tx.aid_completion_rounds.findMany({
      where: {
        agreement_id: agreement.id,
      },

      orderBy: {
        round_no: "asc",
      },

      take: 1001,
    });

  // Agreements without completed confirmation
  // must never have completion rounds.

  if (agreement.status !== "AGREED") {
    if (rounds.length !== 0) {
      conflict();
    }

    return null;
  }

  const terms =
    agreement.terms_snapshot;

  if (
    !terms ||
    typeof terms !== "object" ||
    Array.isArray(terms) ||

    hashAgreementTerms(terms) !==
      agreement.terms_hash ||

    terms.kind !== kind ||

    terms.schemaVersion !== 1 ||

    terms.registrationId !==
      String(registrationId) ||

    terms.sourceId !== String(sourceId) ||

    terms.conversationId !==
      String(agreement.conversation_id) ||

    typeof terms.wholePackage !== "boolean" ||

    !Array.isArray(terms.items) ||

    agreement.owner_confirmed_at === null ||

    agreement.applicant_confirmed_at === null ||

    agreement.agreed_at === null
  ) {
    conflict();
  }

  const mode =
    kind === "RESOURCE" &&
    terms.wholePackage
      ? "WHOLE_PACKAGE"
      : "ITEM_LINES";

  let ledger: ReturnType<
    typeof replayCompletionLedger
  >;

  try {

    ledger = replayCompletionLedger(
      terms.items,

      mode,

      agreement.terms_hash,

      rounds,
    );

  } catch {
    conflict();
  }

  if (ledger.completed) {
    conflict();
  }

  // Close the unfinished round without
  // deleting either participant's report.

  if (ledger.activeRound !== null) {

    const row = rounds.find(
      item =>
        item.round_no === ledger.activeRound,
    );

    if (
      !row ||
      !["WAITING", "DISPUTED"]
        .includes(row.status) ||
      row.applied_at !== null
    ) {
      conflict();
    }

    const now = new Date();

    const changed =
      await tx.aid_completion_rounds.updateMany({
        where: {
          id: row.id,

          agreement_id: agreement.id,

          status: row.status,

          version: row.version,

          applied_at: null,
        },

        data: {
          status: "VOID",

          closed_at: now,

          updated_at: now,

          version: Math.min(
            row.version + 1,
            4294967295,
          ),
        },
      });

    if (changed.count !== 1) {
      conflict();
    }

    await tx.audit_logs.create({
      data: {
        actor_id: actorId,

        entity_type: "AID_AGREEMENT",

        entity_id: agreement.id,

        action: "AID_COMPLETION_VOID",

        details: {
          roundId: String(row.id),

          previousStatus: row.status,

          reason:
            "REGISTRATION_WITHDRAWN",
        },
      },

      select: { id: true },
    });
  }

  return {
    ledger,

    mode,

    registrationQuantity:
      terms.registrationQuantity,
  };
}

type Withdrawal = Awaited<
  ReturnType<typeof prepareAidWithdrawal>
>;

// ==========================================
// SUPPORT RELEASE QUANTITY
// ==========================================

export function supportReleaseQuantity(
  data: Withdrawal,
  itemId: bigint,
  original: string,
): string {

  if (!data) return original;

  const item =
    data.ledger.items.find(
      line => line.itemId === String(itemId),
    );

  if (
    !item ||
    aidMillis(item.agreed) !==
      aidMillis(original)
  ) {
    conflict();
  }

  return item.remaining;
}

// ==========================================
// RESOURCE RELEASE QUANTITY
// ==========================================

export function resourceReleaseQuantity(
  data: Withdrawal,
  original: string,
): string {

  if (!data) return original;

  if (data.mode === "WHOLE_PACKAGE") {

    // An unapplied whole package may
    // release its original reservation.

    if (
      data.ledger.appliedRounds !== 0 ||
      data.registrationQuantity !== original
    ) {
      conflict();
    }

    return original;
  }

  const item = data.ledger.items[0];

  if (
    data.ledger.items.length !== 1 ||
    !item ||
    aidMillis(item.agreed) !==
      aidMillis(original)
  ) {
    conflict();
  }

  return item.remaining;
}