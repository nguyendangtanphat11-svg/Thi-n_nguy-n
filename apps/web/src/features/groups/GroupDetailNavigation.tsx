import type { GroupDetail } from './group.types';
import './group-header.css';
export type GroupDetailTab='feed'|'own'|'members'|'rules'|'manage'|'moderation';
export function groupDetailTabs(group:GroupDetail):{id:GroupDetailTab;label:string}[]{
 const active=group.membership?.status==='ACTIVE';
 if(group.membership?.status==='BANNED'||(!active&&group.visibility==='PRIVATE'))return [];
 const tabs:{id:GroupDetailTab;label:string}[]=[{id:'feed',label:'Bảng tin'}];
 if(active){tabs.push({id:'own',label:'Bài viết của tôi'},{id:'members',label:'Thành viên'},{id:'rules',label:'Nội quy'});
 if(group.adminCapabilities?.overview)tabs.push({id:'manage',label:'Quản lý'});
 if(group.adminCapabilities&&(group.adminCapabilities.posts||group.adminCapabilities.comments||group.adminCapabilities.history||group.adminCapabilities.reports))tabs.push({id:'moderation',label:'Kiểm duyệt'});}
 return tabs;
}
export function GroupDetailNavigation({group,tab,onChange,busy=false}:{group:GroupDetail;tab:GroupDetailTab;onChange:(tab:GroupDetailTab)=>void;busy?:boolean}){
 const tabs=groupDetailTabs(group);if(!tabs.length)return null;
 return <nav className="ccw-panel cc-gh-nav" aria-label="Điều hướng nhóm">{tabs.map(t=><button key={t.id} type="button" aria-pressed={tab===t.id} disabled={busy} onClick={()=>onChange(t.id)}>{t.label}</button>)}</nav>;
}
