// QA-GROUP-002
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { groupAdminApi } from './group-admin-api';
import type { GroupInfoUpdate, GroupSettingsUpdate } from './group-admin.types';
import type { GroupCategory, GroupDetail, GroupPolicy, GroupVisibility } from './group.types';
import { isId } from '../community/workspace-api';
import { getApiErrorMessage } from '../../services/api-error';
import {GroupAdvancedSettings} from './GroupAdvancedSettings';
import {GroupFeedIcon} from './GroupFeedIcon';
import './group-settings.css';

type Props = {scope:string; group:GroupDetail; onChanged:()=>void; onArchived:()=>void};
const manager = (g:GroupDetail) => g.membership?.status==='ACTIVE' && g.adminCapabilities?.settings===true;
const clean = (v:string) => !v.includes('\0') && !/[\uD800-\uDFFF]/u.test(v);
const complete = (g:GroupDetail) => g.description!==undefined && g.areaId!==undefined && (g.postPolicy==='DIRECT'||g.postPolicy==='REVIEW_REQUIRED');
const snapshot = (g:GroupDetail) => JSON.stringify([g.id,g.name,g.description,g.categoryId,g.areaId,g.visibility,g.joinPolicy,g.postPolicy,g.membership?.role,g.membership?.status,g.canManage,g.adminCapabilities?.settings]);

export function GroupSettings(props:Props){
  if(!manager(props.group)) return <p className="ccw-panel" role="status">Bạn không có quyền cấu hình nhóm.</p>;
  return <SettingsLoader key={JSON.stringify([props.scope,props.group.id,props.group.membership?.role])} {...props}/>;
}
function SettingsLoader({scope,group,onChanged,onArchived}:Props){
  const [fresh,setFresh]=useState<GroupDetail|null>(null),[categories,setCategories]=useState<GroupCategory[]>([]);
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,reload]=useState(0),[notice,setNotice]=useState('');
  const gid=group.id;
  useEffect(()=>{
    const a=new AbortController();setLoading(true);setFresh(null);setCategories([]);setError('');
    void Promise.all([groupAdminApi.detail(scope,gid,a.signal),groupAdminApi.categories(scope,a.signal)]).then(([g,c])=>{
      if(a.signal.aborted)return;
      if(!manager(g)||!complete(g))throw new Error('Không đủ quyền hoặc dữ liệu cấu hình nhóm chưa đầy đủ.');
      setFresh(g);setCategories(c);
    }).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));}).finally(()=>{if(!a.signal.aborted)setLoading(false);});
    return()=>a.abort();
  },[scope,gid,revision]);
  // No browser cache. A parent refresh that changes policy invalidates the editor.
  const changed=fresh!==null&&snapshot(group)!==snapshot(fresh);
  return <section className="ccw-stack cc-group-settings" aria-label="Cấu hình nhóm">
    <div className="ccw-panel ccgs-heading"><div><h2>Cấu hình nhóm</h2><p className="ccw-muted">Quản lý thông tin và chính sách của nhóm.</p></div><button type="button" className="ccw-button ccw-outline" disabled={loading} onClick={()=>{setNotice('');reload(n=>n+1);}}>Tải lại</button></div>
    {notice&&<p role="status" className="ccw-success">{notice}</p>}
    {error&&<p role="alert" className="ccw-error">{error}</p>}
    {loading&&<p role="status" className="ccw-panel">Đang tải cấu hình…</p>}
    {fresh&&!loading&&fresh.advancedSettingsAvailable&&<GroupAdvancedSettings key={fresh.id} scope={scope} gid={gid} onChanged={onChanged}/>}
    {fresh&&!loading&&<Editor key={revision} scope={scope} group={fresh} categories={categories} parentChanged={changed} onChanged={onChanged} onArchived={onArchived} onReload={()=>reload(n=>n+1)} onNotice={setNotice}/>}
  </section>;
}

