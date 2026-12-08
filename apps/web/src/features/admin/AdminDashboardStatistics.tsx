import { useEffect, useState } from 'react';
import { Icon, type IconName } from '../../components/ui/Icon';
import { request } from '../community/workspace-api';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import { parseDashboard, type DashboardStatistics } from './dashboard-model';
import './admin-dashboard.css';
const fmt = new Intl.NumberFormat('vi-VN');
function Chart({ data }: { data: DashboardStatistics }) {
  const groups = [{key:'posts',label:'Bài viết'}, {key:'comments',label:'Bình luận'}, ...(data.totals.users === null ? [] : [{key:'users',label:'Người dùng'}])] as {key:'posts'|'comments'|'users';label:string}[];
  const max = Math.max(1,...data.days.flatMap(d=>groups.map(g=>d[g.key]??0)));
  return <section className="ccw-panel cca-stats-chart"><h2>Bản ghi được tạo trong 7 ngày (UTC)</h2><p className="ccw-muted">Chỉ tính bản ghi hiện thuộc phạm vi thống kê; hôm nay chưa kết thúc.</p><div className="cca-chart-legend">{groups.map(g=><span key={g.key}><i className={`cca-bar-${g.key}`}/>{g.label}</span>)}</div><div className="cca-chart-scroll"><div className="cca-chart" aria-hidden="true">{data.days.map(d=><div className="cca-chart-day" key={d.day}><div className="cca-chart-bars">{groups.map(g=><div key={g.key} title={`${g.label}: ${fmt.format(d[g.key]??0)}`} className={`cca-bar-${g.key}`} style={{height:`${(d[g.key]??0)/max*100}%`}}/>)}</div><small>{d.day.slice(8)}/{d.day.slice(5,7)}</small></div>)}</div></div><details><summary>Xem bảng số liệu</summary><div className="cca-chart-scroll"><table><thead><tr><th>Ngày (UTC)</th>{groups.map(g=><th key={g.key}>{g.label}</th>)}</tr></thead><tbody>{data.days.map(d=><tr key={d.day}><th scope="row">{d.day}</th>{groups.map(g=><td key={g.key}>{fmt.format(d[g.key]??0)}</td>)}</tr>)}</tbody></table></div></details></section>;
}
export default function AdminDashboardStatistics({ scope, canReadUsers }: { scope: string; canReadUsers: boolean }) {
  const [data,setData] = useState<DashboardStatistics|null>(null);
  const [error,setError] = useState(''); const [busy,setBusy] = useState(true); const [revision,setRevision] = useState(0);
  useEffect(()=>{
    const ctrl = new AbortController(); let active = true;
    setBusy(true);setData(null);setError('');
    void request('/admin/dashboard/statistics',scope,'GET',undefined,ctrl.signal).then(v=>{
      const next=parseDashboard(v); if(!next || (!canReadUsers && next.totals.users!==null)) throw createInvalidResponseError();
      if(active) setData(next);
    }).catch(e=>{if(active)setError(getApiErrorMessage(e));}).finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;ctrl.abort();};
  },[scope,canReadUsers,revision]);
  const cards: {label:string;value:number|null;icon:IconName;pending?:boolean}[] = data ? [
    {label:'Bài viết trong phạm vi',value:data.totals.posts,icon:'folder_open'},
    {label:'Bình luận trong phạm vi',value:data.totals.comments,icon:'chat_bubble'},
    ...(canReadUsers ? [{label:'Người dùng chưa xóa',value:data.totals.users,icon:'groups' as const},{label:'Tài khoản hoạt động (ACTIVE)',value:data.totals.activeUsers,icon:'verified_user' as const}] : []),
    {label:'Bài viết chờ xử lý',value:data.totals.pendingPosts,icon:'schedule',pending:true},
    {label:'Bình luận chờ xử lý',value:data.totals.pendingComments,icon:'schedule',pending:true},
    {label:'Báo cáo chờ xử lý',value:data.totals.pendingReports,icon:'warning',pending:true},
  ] : [];
  const renderCards = (pending: boolean) => <div className="cca-stats-grid">{cards.filter(c=>Boolean(c.pending)===pending).map(c=><article key={c.label} className="cca-stat"><span className={c.pending?'cca-stat-icon cca-stat-pending':'cca-stat-icon'}><Icon name={c.icon}/></span><span>{c.label}</span><strong>{c.value===null?'Không có quyền':fmt.format(c.value)}</strong></article>)}</div>;
  return <div className="ccw-stack">
    <section className="ccw-panel cca-v2-metrics">
      <div className="cca-stats-heading"><h2>Chỉ số tổng quan</h2><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>setRevision(v=>v+1)}><Icon name="refresh"/> Làm mới</button></div>
      <p className="ccw-muted">Số liệu Community trong phạm vi kiểm duyệt. Tài khoản ACTIVE không đồng nghĩa với đang trực tuyến. Chỉ số tài khoản cần quyền quản lý vai trò.</p>
      {busy&&<p role="status">Đang tải số liệu…</p>}{error&&<p role="alert" className="ccw-error">{error}</p>}
      {data&&<><p className="ccw-muted">Cập nhật: {new Date(data.generatedAt).toLocaleString('vi-VN')}</p>{renderCards(false)}</>}
    </section>
    {data&&<div className="cca-v2-analysis-grid">
      <Chart data={data}/>
      <section className="ccw-panel cca-v2-pending"><h2>Công việc chờ xử lý</h2><p className="ccw-muted">Nội dung tồn đọng và báo cáo cần xử lý.</p>{renderCards(true)}</section>
    </div>}
  </div>;
}
