import { createContext, useContext, useEffect, useState, type ReactNode, type FormEvent } from 'react';
import { request, isId } from './workspace-api';
import { subscribeProfileRevision, useProfileRevision } from './profile-sync';
import { getApiErrorMessage, createInvalidResponseError } from '../../services/api-error';

type Profile = { userId: string; displayName: string | null; fullName: string; avatarMediaId: string | null; profileVisibility: 'PUBLIC' | 'PRIVATE' };
function profile(value: unknown, userId: string): Profile {
  if (!value || typeof value !== 'object') throw createInvalidResponseError();
  const p = value as Record<string, unknown>;
  if (!isId(p.userId) || p.userId !== userId || !(p.displayName === null || typeof p.displayName === 'string') || typeof p.fullName !== 'string' || !(p.avatarMediaId === null || isId(p.avatarMediaId)) || (p.profileVisibility !== 'PUBLIC' && p.profileVisibility !== 'PRIVATE')) throw createInvalidResponseError();
  return {userId:p.userId, displayName:p.displayName, fullName:p.fullName, avatarMediaId:p.avatarMediaId, profileVisibility:p.profileVisibility};
}
const NameContext = createContext<string>('');
export const AccountNameProvider = ({name, children}:{name:string;children:ReactNode}) => <NameContext.Provider value={name}>{children}</NameContext.Provider>;
export const useAccountName = () => useContext(NameContext);
const profileFlights = new Map<string, Promise<Profile>>();
subscribeProfileRevision(() => profileFlights.clear());
export function fetchOwnAccountProfile(scope: string, userId: string, revision: number): Promise<Profile> {
  const key = `${scope}:${userId}:${revision}`;
  let pending = profileFlights.get(key);
  if (!pending) {
    const flight = request('/me/profile',scope).then(v => profile(v,userId));
    profileFlights.set(key,flight);
    void flight.catch(() => { if (profileFlights.get(key) === flight) profileFlights.delete(key); });
    pending = flight;
  }
  return pending;
}
export function useOwnAccountProfile(scope:string|null, userId:string|null, canRead:boolean) {
  const revision = useProfileRevision();
  const key = `${scope}:${userId}:${revision}`;
  const [result,setResult] = useState<{key:string;profile:Profile}|null>(null);
  const [failure,setFailure] = useState<{key:string;message:string}|null>(null);
  useEffect(()=>{
    if (!scope || !userId || !canRead) return;
    let active = true;
    const pending = fetchOwnAccountProfile(scope, userId, revision);
    void pending.then(v=>{if(active){setResult({key,profile:v});setFailure(null);}}).catch(e=>{if(active){setResult(null);setFailure({key,message:getApiErrorMessage(e)});}});
    return ()=>{active=false;};
  },[scope,userId,canRead,key]);
  return { profile: canRead && result?.key===key ? result.profile : null, error: failure?.key===key ? failure.message : '' };
}
export function AccountNameEditor({scope,current}:{scope:string;current:Profile}) {
  const [open,setOpen]=useState(false),[name,setName]=useState(current.displayName||current.fullName),[visibility,setVisibility]=useState(current.profileVisibility),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); if(busy||!name.trim())return;
    setBusy(true);setError('');
    try {
      profile(await request('/me/profile',scope,'PATCH',{displayName:name.trim(),...(visibility!==current.profileVisibility?{profileVisibility:visibility}:{})}),current.userId);
      // Fetch a fresh feed, profile and comment projection under the same session.
      window.dispatchEvent(new Event('community-profile-updated'));
      setOpen(false);
    } catch(e){setError(getApiErrorMessage(e));} finally{setBusy(false);}
  }
  return <><button type="button" className="ccw-button ccw-outline" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>Đổi tên hiển thị</button>{open&&<form className="ccw-form cc-account-name-form" onSubmit={save}><label>Tên hiển thị<input value={name} maxLength={100} required disabled={busy} onChange={e=>setName(e.target.value)}/></label><label>Quyền riêng tư hồ sơ<select value={visibility} disabled={busy} onChange={e=>setVisibility(e.target.value==='PUBLIC'?'PUBLIC':'PRIVATE')}><option value="PRIVATE">Riêng tư</option><option value="PUBLIC">Công khai</option></select></label><small className="ccw-muted">Chọn công khai nếu muốn người khác nhìn thấy tên và thông tin hồ sơ công khai trên cộng đồng. Khi chuyển sang công khai, avatar và ảnh bìa hợp lệ đang sử dụng cũng được hiển thị theo quyền. Tên đầy đủ và email không tự động công khai.</small>{error&&<p role="alert" className="ccw-error">{error}</p>}<button className="ccw-button ccw-primary" disabled={busy||!name.trim()} type="submit">{busy?'Đang lưu…':'Lưu tên'}</button></form>}</>;
}
