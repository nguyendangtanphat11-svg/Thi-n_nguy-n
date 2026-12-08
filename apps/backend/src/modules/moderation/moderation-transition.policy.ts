// COMMUNITY CONNECT V1.2 — B03.4
// Pure transition rules only. No authorization, DB access, routes or flags.
// Callers must recheck ownership/permission, scope, session and snapshot
// inside a transaction, and persist the audit record atomically.
import {
  MODERATION_STATUS as STATUS,
  MODERATION_TARGET as TARGET,
  MODERATION_DECISION as DECISION,
} from "./moderation.constants.js";
import type {
  ModerationStatus,
  ModerationTargetKind,
  ModerationDecision,
  ModerationStateFacts,
} from "./moderation.types.js";

export function isModerationStatus(value: unknown): value is ModerationStatus {
  return value === STATUS.PENDING || value === STATUS.APPROVED ||
    value === STATUS.REJECTED || value === STATUS.HIDDEN;
}

export function isModerationTargetKind(value: unknown): value is ModerationTargetKind {
  return value === TARGET.POST || value === TARGET.COMMENT || value === TARGET.MEDIA;
}

export function isModerationDecision(value: unknown): value is ModerationDecision {
  return value === DECISION.APPROVE || value === DECISION.REJECT ||
    value === DECISION.HIDE;
}

function hasRecognizedLiveState(facts: ModerationStateFacts): boolean {
  return isModerationTargetKind(facts.kind) && facts.deletedAt === null &&
    isModerationStatus(facts.status);
}

// Returns the initial status for a supported target. An invalid target fails closed.
export function getInitialModerationStatus(kind: unknown): ModerationStatus | null {
  return isModerationTargetKind(kind) ? STATUS.PENDING : null;
}

// A non-null result describes a legal transition, NOT permission to execute it.
// The future service must enforce D04/D05 and prevent self-moderation.
export function getModeratorNextStatus(
  facts: ModerationStateFacts,
  decision: unknown,
): ModerationStatus | null {
  if (!hasRecognizedLiveState(facts) || !isModerationDecision(decision)) return null;
  switch (decision) {
    case DECISION.APPROVE:
      return facts.status === STATUS.PENDING ? STATUS.APPROVED : null;
    case DECISION.REJECT:
      return facts.status === STATUS.PENDING ? STATUS.REJECTED : null;
    case DECISION.HIDE:
      return facts.status === STATUS.APPROVED ? STATUS.HIDDEN : null;
    default:
      return null;
  }
}

// Use for a validated, actual content edit or resubmission by the owner.
// A service must establish ownership, actual change and target eligibility.
// Do not call for a no-op, soft deletion or a moderator action.
// Media bytes are immutable: upload a new PENDING media record instead.
export function getOwnerContentEditNextStatus(
  facts: ModerationStateFacts,
): ModerationStatus | null {
  if (!hasRecognizedLiveState(facts)) return null;
  if (facts.kind !== TARGET.POST && facts.kind !== TARGET.COMMENT) return null;
  return STATUS.PENDING;
}

// D03's necessary status condition only. Never use this alone to authorize
// reads or replace the currently empty public allowlists.
// Public access additionally requires domain scope, account, relationship,
// category/ancestor and media purpose/visibility checks as applicable.
export function meetsApprovedModerationStatus(facts: ModerationStateFacts): boolean {
  return hasRecognizedLiveState(facts) && facts.status === STATUS.APPROVED;
}
