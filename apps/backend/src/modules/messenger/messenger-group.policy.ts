export const GROUP_CHAT_MAX_MEMBERS=10;
export const GROUP_CHAT_MAX_HISTORICAL_MEMBERS=50;
export function groupTitle(v:unknown):string|null{if(typeof v!=='string'||v.length>160)return null;const s=v.trim();return s&&[...s].length<=80&&!/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\uD800-\uDFFF]/u.test(s)?s:null;}
export function groupId(v:unknown):bigint|null{return typeof v==='string'&&/^[1-9][0-9]{0,19}(?![\s\S])/u.test(v)&&BigInt(v)<=18446744073709551615n?BigInt(v):null;}
export function groupInviteIds(v:unknown):bigint[]|null{if(!Array.isArray(v)||v.length<2||v.length>=GROUP_CHAT_MAX_MEMBERS)return null;const ids=v.map(groupId);if(ids.some(id=>id===null)||new Set(ids).size!==ids.length)return null;return ids as bigint[];}
