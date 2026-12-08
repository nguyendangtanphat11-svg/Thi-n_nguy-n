import { validSearchCursor } from './search-state';
export type ConnectionTab = 'followers' | 'following' | 'blocks';
export type ConnectionRow = { userId:string; displayName:string|null; createdAt:string };
export function connectionTabs(permissions:readonly string[]):ConnectionTab[] {
  return [...(permissions.includes('profile.read')?['followers','following'] as const:[]), ...(permissions.includes('user.block')?['blocks'] as const:[])];
}
export function connectionTab(address:string, allowed:readonly ConnectionTab[]):ConnectionTab|undefined {
  const tab=new URLSearchParams(address.split('?')[1]??'').get('tab');
  return allowed.find(v=>v===tab)??allowed[0];
}
export function connectionPath(tab:ConnectionTab):string {return `/friends?tab=${tab}`;}
function object(v:unknown):v is Record<string,unknown>{return typeof v==='object'&&v!==null&&!Array.isArray(v);}
export function parseConnectionPage(value:unknown,kind:ConnectionTab,viewer:string,previous:string|null):{items:ConnectionRow[];nextCursor:string|null} {
  if(!object(value)||!Array.isArray(value.items)||value.items.length>20||!(value.nextCursor===null||typeof value.nextCursor==='string')||!validSearchCursor(previous,value.nextCursor)||(!value.items.length&&value.nextCursor!==null))throw new Error('Invalid connection page');
  const seen=new Set<string>();
  const items=value.items.map((v:unknown):ConnectionRow=>{
    if(!object(v)||typeof v.userId!=='string'||!validSearchCursor(null,v.userId)||v.userId===viewer||seen.has(v.userId)||typeof v.createdAt!=='string'||!Number.isFinite(Date.parse(v.createdAt)))throw new Error('Invalid connection row');
    seen.add(v.userId);
    if(kind!=='blocks'&&!(v.displayName===null||typeof v.displayName==='string'))throw new Error('Invalid connection name');
    // Block list exposes IDs and timestamps only. Cursor belongs to the edge, not user.
    return {userId:v.userId,displayName:kind==='blocks'?null:v.displayName as string|null,createdAt:v.createdAt};
  });
  return {items,nextCursor:value.nextCursor};
}
export function connectionLabel(row:ConnectionRow,kind:ConnectionTab):string {return kind==='blocks'?`Thành viên #${row.userId}`:row.displayName?.trim()||'Thành viên cộng đồng';}
export function filterConnections(rows:readonly ConnectionRow[],kind:ConnectionTab,query:string):ConnectionRow[]{const q=query.trim().toLocaleLowerCase('vi');return rows.filter(row=>connectionLabel(row,kind).toLocaleLowerCase('vi').includes(q));}
