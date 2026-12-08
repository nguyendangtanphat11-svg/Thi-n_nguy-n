import { useEffect, useRef, useState, type FormEvent } from 'react';
import { groupAdminApi } from './group-admin-api';
import type { GroupRuleInput } from './group-admin.types';
import type { GroupRule } from './group-detail.types';
import type { GroupDetail } from './group.types';
import { getApiErrorMessage } from '../../services/api-error';
import {GroupFeedIcon} from './GroupFeedIcon';
import './group-rules-management.css';

type Props = { scope: string; group: GroupDetail; onChanged: () => void };
type Draft = { title: string; content: string; order: string };
type Selection = { kind: 'CREATE' } | { kind: 'EDIT' | 'DELETE'; original: GroupRule };
const manager = (g: GroupDetail) => g.membership?.status === 'ACTIVE' && g.adminCapabilities?.rules===true;
const clean = (v: string, max: number) => v.trim().length > 0 && v.trim().length <= max && !v.includes('\0') && !/[\uD800-\uDFFF]/u.test(v);
const ordered = (rows: GroupRule[]) => [...rows].sort((a,b) => a.sortOrder-b.sortOrder || (BigInt(a.id)<BigInt(b.id)?-1:BigInt(a.id)>BigInt(b.id)?1:0));
const same = (a: GroupRule, b: GroupRule) => a.id===b.id && a.title===b.title && a.content===b.content && a.sortOrder===b.sortOrder;
function input(d: Draft): GroupRuleInput | null {
  if (!clean(d.title,200) || !clean(d.content,5000) || !/^\d{1,5}$/.test(d.order)) return null;
  const sortOrder=Number(d.order);
  if (!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>10000) return null;
  return {title:d.title.trim(),content:d.content.trim(),sortOrder};
}
export function GroupRulesManagement(props: Props) {
  if (!manager(props.group)) return <section className="ccw-panel"><p role="status">Bạn không có quyền quản lý nội quy.</p></section>;
  return <RulesPanel key={JSON.stringify([props.scope,props.group.id,props.group.membership?.role])} {...props}/>;
}
function RulesPanel({scope,group,onChanged}: Props) {
  const gid=group.id;
  const [rows,setRows]=useState<GroupRule[]>([]);
  const [selection,setSelection]=useState<Selection|null>(null);
  const [draft,setDraft]=useState<Draft>({title:'',content:'',order:'0'});
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[denied,setDenied]=useState(false);
  const [error,setError]=useState(''),[actionError,setActionError]=useState(''),[notice,setNotice]=useState('');
  const live=useRef(false),lock=useRef(false),flight=useRef<AbortController|null>(null),edit=useRef(false),deferred=useRef(false);
  function close(){edit.current=false;setSelection(null);setActionError('');}
  async function load(force=false){
    if(!live.current)return;
    if(lock.current){deferred.current=true;return;}
    if(edit.current&&!force)return;
    flight.current?.abort();const a=new AbortController();flight.current=a;
    setLoading(true);setError('');setRows([]);close();
    try{
      const current=await groupAdminApi.detail(scope,gid,a.signal);
      if(!manager(current)){if(live.current&&!a.signal.aborted)setDenied(true);return;}
      const data=await groupAdminApi.rules(scope,gid,a.signal);
      if(live.current&&!a.signal.aborted&&flight.current===a){setRows(ordered(data));setDenied(false);}
    }catch(e){if(live.current&&!a.signal.aborted&&flight.current===a){setRows([]);setError(getApiErrorMessage(e));}}
    finally{if(flight.current===a){flight.current=null;if(live.current&&!a.signal.aborted)setLoading(false);}}
  }
  useEffect(()=>{
    live.current=true;void load(true);
    const refresh=()=>{if(document.visibilityState==='visible')void load(true);else if(!lock.current){flight.current?.abort();flight.current=null;setRows([]);close();}};
    const periodic=()=>{if(document.visibilityState==='visible')void load();};
    const timer=window.setInterval(periodic,60000);
    window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
    return()=>{live.current=false;flight.current?.abort();flight.current=null;window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[scope,gid]);
  function choose(value: Selection){
    if(lock.current||flight.current||denied||error)return;
    if(value.kind==='CREATE'&&rows.length>=100)return;
    edit.current=true;setSelection(value);setActionError('');setNotice('');
    setDraft(value.kind==='CREATE'?{title:'',content:'',order:String(Math.min(10000,(rows[rows.length-1]?.sortOrder??-10)+10))}:{title:value.original.title,content:value.original.content,order:String(value.original.sortOrder)});
  }
  async function submit(event: FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!selection||lock.current||flight.current||denied||!manager(group))return;
    const choice=selection;const body=input(draft);
    if(choice.kind!=='DELETE'&&!body)return;
    lock.current=true;setBusy(true);setActionError('');setNotice('');
    let sent=false,refresh=false;
    try{
      const current=await groupAdminApi.detail(scope,gid);
      if(!manager(current)){if(live.current){setDenied(true);setRows([]);close();}return;}
      const latest=await groupAdminApi.rules(scope,gid);
      if(!live.current)return;
      if(choice.kind==='CREATE'){
        if(latest.length>=100)throw new Error('Nhóm đã đạt giới hạn 100 nội quy.');
        sent=true;await groupAdminApi.createRule(scope,gid,body!);
      }else{
        const fresh=latest.find(r=>r.id===choice.original.id);
        if(!fresh||!same(fresh,choice.original)){setRows(ordered(latest));close();setError('Nội quy đã thay đổi. Hãy xem lại danh sách trước khi tiếp tục.');return;}
        if(choice.kind==='DELETE'){sent=true;await groupAdminApi.deleteRule(scope,gid,fresh.id);}
        else{
          const patch:Partial<GroupRuleInput>={};
          if(body!.title!==fresh.title)patch.title=body!.title;
          if(body!.content!==fresh.content)patch.content=body!.content;
          if(body!.sortOrder!==fresh.sortOrder)patch.sortOrder=body!.sortOrder;
          if(!Object.keys(patch).length){close();setNotice('Không có thay đổi cần lưu.');return;}
          sent=true;await groupAdminApi.updateRule(scope,gid,fresh.id,patch);
        }
      }
      refresh=true;
      if(live.current){close();setNotice(choice.kind==='CREATE'?'Đã thêm nội quy.':choice.kind==='EDIT'?'Đã lưu nội quy.':'Đã xóa nội quy.');}
    }catch(e){if(live.current){if(sent){close();setNotice('Chưa xác nhận được kết quả. Hãy kiểm tra lại danh sách trước khi thử lại.');refresh=true;}else setActionError(getApiErrorMessage(e));}}
    finally{
      lock.current=false;
      if(live.current){setBusy(false);if(refresh||deferred.current){deferred.current=false;void load(true);}if(refresh)onChanged();}
    }
  }
  function editor(){return <form className="ccw-form ccgr-editor" onSubmit={submit}>
    {selection?.kind==='DELETE'?<p role="alert">Xóa nội quy này khỏi nhóm? Thao tác không thể hoàn tác từ giao diện.</p>:<>
      <label>Tiêu đề<input required maxLength={200} value={draft.title} disabled={busy} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/></label>
      <label>Nội dung<textarea required maxLength={5000} rows={4} value={draft.content} disabled={busy} onChange={e=>setDraft(d=>({...d,content:e.target.value}))}/></label>
      <label>Thứ tự hiển thị<input type="number" min={0} max={10000} step={1} required value={draft.order} disabled={busy} onChange={e=>setDraft(d=>({...d,order:e.target.value}))}/></label>
      <small className="ccw-muted">Số nhỏ hiển thị trước; nếu trùng thứ tự, Backend sắp theo ID tăng dần.</small>
    </>}
    {actionError&&<p role="alert" className="ccw-error">{actionError}</p>}
    <div className="ccgr-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={close}>Hủy</button><button type="submit" className={'ccw-button '+(selection?.kind==='DELETE'?'ccw-danger':'ccw-primary')} disabled={busy||(selection?.kind!=='DELETE'&&!input(draft))}>{busy?'Đang xử lý…':selection?.kind==='DELETE'?'Xác nhận xóa':'Lưu nội quy'}</button></div>
  </form>;}
  if(denied)return <section className="ccw-panel"><p role="alert">Bạn không còn quyền quản lý nội quy.</p><button type="button" className="ccw-button ccw-outline" disabled={loading||busy} onClick={()=>void load(true)}>Kiểm tra lại</button></section>;
  return <section className="ccw-panel ccgr-panel" aria-label="Quản lý nội quy" aria-busy={loading||busy}>
    <div className="ccgr-heading"><h2>Quản lý nội quy</h2><div className="ccgr-actions"><button type="button" className="ccw-button ccw-outline" disabled={loading||busy||!!selection} onClick={()=>void load(true)}>Làm mới</button><button type="button" className="ccw-button ccw-primary" disabled={loading||busy||!!selection||!!error||rows.length>=100} onClick={()=>choose({kind:'CREATE'})}>Thêm nội quy</button></div></div>
    <p className="ccw-muted">{rows.length}/100 nội quy đã tải. Có thể thay đổi thứ tự bằng cách sửa giá trị số.</p>
    {notice&&<p role="status" className="ccw-muted">{notice}</p>}
    {error&&<p role="alert" className="ccw-error">{error}</p>}
    {loading&&<p role="status">Đang tải nội quy…</p>}
    {selection?.kind==='CREATE'&&editor()}
    {!loading&&!error&&!rows.length&&<p className="ccw-muted">Nhóm chưa có nội quy.</p>}
    {rows.map((r,i)=><article key={r.id} className="ccgr-row"><div className="ccgr-row-head"><span className="ccgr-index">{i+1}</span><div><h3>{r.title}</h3><small className="ccw-muted">Thứ tự: {r.sortOrder}</small></div></div><p className="ccgr-content">{r.content}</p>
      {selection&&selection.kind!=='CREATE'&&selection.original.id===r.id?editor():<details className="ccgr-menu"><summary aria-label="Tùy chọn nội quy"><GroupFeedIcon name="more"/></summary><div className="ccgr-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy||loading||!!selection||!!error} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');choose({kind:'EDIT',original:r});}}>Chỉnh sửa</button><button type="button" className="ccw-button ccw-danger" disabled={busy||loading||!!selection||!!error} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');choose({kind:'DELETE',original:r});}}>Xóa</button></div></details>}
    </article>)}
  </section>;
}
