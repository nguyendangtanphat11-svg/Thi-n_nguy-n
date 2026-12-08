import { permissionLabel } from './rbac-labels';
import { useRef, useState } from 'react';
import { request, isId } from '../community/workspace-api';
import { useAdminRead } from './useAdminRead';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';

function catalogue(value:unknown) {
  if(!value || typeof value!=='object' || !('data' in value) || !Array.isArray(value.data)) throw createInvalidResponseError();
  return value.data.map((entry:unknown)=>{
    if(!entry || typeof entry!=='object' || !('name' in entry) || typeof entry.name!=='string' || !('code' in entry) || typeof entry.code!=='string')throw createInvalidResponseError();
    return {code:entry.code,name:entry.name};
  });
}

export function RolePermissions({scope,id,name,initial,onSaved}:{scope:string;id:string;name:string;initial:string[];onSaved:()=>void}) {
  const {data,error,retry}=useAdminRead(scope,'/admin/permissions',catalogue);
  const [selected,setSelected]=useState(initial);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [message,setMessage]=useState('');
  async function submit(){
    if(lock.current||!isId(id)||!selected.length||!window.confirm('Áp dụng thay đổi quyền cho vai trò '+name+'?'))return;
    lock.current=true;setBusy(true);setMessage('');
    try{
      const value=await request('/admin/roles/'+id+'/permissions',scope,'PATCH',{permissionCodes:selected});
      if(!value||typeof value!=='object'||!('data' in value)||!value.data||typeof value.data!=='object'||!('roleId' in value.data)||value.data.roleId!==id)throw createInvalidResponseError();
      onSaved();
    }catch(e){setMessage(getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}
  }
  const added=selected.filter(p=>!initial.includes(p)),removed=initial.filter(p=>!selected.includes(p));
  return <fieldset disabled={busy} className="ccw-stack"><legend>Quyền của {name}</legend>{error?<p role="alert">{error} <button onClick={retry}>Thử lại</button></p>:!data?<p role="status">Đang tải quyền…</p>:<>
    {data.map(p=><label key={p.code}><input type="checkbox" checked={selected.includes(p.code)} onChange={e=>setSelected(e.target.checked?[...selected,p.code]:selected.filter(code=>code!==p.code))}/> {permissionLabel(p.code,p.name)} ({p.code})</label>)}
    {added.length>0&&<p>Thêm: {added.map(p=>permissionLabel(p)).join(', ')}</p>}{removed.length>0&&<p>Thu hồi: {removed.map(p=>permissionLabel(p)).join(', ')}</p>}
    <button type="button" className="ccw-button ccw-primary" disabled={!selected.length||!(added.length+removed.length)} onClick={()=>void submit()}>Lưu thay đổi quyền</button></>}{message&&<p role="alert">{message}</p>}</fieldset>;
}
