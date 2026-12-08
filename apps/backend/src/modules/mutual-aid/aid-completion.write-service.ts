// PROD-02.9D
import {requestDisputeRetry} from "./aid-completion.retry.js";
import {recordAidNotice} from "./notice.js";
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
  runMessengerTransaction,
} from "../messenger/messenger-conversation.service.js";

import {
  publishMessengerSignal,
} from "../messenger/messenger-realtime.events.js";

import {
  parseAgreementTarget,
} from "./aid-agreement.authorization.js";

import {
  loadCompletionLedger,
} from "./aid-completion.repository.js";

import {
  openCompletionRound,
} from "./aid-completion.writer.js";

import {
  submitAndReconcileCompletion,
} from "./aid-completion.reconciliation.js";

// ==========================================
// RUNTIME ACCESS
// ==========================================

function requireCompletionWriteEnabled() {

  if (
    !["development", "test"].includes(
      process.env.NODE_ENV ?? "",
    ) ||

    process.env.AID_COMPLETION_WRITE_ENABLED
      !== "true"
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE",
    );
  }
}

function requireParticipant(
  actor: CommunityActor,
) {

  requireCompletionWriteEnabled();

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

function parseRoundId(value: unknown): bigint {

  if (
    typeof value !== "string" ||

    !/^[1-9][0-9]{0,19}$/.test(value) ||

    BigInt(value) > 18446744073709551615n
  ) {
    throw new CommunityError(
      "INVALID_REQUEST_BODY",
    );
  }

  return BigInt(value);
}

// ==========================================
// OPEN COMPLETION ROUND
// ==========================================

export async function createAidCompletionRound(
  actor: CommunityActor,
  params: unknown,
  body: unknown,
) {

  requireParticipant(actor);

  const target =
    parseAgreementTarget(params);

  const committed =
    await runMessengerTransaction(
      actor,

      async (tx, uid) => {

        requireCompletionWriteEnabled();

        const data =
          await loadCompletionLedger(
          tx,
          uid,
          target,
          true,
        );

        const result =
          await openCompletionRound(
            tx,
            uid,
            target,
            body,
          );

        await recordAidNotice(
          tx,
          uid,
          data.access.peerId,
          "AID_COMPLETION_ROUND_OPENED",
        );


        requireCompletionWriteEnabled();

        return {

          recipients: [
            String(data.agreement.owner_id),

            String(data.agreement.applicant_id),
          ],

          result: {
            id: String(result.id),

            status: result.status,

            version: result.version,
          },
        };
      },
    );

  publishMessengerSignal(
    committed.recipients,

    {
      kind: "changed",

      conversationId:
        String(target.conversationId),
    },
  );

  return committed.result;
}

// ==========================================
// SUBMIT COMPLETION REPORT
// ==========================================

export async function reportAidCompletionRound(
  actor: CommunityActor,
  params: unknown,
  body: unknown,
) {

  requireParticipant(actor);

  if (
    !params ||
    typeof params !== "object" ||
    Array.isArray(params)
  ) {
    throw new CommunityError(
      "INVALID_REQUEST_BODY",
    );
  }

  const {
    roundId,
    ...agreementParams
  } = params as Record<string, unknown>;

  const id =
    parseRoundId(roundId);

  const target =
    parseAgreementTarget(agreementParams);

  const committed =
    await runMessengerTransaction(
      actor,

      async (tx, uid) => {

        requireCompletionWriteEnabled();

        const data =
          await loadCompletionLedger(
          tx,
          uid,
          target,
          true,
        );

        const result =
          await submitAndReconcileCompletion(
            tx,

            uid,

            target,

            id,

            body,
          );

        requireCompletionWriteEnabled();

                const completionStatus = String(result.status);

        const noticeType =
          completionStatus === "APPLIED_FULL"
            ? "AID_COMPLETION_FULL"
            : completionStatus === "APPLIED_PARTIAL"
              ? "AID_COMPLETION_PARTIAL"
              : completionStatus === "DISPUTED"
                ? "AID_COMPLETION_DISPUTED"
                : completionStatus === "NO_RECEIPT"
                  ? "AID_COMPLETION_NO_RECEIPT"
                  : completionStatus === "WAITING"
                    ? "AID_COMPLETION_REPORT_SENT"
                    : null;

        if (noticeType !== null) {

          await recordAidNotice(
            tx,
            uid,
            data.access.peerId,
            noticeType,
          );

        }

        // Return only public command metadata.
        // Do not expose peer reports or snapshots.

        return {

          recipients: [
            String(data.agreement.owner_id),

            String(data.agreement.applicant_id),
          ],

          result: {

            id: String(id),

            kind: result.kind,

            status: result.status,

            version: result.version,
          },
        };
      },
    );

  publishMessengerSignal(
    committed.recipients,

    {
      kind: "changed",

      conversationId:
        String(target.conversationId),
    },
  );

  return committed.result;
}

export async function retryAidCompletionRound(
 actor:CommunityActor,
 params:unknown,
 body:unknown
){

 requireParticipant(actor);

 if(!params||
    typeof params!=="object"||
    Array.isArray(params)){
  throw new CommunityError("INVALID_REQUEST_BODY");
 }

 const {
  roundId,
  ...agreementParams
 }=params as Record<string,unknown>;

 const id=parseRoundId(roundId);

 const target=parseAgreementTarget(agreementParams);

 const committed=await runMessengerTransaction(
  actor,

  async(tx,uid)=>{

   requireCompletionWriteEnabled();

   const data=await loadCompletionLedger(
          tx,
          uid,
          target,
          true,
        );

   const result=await requestDisputeRetry(
    tx,uid,target,id,body
   );

   requireCompletionWriteEnabled();

   return {
    recipients:[
     String(data.agreement.owner_id),
     String(data.agreement.applicant_id)
    ],
    result
   };
  }
 );

 if(committed.result.changed){

  publishMessengerSignal(
   committed.recipients,
   {
    kind:"changed",
    conversationId:String(target.conversationId)
   }
  );
 }

 return committed.result;
}