import type {
  Prisma,
} from "../../generated/prisma/client.js";

import {
  deriveAidCoverage,
} from "./aid-agreement.policy.js";

import {
  hashAgreementTerms,
} from "./aid-agreement.repository.js";

import {
  replayCompletionLedger,
} from "./aid-completion.ledger.js";

import {
  aidMillis,
  aidDecimal,
} from "./aid-reconciliation.policy.js";

type Tx = Prisma.TransactionClient;

type Kind = "SUPPORT" | "RESOURCE";

export type AidCoverage =
  | "OPEN"
  | "WAITING_AGREEMENT"
  | "PARTIALLY_SUPPORTED"
  | "FULLY_SUPPORTED"
  | "COMPLETED"
  | "UNKNOWN";

type CoverageRow = {
  source_id: bigint;
  total_q: string;
  reserved_q: string;
  received_q: string;
  agreed_q: string;
};

function invalid(): never {
  throw new Error("INVALID_AID_COVERAGE");
}

// ==========================================
// COVERAGE CLASSIFICATION
// ==========================================

export function classifyAidCoverage(
  rows: readonly CoverageRow[],
): AidCoverage {

  if (!rows.length) {
    return "UNKNOWN";
  }

  try {
    let waiting = false;

    const lines = rows.map(row => {

      const total =
        aidMillis(row.total_q);

      const reserved =
        aidMillis(row.reserved_q);

      const received =
        aidMillis(row.received_q);

      const agreed =
        aidMillis(row.agreed_q);

      if (
        total <= 0n ||
        reserved + received > total ||
        agreed > reserved
      ) {
        invalid();
      }

      if (reserved > agreed) {
        waiting = true;
      }

      return {
        total,
        received,
        agreedOutstanding: agreed,
      };
    });

    const state =
      deriveAidCoverage(lines);

    if (state === "OPEN" && waiting) {
      return "WAITING_AGREEMENT";
    }

    return state;

  } catch {
    return "UNKNOWN";
  }
}

// ==========================================
// BATCH LOAD AGREEMENTS AND COMPLETION
// ==========================================

async function loadAgreements(
  tx: Tx,
  kind: Kind,
  ids: bigint[],
) {

  const agreements = ids.length
    ? await tx.aid_agreements.findMany({
        where: {
          status: "AGREED",

          ...(kind === "SUPPORT"
            ? {
                support_pledge_id: {
                  in: ids,
                },
              }
            : {
                resource_request_id: {
                  in: ids,
                },
              }),
        },

        take: 1001,
      })
    : [];

  if (agreements.length > 1000) {
    return null;
  }

  const rounds = agreements.length
    ? await tx.aid_completion_rounds.findMany({
        where: {
          agreement_id: {
            in: agreements.map(
              row => row.id,
            ),
          },
        },

        orderBy: [
          { agreement_id: "asc" },
          { round_no: "asc" },
        ],

        take: 10001,
      })
    : [];

  if (rounds.length > 10000) {
    return null;
  }

  const grouped = new Map<
    bigint,
    typeof rounds
  >();

  for (const round of rounds) {

    const list =
      grouped.get(round.agreement_id) ?? [];

    list.push(round);

    grouped.set(
      round.agreement_id,
      list,
    );
  }

  const result = new Map<
    bigint,
    {
      agreement:
        (typeof agreements)[number];

      rounds: typeof rounds;
    }
  >();

  for (const agreement of agreements) {

    const registrationId =
      kind === "SUPPORT"
        ? agreement.support_pledge_id
        : agreement.resource_request_id;

    if (
      registrationId === null ||
      result.has(registrationId)
    ) {
      return null;
    }

    result.set(registrationId, {
      agreement,

      rounds:
        grouped.get(agreement.id) ?? [],
    });
  }

  return result;
}

type AgreementBundle = NonNullable<
  Awaited<ReturnType<typeof loadAgreements>>
> extends Map<bigint, infer V>
  ? V
  : never;

// ==========================================
// VALIDATE IMMUTABLE AGREEMENT TERMS
// ==========================================

