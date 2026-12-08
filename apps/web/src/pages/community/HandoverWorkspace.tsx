import {useEffect,useState} from 'react';
import type {HandoverSummaryDto,HandoverDetailDto} from '@community-connect/api-contracts';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {request,isId} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';

type Ledger={id:string;action:string;createdAt:string};
type Page={items:HandoverSummaryDto[];nextCursor:string|null};
const labels:Record<string,string>={PENDING:'Chờ xác nhận',COMPLETED:'Đã hoàn thành',CANCELLED:'Đã hủy',DISPUTED:'Có chênh lệch'};
const kinds={SUPPORT:'Cam kết hỗ trợ',RESOURCE:'Đăng ký nhận vật phẩm'};
const time=(v:string)=>new Date(v).toLocaleString('vi-VN');
function HandoverView({scope,match,manage}:{scope:string;match:RouteMatch;manage:boolean}){
 const id=match.params.handoverId;
 const [detail,setDetail]=useState<HandoverDetailDto>(),[history,setHistory]=useState<Ledger[]>([]),[page,setPage]=useState<Page>();
 const [manager,setManager]=useState(false),[filter,setFilter]=useState(()=>{const status=new URLSearchParams(location.search).get('status');return status&&Object.hasOwn(labels,status)?status:'';}),[cursor,setCursor]=useState('');
 const [error,setError]=useState(''),[loading,setLoading]=useState(true),[revision,refresh]=useState(0);
 useEffect(()=>{
  const ac=new AbortController();setLoading(true);setError('');
  const read=(p:string)=>request(p,scope,'GET',undefined,ac.signal);
  const base='/handovers/'+id;
  const params=new URLSearchParams({limit:'20'});
  if(filter)params.set('status',filter);if(cursor)params.set('cursor',cursor);
  if(match.id==='appointment'){setLoading(false);return ()=>ac.abort();}
  const get=id?Promise.all([read(base+(match.id==='receipt'?'/receipt':'')),match.id==='handover'?read(base+'/history'):null]):read((manager?'/handovers/coordinator/list':'/me/handovers')+'?'+params);
  void get.then(result=>{
   if(ac.signal.aborted)return;
   if(id&&Array.isArray(result)){setDetail(result[0] as HandoverDetailDto);setHistory((result[1]??[]) as Ledger[]);}
   else if(!id)setPage(result as Page);
  }).catch(e=>{if(!ac.signal.aborted)setError(getApiErrorMessage(e));})
   .finally(()=>{if(!ac.signal.aborted)setLoading(false);});
  return ()=>ac.abort();
 },[id,match.id,scope,manager,filter,cursor,revision]);
 return <div className="ccw-stack"><header className="ccw-panel"><h1>{match.id==='receipt'?'Biên bản trao nhận':match.id==='appointment'?'Lịch bàn giao':id?'Chi tiết bàn giao':'Lịch sử tương trợ'}</h1>
 <p>{match.id==='appointment'?'Đặt lịch bàn giao đang khóa.':'Hồ sơ từ cam kết hỗ trợ và đăng ký nhận vật phẩm.'}</p>
 {id&&<a href="/history">Về lịch sử</a>}</header>
 {loading&&<p role="status">Đang tải…</p>}{error&&<div className="ccw-panel"><p role="alert">{error}</p><button className="ccw-button ccw-outline" onClick={()=>refresh(x=>x+1)}>Thử lại</button></div>}
 {!id&&<section className="ccw-panel ccw-stack"><label>Trạng thái <select value={filter} onChange={e=>{setFilter(e.target.value);setCursor('');}}>
 <option value="">Tất cả</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {manage&&<label><input type="checkbox" checked={manager} onChange={e=>{setManager(e.target.checked);setCursor('');}}/> Xem trong phạm vi điều phối</label>}
 {!loading&&!error&&page&&<>{!page.items.length&&<p>Chưa có hồ sơ bàn giao.</p>}
 {page.items.map(h=><article className="ccw-queue-row" key={h.id}><div><h2>{kinds[h.kind]} #{h.sourceId}</h2><p>{labels[h.status]??h.status} · {time(h.createdAt)}</p></div>
 <a href={'/handovers/'+h.id}>Mở hồ sơ #{h.id}</a></article>)}
 {cursor&&<button className="ccw-button ccw-outline" onClick={()=>setCursor('')}>Trang đầu</button>}
 {page.nextCursor&&<button className="ccw-button ccw-outline" onClick={()=>setCursor(page.nextCursor??'')}>Trang sau</button>}</>}</section>}
 {!loading&&!error&&detail&&<section className="ccw-panel ccw-stack"><div><h2>{kinds[detail.kind]} #{detail.sourceId}</h2>
 <p>{labels[detail.status]??detail.status}</p>{detail.receiptCode&&<p>Mã biên bản {detail.receiptCode}</p>}
 {detail.finalizedAt&&<p>Hoàn tất {time(detail.finalizedAt)}</p>}</div>
 <a href={(detail.kind==='SUPPORT'?'/support/requests/':'/resources/')+detail.sourceRecordId}>Mở hồ sơ nguồn</a>
 <div><h3>Vật phẩm</h3><ul>{detail.items.map(i=><li key={i.id}>{i.name} · {i.expected} {i.unit} dự kiến · {i.actual??'Chưa xác nhận'} thực tế</li>)}</ul></div>
 <div><h3>Xác nhận</h3>{!detail.confirmations.length&&<p>Chưa có xác nhận.</p>}<ul>{detail.confirmations.map(c=><li key={c.role}>{c.role==='DONOR'?'Bên cho':c.role==='RECEIVER'?'Bên nhận':'Điều phối'} · {c.decision==='CONFIRMED'?'Đã xác nhận':'Có chênh lệch'} · {time(c.confirmedAt)}</li>)}</ul></div>
 {history.length>0&&<div><h3>Dòng thời gian</h3><ol>{[...history].reverse().map(x=><li key={x.id}>{x.action} · {time(x.createdAt)}</li>)}</ol></div>}
 {match.id==='receipt'?<button className="ccw-button ccw-outline" onClick={()=>window.print()}>In biên bản</button>:detail.receiptCode&&<a href={'/handovers/'+detail.id+'/receipt'}>Xem biên bản</a>}
 <p>Thao tác bàn giao thực tế đang khóa.</p></section>}
 </div>;
}
function AvailableHandover({scope,match,manage}:{scope:string;match:RouteMatch;manage:boolean}){
 const [available,setAvailable]=useState<boolean>(),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  void request('/mutual-aid/availability',scope,'GET',undefined,controller.signal)
   .then(value=>{if(!controller.signal.aborted)setAvailable((value as {handover?:boolean})?.handover===true);})
   .catch(e=>{if(!controller.signal.aborted)setError(getApiErrorMessage(e));});
  return ()=>controller.abort();
 },[scope]);
 if(available)return <HandoverView scope={scope} match={match} manage={manage}/>;
 return <section className="ccw-panel"><h1>Hồ sơ bàn giao</h1>
 {error?<p role="alert">{error}</p>:available===false?<p>Chức năng chưa khả dụng trong môi trường này.</p>:<p role="status">Đang kiểm tra khả dụng…</p>}
 <a href="/mutual-aid">Về Trung tâm tương trợ</a></section>;
}
export default function HandoverWorkspace({match,auth}:{match:RouteMatch;auth:AuthState}){
 return <WorkspaceFrame match={match} auth={auth}>{auth.status==='authenticated'&&(!match.params.handoverId||isId(match.params.handoverId))&&
 <AvailableHandover key={auth.sessionId+match.pathname} scope={auth.sessionId} match={match} manage={auth.permissions.includes('coordination.manage_handover')}/>}</WorkspaceFrame>;
}
