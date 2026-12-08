import {useState} from 'react';
import type {GroupDetail} from './group.types';
import {GroupReports} from './GroupReports';
import {GroupAdminDashboard} from './GroupAdminDashboard';
import {GroupSettings} from './GroupSettings';
import {GroupMemberManagement} from './GroupMemberManagement';
import {GroupRoleManagement} from './GroupRoleManagement';
import {GroupRulesManagement} from './GroupRulesManagement';
import {GroupPostModeration} from './GroupPostModeration';
import {GroupCommentModeration} from './GroupCommentModeration';
import {GroupModerationHistory} from './GroupModerationHistory';
import './group-administration.css';

type Section = 'manage' | 'moderation';
export type GroupAdminPanel = 'overview' | 'settings' | 'members' | 'roles' | 'rules' | 'posts' | 'comments' | 'history' | 'reports';
type Props = {revision?:number;onNavigate?:(section:Section,panel:GroupAdminPanel)=>void;panel?:GroupAdminPanel|null;onPanelChange?:(panel:GroupAdminPanel)=>void;scope:string;viewer:string;group:GroupDetail;section:Section;onChanged:()=>void;onArchived:()=>void};
type Tab = {id:GroupAdminPanel;label:string};
export function groupAdministrationTabs(group:GroupDetail,section:Section):Tab[]{
 const m=group.membership,c=group.adminCapabilities;
 if(m?.status!=='ACTIVE'||!c)return [];
 const result:Tab[]=[];
 if(section==='manage'){
  if(c.overview)result.push({id:'overview',label:'Tổng quan'});
  if(c.settings)result.push({id:'settings',label:'Cấu hình nhóm'});
  if(c.invite||c.review||c.remove||c.ban||c.restrict)result.push({id:'members',label:'Thành viên & yêu cầu'});
  if(c.roles)result.push({id:'roles',label:'Chức vụ & sở hữu'});
  if(c.rules)result.push({id:'rules',label:'Nội quy'});
 }
 if(section==='moderation'){
  if(c.posts)result.push({id:'posts',label:'Bài viết'});
  if(c.comments)result.push({id:'comments',label:'Bình luận'});
  if(c.reports)result.push({id:'reports',label:'Báo cáo vi phạm'});
  if(c.history)result.push({id:'history',label:'Lịch sử'});
 }
 return result;
}
export function GroupAdministration(props:Props){
 const available=groupAdministrationTabs(props.group,props.section);
 if(!available.length)return <section className="ccw-panel"><p role="status">Bạn không có quyền truy cập khu vực này.</p></section>;
 // Unmount all protected views if session, group, section, or privilege changes.
 return <AdministrationPanel key={JSON.stringify([props.scope,props.viewer,props.group.id,props.section,props.group.membership?.role,props.group.canManage,props.group.adminCapabilities])} {...props} available={available}/>;
}
function AdministrationPanel({scope,viewer,group,section,onChanged,onArchived,available,panel,onPanelChange,onNavigate,revision=0}:Props & {available:Tab[]}){
 const [choice,setChoice]=useState<GroupAdminPanel|null>(null);
 const active=available.find(t=>t.id===(onPanelChange?panel:choice))?.id??available[0]?.id;
 if(!active)return null;
 return <div className="ccga">
  <section className="ccw-panel ccga-heading" aria-label={section==='manage'?'Trung tâm quản trị nhóm':'Trung tâm kiểm duyệt nhóm'}>
   <h2>{section==='manage'?'Quản trị nhóm':'Kiểm duyệt nhóm'}</h2>
   <p className="ccw-muted">{section==='manage'?'Quản lý thông tin, thành viên và nội quy của nhóm.':'Xem và xử lý nội dung theo quyền hạn hiện tại. Nhật ký chỉ đọc.'}</p>
   {section==='moderation'&&<p className="ccga-note">Chức năng kiểm duyệt và lịch sử phụ thuộc vào cấu hình máy chủ. Nếu chưa khả dụng, không thực hiện thao tác thay thế qua API cộng đồng.</p>}
   <nav className="ccga-nav" aria-label="Điều hướng quản trị nhóm">
    {available.map(t=><button type="button" key={t.id} aria-pressed={active===t.id} onClick={()=>{if(onPanelChange)onPanelChange(t.id);else setChoice(t.id);}}>{t.label}</button>)}
   </nav>
  </section>
  <div className="ccga-content" key={active}>
   {active==='overview'&&<GroupAdminDashboard scope={scope} group={group} revision={revision} onOpen={(next,p)=>{if(onNavigate)onNavigate(next,p);else if(next===section){if(onPanelChange)onPanelChange(p);else setChoice(p);}}}/>}
   {active==='settings'&&<GroupSettings scope={scope} group={group} onChanged={onChanged} onArchived={onArchived}/>}
   {active==='members'&&<GroupMemberManagement scope={scope} viewer={viewer} group={group} onChanged={onChanged}/>}
   {active==='roles'&&<GroupRoleManagement scope={scope} viewer={viewer} group={group} onChanged={onChanged}/>}
   {active==='rules'&&<GroupRulesManagement scope={scope} group={group} onChanged={onChanged}/>}
   {active==='posts'&&<GroupPostModeration scope={scope} group={group} onChanged={onChanged}/>}
   {active==='comments'&&<GroupCommentModeration scope={scope} group={group} onChanged={onChanged}/>}
   {active==='reports'&&<GroupReports scope={scope} gid={group.id} canPosts={group.adminCapabilities?.posts===true} canComments={group.adminCapabilities?.comments===true} onOpen={p=>{if(onNavigate)onNavigate('moderation',p);else if(onPanelChange)onPanelChange(p);else setChoice(p);}} onChanged={onChanged}/>}
   {active==='history'&&<GroupModerationHistory scope={scope} group={group}/>}
  </div>
 </div>;
}
