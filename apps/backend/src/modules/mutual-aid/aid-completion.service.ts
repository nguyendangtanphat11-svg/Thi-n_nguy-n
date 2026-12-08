import {readDisputeRetry} from "./aid-completion.retry.js";
import {
  CommunityError,
} from "../../errors/community.error.js";

import type {
  CommunityActor,
} from "../community/community.types.js";

import {
  requireCommunityActionIdentity,
} from "../community/community-action-session.repository.js";

import {
  runMessengerReadTransaction,
} from "../messenger/messenger-conversation.service.js";

import {
  parseAgreementTarget,
} from "./aid-agreement.authorization.js";

import {
  loadCompletionLedger,
} from "./aid-completion.repository.js";

type CompletionData = Awaited<
  ReturnType<typeof loadCompletionLedger>
>;

type CompletionRound =
  CompletionData["rounds"][number];

// ==========================================
// AUTHORIZATION
// ==========================================

function requireParticipant(
  actor: CommunityActor,
): void {

  const identity =
    requireCommunityActionIdentity(actor);

  if (
    identity.principal.user.roles
      .includes("ADMIN") ||

    !identity.principal.permissions
      .includes("message.use")
  ) {
    throw new CommunityError("FORBIDDEN");
  }
}

// ==========================================
// SAFE ROUND PROJECTION
// ==========================================

function roundDto(
  row: CompletionRound,
  isOwner: boolean,
) {
  const myReported = isOwner
    ? row.owner_reported_at !== null
    : row.applicant_reported_at !== null;

  const peerReported = isOwner
    ? row.applicant_reported_at !== null
    : row.owner_reported_at !== null;

  return {
    id: String(row.id),

    roundNo: row.round_no,

    version: row.version,

    status: row.status,

    myReported,

    peerReported,

    createdAt:
      row.created_at.toISOString(),

    updatedAt:
      row.updated_at.toISOString(),

    appliedAt:
      row.applied_at?.toISOString() ?? null,

    closedAt:
      row.closed_at?.toISOString() ?? null,
  };
}

// ==========================================
// SAFE COMPLETION DTO
// ==========================================

function completionDto(
  data: CompletionData,
) {

  const isOwner =
    data.access.isOwner;

  const current = data.activeRound;

  const writeEnabled =
    ["development","test"].includes(
      process.env.NODE_ENV ?? "",
    ) &&
    process.env.AID_COMPLETION_WRITE_ENABLED === "true";

  const myReported =
    current === null
      ? false
      : isOwner
        ? current.owner_reported_at !== null
        : current.applicant_reported_at !== null;

  const history = data.rounds
    .filter(row =>
      current === null ||
      row.id !== current.id
    )
    .slice(-20)
    .reverse()
    .map(row => roundDto(row, isOwner));

  return {

    agreementId:
      String(data.agreement.id),

    registrationId:
      String(data.access.scope.registrationId),

    conversationId:
      String(data.access.scope.conversationId),

    kind:
      data.access.scope.kind,

    sourceId:
      String(data.access.sourceId),

    mode:
      data.mode,

    role:
      isOwner ? "OWNER" : "APPLICANT",

    termsHash:
      data.agreement.terms_hash,

    agreementStatus:
      data.agreement.status,

    completed:
      data.ledger.completed,

    items:
      data.ledger.items.map(line => ({
        itemId: line.itemId,
        agreed: line.agreed,
        received: line.received,
        remaining: line.remaining,
      })),

    activeRound:
      current === null
        ? null
        : {
            ...roundDto(
              current,
              isOwner,
            ),

            needsReconciliation:
              current.status === "DISPUTED",
          },

    nextRoundNo:
      data.ledger.nextRoundNo,

    appliedRounds:
      data.ledger.appliedRounds,

    history,

    totalRounds:
      data.rounds.length,

    hasMoreHistory:
      data.rounds.length -
        (current === null ? 0 : 1) > 20,

    // No write endpoint is enabled until
    // quantity reconciliation is ready.

    writeEnabled,

    canOpenRound:
      writeEnabled &&
      !data.ledger.completed &&
      current === null &&
      data.ledger.nextRoundNo !== null,

    canSubmitReport:
      writeEnabled &&
      !data.ledger.completed &&
      current !== null &&
      current.status === "WAITING" &&
      current.version < 4294967295 &&
      !myReported,

    canVoidRound: false,
  };
}

// ==========================================
// COMPLETION READ API
// ==========================================

export async function getAidCompletion(
  actor: CommunityActor,
  input: unknown,
) {

  requireParticipant(actor);

  const target =
    parseAgreementTarget(input);

  return runMessengerReadTransaction(
    actor,

    async (tx, uid) => {

      const data =
        await loadCompletionLedger(
          tx,
          uid,
          target,
        );

      return {
        ...completionDto(data),
        disputeRetry:
          await readDisputeRetry(tx,data,uid)
      };
    },
  );
}