export type RequestStatus='PENDING'|'ACCEPTED'|'REJECTED'|'CANCELLED';
export type RequestAction='ACCEPT'|'REJECT'|'CANCEL';
export type RequestPolicy='FRIENDS_ONLY'|'ALLOW_REQUESTS';
export const MAX_REQUEST_VERSION=18446744073709551615n;
export function mayRespond(status:RequestStatus,requestedBy:bigint,actor:bigint,action:RequestAction){return status==='PENDING'&&(action==='CANCEL'?actor===requestedBy:actor!==requestedBy);}
export function mayResend(status:RequestStatus,respondedAt:Date|null,now:Date){if(status==='PENDING')return false;if(status==='ACCEPTED')return true;if(!respondedAt)return false;return now.getTime()-respondedAt.getTime()>=(status==='REJECTED'?7:1)*86400000;}