type EditorProps=Props & {categories:GroupCategory[];parentChanged:boolean;onReload:()=>void;onNotice:(s:string)=>void};
function Editor({scope,group,categories,parentChanged,onChanged,onArchived,onReload,onNotice}:EditorProps){
  const [name,setName]=useState(group.name),[description,setDescription]=useState(group.description??''),[categoryId,setCategory]=useState(group.categoryId),[area,setArea]=useState(group.areaId??'');
  const [visibility,setVisibility]=useState<GroupVisibility>(group.visibility),[joinPolicy,setJoin]=useState<GroupPolicy>(group.joinPolicy),[postPolicy,setPost]=useState<GroupPolicy>(group.postPolicy??'REVIEW_REQUIRED');
  const [busy,setBusy]=useState<'info'|'policy'|'archive'|null>(null),[error,setError]=useState(''),[stale,setStale]=useState(false),[archiveOpen,setArchiveOpen]=useState(false),[confirm,setConfirm]=useState(false);
  const [editing,setEditing]=useState<'info'|'policy'|null>(null);
  const lock=useRef(false),live=useRef(false);
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const blocked=busy!==null||stale||parentChanged;
  const valid=!!name.trim()&&name.trim().length<=200&&description.trim().length<=5000&&clean(name)&&clean(description)&&isId(categoryId)&&(categoryId===group.categoryId||categories.some(c=>c.id===categoryId))&&(!area.trim()||isId(area.trim()));
  const info:GroupInfoUpdate={};
  if(name.trim()!==group.name)info.name=name.trim();
  if((description.trim()||null)!==(group.description??null))info.description=description.trim()||null;
  if(categoryId!==group.categoryId)info.categoryId=categoryId;
  if((area.trim()||null)!==(group.areaId??null))info.areaId=area.trim()||null;
  const policy:GroupSettingsUpdate={};
  if(visibility!==group.visibility)policy.visibility=visibility;
  if(joinPolicy!==group.joinPolicy)policy.joinPolicy=joinPolicy;
  if(postPolicy!==group.postPolicy)policy.postPolicy=postPolicy;
  async function apply(kind:'info'|'policy'|'archive'){
    if(lock.current||blocked||!manager(group)||kind==='info'&&(!valid||!Object.keys(info).length)||kind==='policy'&&(!Object.keys(policy).length||visibility==='PRIVATE'&&joinPolicy!=='REVIEW_REQUIRED')||kind==='archive'&&(group.membership?.role!=='OWNER'||!confirm))return;
    lock.current=true;setBusy(kind);setError('');onNotice('');
    try{
      const current=await groupAdminApi.detail(scope,group.id);
      if(!live.current)return;
      if(!manager(current)||snapshot(current)!==snapshot(group))throw new Error('Thông tin hoặc quyền hạn đã thay đổi. Hãy tải lại cấu hình.');
      if(kind==='archive'){
        await groupAdminApi.removePermanently(scope,group.id);
        if(live.current){setStale(true);window.dispatchEvent(new Event('community-group-membership-updated'));onArchived();}
      }else{
        if(kind==='info')await groupAdminApi.updateInfo(scope,group.id,info);else await groupAdminApi.updateSettings(scope,group.id,policy);
        if(live.current){setStale(true);onNotice('Đã lưu thay đổi.');onChanged();onReload();}
      }
    }catch(e){if(live.current){setError(getApiErrorMessage(e)+' Hãy tải lại để xác nhận trạng thái trước khi thử lại.');setStale(true);}}
    finally{lock.current=false;if(live.current)setBusy(null);}
  }
  const submit=(kind:'info'|'policy')=>(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();void apply(kind);};
  return <>
    {(stale||parentChanged)&&<p role="status" className="ccw-panel">Cần tải lại cấu hình trước khi tiếp tục chỉnh sửa. <button type="button" className="ccw-button ccw-outline" disabled={busy!==null} onClick={onReload}>Tải lại</button></p>}
    {error&&<p role="alert" className="ccw-error">{error}</p>}
    <section className="ccw-panel ccgs-settings-list"><h2>Thông tin chung</h2>
      <div className="ccgs-setting-row"><div className="ccgs-row-head"><div><strong>Tên nhóm</strong><small>{group.name}</small></div><button type="button" className="ccgs-edit" aria-label="Chỉnh sửa thông tin" disabled={blocked||editing!==null} onClick={()=>setEditing('info')}><GroupFeedIcon name="edit"/></button></div></div>
      <div className="ccgs-setting-row"><strong>Mô tả</strong><small>{group.description||'Chưa có mô tả'}</small></div>
      <div className="ccgs-setting-row"><strong>Danh mục</strong><small>{categories.find(c=>c.id===group.categoryId)?.name??`#${group.categoryId}`}</small></div>
      <div className="ccgs-setting-row"><strong>Khu vực</strong><small>{group.areaId??'Chưa thiết lập'}</small></div>
      {editing==='info'&&
      <form className="ccw-form" onSubmit={submit('info')}><fieldset disabled={blocked}>
        <label>Tên nhóm<input required maxLength={200} value={name} onChange={e=>setName(e.target.value)}/></label>
        <label>Mô tả<textarea rows={4} maxLength={5000} value={description} onChange={e=>setDescription(e.target.value)}/><small>{description.length}/5000</small></label>
        <label>Danh mục<select value={categoryId} onChange={e=>setCategory(e.target.value)}>{!categories.some(c=>c.id===group.categoryId)&&<option value={group.categoryId}>Danh mục hiện tại #{group.categoryId} (không còn trong danh sách)</option>}{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Mã khu vực (không bắt buộc)<input inputMode="numeric" maxLength={20} value={area} onChange={e=>setArea(e.target.value)}/></label>
        {area.trim()&&!isId(area.trim())&&<p role="alert">Mã khu vực không hợp lệ.</p>}
      </fieldset><div className="ccgs-actions"><button type="submit" className="ccw-button ccw-primary" disabled={blocked||!valid||!Object.keys(info).length}>{busy==='info'?'Đang lưu…':'Lưu thông tin'}</button><button type="button" className="ccw-button ccw-outline" disabled={busy!==null} onClick={onReload}>Hủy</button></div></form>}
    </section>
    <section className="ccw-panel ccgs-settings-list"><h2>Quyền riêng tư và chính sách</h2>
      <div className="ccgs-setting-row"><div className="ccgs-row-head"><div><strong>Quyền riêng tư</strong><small>{group.visibility==='PUBLIC'?'Công khai':'Riêng tư'}</small></div><button type="button" className="ccgs-edit" aria-label="Chỉnh sửa chính sách" disabled={blocked||editing!==null} onClick={()=>setEditing('policy')}><GroupFeedIcon name="edit"/></button></div></div>
      <div className="ccgs-setting-row"><strong>Tham gia nhóm</strong><small>{group.joinPolicy==='DIRECT'?'Tham gia trực tiếp':'Yêu cầu xét duyệt'}</small></div>
      <div className="ccgs-setting-row"><strong>Phê duyệt bài viết</strong><small>{group.postPolicy==='DIRECT'?'Đăng trực tiếp':'Duyệt trước khi đăng'}</small></div>
      {editing==='policy'&&
      <form className="ccw-form" onSubmit={submit('policy')}><fieldset disabled={blocked}>
        <label>Quyền riêng tư<select value={visibility} onChange={e=>{const v=e.target.value==='PUBLIC'?'PUBLIC':'PRIVATE';setVisibility(v);if(v==='PRIVATE')setJoin('REVIEW_REQUIRED');}}><option value="PRIVATE">Riêng tư</option><option value="PUBLIC">Công khai</option></select></label>
        <p className="ccw-muted">Nhóm công khai có thể xuất hiện trong kết quả tìm kiếm. Việc xem nội dung vẫn do máy chủ kiểm tra.</p>
        <label>Chính sách tham gia<select value={joinPolicy} disabled={visibility==='PRIVATE'} onChange={e=>setJoin(e.target.value==='DIRECT'?'DIRECT':'REVIEW_REQUIRED')}><option value="REVIEW_REQUIRED">Yêu cầu xét duyệt</option><option value="DIRECT">Tham gia trực tiếp</option></select></label>
        {visibility==='PRIVATE'&&joinPolicy==='DIRECT'&&<button type="button" className="ccw-button ccw-outline" onClick={()=>setJoin('REVIEW_REQUIRED')}>Chuyển sang yêu cầu xét duyệt</button>}
        <label>Chính sách bài viết<select value={postPolicy} onChange={e=>setPost(e.target.value==='DIRECT'?'DIRECT':'REVIEW_REQUIRED')}><option value="REVIEW_REQUIRED">Duyệt trước khi đăng</option><option value="DIRECT">Đăng trực tiếp</option></select></label>
        <p className="ccw-muted">Thay đổi chính sách không tự động phê duyệt bài viết đang chờ duyệt.</p>
      </fieldset><div className="ccgs-actions"><button type="submit" className="ccw-button ccw-primary" disabled={blocked||!Object.keys(policy).length||visibility==='PRIVATE'&&joinPolicy!=='REVIEW_REQUIRED'}>{busy==='policy'?'Đang lưu…':'Lưu chính sách'}</button><button type="button" className="ccw-button ccw-outline" disabled={busy!==null} onClick={onReload}>Hủy</button></div></form>}
    </section>
    {group.membership?.role==='OWNER'&&<section className="ccw-panel ccw-stack ccgs-danger"><h2>Xóa nhóm</h2><p>Xóa vĩnh viễn nhóm và dữ liệu thuộc nhóm. Thành viên sẽ không thể truy cập lại. Thao tác này không thể hoàn tác.</p>
      {!archiveOpen?<div className="ccgs-actions"><button type="button" className="ccw-button ccw-danger" disabled={blocked} onClick={()=>setArchiveOpen(true)}>Xóa nhóm</button></div>:<div className="ccw-stack"><label className="ccgs-confirm"><input type="checkbox" checked={confirm} disabled={blocked} onChange={e=>setConfirm(e.target.checked)}/> Tôi xác nhận xóa vĩnh viễn nhóm {group.name}.</label><div className="ccgs-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy!==null} onClick={()=>{setArchiveOpen(false);setConfirm(false);}}>Hủy</button><button type="button" className="ccw-button ccw-danger" disabled={blocked||!confirm} onClick={()=>void apply('archive')}>{busy==='archive'?'Đang xóa nhóm…':'Xóa vĩnh viễn'}</button></div></div>}
    </section>}
  </>;
}
