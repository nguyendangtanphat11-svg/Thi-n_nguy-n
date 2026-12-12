import { CompactProfileTabs } from '../../features/community/CompactAccountNavigation';
import {ProfileContactPhoneValue} from '../../features/community/ProfileContactPhone';

// QA-PROFILE-004-FIX.02

import ProfileContactPhone from '../../features/community/ProfileContactPhone';

import { FriendDirectory } from '../../features/friends/FriendDirectory';
import { FRIENDS_ENABLED } from '../../features/friends/friend-api';
import { ProfilePrivacyPanel } from '../../features/community/ProfilePrivacyPanel';
import { PROFILE_ABOUT_ENABLED, ProfileAbout, ProfileAboutIntro, useProfileAbout } from '../../features/community/ProfileAbout';
import { ProfileMediaGallery } from '../../features/community/ProfileMediaGallery';
import { ConnectionCounts } from '../../features/community/ProfileConnections';
import { prepareProfileImage } from '../../features/community/prepare-profile-image';
import { type ProfileCrop, DEFAULT_PROFILE_CROP } from '../../features/community/profile-crop';
import { ProfileLink } from '../../features/community/ProfileLink';
import { AccountAvatar } from '../../features/community/AccountAvatar';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CommunityOwnProfileDto } from '@community-connect/api-contracts';
import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { request, isId } from '../../features/community/workspace-api';
import { FeedBody } from './CommunityFeedWorkspace';
import { Modal, Button } from '../../components/ui';
import { Loading, EmptyState, ErrorState } from '../../components/feedback';
import { getApiErrorMessage, createInvalidResponseError, ApiError, isApiError } from '../../services/api-error';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
import { navigate } from '../../routes/use-location';
import './personal-profile.css';

function checkedProfile(value: unknown): CommunityOwnProfileDto {
  if (!value || typeof value !== 'object') throw createInvalidResponseError();
  const p = value as Record<string, unknown>;
  if (!isId(p.userId) || typeof p.fullName !== 'string' ||
      !(p.displayName === null || typeof p.displayName === 'string') ||
      !(p.bio === null || typeof p.bio === 'string') ||
      !(p.email === null || typeof p.email === 'string') ||
      !(p.phone === null || typeof p.phone === 'string') ||
      !['PUBLIC','PRIVATE'].includes(String(p.profileVisibility))) throw createInvalidResponseError();
  return value as CommunityOwnProfileDto;
}

function ProfileImage({ scope, slot, revision, name = '' }: { scope: string; slot: 'avatar'|'cover'; revision: number; name?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    setSrc('');
    void request('/me/profile/images/' + slot, scope, 'GET', undefined, abort.signal).then(value => {
      if (!value || typeof value !== 'object') return;
      const image = value as Record<string, unknown>;
      if (!abort.signal.aborted && ['image/png','image/jpeg'].includes(String(image.mimeType)) &&
          typeof image.imageBase64 === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(image.imageBase64)) {
        setSrc('data:' + image.mimeType + ';base64,' + image.imageBase64);
      }
    }).catch(() => {});
    return () => abort.abort();
  }, [scope,slot,revision]);
  const initials = name.trim().split(/\s+/u).filter(Boolean).slice(-2).map(part => [...part][0]).join('').toLocaleUpperCase('vi');
  return src ? <img src={src} alt={slot === 'avatar' ? 'Ảnh đại diện' : 'Ảnh bìa'} /> : <span aria-label="Chưa có ảnh">{slot === 'avatar' ? initials : ''}</span>;
}

