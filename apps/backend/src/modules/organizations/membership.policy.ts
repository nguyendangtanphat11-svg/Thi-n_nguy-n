import {hasActiveMembership,isCurrentVerification} from './foundation.policy.js';
import type {PrincipalFacts,OrganizationFacts,MembershipFacts,VerificationFacts} from './foundation.types.js';
export type MemberAction='APPROVE'|'REJECT'|'PROMOTE'|'DEMOTE'|'REMOVE';
export function canManageMembers(p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null,v:VerificationFacts|null,now:Date):boolean {
 return o.status==='APPROVED' && isCurrentVerification(v,now) && hasActiveMembership(p,o,m) && (m?.memberRole==='OWNER'||m?.memberRole==='MANAGER');
}
export function memberTransition(p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null,v:VerificationFacts|null,target:MembershipFacts,action:MemberAction,now:Date):{status:string;memberRole:'MEMBER'|'MANAGER'}|null {
 if(!canManageMembers(p,o,m,v,now)||target.organizationId!==o.id||target.userId===p.userId||target.userId===o.createdBy||target.memberRole==='OWNER')return null;
 if(target.memberRole!=='MEMBER'&&target.memberRole!=='MANAGER')return null;
 if(target.memberRole==='MANAGER'&&m?.memberRole!=='OWNER')return null;
 switch(action){
 case 'APPROVE':return target.status==='PENDING'&&target.memberRole==='MEMBER'?{status:'ACTIVE',memberRole:'MEMBER'}:null;
 case 'REJECT':return target.status==='PENDING'&&target.memberRole==='MEMBER'?{status:'REJECTED',memberRole:'MEMBER'}:null;
 case 'PROMOTE':return m?.memberRole==='OWNER'&&target.status==='ACTIVE'&&target.memberRole==='MEMBER'?{status:'ACTIVE',memberRole:'MANAGER'}:null;
 case 'DEMOTE':return m?.memberRole==='OWNER'&&target.status==='ACTIVE'&&target.memberRole==='MANAGER'?{status:'ACTIVE',memberRole:'MEMBER'}:null;
 case 'REMOVE':return target.status==='ACTIVE'?{status:'REMOVED',memberRole:'MEMBER'}:null;
 default:return null;
 }
}
// Leaving is allowed even if the organization is suspended; OWNER transfer is deferred.
export function canLeaveMembership(p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null):boolean {
 return p.active&&p.emailVerified&&m!==null&&m.userId===p.userId&&m.organizationId===o.id&&p.userId!==o.createdBy&&
 (m.memberRole==='MEMBER'||m.memberRole==='MANAGER')&&(m.status==='ACTIVE'||(m.status==='PENDING'&&m.memberRole==='MEMBER'));
}
