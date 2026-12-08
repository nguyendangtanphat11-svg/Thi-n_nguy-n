import type {CommunityActor}
  from "../community/community.types.js";

import {CommunityError}
  from "../../errors/community.error.js";

import {requireCommunityActionIdentity}
  from "../community/community-action-session.repository.js";

import {runMessengerReadTransaction}
  from "../messenger/messenger-conversation.service.js";

import {createMessengerConversationRepository}
  from "../messenger/messenger-conversation.repository.js";

import {parseDirectDetail}
  from "../messenger/messenger-conversation.validator.js";

import {hashAgreementTerms}
  from "./aid-agreement.repository.js";

import {replayCompletionLedger}
  from "./aid-completion.ledger.js";

type HistoryTarget = {
  id:bigint;
  source_id:bigint;
  registration_status:string;
  kind:"SUPPORT"|"RESOURCE";
};

function conflict():never {
  throw new CommunityError("CONFLICT");
}

export async function listAidCompletionHistory(
  actor:CommunityActor,
  params:unknown,
){

  const identity =
    requireCommunityActionIdentity(actor);

  if(
    identity.principal.user.roles.includes("ADMIN") ||
    !identity.principal.permissions.includes("message.use")
  ){
    throw new CommunityError("FORBIDDEN");
  }

  const cid = parseDirectDetail(params);

  return runMessengerReadTransaction(
    actor,

    async(tx,uid)=>{

      const conversation =
        await createMessengerConversationRepository(tx)
          .detail(uid,cid);

      if(!conversation){
        throw new CommunityError("NOT_FOUND");
      }

      const peer = conversation.peerUserId;

      const supportEnabled =
        process.env.SUPPORT_MANAGEMENT_ENABLED==="true"
          ?1:0;

      const resourceEnabled =
        process.env.RESOURCE_MANAGEMENT_ENABLED==="true"
          ?1:0;

      // Only the two authorized participants.
      // Never broaden the existing write authorization.

      const candidates =
        await tx.$queryRaw<HistoryTarget[]>`
          SELECT
            a.id,

            CASE
              WHEN a.support_pledge_id IS NOT NULL
                THEN p.support_request_id
              ELSE r.resource_id
            END AS source_id,

            CASE
              WHEN a.support_pledge_id IS NOT NULL
                THEN p.status
              ELSE r.status
            END AS registration_status,

            CASE
              WHEN a.support_pledge_id IS NOT NULL
                THEN 'SUPPORT'
              ELSE 'RESOURCE'
            END AS kind

          FROM aid_agreements a

          LEFT JOIN support_pledges p
            ON p.id=a.support_pledge_id

          LEFT JOIN support_requests s
            ON s.id=p.support_request_id

          LEFT JOIN resource_requests r
            ON r.id=a.resource_request_id

          LEFT JOIN donation_resources d
            ON d.id=r.resource_id

          WHERE a.conversation_id=${cid}

            AND a.status='AGREED'

            AND (
              (a.owner_id=${uid} AND a.applicant_id=${peer})
              OR
              (a.owner_id=${peer} AND a.applicant_id=${uid})
            )

            AND (

              (
                ${supportEnabled}=1
                AND a.support_pledge_id IS NOT NULL
                AND a.resource_request_id IS NULL
                AND p.organization_id IS NULL
                AND s.requester_id=a.owner_id
                AND p.pledger_id=a.applicant_id
                AND p.status IN ('COMPLETED','CANCELLED')
              )

              OR

              (
                ${resourceEnabled}=1
                AND a.resource_request_id IS NOT NULL
                AND a.support_pledge_id IS NULL
                AND d.organization_id IS NULL
                AND d.sponsor_id IS NULL
                AND d.donor_id=a.owner_id
                AND r.requester_id=a.applicant_id
                AND r.status IN ('COMPLETED','CANCELLED')
              )

            )

          ORDER BY a.id DESC
          LIMIT 11
        `;

      const items = [];

      for(const candidate of candidates.slice(0,10)){

        const agreement =
          await tx.aid_agreements.findUnique({
            where:{id:candidate.id}
          });

        if(
          !agreement ||
          agreement.conversation_id!==cid ||
          agreement.status!=="AGREED" ||
          agreement.agreed_at===null ||
          agreement.owner_confirmed_at===null ||
          agreement.applicant_confirmed_at===null
        ){
          conflict();
        }

        const registrationId =
          candidate.kind==="SUPPORT"
            ?agreement.support_pledge_id
            :agreement.resource_request_id;

        if(registrationId===null)conflict();

        const terms = agreement.terms_snapshot;

        if(
          !terms ||
          typeof terms!=="object" ||
          Array.isArray(terms) ||
          hashAgreementTerms(terms)!==agreement.terms_hash ||
          terms.schemaVersion!==1 ||
          terms.kind!==candidate.kind ||
          terms.sourceId!==String(candidate.source_id) ||
          terms.registrationId!==String(registrationId) ||
          terms.conversationId!==String(cid) ||
          typeof terms.title!=="string" ||
          typeof terms.wholePackage!=="boolean" ||
          !Array.isArray(terms.items)
        ){
          conflict();
        }

        const rounds =
          await tx.aid_completion_rounds.findMany({
            where:{
              agreement_id:agreement.id
            },
            orderBy:{
              round_no:"asc"
            },
            take:1001
          });

        const ledger =
          replayCompletionLedger(
            terms.items,

            candidate.kind==="RESOURCE" &&
              terms.wholePackage
              ?"WHOLE_PACKAGE"
              :"ITEM_LINES",

            agreement.terms_hash,

            rounds
          );

        // Terminal registration must not contain
        // an open completion round.

        if(
          ledger.activeRound!==null ||
          (
            candidate.registration_status==="COMPLETED" &&
            !ledger.completed
          ) ||
          (
            candidate.registration_status==="CANCELLED" &&
            ledger.completed
          )
        ){
          conflict();
        }

        const lines = ledger.items.map(line=>{

          const metadata = terms.items as unknown[];

          const item = metadata.find(value=>
            !!value &&
            typeof value==="object" &&
            !Array.isArray(value) &&
            "itemId" in value &&
            value.itemId===line.itemId
          );

          if(
            !item ||
            typeof item!=="object" ||
            !("name" in item) ||
            !("unit" in item) ||
            typeof item.name!=="string" ||
            typeof item.unit!=="string"
          ){
            conflict();
          }

          return {
            itemId:line.itemId,

            name:item.name,

            unit:item.unit,

            agreed:line.agreed,

            received:line.received,

            remaining:line.remaining
          };
        });

        items.push({

          agreementId:String(agreement.id),

          registrationId:String(registrationId),

          sourceId:String(candidate.source_id),

          kind:candidate.kind,

          title:terms.title,

          status:candidate.registration_status,

          agreedAt:agreement.agreed_at.toISOString(),

          items:lines,

          rounds:rounds.slice(-20).reverse().map(row=>({

            id:String(row.id),

            roundNo:row.round_no,

            status:row.status,

            closedAt:row.closed_at?.toISOString()??null
          })),

          totalRounds:rounds.length,

          hasMoreRounds:rounds.length>20
        });
      }

      return {
        conversationId:String(cid),
        items,
        hasMore:candidates.length>10
      };
    }
  );
}