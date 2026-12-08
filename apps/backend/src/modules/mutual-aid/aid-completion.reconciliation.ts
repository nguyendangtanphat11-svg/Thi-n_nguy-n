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
  submitCompletionReport,
} from "./aid-completion.writer.js";

import {
  aidMillis,
  reconcileAidQuantity,
} from "./aid-reconciliation.policy.js";

import type {
  CompletionLine,
} from "./aid-completion.policy.js";

type Tx = Prisma.TransactionClient;

type Data = Awaited<
  ReturnType<typeof loadCompletionLedger>
>;

function conflict(): never {
  throw new CommunityError("CONFLICT");
}

function assertOne(count: number): void {
  if (count !== 1) conflict();
}

function calculate(
  input: Parameters<
    typeof reconcileAidQuantity
  >[0],
) {
  try {
    return reconcileAidQuantity(input);
  } catch {
    return conflict();
  }
}

// ==========================================
// SUPPORT ITEM RECONCILIATION
// ==========================================

async function applySupportQuantities(
  tx: Tx,
  data: Data,
  actual: CompletionLine[],
  complete: boolean,
  now: Date,
): Promise<void> {

  const scope = data.access.scope;

  const pledge =
    await tx.support_pledges.findUnique({
      where: {
        id: scope.registrationId,
      },

      select: {
        id: true,

        status: true,

        pledger_id: true,

        organization_id: true,

        support_request_id: true,
      },
    });

  if (
    !pledge ||
    pledge.status !== "APPROVED" ||
    pledge.organization_id !== null ||
    pledge.pledger_id !== scope.applicantId ||
    pledge.support_request_id !==
      data.access.sourceId
  ) {
    conflict();
  }

  const parent =
    await tx.support_requests.findUnique({
      where: {
        id: data.access.sourceId,
      },

      select: {
        id: true,
        requester_id: true,
        status: true,
      },
    });

  if (
    !parent ||
    parent.requester_id !== scope.ownerId ||
    !["APPROVED", "IN_PROGRESS"]
      .includes(parent.status)
  ) {
    conflict();
  }

  const lines =
    await tx.support_pledge_items.findMany({
      where: {
        pledge_id: pledge.id,

        support_request_id: parent.id,
      },

      orderBy: {
        request_item_id: "asc",
      },

      select: {
        request_item_id: true,

        quantity_pledged: true,

        support_request_items: {
          select: {
            id: true,

            quantity_needed: true,

            quantity_reserved: true,

            quantity_received: true,
          },
        },
      },
    });

  if (
    lines.length !== data.ledger.items.length
  ) {
    conflict();
  }

  const actualMap = new Map(
    actual.map(line => [
      line.itemId,
      line.quantity,
    ]),
  );

  if (actualMap.size !== actual.length) {
    conflict();
  }

  let matchedItems = 0;

  for (const line of lines) {
    const itemId =
      String(line.request_item_id);

    const ledger =
      data.ledger.items.find(
        item => item.itemId === itemId,
      );

    if (
      !ledger ||
      line.quantity_pledged.toFixed(3) !==
        ledger.agreed
    ) {
      conflict();
    }

    const item =
      line.support_request_items;

    const quantity =
      actualMap.get(itemId);

    if (aidMillis(ledger.remaining) > 0n) {
      if (quantity === undefined) {
        conflict();
      }
    } else if (quantity !== undefined) {
      conflict();
    }

    if (quantity !== undefined) {
      matchedItems++;
    }

    const result = calculate({
      total:
        item.quantity_needed.toFixed(3),

      reserved:
        item.quantity_reserved.toFixed(3),

      received:
        item.quantity_received.toFixed(3),

      outstanding:
        ledger.remaining,

      actual:
        quantity ?? "0.000",
    });

    if (!result.changed) continue;

    assertOne(
      (
        await tx.support_request_items.updateMany({
          where: {
            id: item.id,

            support_request_id:
              parent.id,

            quantity_needed:
              item.quantity_needed,

            quantity_reserved:
              item.quantity_reserved,

            quantity_received:
              item.quantity_received,
          },

          data: {
            quantity_reserved:
              result.reserved,

            quantity_received:
              result.received,

            updated_at: now,
          },
        })
      ).count,
    );
  }

  if (matchedItems !== actual.length) {
    conflict();
  }

  if (complete) {
    assertOne(
      (
        await tx.support_pledges.updateMany({
          where: {
            id: pledge.id,

            status: "APPROVED",
          },

          data: {
            status: "COMPLETED",

            updated_at: now,
          },
        })
      ).count,
    );
  }
}

