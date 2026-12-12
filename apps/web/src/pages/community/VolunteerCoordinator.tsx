import {useEffect,useState} from 'react';
import {request} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';

type Item={id:string;title:string;status:string;available:number;capacity:number;supportId:string;startsAt:string;endsAt:string};
type Registration={id:string;status:string};
type Page<T>={items:T[];nextCursor:string|null};
type Options={activities:string[];sources:{id:string;areaId:string}[]};
const base='/volunteer/coordinator';
const task='/volunteer/tasks';
const labels={total:'Tổng nhiệm vụ',open:'Đang mở',running:'Đang thực hiện',completed:'Hoàn thành',pending:'Chờ duyệt',seats:'Vị trí còn trống'} as const;
const localDate=(v:string)=>{const date=new Date(v);return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);};

export function VolunteerProgress({scope,id,canUpdate}:{scope:string;id:string;canUpdate:boolean}){
 const [rows,setRows]=useState<{id:string;milestone:string;createdAt:string}[]>([]);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[revision,refresh]=useState(0);
 const path='/volunteer/registrations/'+id+'/updates';
 useEffect(()=>{
  const ctrl=new AbortController();
  void request(path,scope,'GET',undefined,ctrl.signal).then(x=>{if(!ctrl.signal.aborted)setRows(x as typeof rows);})
   .catch(e=>{if(!ctrl.signal.aborted)setError(getApiErrorMessage(e));})
   .finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});
  return ()=>ctrl.abort();
 },[path,scope,revision]);
 return <section className="ccw-panel"><h3>Tiến độ đăng ký #{id}</h3>{error&&<p role="alert">{error}</p>}
 {loading?<p role="status">Đang tải…</p>:rows.length===0&&!error?<p>Chưa có cập nhật.</p>:<ul>{rows.map(r=><li key={r.id}>{r.milestone} · {new Date(r.createdAt).toLocaleString('vi-VN')}</li>)}</ul>}
 {canUpdate&&<form className="ccw-form" onSubmit={async e=>{
  e.preventDefault();if(busy)return;
  const milestone=new FormData(e.currentTarget).get('milestone');setBusy(true);setError('');
  try{await request(path,scope,'POST',{milestone});setLoading(true);refresh(v=>v+1);}
  catch(e){setError(getApiErrorMessage(e));}finally{setBusy(false);}
 }}><label>Mốc tiến độ<select name="milestone"><option>Đã bắt đầu</option><option>Đang thực hiện</option><option>Đã gửi kết quả</option></select></label>
 <button className="ccw-button ccw-primary" disabled={busy}>Ghi tiến độ</button></form>}</section>;
}

