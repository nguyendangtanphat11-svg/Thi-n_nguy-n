export const commentStates = ['PENDING','APPROVED','HIDDEN','REJECTED'] as const;
export type AdminCommentAction = 'EDIT'|'HIDE'|'DELETE'|'REQUEUE';
export function adminCommentActionAllowed(status:string,action:AdminCommentAction):boolean {
  if (!commentStates.some(value=>value===status)) return false;
  if (action==='EDIT'||action==='DELETE') return true;
  if (action==='HIDE') return status==='APPROVED';
  if (action==='REQUEUE') return status==='HIDDEN'||status==='REJECTED';
  return false;
}