// ==========================================
// RESOURCE QUANTITY RECONCILIATION
// ==========================================

async function applyResourceQuantities(
  tx: Tx,
  data: Data,
  actual: CompletionLine[],
  complete: boolean,
  now: Date,
): Promise<void> {

  const scope = data.access.scope;

  const registration =
    await tx.resource_requests.findUnique({
      where: {
        id: scope.registrationId,
      },

      select: {
        id: true,

        resource_id: true,

        requester_id: true,

        quantity: true,

        status: true,
      },
    });

  if (
    !registration ||
    registration.status !== "APPROVED" ||
    registration.requester_id !==
      scope.applicantId ||
    registration.resource_id !==
      data.access.sourceId
  ) {
    conflict();
  }

  const resource =
    await tx.donation_resources.findUnique({
      where: {
        id: registration.resource_id,
      },

      select: {
        id: true,

        donor_id: true,

        organization_id: true,

        sponsor_id: true,

        status: true,

        quantity_total: true,

        quantity_reserved: true,

        quantity_delivered: true,
      },
    });

  if (
    !resource ||
    resource.donor_id !== scope.ownerId ||
    resource.organization_id !== null ||
    resource.sponsor_id !== null ||
    !["AVAILABLE", "RESERVED", "IN_PROGRESS"]
      .includes(resource.status)
  ) {
    conflict();
  }

  let actualQuantity: string;

  let outstandingQuantity: string;

  if (data.mode === "WHOLE_PACKAGE") {

    // Never add different item units together.
    // Apply one complete package only.

    if (
      !complete ||
      data.ledger.appliedRounds !== 0 ||
      actual.length !== data.ledger.items.length
    ) {
      conflict();
    }

    const terms =
      data.agreement.terms_snapshot;

    if (
      !terms ||
      typeof terms !== "object" ||
      Array.isArray(terms) ||
      terms.registrationQuantity !==
        registration.quantity.toFixed(3) ||
      !registration.quantity.equals(
        resource.quantity_total,
      )
    ) {
      conflict();
    }

    for (const line of data.ledger.items) {
      const reported =
        actual.find(
          item => item.itemId === line.itemId,
        );

      if (
        !reported ||
        reported.quantity !== line.remaining ||
        line.remaining !== line.agreed
      ) {
        conflict();
      }
    }

    actualQuantity =
      registration.quantity.toFixed(3);

    outstandingQuantity = actualQuantity;

  } else {

    const line =
      data.ledger.items[0];

    const reported =
      actual[0];

    if (
      data.ledger.items.length !== 1 ||
      actual.length !== 1 ||
      !line ||
      !reported ||
      reported.itemId !== line.itemId ||
      line.agreed !==
        registration.quantity.toFixed(3)
    ) {
      conflict();
    }

    actualQuantity =
      reported.quantity;

    outstandingQuantity =
      line.remaining;
  }

  const result = calculate({
    total:
      resource.quantity_total.toFixed(3),

    reserved:
      resource.quantity_reserved.toFixed(3),

    received:
      resource.quantity_delivered.toFixed(3),

    outstanding:
      outstandingQuantity,

    actual:
      actualQuantity,
  });

  if (!result.changed) {
    conflict();
  }

  assertOne(
    (
      await tx.donation_resources.updateMany({
        where: {
          id: resource.id,

          status: resource.status,

          quantity_total:
            resource.quantity_total,

          quantity_reserved:
            resource.quantity_reserved,

          quantity_delivered:
            resource.quantity_delivered,
        },

        data: {
          quantity_reserved:
            result.reserved,

          quantity_delivered:
            result.received,

          updated_at: now,
        },
      })
    ).count,
  );

  if (complete) {
    assertOne(
      (
        await tx.resource_requests.updateMany({
          where: {
            id: registration.id,

            status: "APPROVED",
          },

          data: {
            status: "COMPLETED",

            updated_at: now,
          },
        })
      ).count,
    );
  }
}

