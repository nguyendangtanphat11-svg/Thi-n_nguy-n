import type { ReactNode } from 'react';
import { GroupBrandingImage } from './GroupBrandingImage';
import type { DiscoveryGroup } from './group.types';

export function GroupCardShell({scope,group,children}:{scope:string;group:DiscoveryGroup;children:ReactNode}) {
 const full=group.membership?.status!=='BANNED'&&(group.visibility==='PUBLIC'||group.membership?.status==='ACTIVE');
 return <article className="ccw-panel cc-group-card ccgl-card">
  <a className="ccgl-card-link" href={`/groups/${group.id}`}>
   <div className="ccgl-cover" aria-hidden="true"><GroupBrandingImage scope={scope} group={group} slot="cover"/></div>
   <div className="ccgl-card-body">
    <span className="cc-group-avatar ccgl-avatar" aria-hidden="true"><GroupBrandingImage scope={scope} group={group} slot="avatar"/></span>
    <h3>{group.name}</h3>
    <small className="ccw-muted ccgl-category">{group.categoryName} · {group.visibility==='PUBLIC'?'Công khai':'Riêng tư'}</small>
    {full&&typeof group.memberCount==='number'&&<span className="ccgl-count">{group.memberCount.toLocaleString('vi-VN')} thành viên</span>}
    {full&&group.description&&<p className="ccgl-description">{group.description}</p>}
   </div>
  </a>
  <div className="ccgl-card-footer">{children}</div>
 </article>;
}
export function GroupCard({scope, group, busy, onJoin, onCancel}: {scope:string;group:DiscoveryGroup;busy:boolean;onJoin:()=>void;onCancel:()=>void}) {
 const status=group.membership?.status;
 const direct=group.visibility==='PUBLIC'&&group.joinPolicy==='DIRECT';
 return <GroupCardShell scope={scope} group={group}>
  <small className="ccw-muted">{direct?'Tham gia trực tiếp':'Cần xét duyệt'}</small>
  {status==='ACTIVE'?<span className="cc-my-group-role">Đã tham gia</span>:status==='PENDING'?<button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={onCancel}>Hủy yêu cầu</button>:group.canJoin?<button type="button" className="ccw-button ccw-outline ccgl-join" disabled={busy} onClick={onJoin}>{direct?'Tham gia':'Gửi yêu cầu'}</button>:<span className="ccw-muted">Không thể tham gia</span>}
 </GroupCardShell>;
}
