// MA09.1 - Bilateral aid agreement domain policy.
// Pure domain logic. No database mutations.

export type AgreementKind =
 'SUPPORT' | 'RESOURCE';

export type AgreementState =
 'WAITING' |
 'AGREED' |
 'CANCELLED';

export interface AgreementSnapshot {
 kind:AgreementKind;
 registrationId:string;
 conversationId:string;

 ownerId:string;
 applicantId:string;

 version:number;

 ownerConfirmed:boolean;
 applicantConfirmed:boolean;

 status:AgreementState;
}

export interface AgreementCommand {
 actorId:string;
 expectedVersion:number;
 action:'CONFIRM'|'CANCEL';
}

export type AgreementError =
 'FORBIDDEN' |
 'REGISTRATION_INACTIVE' |
 'STALE_VERSION' |
 'INVALID_STATE' |
 'ALREADY_CLOSED';

export type AgreementResult =
 {
  ok:true;
  changed:boolean;
  agreement:AgreementSnapshot;
 }
 |
 {
  ok:false;
  code:AgreementError;
 };

function fail(code:AgreementError):AgreementResult{
 return {ok:false,code};
}

export function applyAgreementCommand(
 current:AgreementSnapshot,
 command:AgreementCommand,
 registrationActive:boolean
):AgreementResult{

 const owner=command.actorId===current.ownerId;
 const applicant=command.actorId===current.applicantId;

 if(!owner&&!applicant){
  return fail('FORBIDDEN');
 }

 if(
  current.ownerId===current.applicantId||
  !Number.isSafeInteger(current.version)||
  current.version<1
 ){
  return fail('INVALID_STATE');
 }

 const both=current.ownerConfirmed&&
  current.applicantConfirmed;

 if(
  (current.status==='WAITING'&&both)||
  (current.status==='AGREED'&&!both)
 ){
  return fail('INVALID_STATE');
 }

 if(!registrationActive){
  return fail('REGISTRATION_INACTIVE');
 }

 if(command.expectedVersion!==current.version){
  return fail('STALE_VERSION');
 }

 if(current.status==='CANCELLED'){
  return fail('ALREADY_CLOSED');
 }

 if(current.status==='AGREED'){
  if(command.action==='CONFIRM'){
   return {
    ok:true,
    changed:false,
    agreement:current
   };
  }

  // Agreed cancellation requires a separate workflow.
  return fail('ALREADY_CLOSED');
 }

 if(command.action==='CONFIRM'&&
    ((owner&&current.ownerConfirmed)||
     (applicant&&current.applicantConfirmed))){
  return {
   ok:true,
   changed:false,
   agreement:current
  };
 }

 if(current.version===Number.MAX_SAFE_INTEGER){
  return fail('INVALID_STATE');
 }

 const next:AgreementSnapshot={
  ...current,
  version:current.version+1
 };

 if(command.action==='CANCEL'){
  next.status='CANCELLED';

  return {
   ok:true,
   changed:true,
   agreement:next
  };
 }

 if(command.action!=='CONFIRM'){
  return fail('INVALID_STATE');
 }

 if(owner){
  next.ownerConfirmed=true;
 }

 if(applicant){
  next.applicantConfirmed=true;
 }

 next.status=
  next.ownerConfirmed&&next.applicantConfirmed
   ?'AGREED'
   :'WAITING';

 return {
  ok:true,
  changed:true,
  agreement:next
 };
}

// The public post status must be derived from
// agreed quantities, NOT from chat text or approval alone.

export type AidCoverageLine={
 total:bigint;
 agreedOutstanding:bigint;
 received:bigint;
};

export function deriveAidCoverage(
 lines:readonly AidCoverageLine[]
){
 if(!lines.length)return 'UNKNOWN' as const;

 if(lines.some(line=>
  line.total<=0n||
  line.agreedOutstanding<0n||
  line.received<0n||
  line.agreedOutstanding+line.received>line.total
 )){
  return 'UNKNOWN' as const;
 }

 if(lines.every(line=>
  line.received===line.total
 )){
  return 'COMPLETED' as const;
 }

 if(lines.every(line=>
  line.agreedOutstanding+line.received===line.total
 )){
  return 'FULLY_SUPPORTED' as const;
 }

 if(lines.some(line=>
  line.agreedOutstanding>0n||line.received>0n
 )){
  return 'PARTIALLY_SUPPORTED' as const;
 }

 return 'OPEN' as const;
}