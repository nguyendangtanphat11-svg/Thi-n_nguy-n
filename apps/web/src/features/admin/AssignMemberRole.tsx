import { roleLabel } from './rbac-labels';
import { useRef, useState, type FormEvent } from 'react';
import { request, isId } from '../community/workspace-api';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';

export function AssignMemberRole({scope, ownId, roles}:{scope:string;ownId:string;roles:{code:string;name:string}[]}) {
  const [notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false);
  const lock=useRef(false);
  async function assign(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const id=String(form.get('id')??'').trim(), role=String(form.get('role')??'');
    if(lock.current)return;
    if(!isId(id)||id===ownId){setNotice('Chọn ID của một thành viên khác.');return;}
    if(role==='ADMIN'||!roles.some(r=>r.code===role))return;
    if(!window.confirm('Cấp vai trò '+roleLabel(role)+' cho tài khoản #'+id+'?'))return;
    lock.current=true;setSaving(true);setNotice('');
    try {
      const result=await request('/admin/users/'+id+'/roles',scope,'POST',{roleCode:role});
      if(!result||typeof result!=='object'||!('created' in result)||typeof result.created!=='boolean'||
          !('data' in result)||!result.data||typeof result.data!=='object'||!('userId' in result.data)||
          !('roleCode' in result.data)||result.data.userId!==id||result.data.roleCode!==role)throw createInvalidResponseError();
      setNotice(result.created?'Đã cấp vai trò cho tài khoản #'+id+'.':'Tài khoản đã có vai trò này.');
    }catch(e){setNotice(getApiErrorMessage(e));}
    finally{lock.current=false;setSaving(false);}
  }
  if(!roles.length)return null;
  return <form className="ccw-form" onSubmit={assign}><h2>Cấp vai trò thành viên</h2>
    <label>ID tài khoản<input required name="id" inputMode="numeric" pattern="[1-9][0-9]{0,19}" disabled={saving}/></label>
    <label>Vai trò<select name="role" disabled={saving}>{roles.map(r=><option key={r.code} value={r.code}>{roleLabel(r.code,r.name)}</option>)}</select></label>
    <button className="ccw-button ccw-primary" disabled={saving}>Cấp vai trò</button>{notice&&<p role="status">{notice}</p>}</form>;
}
