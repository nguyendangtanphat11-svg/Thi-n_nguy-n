// PROD-02.9D
import { authorizeAgreementForWrite } from "./aid-agreement.authorization.js";
import {matchesActiveWholeSupport} from "./remaining-support.policy.js";
import {loadCompletionLedger} from "./aid-completion.repository.js";
import {assertCompletionSourceIntegrity} from "./aid-completion.integrity.js";

import { z } from "zod";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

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
  runMessengerTransaction,
} from "../messenger/messenger-conversation.service.js";

import {
  publishMessengerSignal,
} from "../messenger/messenger-realtime.events.js";

import {
  authorizeAgreement,
  parseAgreementTarget,
} from "./aid-agreement.authorization.js";

import type {
  AuthorizedAgreement,
} from "./aid-agreement.authorization.js";

import {
  findAgreement,
  createWaitingAgreement,
  confirmAgreement,
  hashAgreementTerms,
} from "./aid-agreement.repository.js";

import {
  isWholePackage,
} from "./whole-package.js";

import {
  quantityToMillis,
} from "./quantity.js";

type Tx = Prisma.TransactionClient;

type AgreementRow = NonNullable<
  Awaited<ReturnType<typeof findAgreement>>
>;

// ==========================================
// VALIDATION
// ==========================================

const hashSchema =
  z.string().length(64).regex(/^[a-f0-9]+$/);

const createSchema = z.strictObject({
  expectedTermsHash: hashSchema,
});

const confirmSchema = z.strictObject({
  expectedVersion: z.number()
    .int()
    .min(1)
    .max(4294967295),

  expectedTermsHash: hashSchema,
});

function requireParticipant(
  actor: CommunityActor,
): void {
  const identity =
    requireCommunityActionIdentity(actor);

  if (
    identity.principal.user.roles.includes("ADMIN")
  ) {
    throw new CommunityError("FORBIDDEN");
  }
}

function conflict(): never {
  throw new CommunityError("CONFLICT");
}

function assertQuantity(value: string): void {
  if (quantityToMillis(value) <= 0n) {
    conflict();
  }
}

// ==========================================
// TERMS SNAPSHOT
// ==========================================

