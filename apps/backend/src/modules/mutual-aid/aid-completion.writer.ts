import {assertCompletionSourceIntegrity} from "./aid-completion.integrity.js";
import { z } from "zod";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

import {
  CommunityError,
} from "../../errors/community.error.js";

import type {
  AgreementTarget,
} from "./aid-agreement.authorization.js";

import {
  loadCompletionLedger,
} from "./aid-completion.repository.js";

import {
  planCompletionReport,
} from "./aid-completion.commands.js";

type Tx = Prisma.TransactionClient;

const hashSchema =
  z.string().regex(/^[a-f0-9]{64}$/);

const lineSchema = z.strictObject({
  itemId: z.string()
    .regex(/^[1-9][0-9]{0,19}$/),

  quantity: z.string()
    .regex(
      /^(0|[1-9][0-9]{0,8})(?:\.[0-9]{1,3})?$/,
    ),
});

const linesSchema =
  z.array(lineSchema).min(1).max(50);

const openSchema = z.strictObject({
  expectedTermsHash: hashSchema,

  expectedRoundNo: z.number()
    .int()
    .min(1)
    .max(4294967295),
});

const reportSchema = z.strictObject({
  expectedTermsHash: hashSchema,

  expectedVersion: z.number()
    .int()
    .min(1)
    .max(4294967295),

  items: linesSchema,
});

function conflict(): never {
  throw new CommunityError("CONFLICT");
}

// Caller must use the existing authenticated
// Serializable Messenger transaction.

export async function lockLedger(
  tx: Tx,
  uid: bigint,
  target: AgreementTarget,
) {
  const initial =
    await loadCompletionLedger(
      tx,
      uid,
      target,
    );

  const locked = await tx.$queryRaw<
    {id: bigint}[]
  >`
    SELECT id
    FROM aid_agreements
    WHERE id = ${initial.agreement.id}
    FOR UPDATE
  `;

  if (locked.length !== 1) {
    conflict();
  }

  const latest = await loadCompletionLedger(
    tx,
    uid,
    target,
  );

  await assertCompletionSourceIntegrity(
    tx,
    latest,
  );

  return latest;
}

// ==========================================
// OPEN A COMPLETION ROUND
// ==========================================

export async function openCompletionRound(
  tx: Tx,
  uid: bigint,
  target: AgreementTarget,
  body: unknown,
) {

  const parsed = openSchema.safeParse(body);

  if (!parsed.success) {
    throw new CommunityError(
      "INVALID_REQUEST_BODY",
    );
  }

  const data =
    await lockLedger(tx, uid, target);

  if (
    data.agreement.terms_hash !==
      parsed.data.expectedTermsHash ||
    data.ledger.completed ||
    data.activeRound !== null ||
    data.ledger.nextRoundNo !==
      parsed.data.expectedRoundNo
  ) {
    conflict();
  }

  const expected =
    data.ledger.remaining.map(line => ({
      itemId: line.itemId,
      quantity: line.quantity,
    }));

  if (!expected.length) {
    conflict();
  }

  const row =
    await tx.aid_completion_rounds.create({
      data: {
        agreement_id:
          data.agreement.id,

        round_no:
          parsed.data.expectedRoundNo,

        agreement_terms_hash:
          data.agreement.terms_hash,

        expected_snapshot:
          expected,

        status: "WAITING",

        version: 1,
      },
    });

  await tx.audit_logs.create({
    data: {
      actor_id: uid,

      entity_type: "AID_AGREEMENT",

      entity_id: data.agreement.id,

      action: "AID_COMPLETION_OPEN",

      details: {
        roundId: String(row.id),

        roundNo: row.round_no,
      },
    },

    select: {id: true},
  });

  return {
    id: String(row.id),

    roundNo: row.round_no,

    version: row.version,

    status: row.status,
  };
}

// ==========================================
// SUBMIT AN INDEPENDENT REPORT
// ==========================================

export async function submitCompletionReport(
  tx: Tx,
  uid: bigint,
  target: AgreementTarget,
  roundId: bigint,
  body: unknown,
) {

  const parsed = reportSchema.safeParse(body);

  if (!parsed.success) {
    throw new CommunityError(
      "INVALID_REQUEST_BODY",
    );
  }

  const data =
    await lockLedger(tx, uid, target);

  const row = data.activeRound;

  if (
    !row ||
    row.id !== roundId ||
    row.status !== "WAITING" ||
    row.version !==
      parsed.data.expectedVersion ||
    row.agreement_terms_hash !==
      parsed.data.expectedTermsHash ||
    data.agreement.terms_hash !==
      parsed.data.expectedTermsHash
  ) {
    conflict();
  }

  const expected =
    linesSchema.safeParse(
      row.expected_snapshot,
    );

  const owner =
    linesSchema.nullable().safeParse(
      row.owner_report,
    );

  const applicant =
    linesSchema.nullable().safeParse(
      row.applicant_report,
    );

  if (
    !expected.success ||
    !owner.success ||
    !applicant.success
  ) {
    conflict();
  }

  const report =
    parsed.data.items.map(line => {
      const [whole, fraction = ""] =
        line.quantity.split(".");

      return {
        itemId: line.itemId,

        quantity:
          whole + "." +
          fraction.padEnd(3, "0"),
      };
    });

  let plan: ReturnType<
    typeof planCompletionReport
  >;

  try {
    plan = planCompletionReport({
      mode: data.mode,

      role:
        data.access.isOwner
          ? "OWNER"
          : "APPLICANT",

      expected: expected.data,

      ownerReport: owner.data,

      applicantReport: applicant.data,

      report,

      currentVersion: row.version,

      expectedVersion:
        parsed.data.expectedVersion,
    });
  } catch {
    conflict();
  }

  // Matching non-zero reports must be
  // committed together with the quantity
  // reconciliation transaction.
  //
  // Do not write the second report yet.
  // This branch is for internal use only.

  if (
    plan.state === "MATCHED_FULL" ||
    plan.state === "MATCHED_PARTIAL"
  ) {
    return {
      kind: "RECONCILIATION_REQUIRED" as const,

      agreementId:
        data.agreement.id,

      roundId: row.id,

      expectedVersion: row.version,

      plan,
    };
  }

  if (
    plan.state !== "WAITING" &&
    plan.state !== "DISPUTED" &&
    plan.state !== "NO_RECEIPT"
  ) {
    conflict();
  }

  const now = new Date();

  const changed =
    await tx.aid_completion_rounds.updateMany({
      where: {
        id: row.id,

        agreement_id:
          data.agreement.id,

        version: row.version,

        status: "WAITING",
      },

      data: {
        ...(data.access.isOwner
          ? {
              owner_report: report,

              owner_reported_at: now,
            }
          : {
              applicant_report: report,

              applicant_reported_at: now,
            }),

        status: plan.state,

        version: plan.version,

        closed_at:
          plan.state === "NO_RECEIPT"
            ? now
            : null,

        updated_at: now,
      },
    });

  if (changed.count !== 1) {
    conflict();
  }

  await tx.audit_logs.create({
    data: {
      actor_id: uid,

      entity_type: "AID_AGREEMENT",

      entity_id: data.agreement.id,

      action: "AID_COMPLETION_REPORT",

      details: {
        roundId: String(row.id),

        role:
          data.access.isOwner
            ? "OWNER"
            : "APPLICANT",

        status: plan.state,

        version: plan.version,
      },
    },

    select: {id: true},
  });

  return {
    kind: "SAVED" as const,

    id: String(row.id),

    status: plan.state,

    version: plan.version,
  };
}