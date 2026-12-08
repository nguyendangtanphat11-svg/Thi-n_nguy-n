import { useState } from 'react';
import type { GroupDetail } from './group.types';
export type GroupMembershipAction = 'JOIN' | 'CANCEL' | 'LEAVE';
export function GroupMembershipActions({group,busy,onAction}:{group:GroupDetail;busy:boolean;onAction:(action:GroupMembershipAction)=>void}) {
 const [confirm,setConfirm]=useState<GroupMembershipAction|null>(null);
 const status=group.membership?.status;
 const owner=status==='ACTIVE'&&group.membership?.role==='OWNER';
 const action:GroupMembershipAction|null=owner||status==='BANNED'?null:status==='ACTIVE'?'LEAVE':status==='PENDING'?'CANCEL':'JOIN';
 const label=action==='LEAVE'?'Rời nhóm':action==='CANCEL'?'Hủy yêu cầu':group.visibility==='PUBLIC'&&group.joinPolicy==='DIRECT'?'Tham gia nhóm':'Gửi yêu cầu tham gia';
 return <div className="cc-gh-actions">
 {owner?<small className="ccw-muted">Chủ sở hữu cần chuyển quyền trước khi rời nhóm.</small>:action===null?<small className="ccw-muted">Không thể tham gia nhóm.</small>:<>
 <button type="button" className={'ccw-button '+(action==='JOIN'?'ccw-primary':'ccw-outline')} disabled={busy} onClick={()=>{if(action==='JOIN')onAction(action);else setConfirm(action);}}>{label}</button>
 {confirm!==null&&confirm===action&&<div className="cc-gh-confirm"><p>{action==='LEAVE'?'Bạn có chắc muốn rời nhóm?':'Bạn có muốn hủy yêu cầu tham gia?'}</p><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>setConfirm(null)}>Hủy</button><button type="button" className="ccw-button ccw-danger" disabled={busy} onClick={()=>{setConfirm(null);onAction(action);}}>Xác nhận</button></div>}
 </>}
 </div>;
}
