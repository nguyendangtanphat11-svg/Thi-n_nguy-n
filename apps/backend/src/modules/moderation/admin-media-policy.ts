export const adminMediaStates = ['PENDING','APPROVED','HIDDEN','REJECTED'] as const;
export type AdminMediaAction = 'HIDE'|'DELETE'|'REQUEUE';
export function adminMediaActionAllowed(status:string, action:AdminMediaAction):boolean {
  if (!adminMediaStates.some(s=>s===status)) return false;
  if (action==='DELETE') return true;
  if (action==='HIDE') return status==='APPROVED';
  if (action==='REQUEUE') return status==='HIDDEN'||status==='REJECTED';
  return false;
}
