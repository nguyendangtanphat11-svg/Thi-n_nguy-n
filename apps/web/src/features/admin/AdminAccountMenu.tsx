import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Icon, Modal, Button } from '../../components/ui';
import { AccountAvatar } from '../community/AccountAvatar';
import { LogoutButton } from '../auth/LogoutButton';
import { request, isId } from '../community/workspace-api';
import { prepareProfileImage } from '../community/prepare-profile-image';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import type { AuthState } from '../../routes/auth-state';
import './admin-account.css';

type Auth = Extract<AuthState, {status:'authenticated'}>;
type Profile = {userId:string;fullName:string;displayName:string|null;bio:string|null;email:string|null;phone:string|null;avatarMediaId:string|null};
function parse(v:unknown,id:string):Profile {
  if (!v || typeof v !== 'object') throw createInvalidResponseError();
  const p=v as Record<string,unknown>;
  if(p.userId!==id || typeof p.fullName!=='string' ||
    ![p.displayName,p.bio,p.email,p.phone].every(x=>x===null||typeof x==='string') ||
    !(p.avatarMediaId===null||isId(p.avatarMediaId))) throw createInvalidResponseError();
  return p as Profile;
}
function Editor({auth,onBusy}:{auth:Auth;onBusy:(v:boolean)=>void}) {
  const [profile,setProfile]=useState<Profile|null>(null);
  const [full,setFull]=useState('');
  const [display,setDisplay]=useState('');
  const [bio,setBio]=useState('');
  const [file,setFile]=useState<File|null>(null);
  const [clear,setClear]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [retry,setRetry]=useState(0);
  const lock=useRef(false);
  const canUpdate=auth.permissions.includes('profile.update');
  function apply(p:Profile){setProfile(p);setFull(p.fullName);setDisplay(p.displayName??'');setBio(p.bio??'');}
  useEffect(()=>{
    const a=new AbortController();setError('');
    void request('/me/profile',auth.sessionId,'GET',undefined,a.signal).then(v=>{
      if(!a.signal.aborted)apply(parse(v,auth.userId));
    }).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));});
    return ()=>a.abort();
  },[auth.sessionId,auth.userId,retry]);
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(lock.current||!profile||!canUpdate||!full.trim())return;
    lock.current=true;setBusy(true);onBusy(true);setError('');setNotice('');
    try {
      const patch:Record<string,unknown>={};
      if(full.trim()!==profile.fullName)patch.fullName=full.trim();
      if((display.trim()||null)!==profile.displayName)patch.displayName=display.trim()||null;
      if((bio.trim()||null)!==profile.bio)patch.bio=bio.trim()||null;
      if(file){
        const normalized=await prepareProfileImage(file,'avatar');
        const data=new FormData();data.append('file',normalized,normalized.name);
        const uploaded=await request('/media/upload/AVATAR',auth.sessionId,'POST',data) as {mediaId?:unknown}|null;
        if(!isId(uploaded?.mediaId))throw createInvalidResponseError();
        patch.avatarMediaId=uploaded.mediaId;
      }else if(clear&&profile.avatarMediaId)patch.avatarMediaId=null;
      if(!Object.keys(patch).length){setNotice('Không có thay đổi.');return;}
      apply(parse(await request('/me/profile',auth.sessionId,'PATCH',patch),auth.userId));
      setFile(null);setClear(false);setNotice('Đã lưu thông tin tài khoản.');
      window.dispatchEvent(new Event('community-profile-updated'));
    }catch(e){setError(getApiErrorMessage(e));}
    finally{lock.current=false;setBusy(false);onBusy(false);}
  }
  if(!profile)return <div>{error?<><p role="alert">{error}</p><Button onClick={()=>setRetry(v=>v+1)}>Thử lại</Button></>:<p role="status">Đang tải hồ sơ…</p>}</div>;
  return <form className="ccw-form cca-account-form" onSubmit={save}>
    <div className="cca-account-summary"><AccountAvatar own name={profile.displayName||profile.fullName} size="xl"/><div><strong>{profile.displayName||profile.fullName}</strong><small>Quản trị viên</small></div></div>
    <label>Họ và tên<input required maxLength={100} value={full} disabled={busy||!canUpdate} onChange={e=>setFull(e.target.value)}/></label>
    <label>Tên hiển thị<input maxLength={100} value={display} disabled={busy||!canUpdate} onChange={e=>setDisplay(e.target.value)}/></label>
    <label>Tiểu sử<textarea maxLength={1000} value={bio} disabled={busy||!canUpdate} onChange={e=>setBio(e.target.value)}/></label>
    <label>Email<input readOnly value={profile.email??''}/></label>
    <label>Số điện thoại<input readOnly value={profile.phone??''}/></label>
    <small>Email và số điện thoại cần quy trình xác minh riêng. Quyền riêng tư hiện tại được giữ nguyên.</small>
    {canUpdate&&<><label>Ảnh đại diện (JPEG/PNG, tối đa 2 MiB)<input key={notice} type="file" accept="image/jpeg,image/png" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]??null);setClear(false);}}/></label>
    <label className="cca-account-check"><input type="checkbox" checked={clear} disabled={busy||!!file||!profile.avatarMediaId} onChange={e=>setClear(e.target.checked)}/>Gỡ ảnh đại diện hiện tại</label>
    <Button type="submit" disabled={busy||!full.trim()} loading={busy}>Lưu thay đổi</Button></>}
    {error&&<p role="alert" className="ccw-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
  </form>;
}
export function AdminAccountMenu({auth,name}:{auth:Auth;name:string}){
  const [open,setOpen]=useState(false);
  const [edit,setEdit]=useState(false);
  const [busy,setBusy]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const id=useId();
  const canRead=auth.permissions.includes('profile.read');
  useEffect(()=>{
    if(!open)return;
    const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false);};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[open]);
  return <div className="cca-identity cca-account" ref={root}>
    <button ref={trigger} type="button" className="cca-account-trigger" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>setOpen(v=>!v)}>
      {canRead?<AccountAvatar own name={name} size="sm"/>:<span className="cca-mark"><Icon name="person"/></span>}
      <span className="cca-name"><strong>{name}</strong><small>Quản trị viên</small></span><span aria-hidden="true">▾</span>
    </button>
    {open&&<div className="cca-account-panel" id={id}>
      <strong>Tài khoản quản trị</strong>
      {canRead&&<button type="button" onClick={()=>{setOpen(false);setEdit(true);}}><Icon name="person"/>Thông tin tài khoản</button>}
      <a href="/forgot-password" onClick={()=>setOpen(false)}><Icon name="lock"/>Đặt lại mật khẩu qua email</a>
      {auth.permissions.includes('session.manage')&&<a href="/settings/privacy" onClick={()=>setOpen(false)}><Icon name="shield"/>Cài đặt và bảo mật</a>}
      <div className="cca-account-logout"><LogoutButton/></div>
    </div>}
    <Modal open={edit&&canRead} title="Thông tin tài khoản ADMIN" onClose={()=>{if(!busy)setEdit(false);}}>
      {edit&&canRead&&<Editor auth={auth} onBusy={setBusy}/>}
    </Modal>
  </div>;
}