export function VolunteerCoordinator({scope}:{scope:string}){
 const [options,setOptions]=useState<Options>(),[summary,setSummary]=useState<Record<keyof typeof labels,number>>();
 const [list,setList]=useState<Page<Item>>(),[selected,select]=useState<Item>(),[regs,setRegs]=useState<Page<Registration>>();
 const [filter,setFilter]=useState(''),[cursor,setCursor]=useState(''),[regCursor,setRegCursor]=useState('');
 const [mineOnly,setMineOnly]=useState(()=>new URLSearchParams(location.search).get('mine')==='1');
 const [editing,edit]=useState(false),[progress,setProgress]=useState<Registration>();
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[revision,refresh]=useState(0);
 const id=selected?.id;
 useEffect(()=>{
  const ctrl=new AbortController();setLoading(true);setError('');
  const read=(path:string)=>request(path,scope,'GET',undefined,ctrl.signal);
  void Promise.all([read(base+'/options'),read(base+'/summary'),read((mineOnly?'/me/volunteer-tasks':base+'/tasks')+'?limit=20'+(cursor?'&cursor='+cursor:'')+(filter?'&q='+encodeURIComponent(filter):'')),
   id?read(base+'/tasks/'+id):null,id?read(task+'/'+id+'/registrations?limit=20'+(regCursor?'&cursor='+regCursor:'')):null,
  ]).then(([o,s,l,d,r])=>{if(!ctrl.signal.aborted){setOptions(o as Options);setSummary(s as typeof summary);setList(l as Page<Item>);
   if(d)select(d as Item);setRegs(r?r as Page<Registration>:undefined);}})
   .catch(e=>{if(!ctrl.signal.aborted)setError(getApiErrorMessage(e));})
   .finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});
  return ()=>ctrl.abort();
 },[scope,id,cursor,filter,regCursor,revision,mineOnly]);
 async function mutate(path:string,method:'POST'|'PATCH',body:object){
  if(busy)return;
  setBusy(true);setError('');setNotice('');
  try{await request(path,scope,method,body);setNotice('Đã lưu thay đổi.');edit(false);refresh(v=>v+1);}
  catch(e){setError(getApiErrorMessage(e));}finally{setBusy(false);}
 }
 return <section className="ccw-panel ccw-stack" id="volunteer-management"><h2>Điều phối tình nguyện</h2>
 <label><input type="checkbox" checked={mineOnly} disabled={busy} onChange={e=>{setMineOnly(e.target.checked);setCursor('');select(undefined);setRegs(undefined);setRegCursor('');setList(undefined);edit(false);setProgress(undefined);}}/> Chỉ nhiệm vụ do tôi tạo</label>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{loading&&<p role="status">Đang tải phạm vi điều phối…</p>}
 {summary&&<dl>{Object.entries(labels).map(([k,v])=><div key={k}><dt>{v}</dt><dd>{summary[k as keyof typeof labels]}</dd></div>)}</dl>}
 {list&&<><form className="ccw-form" onSubmit={e=>{e.preventDefault();setCursor('');setFilter(String(new FormData(e.currentTarget).get('query')??'').trim());}}>
 <label>Tìm nhiệm vụ<input name="query" type="search" maxLength={100}/></label><button className="ccw-button ccw-outline">Tìm</button></form>
 {!list.items.length&&<p>Không có nhiệm vụ trong phạm vi.</p>}
 {list.items.map(r=><div key={r.id} className="ccw-queue-row"><span>{r.title} · {r.status} · {r.available} chỗ</span>
 <button disabled={busy} className="ccw-button ccw-outline" onClick={()=>{select(r);setRegs(undefined);setRegCursor('');edit(false);setProgress(undefined);}}>Quản lý</button></div>)}
 {cursor&&<button onClick={()=>setCursor('')} className="ccw-button ccw-outline">Trang đầu</button>}
 {list.nextCursor&&<button onClick={()=>setCursor(list.nextCursor??'')} className="ccw-button ccw-outline">Trang sau</button>}
 {options?.sources.length?<button disabled={busy} className="ccw-button ccw-primary" onClick={()=>{select(undefined);edit(true);setProgress(undefined);}}>Tạo nhiệm vụ</button>:<p>Chưa có yêu cầu hỗ trợ đã duyệt trong phạm vi để tạo nhiệm vụ.</p>}</>}
 {selected&&!loading&&regs&&<><h3>{selected.title}</h3><p>{selected.status} · {selected.available} vị trí còn trống</p>
 {['OPEN','CLOSED'].includes(selected.status)&&<>
 <button disabled={busy} className="ccw-button ccw-outline" onClick={()=>edit(true)}>Chỉnh sửa</button>
 {(selected.status==='OPEN'?['CLOSED','CANCELLED']:['OPEN','CANCELLED','COMPLETED']).map(status=><button
 key={status} disabled={busy} className="ccw-button ccw-outline" onClick={()=>{if(window.confirm('Áp dụng thay đổi trạng thái?'))void mutate(task+'/'+id+'/state','POST',{status});}}>
 {{CLOSED:'Đóng đăng ký',OPEN:'Mở đăng ký',CANCELLED:'Hủy nhiệm vụ',COMPLETED:'Hoàn thành'}[status]}</button>)}</>}
 <h3>Lượt đăng ký</h3>{!regs.items.length&&<p>Chưa có lượt đăng ký.</p>}
 {regs.items.map(r=><div key={r.id} className="ccw-queue-row"><span>#{r.id} · {r.status}</span><div>
 {r.status==='PENDING'&&['APPROVED','REJECTED'].map(status=><button key={status} disabled={busy||(status==='APPROVED'&&selected.available<1)} className="ccw-button ccw-outline"
 onClick={()=>void mutate('/volunteer/registrations/'+r.id+'/reviews','POST',{status})}>{status==='APPROVED'?'Duyệt':'Từ chối'}</button>)}
 {r.status==='APPROVED'&&selected.status==='CLOSED'&&Date.parse(selected.startsAt)<=Date.now()&&<button disabled={busy} className="ccw-button ccw-outline"
 onClick={()=>void mutate('/volunteer/registrations/'+r.id+'/reviews','POST',{status:'COMPLETED'})}>Ghi nhận hoàn thành</button>}
 <button className="ccw-button ccw-outline" onClick={()=>setProgress(r)}>Tiến độ</button></div></div>)}
 {regCursor&&<button className="ccw-button ccw-outline" onClick={()=>setRegCursor('')}>Lượt đăng ký đầu</button>}
 {regs.nextCursor&&<button className="ccw-button ccw-outline" onClick={()=>setRegCursor(regs.nextCursor??'')}>Lượt đăng ký tiếp</button>}</>}
 {editing&&options&&<form key={id??'new'} className="ccw-form" onSubmit={e=>{
 e.preventDefault();const form=new FormData(e.currentTarget);
 const starts=new Date(String(form.get('startsAt'))),ends=new Date(String(form.get('endsAt')));
 if(!Number.isFinite(starts.getTime())||!Number.isFinite(ends.getTime())||ends<=starts){setError('Thời gian kết thúc phải sau giờ bắt đầu.');return;}
 void mutate(id?task+'/'+id:task,id?'PATCH':'POST',{supportId:selected?.supportId??form.get('supportId'),activity:form.get('activity'),
  capacity:Number(form.get('capacity')),startsAt:starts.toISOString(),endsAt:ends.toISOString()});
 }}><h3>{id?'Chỉnh sửa nhiệm vụ':'Tạo nhiệm vụ trực tuyến'}</h3>
 {!id&&<label>Yêu cầu hỗ trợ đã duyệt<select required name="supportId">{options.sources.map(s=><option key={s.id} value={s.id}>#{s.id} · Địa bàn #{s.areaId}</option>)}</select></label>}
 <label>Mẫu nhiệm vụ<select name="activity" defaultValue={selected?.title}>{options.activities.map(a=><option key={a}>{a}</option>)}</select></label>
 <label>Số vị trí<input type="number" name="capacity" min="1" max="100" required defaultValue={selected?.capacity??1}/></label>
 <label>Bắt đầu<input type="datetime-local" name="startsAt" required defaultValue={selected?localDate(selected.startsAt):undefined}/></label>
 <label>Kết thúc<input type="datetime-local" name="endsAt" required defaultValue={selected?localDate(selected.endsAt):undefined}/></label>
 <button className="ccw-button ccw-primary" disabled={busy}>Lưu</button><button type="button" className="ccw-button ccw-outline" onClick={()=>edit(false)}>Đóng</button></form>}
 {progress&&<VolunteerProgress key={progress.id} scope={scope} id={progress.id} canUpdate={progress.status==='APPROVED'}/>}
 </section>;
}
