// REQUEUE never publishes content. The existing snapshot-based moderation
// approval flow remains the only path from PENDING to APPROVED here.
export function adminPostActionAllowed(status:string, action:string):boolean {
  if(!['APPROVED','PENDING','HIDDEN','REJECTED'].includes(status))return false;
  if(action==='EDIT'||action==='DELETE')return true;
  if(action==='HIDE')return status==='APPROVED';
  if(action==='REQUEUE')return status==='HIDDEN'||status==='REJECTED';
  return false;
}
