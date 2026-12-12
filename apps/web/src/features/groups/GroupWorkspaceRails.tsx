import {CommunityUiIcon} from '../community/CommunityUiIcon';
import {GroupBrandingImage} from './GroupBrandingImage';
import {groupDetailTabs,type GroupDetailTab} from './GroupDetailNavigation';
import {groupAdministrationTabs,type GroupAdminPanel} from './GroupAdministration';
import type {GroupDetail} from './group.types';

type SelectTab=(tab:GroupDetailTab,panel?:GroupAdminPanel|null)=>void;
const icons:Record<GroupDetailTab,string>={feed:'home',own:'person',members:'groups',rules:'menu_book',manage:'edit',moderation:'verified'};
const adminIcons:Record<GroupAdminPanel,string>={overview:'home',settings:'edit',members:'groups',roles:'badge',rules:'menu_book',posts:'verified',comments:'chat_bubble',history:'info',reports:'info'};
const adminNames:Record<GroupAdminPanel,string>={overview:'Tổng quan quản trị',settings:'Cài đặt nhóm',members:'Thành viên & yêu cầu',roles:'Chức vụ & sở hữu',rules:'Quản lý nội quy',posts:'Kiểm duyệt bài viết',comments:'Kiểm duyệt bình luận',history:'Nhật ký kiểm duyệt',reports:'Báo cáo vi phạm'};
const roleLabels={OWNER:'Chủ sở hữu',ADMIN:'Quản trị viên',MODERATOR:'Kiểm duyệt viên',MEMBER:'Thành viên'};
const fmt=new Intl.NumberFormat('vi-VN');
function readable(group:GroupDetail){return group.membership?.status!=='BANNED'&&(group.visibility==='PUBLIC'||group.membership?.status==='ACTIVE');}
function MenuButton({label,icon,current,busy,onClick}:{label:string;icon:string;current:boolean;busy:boolean;onClick:()=>void}){
 return <button type="button" className="ccgr-nav-item" aria-current={current?'page':undefined} disabled={busy} onClick={onClick}><span className="ccgr-nav-icon"><CommunityUiIcon name={icon}/></span><span>{label}</span></button>;
}
export function GroupWorkspaceSidebar({group,scope,tab,panel,busy,onSelect}:{group:GroupDetail|null;scope:string;tab:GroupDetailTab;panel:GroupAdminPanel|null;busy:boolean;onSelect:SelectTab}){
 const visible=group&&group.membership?.status!=='BANNED'?group:null;
 const tabs=visible?groupDetailTabs(visible):[];
 return <div className="ccgr-sidebar">
  <a className="ccgr-back" href="/groups"><span aria-hidden="true">‹</span> Tất cả nhóm</a>
  {visible&&<><div className="ccgr-identity"><span className="ccgr-avatar"><GroupBrandingImage scope={scope} group={visible} slot="avatar"/></span><div><strong>{visible.name}</strong><small>{visible.visibility==='PUBLIC'?'Nhóm công khai':'Nhóm riêng tư'}</small>{readable(visible)&&visible.memberCount!=null&&<small>{fmt.format(visible.memberCount)} thành viên</small>}</div></div>
   {tabs.length>0&&<nav aria-label="Chức năng nhóm"><h2>Nhóm của bạn</h2>{tabs.filter(t=>t.id!=='manage'&&t.id!=='moderation').map(t=><MenuButton key={t.id} label={t.id==='feed'?'Thảo luận':t.label} icon={icons[t.id]} current={tab===t.id} busy={busy} onClick={()=>onSelect(t.id)}/>)}</nav>}
   {(['manage','moderation'] as const).map(section=>{
    if(!tabs.some(t=>t.id===section))return null;
    const entries=groupAdministrationTabs(visible,section);if(!entries.length)return null;
    const selected=entries.find(x=>x.id===panel)?.id??entries[0]?.id??panel;
    return <nav key={section} aria-label={section==='manage'?'Công cụ quản trị':'Công cụ kiểm duyệt'}><h2>{section==='manage'?'Công cụ quản trị':'Kiểm duyệt'}</h2>{entries.map(t=><MenuButton key={t.id} label={adminNames[t.id]} icon={adminIcons[t.id]} current={tab===section&&selected===t.id} busy={busy} onClick={()=>onSelect(section,t.id)}/>)}</nav>;
   })}
  </>}
 </div>;
}
export function GroupWorkspaceAbout({group,categoryName,busy,onSelect}:{group:GroupDetail|null;categoryName:string;busy:boolean;onSelect:SelectTab}){
 if(!group||group.membership?.status==='BANNED')return null;
 const full=readable(group),active=group.membership?.status==='ACTIVE';
 const created=group.createdAt?new Date(group.createdAt):null;
 const dateLabel=created&&Number.isFinite(created.getTime())?created.toLocaleDateString('vi-VN',{day:'numeric',month:'long',year:'numeric'}):null;
 return <div className="ccgr-about">
  <section className="ccgr-about-card"><h2>Giới thiệu</h2>
   {full&&group.description&&<p className="ccgr-description">{group.description}</p>}
   <div className="ccgr-info"><CommunityUiIcon name={group.visibility==='PUBLIC'?'public':'lock'}/><div><strong>{group.visibility==='PUBLIC'?'Công khai':'Riêng tư'}</strong><small>{group.visibility==='PUBLIC'?'Nội dung công khai vẫn tuân theo quyền truy cập.':'Chỉ thành viên được chấp nhận mới xem nội dung.'}</small></div></div>
   {categoryName&&<div className="ccgr-info"><CommunityUiIcon name="info"/><div><strong>Danh mục</strong><small>{categoryName}</small></div></div>}
   {full&&group.memberCount!=null&&<div className="ccgr-info"><CommunityUiIcon name="groups"/><div><strong>{fmt.format(group.memberCount)} thành viên</strong>{active&&group.membership&&<small>Vai trò của bạn: {roleLabels[group.membership.role]}</small>}</div></div>}
   {full&&dateLabel&&<div className="ccgr-info"><CommunityUiIcon name="info"/><div><strong>Ngày thành lập</strong><small>{dateLabel}</small></div></div>}
   {full&&<div className="ccgr-info"><CommunityUiIcon name="groups"/><div><strong>{group.visibility==='PRIVATE'||group.joinPolicy==='REVIEW_REQUIRED'?'Tham gia cần xét duyệt':'Tham gia trực tiếp'}</strong><small>Chính sách tham gia nhóm</small></div></div>}
   {full&&group.postPolicy&&<div className="ccgr-info"><CommunityUiIcon name="verified"/><div><strong>{group.postPolicy==='DIRECT'?'Đăng bài trực tiếp':'Bài viết cần xét duyệt'}</strong><small>Chính sách đăng bài của nhóm</small></div></div>}
   {active&&<button type="button" disabled={busy} className="ccgr-secondary" onClick={()=>onSelect('members')}>Xem thành viên</button>}
  </section>
  {active&&<section className="ccgr-about-card"><h2>Nội quy nhóm</h2><p>Đọc nội quy trước khi tham gia thảo luận và chia sẻ.</p><button type="button" className="ccgr-secondary" disabled={busy} onClick={()=>onSelect('rules')}>Xem nội quy</button></section>}
  <small className="ccgr-footer">Community Connect · V2.0</small>
 </div>;
}
