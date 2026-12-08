export const TEMPLATES=['Tài liệu mẫu đã được cập nhật.','Đã kiểm tra tài liệu mẫu.','Đã hoàn thành bước kiểm thử.'] as const;
export const REPORT_REASON='Báo cáo kiểm thử nội dung mẫu.';
export type Template=typeof TEMPLATES[number];
export type Row={id:string;own:boolean;createdAt:string;editedAt:string|null;deleted:boolean;content:Template|null};
export type Conversation={id:string;status:'ACTIVE'|'CLOSED'};
export function id(x:unknown):x is string{return typeof x==='string'&&/^[1-9][0-9]{0,19}$/.test(x)&&!/[\r\n]/.test(x)&&BigInt(x)<=18446744073709551615n;}
function record(x:unknown):x is Record<string,unknown>{return !!x&&typeof x==='object'&&!Array.isArray(x);}
function date(x:unknown):x is string{return typeof x==='string'&&x.length===24&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;}
export function template(x:unknown):x is Template{return TEMPLATES.some(t=>t===x);}
export function conversations(x:unknown):Conversation[]{if(!record(x)||!Array.isArray(x.items)||x.items.length>1||x.nextCursor!==null)throw Error('invalid response');return x.items.map(v=>{if(!record(v)||!id(v.id)||(v.status!=='ACTIVE'&&v.status!=='CLOSED')||v.type!=='COORDINATION')throw Error('invalid response');return {id:v.id,status:v.status};});}
export function history(x:unknown):{items:Row[];nextCursor:string|null}{if(!record(x)||!Array.isArray(x.items)||x.items.length>20||(x.nextCursor!==null&&!id(x.nextCursor)))throw Error('invalid response');const items:Row[]=x.items.map(v=>{if(!record(v)||!id(v.id)||typeof v.own!=='boolean'||typeof v.deleted!=='boolean'||!date(v.createdAt)||(v.editedAt!==null&&!date(v.editedAt))||(v.content!==null&&!template(v.content))||(v.deleted&&(v.content!==null||v.editedAt!==null)))throw Error('invalid response');return {id:v.id,own:v.own,createdAt:v.createdAt,editedAt:v.editedAt,deleted:v.deleted,content:v.content};});if(items.some((v,i)=>i>0&&BigInt(v.id)>=BigInt(items[i-1]!.id))||(x.nextCursor!==null&&items.at(-1)?.id!==x.nextCursor))throw Error('invalid page');return {items,nextCursor:x.nextCursor};}
export function readCount(x:unknown,cid:string):string{if(!record(x)||x.conversationId!==cid||x.previewOnly!==true||typeof x.unreadCount!=='string'||!/^(0|[1-9][0-9]{0,19})$/.test(x.unreadCount)||/[\r\n]/.test(x.unreadCount)||BigInt(x.unreadCount)>18446744073709551615n)throw Error('invalid response');return x.unreadCount;}
