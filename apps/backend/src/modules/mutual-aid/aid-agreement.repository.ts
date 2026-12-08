import { createHash } from "node:crypto";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

import {
  applyAgreementCommand,
} from "./aid-agreement.policy.js";

import type {
  AgreementKind,
  AgreementSnapshot,
} from "./aid-agreement.policy.js";

// ==========================================
// TYPES
// ==========================================

type Tx = Prisma.TransactionClient;

export interface AgreementScope {
  kind: AgreementKind;
  registrationId: bigint;
  conversationId: bigint;
  ownerId: bigint;
  applicantId: bigint;
}

export interface CreateAgreementInput {
  scope: AgreementScope;
  terms: Prisma.InputJsonObject;
}

export interface ConfirmAgreementInput {
  scope: AgreementScope;
  actorId: bigint;
  expectedVersion: number;
  expectedTermsHash: string;
  registrationActive: boolean;
}

const MAX_VERSION = 4294967295;

// ==========================================
// VALIDATION
// ==========================================

function assertScope(scope: AgreementScope): void {
  if (
    scope.registrationId <= 0n ||
    scope.conversationId <= 0n ||
    scope.ownerId <= 0n ||
    scope.applicantId <= 0n ||
    scope.ownerId === scope.applicantId ||
    !["SUPPORT", "RESOURCE"].includes(scope.kind)
  ) {
    throw new Error("INVALID_AGREEMENT_SCOPE");
  }
}

function scopeWhere(scope: AgreementScope) {
  assertScope(scope);

  return {
    support_pledge_id:
      scope.kind === "SUPPORT"
        ? scope.registrationId
        : null,

    resource_request_id:
      scope.kind === "RESOURCE"
        ? scope.registrationId
        : null,

    conversation_id: scope.conversationId,
    owner_id: scope.ownerId,
    applicant_id: scope.applicantId,
  };
}

// ==========================================
// CANONICAL JSON AND HASH
// ==========================================

function canonicalJson(value: unknown): string {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return JSON.stringify(value);
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("INVALID_AGREEMENT_TERMS");
    }

    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return "[" + value.map(canonicalJson).join(",") + "]";
  }

  if (typeof value === "object") {
    const object = value as Record<string, unknown>;

    return "{" +
      Object.keys(object)
        .sort()
        .map(key =>
          JSON.stringify(key) +
          ":" +
          canonicalJson(object[key])
        )
        .join(",") +
      "}";
  }

  throw new Error("INVALID_AGREEMENT_TERMS");
}

export function hashAgreementTerms(terms: unknown): string {
  if (
    terms === null ||
    typeof terms !== "object" ||
    Array.isArray(terms)
  ) {
    throw new Error("INVALID_AGREEMENT_TERMS");
  }

  return createHash("sha256")
    .update(canonicalJson(terms), "utf8")
    .digest("hex");
}

// ==========================================
// FIND AGREEMENT
// ==========================================

export function findAgreement(
  tx: Tx,
  scope: AgreementScope,
) {
  return tx.aid_agreements.findFirst({
    where: scopeWhere(scope),
  });
}

// ==========================================
// CREATE AGREEMENT
// Internal repository function.
// Caller must authorize both participants,
// verify the active registration and construct
// terms from trusted database records.
// ==========================================

export async function createWaitingAgreement(
  tx: Tx,
  input: CreateAgreementInput,
) {
  const where = scopeWhere(input.scope);

  const termsHash = hashAgreementTerms(input.terms);

  const existing = await findAgreement(
    tx,
    input.scope,
  );

  if (existing) {
    if (
      existing.status === "CANCELLED" ||
      existing.terms_hash !== termsHash
    ) {
      throw new Error("AGREEMENT_CONFLICT");
    }

    return existing;
  }

  return tx.aid_agreements.create({
    data: {
      ...where,

      terms_snapshot: input.terms,
      terms_hash: termsHash,

      status: "WAITING",

      version: 1,

      owner_confirmed_at: null,
      applicant_confirmed_at: null,
      agreed_at: null,
    },
  });
}

// ==========================================
// CONFIRM AGREEMENT
// Caller must verify Messenger authorization,
// participant eligibility and registration
// status within the same transaction.
// ==========================================

export async function confirmAgreement(
  tx: Tx,
  input: ConfirmAgreementInput,
) {
  assertScope(input.scope);

  const isOwner =
    input.actorId === input.scope.ownerId;

  const isApplicant =
    input.actorId === input.scope.applicantId;

  if (!isOwner && !isApplicant) {
    throw new Error("FORBIDDEN");
  }

  if (!input.registrationActive) {
    throw new Error("REGISTRATION_INACTIVE");
  }

  if (
    !Number.isInteger(input.expectedVersion) ||
    input.expectedVersion < 1 ||
    input.expectedVersion > MAX_VERSION
  ) {
    throw new Error("INVALID_VERSION");
  }

  const row = await findAgreement(
    tx,
    input.scope,
  );

  if (!row) {
    throw new Error("AGREEMENT_NOT_FOUND");
  }

  if (
    row.terms_hash !== input.expectedTermsHash ||
    row.terms_hash !==
      hashAgreementTerms(row.terms_snapshot)
  ) {
    throw new Error("AGREEMENT_TERMS_MISMATCH");
  }

  const snapshot: AgreementSnapshot = {
    kind: input.scope.kind,

    registrationId:
      String(input.scope.registrationId),

    conversationId:
      String(row.conversation_id),

    ownerId: String(row.owner_id),

    applicantId: String(row.applicant_id),

    version: row.version,

    ownerConfirmed:
      row.owner_confirmed_at !== null,

    applicantConfirmed:
      row.applicant_confirmed_at !== null,

    status: row.status,
  };

  const result = applyAgreementCommand(
    snapshot,
    {
      actorId: String(input.actorId),

      expectedVersion: input.expectedVersion,

      action: "CONFIRM",
    },
    input.registrationActive,
  );

  if (!result.ok) {
    throw new Error(result.code);
  }

  if (!result.changed) {
    return row;
  }

  if (row.version >= MAX_VERSION) {
    throw new Error("AGREEMENT_VERSION_LIMIT");
  }

  const next = result.agreement;
  const now = new Date();

  // Optimistic concurrency control.

  const updated =
    await tx.aid_agreements.updateMany({
      where: {
        ...scopeWhere(input.scope),

        id: row.id,

        version: input.expectedVersion,

        status: "WAITING",

        terms_hash: input.expectedTermsHash,
      },

      data: {
        owner_confirmed_at:
          next.ownerConfirmed
            ? row.owner_confirmed_at ?? now
            : null,

        applicant_confirmed_at:
          next.applicantConfirmed
            ? row.applicant_confirmed_at ?? now
            : null,

        agreed_at:
          next.status === "AGREED"
            ? now
            : null,

        status: next.status,

        version: next.version,

        updated_at: now,
      },
    });

  if (updated.count !== 1) {
    throw new Error("STALE_VERSION");
  }

  return tx.aid_agreements.findUniqueOrThrow({
    where: {
      id: row.id,
    },
  });
}