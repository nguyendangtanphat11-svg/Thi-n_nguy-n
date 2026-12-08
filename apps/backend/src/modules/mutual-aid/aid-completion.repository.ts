// PROD-02.9D
import { authorizeAgreementForWrite } from "./aid-agreement.authorization.js";
import type {
  Prisma,
} from "../../generated/prisma/client.js";

import {
  CommunityError,
} from "../../errors/community.error.js";

import {
  authorizeAgreement,
} from "./aid-agreement.authorization.js";

import type {
  AgreementTarget,
} from "./aid-agreement.authorization.js";

import {
  findAgreement,
  hashAgreementTerms,
} from "./aid-agreement.repository.js";

import {
  replayCompletionLedger,
} from "./aid-completion.ledger.js";

import type {
  CompletionMode,
} from "./aid-completion.policy.js";

type Tx = Prisma.TransactionClient;

// Internal repository.
// Must be called inside an authenticated
// Messenger transaction.

export async function loadCompletionLedger(
  tx: Tx,
  actorId: bigint,
  target: AgreementTarget,
  forWrite = false,
) {

  const access = forWrite
    ? await authorizeAgreementForWrite(
        tx, actorId, target
      )
    : await authorizeAgreement(
        tx, actorId, target
      );

  const agreement = await findAgreement(
    tx,
    access.scope,
  );

  if (
    !agreement ||
    agreement.status !== "AGREED" ||
    agreement.owner_confirmed_at === null ||
    agreement.applicant_confirmed_at === null ||
    agreement.agreed_at === null
  ) {
    throw new CommunityError("CONFLICT");
  }

  const terms = agreement.terms_snapshot;

  if (
    !terms ||
    typeof terms !== "object" ||
    Array.isArray(terms)
  ) {
    throw new CommunityError("CONFLICT");
  }

  if (
    hashAgreementTerms(terms) !==
      agreement.terms_hash ||

    terms.schemaVersion !== 1 ||

    terms.kind !== target.kind ||

    terms.registrationId !==
      String(target.registrationId) ||

    terms.conversationId !==
      String(target.conversationId) ||

    terms.sourceId !==
      String(access.sourceId) ||

    typeof terms.wholePackage !== "boolean" ||

    !Array.isArray(terms.items)
  ) {
    throw new CommunityError("CONFLICT");
  }

  const mode: CompletionMode =
    target.kind === "RESOURCE" &&
    terms.wholePackage
      ? "WHOLE_PACKAGE"
      : "ITEM_LINES";

  const rounds =
    await tx.aid_completion_rounds.findMany({
      where: {
        agreement_id: agreement.id,
      },

      orderBy: {
        round_no: "asc",
      },

      take: 1001,

      select: {
        id: true,

        round_no: true,

        agreement_terms_hash: true,

        expected_snapshot: true,

        owner_report: true,

        applicant_report: true,

        owner_reported_at: true,

        applicant_reported_at: true,

        status: true,

        version: true,

        applied_at: true,

        closed_at: true,

        created_at: true,

        updated_at: true,
      },
    });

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
    throw new CommunityError("CONFLICT");
  }

  const activeRound =
    ledger.activeRound === null
      ? null
      : rounds.find(
          round =>
            round.round_no ===
            ledger.activeRound,
        ) ?? null;

  // Internal result only.
  // Do not expose independent raw reports
  // directly through an HTTP response.

  return {
    access,

    agreement,

    mode,

    ledger,

    activeRound,

    rounds,
  };
}