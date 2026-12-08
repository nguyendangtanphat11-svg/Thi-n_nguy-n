import {z} from "zod";

import type {Prisma}
  from "../../generated/prisma/client.js";

import {CommunityError}
  from "../../errors/community.error.js";

import type {AgreementTarget}
  from "./aid-agreement.authorization.js";

import type {loadCompletionLedger}
  from "./aid-completion.repository.js";

import {lockLedger}
  from "./aid-completion.writer.js";

import {recordAidNotice}
  from "./notice.js";

type Tx=Prisma.TransactionClient;

type Data=Awaited<
 ReturnType<typeof loadCompletionLedger>
>;

const ACTION="AID_COMPLETION_RETRY_CONSENT";

const ENTITY="AID_COMPLETION_ROUND";

const MAX_VERSION=4294967295;

const schema=z.strictObject({
 expectedTermsHash:z.string().regex(/^[a-f0-9]{64}$/),
 expectedVersion:z.number().int().min(1).max(MAX_VERSION)
});

function conflict():never{
 throw new CommunityError("CONFLICT");
}

function enabled(){
 return ["development","test"].includes(
  process.env.NODE_ENV??""
 )&&process.env.AID_COMPLETION_WRITE_ENABLED==="true";
}

async function consents(tx:Tx,data:Data){

 const round=data.activeRound;

 if(!round||round.status!=="DISPUTED")
  conflict();

 const rows=await tx.audit_logs.findMany({
  where:{
   entity_type:ENTITY,
   entity_id:round.id,
   action:ACTION
  },
  select:{actor_id:true},
  take:3
 });

 const ids=new Set<bigint>();

 for(const row of rows){

  const id=row.actor_id;

  if(
   id===null||
   (
    id!==data.agreement.owner_id&&
    id!==data.agreement.applicant_id
   )||
   ids.has(id)
  )conflict();

  ids.add(id);
 }

 // Both consents and closure must commit together.

 if(ids.size>1)conflict();

 return ids;
}

export async function readDisputeRetry(
 tx:Tx,
 data:Data,
 uid:bigint
){

 const round=data.activeRound;

 if(!round||round.status!=="DISPUTED")
  return null;

 if(
  uid!==data.agreement.owner_id&&
  uid!==data.agreement.applicant_id
 )conflict();

 const ids=await consents(tx,data);

 const myConsent=ids.has(uid);

 const peerConsent=ids.has(
  data.access.peerId
 );

 return {
  myConsent,
  peerConsent,

  canRequest:
   enabled()&&
   !myConsent&&
   !data.ledger.completed&&
   round.version<MAX_VERSION
 };
}

export async function requestDisputeRetry(
 tx:Tx,
 uid:bigint,
 target:AgreementTarget,
 roundId:bigint,
 body:unknown
){

 if(!enabled()){
  throw new CommunityError(
   "COMMUNITY_SERVICE_UNAVAILABLE"
  );
 }

 const parsed=schema.safeParse(body);

 if(!parsed.success){
  throw new CommunityError(
   "INVALID_REQUEST_BODY"
  );
 }

 // Same lock and integrity guard as completion writer.

 const data=await lockLedger(tx,uid,target);

 const round=data.activeRound;

 if(
  !round||
  round.id!==roundId||
  round.status!=="DISPUTED"||
  round.closed_at!==null||
  round.applied_at!==null||
  round.version!==parsed.data.expectedVersion||
  round.version>=MAX_VERSION||
  round.agreement_terms_hash!==
   parsed.data.expectedTermsHash||
  data.agreement.terms_hash!==
   parsed.data.expectedTermsHash||
  data.ledger.completed
 )conflict();

 const ids=await consents(tx,data);

 // Idempotent retry by the same participant.

 if(ids.has(uid)){
  return {
   status:"DISPUTED",
   changed:false
  } as const;
 }

 const both=ids.has(data.access.peerId);

 // Consent is durable and scoped to this round.
 // Never modify either participant's original report.

 await tx.audit_logs.create({
  data:{
   actor_id:uid,
   entity_type:ENTITY,
   entity_id:round.id,
   action:ACTION,
   details:{
    agreementId:String(data.agreement.id),
    termsHash:data.agreement.terms_hash,
    closed:both
   }
  },
  select:{id:true}
 });

 if(both){

  const now=new Date();

  const changed=
   await tx.aid_completion_rounds.updateMany({
    where:{
     id:round.id,
     agreement_id:data.agreement.id,
     status:"DISPUTED",
     version:round.version,
     applied_at:null,
     closed_at:null
    },
    data:{
     status:"VOID",
     version:{increment:1},
     closed_at:now,
     updated_at:now
    }
   });

  if(changed.count!==1)conflict();
 }

 await recordAidNotice(
  tx,
  uid,
  data.access.peerId,
  both
   ?"AID_COMPLETION_RETRY_READY"
   :"AID_COMPLETION_RETRY_REQUESTED"
 );

 return {
  status:both?"VOID":"DISPUTED",
  changed:true
 } as const;
}