function validatedLedger(
  bundle: AgreementBundle,
  kind: Kind,
  sourceId: bigint,
  registrationId: bigint,
  ownerId: bigint,
  applicantId: bigint,
) {

  const {agreement, rounds} = bundle;

  const terms =
    agreement.terms_snapshot;

  if (
    agreement.status !== "AGREED" ||
    agreement.owner_id !== ownerId ||
    agreement.applicant_id !== applicantId ||
    ownerId === applicantId ||
    agreement.owner_confirmed_at === null ||
    agreement.applicant_confirmed_at === null ||
    agreement.agreed_at === null ||

    !terms ||
    typeof terms !== "object" ||
    Array.isArray(terms) ||

    hashAgreementTerms(terms) !==
      agreement.terms_hash ||

    terms.schemaVersion !== 1 ||
    terms.kind !== kind ||

    terms.sourceId !== String(sourceId) ||

    terms.registrationId !==
      String(registrationId) ||

    terms.conversationId !==
      String(agreement.conversation_id) ||

    typeof terms.wholePackage !== "boolean" ||

    !Array.isArray(terms.items)
  ) {
    return invalid();
  }

  if (
    kind === "SUPPORT"
      ? (
          agreement.support_pledge_id !==
            registrationId ||
          agreement.resource_request_id !== null
        )
      : (
          agreement.resource_request_id !==
            registrationId ||
          agreement.support_pledge_id !== null
        )
  ) {
    return invalid();
  }

  const mode =
    kind === "RESOURCE" &&
    terms.wholePackage
      ? "WHOLE_PACKAGE"
      : "ITEM_LINES";

  const ledger =
    replayCompletionLedger(
      terms.items,
      mode,
      agreement.terms_hash,
      rounds,
    );

  // A fully completed registration must
  // no longer be active or reserved.

  if (ledger.completed) {
    return invalid();
  }

  return {
    terms,
    ledger,
    mode,
  };
}

function termMatches(
  items: unknown,
  itemId: string,
  name: string,
  unit: string,
  quantity: string,
): boolean {

  if (!Array.isArray(items)) {
    return false;
  }

  return items.some(value => {

    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value)
    ) {
      return false;
    }

    const item =
      value as Record<string, unknown>;

    return (
      item.itemId === itemId &&
      item.name === name &&
      item.unit === unit &&
      typeof item.quantity === "string" &&
      aidMillis(item.quantity) ===
        aidMillis(quantity)
    );
  });
}

// ==========================================
// SUPPORT COVERAGE
// ==========================================

export async function supportCoverage(
  tx: Tx,
  ids: readonly bigint[],
): Promise<Map<bigint, AidCoverage>> {

  const result = new Map<
    bigint,
    AidCoverage
  >(
    ids.map(id => [id, "UNKNOWN"]),
  );

  if (!ids.length) {
    return result;
  }

  const parents =
    await tx.support_requests.findMany({
      where: {
        id: { in: [...ids] },
      },

      select: {
        id: true,

        requester_id: true,

        support_request_items: {
          take: 51,

          select: {
            id: true,
            name: true,
            unit: true,

            quantity_needed: true,
            quantity_reserved: true,
            quantity_received: true,
          },
        },

        support_pledges: {
          where: {
            status: "APPROVED",

            organization_id: null,
          },

          take: 1001,

          select: {
            id: true,

            pledger_id: true,

            support_pledge_items: {
              take: 51,

              select: {
                request_item_id: true,

                quantity_pledged: true,
              },
            },

            resource_handovers: {
              where: {
                status: {
                  not: "CANCELLED",
                },
              },

              take: 1,

              select: { id: true },
            },
          },
        },
      },
    });

  const registrations =
    parents.flatMap(parent =>
      parent.support_pledges.map(
        pledge => pledge.id,
      ),
    );

  if (registrations.length > 1000) {
    return result;
  }

  const agreements =
    await loadAgreements(
      tx,
      "SUPPORT",
      registrations,
    );

  if (!agreements) {
    return result;
  }

  for (const parent of parents) {

    try {

      const items =
        parent.support_request_items;

      if (
        !items.length ||
        items.length > 50
      ) {
        invalid();
      }

      const agreed = new Map<
        string,
        bigint
      >();

      const received = new Map<
        string,
        bigint
      >();

      for (
        const pledge of
        parent.support_pledges
      ) {

        const bundle =
          agreements.get(pledge.id);

        if (!bundle) continue;

        // Never combine old handover ledger
        // with the new completion ledger.

        if (pledge.resource_handovers.length) {
          invalid();
        }

        const {terms, ledger} =
          validatedLedger(
            bundle,
            "SUPPORT",
            parent.id,
            pledge.id,
            parent.requester_id,
            pledge.pledger_id,
          );

        const lines =
          pledge.support_pledge_items;

        if (
          lines.length !==
            ledger.items.length ||
          lines.length > 50
        ) {
          invalid();
        }

        for (const line of lines) {

          const itemId =
            String(line.request_item_id);

          const item =
            items.find(value =>
              value.id === line.request_item_id,
            );

          const snapshot =
            ledger.items.find(value =>
              value.itemId === itemId,
            );

          if (
            !item ||
            !snapshot ||

            snapshot.agreed !==
              line.quantity_pledged.toFixed(3) ||

            !termMatches(
              terms.items,
              itemId,
              item.name,
              item.unit,
              snapshot.agreed,
            )
          ) {
            invalid();
          }

          agreed.set(
            itemId,

            (agreed.get(itemId) ?? 0n) +
              aidMillis(snapshot.remaining),
          );

          received.set(
            itemId,

            (received.get(itemId) ?? 0n) +
              aidMillis(snapshot.received),
          );
        }
      }

      const rows = items.map(item => {

        const key = String(item.id);

        if (
          (received.get(key) ?? 0n) >
          aidMillis(
            item.quantity_received.toFixed(3),
          )
        ) {
          invalid();
        }

        return {
          source_id: parent.id,

          total_q:
            item.quantity_needed.toFixed(3),

          reserved_q:
            item.quantity_reserved.toFixed(3),

          received_q:
            item.quantity_received.toFixed(3),

          agreed_q:
            aidDecimal(
              agreed.get(key) ?? 0n,
            ),
        };
      });

      result.set(
        parent.id,
        classifyAidCoverage(rows),
      );

    } catch {
      result.set(parent.id, "UNKNOWN");
    }
  }

  return result;
}