// ==========================================
// ATOMIC REPORT SUBMISSION + RECONCILIATION
// ==========================================

// Internal function only.
// Must run in runMessengerTransaction.
// Never catch and suppress transaction errors.

export async function submitAndReconcileCompletion(
  tx: Tx,
  uid: bigint,
  target: AgreementTarget,
  roundId: bigint,
  body: unknown,
) {

  const submitted =
    await submitCompletionReport(
      tx,
      uid,
      target,
      roundId,
      body,
    );

  // Waiting, disputed or zero-quantity
  // reports have no inventory effect.

  if (submitted.kind === "SAVED") {
    return submitted;
  }

  const data =
    await loadCompletionLedger(
      tx,
      uid,
      target,
    );

  const row = data.activeRound;

  const plan = submitted.plan;

  if (
    !row ||
    row.id !== roundId ||
    row.id !== submitted.roundId ||
    row.status !== "WAITING" ||
    row.version !==
      submitted.expectedVersion ||
    data.agreement.id !==
      submitted.agreementId ||
    !plan.ownerReport ||
    !plan.applicantReport ||
    plan.version !== row.version + 1 ||
    (
      plan.state !== "MATCHED_FULL" &&
      plan.state !== "MATCHED_PARTIAL"
    )
  ) {
    conflict();
  }

  const complete =
    plan.state === "MATCHED_FULL";

  const now = new Date();

  const status = complete
    ? "APPLIED_FULL"
    : "APPLIED_PARTIAL";

  // 1. Transfer reservation to actual receipt.

  if (target.kind === "SUPPORT") {
    await applySupportQuantities(
      tx,
      data,
      plan.items,
      complete,
      now,
    );
  } else {
    await applyResourceQuantities(
      tx,
      data,
      plan.items,
      complete,
      now,
    );
  }

  // 2. Save the second report and mark
  // the round as applied in the same transaction.

  assertOne(
    (
      await tx.aid_completion_rounds.updateMany({
        where: {
          id: row.id,

          agreement_id:
            data.agreement.id,

          status: "WAITING",

          version: row.version,

          applied_at: null,
        },

        data: {
          ...(data.access.isOwner
            ? {
                owner_report: plan.ownerReport.map(line => ({
                  itemId: line.itemId,
                  quantity: line.quantity,
                })),

                owner_reported_at: now,
              }
            : {
                applicant_report: plan.applicantReport.map(line => ({
                  itemId: line.itemId,
                  quantity: line.quantity,
                })),

                applicant_reported_at: now,
              }),

          status,

          version: plan.version,

          applied_at: now,

          closed_at: now,

          updated_at: now,
        },
      })
    ).count,
  );

  // 3. Record immutable audit history.

  await tx.audit_logs.create({
    data: {
      actor_id: uid,

      entity_type: "AID_AGREEMENT",

      entity_id: data.agreement.id,

      action: "AID_COMPLETION_APPLIED",

      details: {
        roundId: String(row.id),

        roundNo: row.round_no,

        version: plan.version,

        status,

        items: plan.items.map(line => ({
          itemId: line.itemId,

          quantity: line.quantity,
        })),
      },
    },

    select: {id: true},
  });

  return {
    kind: "APPLIED" as const,

    id: String(row.id),

    status,

    version: plan.version,

    completed: complete,
  };
}