function ProfileDetails({ profile, section = "all" }: { profile: CommunityOwnProfileDto; section?: "all"|"basic"|"contact" }) {
  const created = new Date(profile.createdAt);
  return <div className="ccp-details">
    {section!=="contact"&&<section><h3>Thông tin cơ bản</h3><dl className="ccp-facts">
      <div><dt>Họ và tên</dt><dd>{profile.fullName}</dd></div>
      <div><dt>Tên hiển thị</dt><dd>{profile.displayName || profile.fullName}</dd></div>
      <div><dt>Tham gia cộng đồng</dt><dd>{Number.isNaN(created.getTime()) ? 'Chưa có thông tin' : created.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}</dd></div>
    </dl></section>}
    {section!=="basic"&&<section><div className="ccp-section-title"><h3>Thông tin liên hệ</h3><span className="ccp-private-label">Chỉ mình tôi</span></div>
      <dl className="ccp-facts"><div><dt>Email</dt><dd>{profile.email || 'Chưa cập nhật'}</dd></div>
        <div><dt>Số điện thoại liên hệ</dt><dd><ProfileContactPhoneValue userId={profile.userId}/></dd></div></dl>
      <p className="ccp-hint">Thông tin liên hệ chỉ hiển thị với bạn.</p>
    </section>}
  </div>;
}

const tabs = [['posts','Bài viết'],['about','Giới thiệu'],['photos','Hình ảnh'],['videos','Video'],
  ['friends','Bạn bè'],['followers','Người theo dõi'],['following','Đang theo dõi'],['saved','Đã lưu'],['privacy','Quyền riêng tư'],['blocks','Đã chặn']] as const;
type Tab = typeof tabs[number][0];
type Member = { userId: string; displayName?: string | null };

function ImagePreview({ file, slot, crop }: { file: File; slot: 'avatar'|'cover'; crop: ProfileCrop }) {
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setPreview({file, url: next});
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return preview?.file === file ? <div className="ccp-crop-preview" data-cropped={crop.enabled} style={crop.enabled ? {aspectRatio:slot==='avatar'?'1 / 1':'3 / 1',maxWidth:slot==='avatar'?180:'100%'} : undefined}><img src={preview.url} alt="Xem trước ảnh đã chọn" style={crop.enabled ? {width:'100%',height:'100%',objectFit:'cover',objectPosition:`${crop.x}% ${crop.y}%`} : {maxWidth:'100%',maxHeight:180,objectFit:'contain'}} /></div> : null;
}

