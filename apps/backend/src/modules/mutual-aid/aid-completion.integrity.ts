import {matchesActiveWholeSupport} from "./remaining-support.policy.js";
import type {
  Prisma,
} from "../../generated/prisma/client.js";

import {
  CommunityError,
} from "../../errors/community.error.js";

import type {
  loadCompletionLedger,
} from "./aid-completion.repository.js";

import {
  matchesCompletionSnapshot,
} from "./aid-completion.integrity-policy.js";

import {
  isWholePackage,
} from "./whole-package.js";

import {
  aidMillis,
} from "./aid-reconciliation.policy.js";

type Tx = Prisma.TransactionClient;

type Data = Awaited<
  ReturnType<typeof loadCompletionLedger>
>;

function conflict(): never {
  throw new CommunityError("CONFLICT");
}

function checkBalance(
  total: string,
  reserved: string,
  received: string,
  agreementRemaining: string,
  agreementReceived: string,
): void {

  const t = aidMillis(total);

  const r = aidMillis(reserved);

  const d = aidMillis(received);

  if (
    t <= 0n ||
    r + d > t ||
    aidMillis(agreementRemaining) > r ||
    aidMillis(agreementReceived) > d
  ) {
    conflict();
  }
}

// ==========================================
// VERIFY SOURCE INSIDE THE WRITE TRANSACTION
// ==========================================

export async function assertCompletionSourceIntegrity(
  tx: Tx,
  data: Data,
): Promise<void> {

  const scope = data.access.scope;

  const sourceId = data.access.sourceId;

  const terms = data.agreement.terms_snapshot;

  if (
    !terms ||
    typeof terms !== "object" ||
    Array.isArray(terms) ||
    typeof terms.wholePackage !== "boolean"
  ) {
    conflict();
  }

  const whole = await isWholePackage(
    tx,

    scope.kind === "SUPPORT"
      ? "SUPPORT_REQUEST"
      : "RESOURCE",

    sourceId,
  );

  if (whole !== terms.wholePackage) {
    conflict();
  }

  // ========================================
  // SUPPORT
  // ========================================

  if (scope.kind === "SUPPORT") {

    const pledge =
      await tx.support_pledges.findUnique({
        where: {
          id: scope.registrationId,
        },

        select: {
          status: true,

          pledger_id: true,

          organization_id: true,

          support_request_id: true,

          support_pledge_items: {
            take: 51,

            select: {
              request_item_id: true,

              quantity_pledged: true,

              support_request_items: {
                select: {
                  id: true,

                  support_request_id: true,

                  name: true,

                  unit: true,

                  quantity_needed: true,

                  quantity_reserved: true,

                  quantity_received: true,
                },
              },
            },
          },
        },
      });

    if (
      !pledge ||
      pledge.status !== "APPROVED" ||
      pledge.organization_id !== null ||
      pledge.pledger_id !== scope.applicantId ||
      pledge.support_request_id !== sourceId
    ) {
      conflict();
    }

    const lines =
      pledge.support_pledge_items;

    const live = lines.map(line => ({
      itemId:
        String(line.request_item_id),

      name:
        line.support_request_items.name,

      unit:
        line.support_request_items.unit,

      quantity:
        line.quantity_pledged.toFixed(3),
    }));

    if (
      !matchesCompletionSnapshot(
        terms.items,
        live,
      ) ||
      lines.length !== data.ledger.items.length
    ) {
      conflict();
    }

    if (whole) {

      const sourceItems=
        await tx.support_request_items.findMany({
          where:{support_request_id:sourceId},
          take:51
        });

      if(!matchesActiveWholeSupport(

        sourceItems.map(item=>({
          itemId:String(item.id),
          needed:item.quantity_needed.toFixed(3),
          reserved:item.quantity_reserved.toFixed(3),
          received:item.quantity_received.toFixed(3)
        })),

        data.ledger.items

      ))conflict();
    }
    for (const line of lines) {

      const item = line.support_request_items;

      const ledger =
        data.ledger.items.find(
          value =>
            value.itemId ===
            String(item.id),
        );

      if (
        !ledger ||
        item.support_request_id !== sourceId ||
        ledger.agreed !==
          line.quantity_pledged.toFixed(3)
      ) {
        conflict();
      }

      checkBalance(
        item.quantity_needed.toFixed(3),

        item.quantity_reserved.toFixed(3),

        item.quantity_received.toFixed(3),

        ledger.remaining,

        ledger.received,
      );
    }

    return;
  }

  // ========================================
  // RESOURCE
  // ========================================

  const registration =
    await tx.resource_requests.findUnique({
      where: {
        id: scope.registrationId,
      },

      select: {
        status: true,

        requester_id: true,

        resource_id: true,

        quantity: true,
      },
    });

  if (
    !registration ||
    registration.status !== "APPROVED" ||
    registration.requester_id !==
      scope.applicantId ||
    registration.resource_id !== sourceId
  ) {
    conflict();
  }

  const resource =
    await tx.donation_resources.findUnique({
      where: {
        id: sourceId,
      },

      select: {
        id: true,

        donor_id: true,

        organization_id: true,

        sponsor_id: true,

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
      },
    });

  if (
    !resource ||
    resource.donor_id !== scope.ownerId ||
    resource.organization_id !== null ||
    resource.sponsor_id !== null
  ) {
    conflict();
  }

  const quantity =
    registration.quantity.toFixed(3);

  const packages =
    resource.resource_package_items;

  if (whole) {

    const live = packages.map(item => ({
      itemId: String(item.id),

      name: item.name,

      unit: item.unit,

      quantity:
        item.quantity.toFixed(3),
    }));

    if (
      !matchesCompletionSnapshot(
        terms.items,
        live,
      ) ||
      data.mode !== "WHOLE_PACKAGE" ||
      data.ledger.appliedRounds !== 0 ||
      terms.registrationQuantity !== quantity ||
      !registration.quantity.equals(
        resource.quantity_total,
      ) ||
      !resource.quantity_delivered.isZero()
    ) {
      conflict();
    }

    checkBalance(
      resource.quantity_total.toFixed(3),

      resource.quantity_reserved.toFixed(3),

      resource.quantity_delivered.toFixed(3),

      quantity,

      "0.000",
    );

    return;
  }

  const ledger = data.ledger.items[0];

  if (
    data.mode !== "ITEM_LINES" ||
    data.ledger.items.length !== 1 ||
    !ledger ||
    ledger.agreed !== quantity ||
    packages.length > 1
  ) {
    conflict();
  }

  const packageItem = packages[0];

  if (
    packageItem &&
    (
      packageItem.unit !== resource.unit ||
      !packageItem.quantity.equals(
        resource.quantity_total,
      )
    )
  ) {
    conflict();
  }

  const matchesParent =
    matchesCompletionSnapshot(
      terms.items,

      [{
        itemId: String(resource.id),

        name: resource.name,

        unit: resource.unit,

        quantity,
      }],
    );

  const matchesPackage =
    packageItem !== undefined &&
    matchesCompletionSnapshot(
      terms.items,

      [{
        itemId: String(packageItem.id),

        name: packageItem.name,

        unit: packageItem.unit,

        quantity,
      }],
    );

  if (!matchesParent && !matchesPackage) {
    conflict();
  }

  checkBalance(
    resource.quantity_total.toFixed(3),

    resource.quantity_reserved.toFixed(3),

    resource.quantity_delivered.toFixed(3),

    ledger.remaining,

    ledger.received,
  );
}