async function buildTerms(
  tx: Tx,
  access: AuthorizedAgreement,
): Promise<Prisma.InputJsonObject> {
  const scope = access.scope;

  const base = {
    schemaVersion: 1,

    kind: scope.kind,

    registrationId:
      String(scope.registrationId),

    sourceId:
      String(access.sourceId),

    conversationId:
      String(scope.conversationId),
  };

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
          support_requests: {
            select: {
              title: true,
            },
          },

          support_pledge_items: {
            orderBy: {
              request_item_id: "asc",
            },

            take: 51,

            select: {
              request_item_id: true,

              quantity_pledged: true,

              support_request_items: {
                select: {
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

    if (!pledge) {
      throw new CommunityError("NOT_FOUND");
    }

    const lines = pledge.support_pledge_items;

    if (!lines.length || lines.length > 50) {
      conflict();
    }

    const wholePackage = await isWholePackage(
      tx,
      "SUPPORT_REQUEST",
      access.sourceId,
    );

    const items = lines.map(line => {
      const item =
        line.support_request_items;

      const quantity =
        line.quantity_pledged.toFixed(3);

      assertQuantity(quantity);

      if (
        line.quantity_pledged.gt(
          item.quantity_reserved,
        ) ||
        item.quantity_reserved
          .plus(item.quantity_received)
          .gt(item.quantity_needed)
      ) {
        conflict();
      }

      // Whole-support balances are checked below.

      return {
        itemId:
          String(line.request_item_id),

        name: item.name,

        unit: item.unit,

        quantity,
      };
    });

    if (wholePackage) {

      const sourceItems=
        await tx.support_request_items.findMany({
          where:{
            support_request_id:access.sourceId
          },
          take:51
        });

      if(!matchesActiveWholeSupport(

        sourceItems.map(item=>({
          itemId:String(item.id),
          needed:item.quantity_needed.toFixed(3),
          reserved:item.quantity_reserved.toFixed(3),
          received:item.quantity_received.toFixed(3)
        })),

        items.map(item=>({
          itemId:item.itemId,
          agreed:item.quantity,
          received:"0.000",
          remaining:item.quantity
        }))

      ))conflict();
    }
    return {
      ...base,

      title:
        pledge.support_requests.title,

      wholePackage,

      items,
    };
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
        quantity: true,

        donation_resources: {
          select: {
            id: true,
            name: true,
            unit: true,
            quantity_total: true,
            quantity_reserved: true,
            quantity_delivered: true,
          },
        },
      },
    });

  if (!registration) {
    throw new CommunityError("NOT_FOUND");
  }

  const resource =
    registration.donation_resources;

  const quantity =
    registration.quantity.toFixed(3);

  assertQuantity(quantity);

  if (
    registration.quantity.gt(
      resource.quantity_reserved,
    ) ||
    resource.quantity_reserved
      .plus(resource.quantity_delivered)
      .gt(resource.quantity_total)
  ) {
    conflict();
  }

  const wholePackage = await isWholePackage(
    tx,
    "RESOURCE",
    resource.id,
  );

  const packageItems =
    await tx.resource_package_items.findMany({
      where: {
        resource_id: resource.id,
      },

      orderBy: [
        { sort_order: "asc" },
        { id: "asc" },
      ],

      take: 51,

      select: {
        id: true,
        name: true,
        unit: true,
        quantity: true,
      },
    });

  if (packageItems.length > 50) {
    conflict();
  }

  if (wholePackage) {
    if (
      !registration.quantity.eq(
        resource.quantity_total,
      ) ||
      !resource.quantity_delivered.isZero()
    ) {
      conflict();
    }

    const items = packageItems.length
      ? packageItems.map(item => {
          const amount =
            item.quantity.toFixed(3);

          assertQuantity(amount);

          return {
            itemId: String(item.id),

            name: item.name,

            unit: item.unit,

            quantity: amount,
          };
        })
      : [{
          itemId: String(resource.id),

          name: resource.name,

          unit: resource.unit,

          quantity,
        }];

    return {
      ...base,

      title: resource.name,

      wholePackage: true,

      registrationQuantity: quantity,

      items,
    };
  }

  // Do not infer allocation across different
  // item types for ambiguous legacy records.

  if (
    packageItems.length > 1 ||
    (
      packageItems.length === 1 &&
      (
        packageItems[0]!.unit !== resource.unit ||
        !packageItems[0]!.quantity.eq(
          resource.quantity_total,
        )
      )
    )
  ) {
    conflict();
  }

  return {
    ...base,

    title: resource.name,

    wholePackage: false,

    registrationQuantity: quantity,

    items: [{
      itemId: String(resource.id),

      name: resource.name,

      unit: resource.unit,

      quantity,
    }],
  };
}

// ==========================================
// RESPONSE DTO
// ==========================================

function agreementDto(
  row: AgreementRow,
  access: AuthorizedAgreement,
  currentTermsHash: string,
) {
  const valid =
    row.terms_hash === currentTermsHash &&
    row.terms_hash ===
      hashAgreementTerms(row.terms_snapshot);

  const myConfirmed = access.isOwner
    ? row.owner_confirmed_at !== null
    : row.applicant_confirmed_at !== null;

  const peerConfirmed = access.isOwner
    ? row.applicant_confirmed_at !== null
    : row.owner_confirmed_at !== null;

  return {
    id: String(row.id),

    conversationId:
      String(row.conversation_id),

    registrationId:
      String(access.scope.registrationId),

    kind: access.scope.kind,

    status: row.status,

    version: row.version,

    terms: row.terms_snapshot,

    termsHash: row.terms_hash,

    termsChanged: !valid,

    myConfirmed,

    peerConfirmed,

    canConfirm:
      valid &&
      row.status === "WAITING" &&
      !myConfirmed,

    agreedAt:
      row.agreed_at?.toISOString() ?? null,

    updatedAt:
      row.updated_at.toISOString(),
  };
}

// ==========================================
// AUDIT LOG
// ==========================================

async function audit(
  tx: Tx,
  uid: bigint,
  row: AgreementRow,
  action: "CREATE" | "CONFIRM" | "AGREE",
) {
  await tx.audit_logs.create({
    data: {
      actor_id: uid,

      entity_type: "AID_AGREEMENT",

      entity_id: row.id,

      action: "AID_AGREEMENT_" + action,

      details: {
        version: row.version,
        status: row.status,
      },
    },

    select: {
      id: true,
    },
  });
}

// ==========================================
// GET AGREEMENT / PREVIEW
// ==========================================

export function getAidAgreement(
  actor: CommunityActor,
  input: unknown,
) {
  requireParticipant(actor);

  const target = parseAgreementTarget(input);

  return runMessengerReadTransaction(
    actor,
    async (tx, uid) => {
      const access =
        await authorizeAgreement(tx, uid, target);

      const row=
        await findAgreement(tx,access.scope);

      // Do not rebuild signed terms from changed
      // reservation quantities after partial receipt.

      const terms=await (async()=>{

        if(
          target.kind==="SUPPORT"&&
          row?.status==="AGREED"
        ){

          const data=await loadCompletionLedger(
            tx,uid,target
          );

          await assertCompletionSourceIntegrity(
            tx,data
          );

          return data.agreement.terms_snapshot;
        }

        return buildTerms(tx,access);

      })();

      const termsHash=hashAgreementTerms(terms);

      return {
        conversationId:
          String(target.conversationId),

        registrationId:
          String(target.registrationId),

        kind: target.kind,

        isOwner: access.isOwner,

        preview: terms,

        previewTermsHash: termsHash,

        canCreate: row === null,

        agreement:
          row
            ? agreementDto(row, access, termsHash)
            : null,
      };
    },
  );
}

// ==========================================
// CREATE WAITING AGREEMENT
// ==========================================

export async function createAidAgreement(
  actor: CommunityActor,
  input: unknown,
  body: unknown,
) {
  requireParticipant(actor);

  const target = parseAgreementTarget(input);

  const parsed = createSchema.safeParse(body);

  if (!parsed.success) {
    throw new CommunityError(
      "INVALID_REQUEST_BODY",
    );
  }

  const committed = await runMessengerTransaction(
    actor,
    async (tx, uid) => {
      const access =
        await authorizeAgreementForWrite(tx, uid, target);

      const terms = await buildTerms(tx, access);

      const hash = hashAgreementTerms(terms);

      if (hash !== parsed.data.expectedTermsHash) {
        conflict();
      }

      const existing =
        await findAgreement(tx, access.scope);

      if (
        existing &&
        (
          existing.status === "CANCELLED" ||
          existing.terms_hash !== hash
        )
      ) {
        conflict();
      }

      const row = existing ??
        await createWaitingAgreement(tx, {
          scope: access.scope,
          terms,
        });

      if (!existing) {
        await audit(tx, uid, row, "CREATE");
      }

      return {
        data: agreementDto(row, access, hash),

        changed: !existing,

        recipients: [
          String(uid),
          String(access.peerId),
        ],
      };
    },
  );

  if (committed.changed) {
    publishMessengerSignal(
      committed.recipients,
      {
        kind: "changed",

        conversationId:
          String(target.conversationId),
      },
    );
  }

  return committed.data;
}

// ==========================================
// CONFIRM AGREEMENT
// ==========================================

export async function confirmAidAgreement(
  actor: CommunityActor,
  input: unknown,
  body: unknown,
) {
  requireParticipant(actor);

  const target = parseAgreementTarget(input);

  const parsed = confirmSchema.safeParse(body);

  if (!parsed.success) {
    throw new CommunityError(
      "INVALID_REQUEST_BODY",
    );
  }

  const committed = await runMessengerTransaction(
    actor,
    async (tx, uid) => {
      const access =
        await authorizeAgreementForWrite(tx, uid, target);

      const terms = await buildTerms(tx, access);

      const hash = hashAgreementTerms(terms);

      if (hash !== parsed.data.expectedTermsHash) {
        conflict();
      }

      const old =
        await findAgreement(tx, access.scope);

      if (!old) {
        throw new CommunityError("NOT_FOUND");
      }

      if (
        old.terms_hash !== hash ||
        old.terms_hash !==
          hashAgreementTerms(old.terms_snapshot)
      ) {
        conflict();
      }

      let row: AgreementRow;

      try {
        row = await confirmAgreement(tx, {
          scope: access.scope,

          actorId: uid,

          expectedVersion:
            parsed.data.expectedVersion,

          expectedTermsHash:
            parsed.data.expectedTermsHash,

          registrationActive: true,
        });
      } catch (error) {
        if (
          error instanceof Error &&
          [
            "STALE_VERSION",
            "ALREADY_CLOSED",
            "AGREEMENT_TERMS_MISMATCH",
            "AGREEMENT_VERSION_LIMIT",
            "INVALID_STATE",
            "REGISTRATION_INACTIVE",
          ].includes(error.message)
        ) {
          conflict();
        }

        throw error;
      }

      const changed =
        row.version !== old.version;

      if (changed) {
        await audit(
          tx,
          uid,
          row,
          row.status === "AGREED"
            ? "AGREE"
            : "CONFIRM",
        );
      }

      return {
        data: agreementDto(row, access, hash),

        changed,

        recipients: [
          String(uid),
          String(access.peerId),
        ],
      };
    },
  );

  // Publish only after successful commit.

  if (committed.changed) {
    publishMessengerSignal(
      committed.recipients,
      {
        kind: "changed",

        conversationId:
          String(target.conversationId),
      },
    );
  }

  return committed.data;
}