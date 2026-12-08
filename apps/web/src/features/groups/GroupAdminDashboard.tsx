import {useEffect,useState} from 'react';
import {request} from '../community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';
import type {GroupDetail} from './group.types';
import type {GroupAdminPanel} from './GroupAdministration';
import './group-admin-dashboard.css';
type Activity={day:string;posts:number;comments:number};
type Dashboard={groupId:string;generatedAt:string;members:number;pendingMembers:number|null;pendingPosts:number|null;pendingReports:number|null;activity:Activity[]|null};
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const nullableCount=(v:unknown)=>v===null||count(v);
export function parseDashboard(value:unknown,gid:string):Dashboard{
 if(!value||typeof value!=='object')throw new Error('Dữ liệu thống kê không hợp lệ.');
 const d=value as Dashboard;
 if(d.groupId!==gid||typeof d.generatedAt!=='string'||!Number.isFinite(Date.parse(d.generatedAt))||!count(d.members)||!nullableCount(d.pendingMembers)||!nullableCount(d.pendingPosts)||!nullableCount(d.pendingReports)||!(d.activity===null||Array.isArray(d.activity)&&d.activity.length===7&&d.activity.every((r,i)=>r&&typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&Number.isFinite(Date.parse(r.day))&&count(r.posts)&&count(r.comments)&&(i===0||Date.parse(r.day)-Date.parse(d.activity?.[i-1]?.day??'')===86400000))))throw new Error('Dữ liệu thống kê không hợp lệ.');
 return d;
}
const fmt=new Intl.NumberFormat('vi-VN');
export function GroupAdminDashboard({scope,group,onOpen,revision}:{scope:string;group:GroupDetail;onOpen:(section:'manage'|'moderation',panel:GroupAdminPanel)=>void;revision:number}){
 const [data,setData]=useState<Dashboard|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0);
 const caps=group.adminCapabilities;
 useEffect(()=>{const a=new AbortController();setData(null);setError('');setLoading(true);if(!caps?.overview){setLoading(false);return ()=>a.abort();}
 void request(`/groups/${group.id}/admin-dashboard`,scope,'GET',undefined,a.signal).then(v=>{if(!a.signal.aborted)setData(parseDashboard(v,group.id));}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));}).finally(()=>{if(!a.signal.aborted)setLoading(false);});return ()=>a.abort();},[scope,group,revision,retry]);
 if(!caps?.overview)return null;
 const rows=data?.activity??[];const max=Math.max(1,...rows.flatMap(r=>[r.posts,r.comments]));
 return <section className="ccgad" aria-busy={loading}><div className="ccw-panel ccgad-heading"><div><h2>Tổng quan quản trị</h2><p>Thống kê và công việc cần xử lý trong nhóm.</p></div><button type="button" className="ccw-button ccw-outline" disabled={loading} onClick={()=>setRetry(x=>x+1)}>Làm mới</button></div>
 {loading&&<p className="ccw-panel" role="status">Đang tải thống kê…</p>}{error&&<p className="ccw-error" role="alert">{error}</p>}
 {data&&!loading&&!error&&<><div className="ccgad-cards"><article className="ccw-panel"><span>Thành viên đang hoạt động</span><strong>{fmt.format(data.members)}</strong></article>
 {caps.review&&data.pendingMembers!==null&&<article className="ccw-panel"><span>Yêu cầu tham gia chờ duyệt</span><strong>{fmt.format(data.pendingMembers)}</strong><button type="button" className="ccw-button ccw-outline" onClick={()=>onOpen('manage','members')}>Mở quản lý thành viên</button></article>}
 {caps.posts&&data.pendingPosts!==null&&<article className="ccw-panel"><span>Bài viết trong hàng chờ duyệt</span><strong>{fmt.format(data.pendingPosts)}</strong><button type="button" className="ccw-button ccw-outline" onClick={()=>onOpen('moderation','posts')}>Kiểm duyệt bài viết</button></article>}
 {caps.reports&&data.pendingReports!==null&&<article className="ccw-panel"><span>Báo cáo cần xử lý</span><strong>{fmt.format(data.pendingReports)}</strong><button type="button" className="ccw-button ccw-outline" onClick={()=>onOpen('moderation','reports')}>Mở báo cáo vi phạm</button></article>}
 </div><section className="ccw-panel ccgad-chart"><h3>Hoạt động 7 ngày gần nhất</h3><p>Bài viết và bình luận hiện đang được duyệt, phân theo ngày tạo (UTC).</p>{data.activity===null?<p className="ccw-muted">Chức năng bài viết chưa khả dụng.</p>:<><div className="ccgad-legend"><span>Bài viết</span><span>Bình luận</span></div><div className="ccgad-bars" role="img" aria-label="Biểu đồ hoạt động; dữ liệu chi tiết ở bảng bên dưới">{rows.map(r=><div key={r.day}><div className="ccgad-bar-pair"><i style={{height:`${r.posts/max*100}%`}}/><i style={{height:`${r.comments/max*100}%`}}/></div><small>{r.day.slice(8)}/{r.day.slice(5,7)}</small></div>)}</div><details><summary>Xem số liệu theo ngày</summary><table><thead><tr><th>Ngày (UTC)</th><th>Bài viết</th><th>Bình luận</th></tr></thead><tbody>{rows.map(r=><tr key={r.day}><td>{r.day}</td><td>{fmt.format(r.posts)}</td><td>{fmt.format(r.comments)}</td></tr>)}</tbody></table></details></>}</section>
 <section className="ccw-panel ccgad-work"><h3>Công cụ quản trị</h3>{caps.restrict&&<button type="button" onClick={()=>onOpen('manage','members')}>Hạn chế thành viên →</button>}{caps.comments&&<button type="button" onClick={()=>onOpen('moderation','comments')}>Kiểm duyệt bình luận →</button>}{caps.history&&<button type="button" onClick={()=>onOpen('moderation','history')}>Nhật ký kiểm duyệt →</button>}{caps.settings&&<button type="button" onClick={()=>onOpen('manage','settings')}>Cài đặt nhóm →</button>}{caps.roles&&<button type="button" onClick={()=>onOpen('manage','roles')}>Chức vụ và quyền hạn →</button>}<small>Cập nhật: {new Date(data.generatedAt).toLocaleString('vi-VN')}</small></section></>}
 </section>;
}
