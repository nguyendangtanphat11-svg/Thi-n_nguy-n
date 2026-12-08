import { GroupNotificationPreference } from "./GroupNotificationPreference";
import { useRef, useState } from 'react';
import { CommunityUiIcon } from '../community/CommunityUiIcon';
import { GroupFeedIcon } from './GroupFeedIcon';
import { GroupBrandingImage } from './GroupBrandingImage';
import { GroupBrandingEditor } from './GroupBrandingEditor';
import type { GroupDetail } from './group.types';
import { GroupMembershipActions, type GroupMembershipAction } from './GroupMembershipActions';
import './group-header.css';

const roles = { OWNER: 'Chủ sở hữu', ADMIN: 'Quản trị viên nhóm', MODERATOR: 'Kiểm duyệt viên', MEMBER: 'Thành viên' } as const;
const countFormat = new Intl.NumberFormat('vi-VN');
type Props = {
  scope: string;
  group: GroupDetail;
  busy: boolean;
  onAction: (action: GroupMembershipAction) => void;
  onMediaChanged: () => void;
  categoryName?: string;
  onInvite?: () => void;
  onSettings?: () => void;
  onMembers?: () => void;
};

export function GroupHeader(props: Props) {
  const { scope, group } = props;
  if (group.membership?.status === 'BANNED') return null;
  // Reset local controls immediately when the identity or access scope changes.
  return <GroupHeaderBody key={JSON.stringify([scope, group.id, group.visibility, group.membership?.status, group.membership?.role, group.canManage,group.adminCapabilities])} {...props}/>;
}

function GroupHeaderBody({ scope, group, busy, onAction, onMediaChanged, categoryName, onInvite, onSettings, onMembers }: Props) {
  const [preferenceOpen,setPreferenceOpen]=useState(false);
  const optionsRef=useRef<HTMLDetailsElement>(null);
  const notificationRef=useRef<HTMLDialogElement>(null);
  const [branding, setBranding] = useState<'avatar' | 'cover' | null>(null);
  const active = group.membership?.status === 'ACTIVE';
  const full = group.visibility === 'PUBLIC' || active;
  const manager = active && group.adminCapabilities?.overview===true;
  const actions = <GroupMembershipActions group={group} busy={busy} onAction={onAction}/>;
  const joinReview = group.visibility === 'PRIVATE' || group.joinPolicy === 'REVIEW_REQUIRED';
  return <section className="ccw-panel cc-gh cc-gh-v2" aria-label="Thông tin nhóm" aria-busy={busy}>
    <div className="cc-gh-cover">
      <GroupBrandingImage scope={scope} group={group} slot="cover"/>
      {active && group.adminCapabilities?.settings && <button type="button" className="cc-gh-cover-edit" disabled={busy || branding !== null} onClick={() => setBranding('cover')}><CommunityUiIcon name="edit"/><span>Chỉnh sửa ảnh bìa</span></button>}
    </div>
    <div className="cc-gh-body">
      <div className="cc-gh-main">
        <div className="cc-gh-identity">
          <div className="cc-gh-avatar-wrap">
            <span className="cc-gh-avatar"><GroupBrandingImage scope={scope} group={group} slot="avatar"/></span>
            {active && group.adminCapabilities?.settings && <button type="button" className="cc-gh-avatar-edit" aria-label="Chỉnh sửa ảnh đại diện nhóm" title="Chỉnh sửa ảnh đại diện nhóm" disabled={busy || branding !== null} onClick={() => setBranding('avatar')}><CommunityUiIcon name="edit"/></button>}
          </div>
          <div className="cc-gh-title">
            <h1>{group.name}</h1>
            <div className="cc-gh-summary">
              <span className="cc-gh-visibility"><CommunityUiIcon name={group.visibility === 'PUBLIC' ? 'public' : 'lock'}/>{group.visibility === 'PUBLIC' ? 'Nhóm công khai' : 'Nhóm riêng tư'}</span>
              {categoryName && <span>{categoryName}</span>}
              {full && group.memberCount != null && <span className="cc-gh-count">{active && onMembers ? <button type="button" disabled={busy} onClick={onMembers}>{countFormat.format(group.memberCount)} thành viên</button> : `${countFormat.format(group.memberCount)} thành viên`}</span>}
            </div>
            {active && group.membership && <span className="cc-gh-role"><CommunityUiIcon name={manager || group.membership.role === 'MODERATOR' ? 'verified' : 'person'}/>{roles[group.membership.role]}</span>}
          </div>
        </div>
        <div className="cc-gh-primary-actions">
          {active ? <>
            {active && group.adminCapabilities?.invite && onInvite && <button type="button" className="cc-gh-primary" disabled={busy} onClick={onInvite}><CommunityUiIcon name="add_circle_outline"/> Mời thành viên</button>}
            {manager && group.adminCapabilities?.overview && onSettings && <button type="button" className="cc-gh-secondary" disabled={busy} onClick={onSettings}><CommunityUiIcon name="edit"/> Quản lý</button>}
            <details ref={optionsRef} className="cc-gh-options" onKeyDown={e=>{if(e.key==='Escape'&&optionsRef.current){optionsRef.current.open=false;optionsRef.current.querySelector('summary')?.focus();}}}>
              <summary aria-label="Tùy chọn nhóm" title="Tùy chọn nhóm"><GroupFeedIcon name="more"/><span>Tùy chọn</span></summary>
              <div className="cc-gh-option-body">{import.meta.env.VITE_GROUP_NOTIFICATION_PREFERENCES_ENABLED==='true'&&<button type="button" className="cc-gh-menu-item" onClick={()=>{if(optionsRef.current)optionsRef.current.open=false;setPreferenceOpen(true);notificationRef.current?.showModal();}}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg> Thông báo nhóm</button>}{group.membership?.role!=='OWNER'?actions:<small className="ccw-muted">Chuyển quyền sở hữu trước khi rời nhóm.</small>}</div>
            </details>
          </> : actions}
        </div>
      </div>
      <dialog ref={notificationRef} className="cc-gh-notification-dialog" onClose={()=>setPreferenceOpen(false)}><div className="cc-gh-dialog-head"><strong>Thông báo nhóm</strong><button type="button" aria-label="Đóng" onClick={()=>notificationRef.current?.close()}>×</button></div>{preferenceOpen&&<GroupNotificationPreference scope={scope} gid={group.id}/>}</dialog>
      {group.membership?.status === 'PENDING' && <p className="cc-gh-pending" role="status">Yêu cầu tham gia đang chờ xét duyệt.</p>}
      {!full && <p className="cc-gh-private"><CommunityUiIcon name="lock"/> Nội dung nhóm chỉ hiển thị cho thành viên được chấp nhận.</p>}
      {full && <details className="cc-gh-intro">
        <summary><CommunityUiIcon name="info"/> Giới thiệu</summary>
        {group.description && <p className="cc-gh-description">{group.description}</p>}
        <div className="cc-gh-meta"><span>{joinReview ? 'Tham gia cần xét duyệt' : 'Tham gia trực tiếp'}</span>{group.postPolicy && <span>{group.postPolicy === 'DIRECT' ? 'Đăng bài trực tiếp' : 'Bài viết cần xét duyệt'}</span>}</div>
      </details>}
      {active && group.adminCapabilities?.settings && branding && <div className="cc-gh-branding-panel" key={branding}>
        <GroupBrandingEditor scope={scope} group={group} disabled={busy} initialSlot={branding} onClose={() => setBranding(null)} onChanged={onMediaChanged}/>
      </div>}
    </div>
  </section>;
}