function Body({ scope, userId, canUpdate, canPost }: { scope: string; userId: string; canUpdate: boolean; canPost: boolean }) {
  const requestedEdit = useRef(new URLSearchParams(location.search).get('edit') === '1');
  const initial = new URLSearchParams(location.search).get('tab');
  const [tab,setTab] = useState<Tab>(tabs.some(([id]) => id === initial && (id!=='friends'||FRIENDS_ENABLED)) ? initial as Tab : 'posts');
  const [profile,setProfile] = useState<CommunityOwnProfileDto | null>(null);
  const [revision,setRevision] = useState(0);
  const about = useProfileAbout(scope,userId,true,revision);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState(() => history.state?.profileUpdated === true ? 'Đã cập nhật hồ sơ.' : '');
  const [members,setMembers] = useState<Member[]>([]);
  const [memberQuery,setMemberQuery] = useState('');
  const [cursor,setCursor] = useState<string|null>(null);
  const [loading,setLoading] = useState(false);
  const [edit,setEdit] = useState(false);
  const [busy,setBusy] = useState(false);
  const [name,setName] = useState('');
  const [bio,setBio] = useState('');
  const [visibility,setVisibility] = useState<'PUBLIC'|'PRIVATE'>('PRIVATE');
  const [files,setFiles] = useState<{avatar?: File;cover?: File}>({});
  const [crops,setCrops] = useState<Record<'avatar'|'cover',ProfileCrop>>({avatar:DEFAULT_PROFILE_CROP,cover:DEFAULT_PROFILE_CROP});
  const [saveStage,setSaveStage] = useState('');
  const saveLock = useRef(false);
  const [clear,setClear] = useState<{avatar?: boolean;cover?: boolean}>({});
  const [confirm,setConfirm] = useState<Member|null>(null);
  useEffect(() => {
    const abort = new AbortController();
    void request('/me/profile',scope,'GET',undefined,abort.signal).then(value => {
      if (!abort.signal.aborted) {
        const next = checkedProfile(value);
        setProfile(next);
        if (requestedEdit.current && canUpdate) {
          requestedEdit.current = false;
          setName(next.displayName ?? ''); setBio(next.bio ?? ''); setVisibility(next.profileVisibility);
          setFiles({}); setClear({}); setCrops({avatar:DEFAULT_PROFILE_CROP,cover:DEFAULT_PROFILE_CROP}); setSaveStage(''); setEdit(true);
        }
      }
    }).catch(e => { if (!abort.signal.aborted) setError(getApiErrorMessage(e)); });
    return () => abort.abort();
  },[scope,revision,canUpdate]);
  useEffect(() => {
    const refresh = () => setRevision(value => value + 1);
    window.addEventListener('community-profile-updated',refresh);
    window.addEventListener('community-profile-external-update',refresh);
    return () => { window.removeEventListener('community-profile-updated',refresh); window.removeEventListener('community-profile-external-update',refresh); };
  },[]);
  const listRequest = useRef<AbortController | null>(null);
  async function load(next: string|null = null) {
    listRequest.current?.abort();
    const controller = new AbortController();
    listRequest.current = controller;
    const { signal } = controller;
    setLoading(true); setError('');
    try {
      if (['followers','following','blocks'].includes(tab)) {
        const value = await request('/me/' + tab + '?limit=20' + (next ? '&cursor=' + next : ''),scope,'GET',undefined,signal);
        if (signal?.aborted) return;
        const page = value as {items: Member[];nextCursor:string|null};
        if (!Array.isArray(page?.items) || !page.items.every(m => isId(m.userId)) || !(page.nextCursor === null || isId(page.nextCursor))) throw createInvalidResponseError();
        setMembers(previous => next ? [...previous,...page.items] : page.items); setCursor(page.nextCursor);
      }
    } catch(e) { if (!signal?.aborted) setError(getApiErrorMessage(e)); }
    finally { if (!signal?.aborted) setLoading(false); }
  }
  useEffect(() => {
    setMembers([]); setCursor(null);
    void load();
    return () => listRequest.current?.abort();
  },[scope,tab,revision]);
  function select(next: Tab) {
    if (next !== tab) { listRequest.current?.abort(); setMembers([]); setCursor(null); setConfirm(null); }
    setMemberQuery(''); setTab(next); navigate('/profile?tab=' + next);
  }
  function openEditor() {
    if (!profile || !canUpdate) return;
    setName(profile.displayName ?? ''); setBio(profile.bio ?? ''); setVisibility(profile.profileVisibility);
    setFiles({}); setClear({}); setCrops({avatar:DEFAULT_PROFILE_CROP,cover:DEFAULT_PROFILE_CROP}); setSaveStage(''); setEdit(true); setError('');
  }
  function closeEditor() {
    if (busy || saveLock.current) return;
    setEdit(false);
    if (new URLSearchParams(location.search).get('edit') === '1') navigate('/profile',true);
  }
  async function save(event: FormEvent) {
    event.preventDefault(); if (busy || saveLock.current || !canUpdate) return;
    saveLock.current=true; setBusy(true); setError(''); setSaveStage('Đang chuẩn bị hồ sơ…');
    try {
      const patch: Record<string, unknown> = {displayName:name.trim() || null,bio:bio.trim() || null,profileVisibility:visibility};
      for (const slot of ['avatar','cover'] as const) {
        const file = files[slot];
        if (file) {
          setSaveStage(slot==='avatar'?'Đang chuẩn hóa ảnh đại diện…':'Đang chuẩn hóa ảnh bìa…');
          const normalized = await prepareProfileImage(file, slot, crops[slot]);
          setSaveStage(slot==='avatar'?'Đang tải ảnh đại diện…':'Đang tải ảnh bìa…');
          const data = new FormData(); data.append('file',normalized,normalized.name);
          let result: {mediaId?:unknown};
          try { result = await request('/media/upload/' + slot.toUpperCase(),scope,'POST',data) as {mediaId?:unknown}; }
          catch (error) { throw new ApiError({status: isApiError(error) ? error.status : null, code: isApiError(error) ? error.code : 'PROFILE_IMAGE_UPLOAD_FAILED', message: `Không thể tải ${slot === 'avatar' ? 'ảnh đại diện' : 'ảnh bìa'}: ${getApiErrorMessage(error)}`}); }
          if (!isId(result?.mediaId)) throw createInvalidResponseError();
          patch[slot + 'MediaId'] = result.mediaId;
        } else if (clear[slot]) patch[slot + 'MediaId'] = null;
      }
      setSaveStage('Đang lưu hồ sơ…');
      setProfile(checkedProfile(await request('/me/profile',scope,'PATCH',patch)));
      setEdit(false); setNotice('Đã cập nhật hồ sơ.');
      window.dispatchEvent(new Event('community-profile-updated'));
      if (new URLSearchParams(location.search).get('edit') === '1') navigate('/profile',true,{profileUpdated:true});
    } catch(e) { setError(getApiErrorMessage(e)); } finally { saveLock.current=false; setBusy(false); setSaveStage(''); }
  }
  async function unblock() {
    if (!confirm || busy) return;
    setBusy(true);
    try { await request('/users/' + confirm.userId + '/block',scope,'DELETE');setConfirm(null);await load();setNotice('Đã bỏ chặn tài khoản.'); }
    catch(e) { setError(getApiErrorMessage(e)); } finally { setBusy(false); }
  }
  if (!profile) return error ? <ErrorState description={error} onRetry={() => setRevision(revision+1)} /> : <Loading label="Đang tải hồ sơ…" />;
  return <div className="ccp-profile">
    <section className="ccp-header"><div className="ccp-cover">{profile.coverMediaId ? <ProfileImage key={profile.coverMediaId} scope={scope} slot="cover" revision={revision}/> : <span aria-label="Chưa có ảnh bìa"/>}</div>
      <div className="ccp-identity"><div className="ccp-avatar"><AccountAvatar userId={profile.userId} name={profile.displayName || profile.fullName} size="xxl"/></div>
        <div><h1>{profile.displayName || profile.fullName}</h1><p>{profile.bio}</p><ConnectionCounts scope={scope} refresh={revision}/></div>
        {canUpdate && <Button onClick={openEditor}>Chỉnh sửa trang cá nhân</Button>}</div>
      <nav aria-label="Nội dung hồ sơ" className="ccp-tabs"><CompactProfileTabs>{tabs.filter(([id])=>id!=='friends'||FRIENDS_ENABLED).map(([id,label]) =>
        <button key={id} onClick={() => select(id)} aria-current={tab === id ? 'page' : undefined}>{label}</button>)}</CompactProfileTabs></nav>
    </section>
    {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    <div className={`ccp-columns${PROFILE_ABOUT_ENABLED&&(tab==='about'||tab==='privacy')?' ccpa-full':''}`}><aside><section className="ccw-panel ccp-intro"><h2>Giới thiệu</h2><p className="ccp-bio">{profile.bio || 'Chia sẻ đôi nét về bạn và những hoạt động cộng đồng bạn quan tâm.'}</p>
      <p className="ccp-hint">{profile.profileVisibility === 'PUBLIC' ? 'Hồ sơ công khai' : 'Hồ sơ riêng tư'}</p>
      {PROFILE_ABOUT_ENABLED ? <ProfileAboutIntro state={about} onAbout={()=>select('about')}/> : tab !== 'about' && <ProfileDetails profile={profile}/>}
      {canUpdate && <Button variant="outline" onClick={openEditor}>Chỉnh sửa giới thiệu</Button>}</section></aside>
      <section className="ccp-timeline">
        {(tab==='posts'||tab==='saved')&&<FeedBody key={`${scope}:${tab}`} scope={scope} canPost={canPost} tab={tab==='posts'?'own':'saved'} embedded/>}
        {FRIENDS_ENABLED&&tab==='friends'&&<section className="ccw-panel"><h2>Bạn bè của bạn</h2><FriendDirectory key={scope} scope={scope} kind="friends"/><p><a href="/friends">Quản lý lời mời và gợi ý kết bạn</a></p></section>}
        {tab === 'about' && (PROFILE_ABOUT_ENABLED ? <ProfileAbout state={about} own editScope={canUpdate?scope:undefined} profilePrivate={profile.profileVisibility==='PRIVATE'} basic={<ProfileDetails profile={profile} section="basic"/>} contact={<ProfileDetails profile={profile} section="contact"/>}/> : <section className="ccw-panel"><h2>Giới thiệu về bạn</h2><ProfileDetails profile={profile}/></section>)}
        {tab === 'privacy' && (PROFILE_ABOUT_ENABLED ? <ProfilePrivacyPanel state={about} scope={scope} canUpdate={canUpdate} profilePrivate={profile.profileVisibility==='PRIVATE'} onEditProfile={openEditor} onAbout={()=>select('about')}/> : <section className="ccw-panel ccp-privacy"><h2>Quyền riêng tư</h2><p>Hồ sơ hiện đang {profile.profileVisibility === 'PRIVATE' ? 'riêng tư' : 'công khai'}.</p><p className="ccp-hint">Email và số điện thoại chỉ hiển thị với bạn, kể cả khi hồ sơ công khai.</p><div className="ccp-actions">{canUpdate && <Button onClick={openEditor}>Thay đổi quyền riêng tư</Button>}<a href="/settings/privacy">Quản lý phiên đăng nhập</a></div></section>)}
        {loading && ['followers','following','blocks'].includes(tab) && <Loading/>}
        {(tab === 'photos' || tab === 'videos') && <ProfileMediaGallery key={tab} scope={scope} kind={tab}/>}
        {['followers','following','blocks'].includes(tab) && <section className="ccw-panel ccp-connections">{tab!=='blocks'&&<label className="ccw-form">Tìm trong danh sách đã tải<input type="search" value={memberQuery} onChange={e=>setMemberQuery(e.target.value)} placeholder="Tên thành viên"/></label>}<ul>{members.filter(member=>tab==='blocks'||(member.displayName||'Thành viên cộng đồng').toLocaleLowerCase('vi').includes(memberQuery.trim().toLocaleLowerCase('vi'))).map(member => <li key={member.userId}><ProfileLink userId={tab==='blocks'?undefined:member.userId} label="Xem hồ sơ thành viên"><AccountAvatar userId={member.userId} name={member.displayName || 'Thành viên cộng đồng'}/></ProfileLink><ProfileLink userId={tab==='blocks'?undefined:member.userId}>{member.displayName || 'Thành viên #' + member.userId}</ProfileLink>
          {tab === 'blocks' && <Button variant="outline" onClick={() => setConfirm(member)}>Bỏ chặn</Button>}</li>)}</ul>{!loading && !error && !members.length && <EmptyState/>}{!loading&&tab!=='blocks'&&members.length>0&&!members.some(m=>(m.displayName||'Thành viên cộng đồng').toLocaleLowerCase('vi').includes(memberQuery.trim().toLocaleLowerCase('vi')))&&<EmptyState title="Không tìm thấy trong danh sách đã tải"/>}</section>}
        {cursor && !loading && <Button variant="outline" onClick={() => void load(cursor)}>Xem thêm</Button>}
      </section></div>
    <Modal open={edit && canUpdate} title="Chỉnh sửa trang cá nhân" onClose={closeEditor}>
      <form className="ccw-form ccp-edit-form" onSubmit={save}><label>Tên hiển thị<input maxLength={100} placeholder={profile.fullName} value={name} disabled={busy} onChange={e => setName(e.target.value)}/></label>
        <label>Tiểu sử<textarea maxLength={1000} value={bio} disabled={busy} onChange={e => setBio(e.target.value)}/></label>
        <fieldset className="ccp-contact-fields"><legend>Thông tin liên hệ · Chỉ mình tôi</legend><p className="ccp-hint" id="ccp-contact-help">Bạn có thể thêm hoặc cập nhật số điện thoại liên hệ.</p>
          <label>Email<input type="email" value={profile.email || ''} placeholder="Chưa cập nhật" readOnly aria-describedby="ccp-contact-help"/></label>
          <ProfileContactPhone key={scope} scope={scope}/></fieldset>
        {(['avatar','cover'] as const).map(slot => <div className="ccp-image-field" key={slot}><label>{slot === 'avatar' ? 'Ảnh đại diện (2 MiB)' : 'Ảnh bìa (5 MiB)'}<input type="file" accept="image/jpeg,image/png" disabled={busy} onChange={e => { const file=e.target.files?.[0]; setFiles({...files,[slot]:file}); setClear({...clear,[slot]:false}); setCrops({...crops,[slot]:DEFAULT_PROFILE_CROP}); }}/></label>
          {files[slot] && <><ImagePreview file={files[slot]} slot={slot} crop={crops[slot]}/><label className="ccp-check"><input type="checkbox" checked={crops[slot].enabled} disabled={busy} onChange={e=>setCrops({...crops,[slot]:{...crops[slot],enabled:e.target.checked}})}/>Cắt ảnh theo tỷ lệ {slot==='avatar'?'1:1':'3:1'}</label>{crops[slot].enabled&&<div className="ccp-crop-controls"><label>Vị trí ngang ({crops[slot].x}%)<input type="range" min={0} max={100} value={crops[slot].x} disabled={busy} onChange={e=>setCrops({...crops,[slot]:{...crops[slot],x:Number(e.target.value)}})}/></label><label>Vị trí dọc ({crops[slot].y}%)<input type="range" min={0} max={100} value={crops[slot].y} disabled={busy} onChange={e=>setCrops({...crops,[slot]:{...crops[slot],y:Number(e.target.value)}})}/></label><small className="ccp-hint">Chỉ phần ảnh trong khung xem trước sẽ được lưu.</small></div>}</>}
          <label className="ccp-check"><input type="checkbox" disabled={busy || !!files[slot] || !profile[slot === 'avatar' ? 'avatarMediaId' : 'coverMediaId']} checked={!!clear[slot]} onChange={e => setClear({...clear,[slot]:e.target.checked})}/>Gỡ {slot === 'avatar' ? 'ảnh đại diện' : 'ảnh bìa'} hiện tại</label></div>)}
        <label>Quyền riêng tư<select value={visibility} disabled={busy} onChange={e => setVisibility(e.target.value === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE')}><option value="PUBLIC">Công khai</option><option value="PRIVATE">Riêng tư</option></select></label>
        <p className="ccp-hint">{visibility === 'PUBLIC' ? 'Khi lưu hồ sơ công khai, ảnh đại diện và ảnh bìa hợp lệ đang sử dụng sẽ được hiển thị cho thành viên được phép xem hồ sơ. Ảnh bị ẩn hoặc từ chối không được tự động công khai.' : 'Hồ sơ riêng tư: thành viên khác không được xem ảnh đại diện hoặc ảnh bìa qua hồ sơ.'}</p>
        {error && <p role="alert">{error}</p>}{saveStage&&<p role="status"><Loading label={saveStage}/></p>}<div className="ccp-actions ccp-edit-actions"><Button type="button" variant="outline" disabled={busy} onClick={closeEditor}>Hủy</Button><Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</Button></div>
      </form></Modal>
    <Modal open={!!confirm} title="Bỏ chặn tài khoản?" onClose={() => { if (!busy) setConfirm(null); }}><p>Tài khoản này sẽ được áp dụng lại chính sách hiển thị hồ sơ thông thường.</p><Button disabled={busy} onClick={() => void unblock()}>Xác nhận bỏ chặn</Button></Modal>
  </div>;
}

export default function PersonalProfile({ match, auth }: { match: RouteMatch; auth: AuthState }) {
  return <WorkspaceFrame match={match} auth={auth}>{auth.status === 'authenticated' ?
    <Body key={auth.sessionId} scope={auth.sessionId} userId={auth.userId} canUpdate={auth.permissions.includes('profile.update')} canPost={!auth.roles.includes('ADMIN')}/> : <Loading/>}</WorkspaceFrame>;
}