// ==========================================
// RESOURCE COVERAGE
// ==========================================

export async function resourceCoverage(
  tx: Tx,
  ids: readonly bigint[],
): Promise<Map<bigint, AidCoverage>> {

  const result = new Map<
    bigint,
    AidCoverage
  >(
    ids.map(id => [id, "UNKNOWN"]),
  );

  if (!ids.length) {
    return result;
  }

  const parents =
    await tx.donation_resources.findMany({
      where: {
        id: { in: [...ids] },

        organization_id: null,

        sponsor_id: null,
      },

      select: {
        id: true,

        donor_id: true,

        name: true,

        unit: true,

        quantity_total: true,

        quantity_reserved: true,

        quantity_delivered: true,

        resource_package_items: {
          take: 51,

          select: {
            id: true,
            name: true,
            unit: true,
            quantity: true,
          },
        },

        resource_requests: {
          where: {
            status: "APPROVED",
          },

          take: 1001,

          select: {
            id: true,

            requester_id: true,

            quantity: true,

            resource_handovers: {
              where: {
                status: {
                  not: "CANCELLED",
                },
              },

              take: 1,

              select: { id: true },
            },
          },
        },
      },
    });

  const registrations =
    parents.flatMap(parent =>
      parent.resource_requests.map(
        row => row.id,
      ),
    );

  if (registrations.length > 1000) {
    return result;
  }

  const agreements =
    await loadAgreements(
      tx,
      "RESOURCE",
      registrations,
    );

  if (!agreements) {
    return result;
  }

  for (const parent of parents) {

    try {

      let agreed = 0n;

      let received = 0n;

      for (
        const registration of
        parent.resource_requests
      ) {

        const bundle =
          agreements.get(registration.id);

        if (!bundle) continue;

        if (
          registration.resource_handovers.length
        ) {
          invalid();
        }

        const {terms, ledger, mode} =
          validatedLedger(
            bundle,

            "RESOURCE",

            parent.id,

            registration.id,

            parent.donor_id,

            registration.requester_id,
          );

        const original =
          registration.quantity.toFixed(3);

        if (mode === "WHOLE_PACKAGE") {

          // Whole packages are indivisible
          // in the parent quantity ledger.

          if (
            ledger.appliedRounds !== 0 ||

            terms.registrationQuantity !==
              original ||

            original !==
              parent.quantity_total.toFixed(3) ||

            parent.resource_package_items.length
              !== ledger.items.length ||

            !parent.resource_package_items.length ||

            parent.resource_package_items.length > 50
          ) {
            invalid();
          }

          for (
            const item of
            parent.resource_package_items
          ) {

            if (
              !termMatches(
                terms.items,

                String(item.id),

                item.name,

                item.unit,

                item.quantity.toFixed(3),
              )
            ) {
              invalid();
            }
          }

          agreed += aidMillis(original);

        } else {

          const item = ledger.items[0];

          const packages =
            parent.resource_package_items;

          if (
            ledger.items.length !== 1 ||
            !item ||
            item.agreed !== original ||
            packages.length > 1
          ) {
            invalid();
          }

          const packageItem =
            packages[0];

          if (
            packageItem && (
              packageItem.unit !== parent.unit ||

              packageItem.quantity.toFixed(3) !==
                parent.quantity_total.toFixed(3)
            )
          ) {
            invalid();
          }

          const parentMatches =
            item.itemId === String(parent.id) &&
            termMatches(
              terms.items,

              item.itemId,

              parent.name,

              parent.unit,

              original,
            );

          const packageMatches =
            packageItem !== undefined &&
            item.itemId === String(packageItem.id) &&
            termMatches(
              terms.items,

              item.itemId,

              packageItem.name,

              packageItem.unit,

              original,
            );

          if (!parentMatches && !packageMatches) {
            invalid();
          }

          agreed += aidMillis(item.remaining);

          received += aidMillis(item.received);
        }
      }

      if (
        received >
        aidMillis(
          parent.quantity_delivered.toFixed(3),
        )
      ) {
        invalid();
      }

      result.set(
        parent.id,

        classifyAidCoverage([{
          source_id: parent.id,

          total_q:
            parent.quantity_total.toFixed(3),

          reserved_q:
            parent.quantity_reserved.toFixed(3),

          received_q:
            parent.quantity_delivered.toFixed(3),

          agreed_q:
            aidDecimal(agreed),
        }]),
      );

    } catch {
      result.set(parent.id, "UNKNOWN");
    }
  }

  return result;
}