// MSG.03 — Pure friendship state machine. No HTTP or database dependencies.
export const MAX_UINT64 = 18446744073709551615n;
export type FriendshipStatus = 'PENDING'|'ACCEPTED'|'REJECTED'|'CANCELLED'|'REMOVED';
export type FriendshipAction = 'SEND'|'ACCEPT'|'REJECT'|'CANCEL'|'REMOVE';
export type FriendshipPair = Readonly<{user_low_id:bigint;user_high_id:bigint}>;
export type FriendshipState = Readonly<FriendshipPair & {
  requested_by:bigint; status:FriendshipStatus; requested_at:Date;
  responded_at:Date|null; version:bigint;
}>;
export type FriendshipDecision = {ok:true; state:FriendshipState}|{ok:false; reason:'INVALID'|'FORBIDDEN'|'CONFLICT'};
export function validId(id:bigint):boolean {return typeof id==='bigint' && id>0n && id<=MAX_UINT64;}
export function canonicalPair(a:bigint,b:bigint):FriendshipPair|null {
  if(!validId(a)||!validId(b)||a===b)return null;
  return a<b?{user_low_id:a,user_high_id:b}:{user_low_id:b,user_high_id:a};
}
export function decideFriendship(actor:bigint,target:bigint,action:FriendshipAction,old:FriendshipState|null,expectedVersion:bigint|null,now:Date):FriendshipDecision {
  const pair=canonicalPair(actor,target);
  if(!pair||!Number.isFinite(now.getTime()))return {ok:false,reason:'INVALID'};
  if(old&&(old.user_low_id!==pair.user_low_id||old.user_high_id!==pair.user_high_id||![actor,target].includes(old.requested_by)))return {ok:false,reason:'CONFLICT'};
  if((old?.version??null)!==expectedVersion||old?.version===MAX_UINT64)return {ok:false,reason:'CONFLICT'};
  if(action==='SEND'){
    if(old&&(old.status==='PENDING'||old.status==='ACCEPTED'))return {ok:false,reason:'CONFLICT'};
    // Prevent immediate re-request after refusal; no auto-accept for crossed invitations.
    if(old?.status==='REJECTED'&&old.responded_at&&now.getTime()-old.responded_at.getTime()<7*86400000)return {ok:false,reason:'CONFLICT'};
    return {ok:true,state:{...pair,requested_by:actor,status:'PENDING',requested_at:now,responded_at:null,version:(old?.version??0n)+1n}};
  }
  if(!old)return {ok:false,reason:'CONFLICT'};
  let status:FriendshipStatus;
  if(action==='REMOVE'){
    if(old.status!=='ACCEPTED')return {ok:false,reason:'CONFLICT'};
    status='REMOVED';
  }else{
    if(old.status!=='PENDING')return {ok:false,reason:'CONFLICT'};
    if(action==='CANCEL'){
      if(old.requested_by!==actor)return {ok:false,reason:'FORBIDDEN'};
      status='CANCELLED';
    }else if(action==='ACCEPT'||action==='REJECT'){
      if(old.requested_by===actor)return {ok:false,reason:'FORBIDDEN'};
      status=action==='ACCEPT'?'ACCEPTED':'REJECTED';
    }else return {ok:false,reason:'INVALID'};
  }
  return {ok:true,state:{...old,status,responded_at:new Date(Math.max(now.getTime(),old.requested_at.getTime())),version:old.version+1n}};
}
export function relationshipStatus(row:FriendshipState|null,actor:bigint):'NONE'|'OUTGOING'|'INCOMING'|'FRIENDS'{
  if(row?.status==='ACCEPTED')return 'FRIENDS';
  if(row?.status==='PENDING')return row.requested_by===actor?'OUTGOING':'INCOMING';
  return 'NONE';
}
