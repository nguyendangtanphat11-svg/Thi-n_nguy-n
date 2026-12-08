// QA-PROFILE-003
import {getBirthdayVisibility} from './profile-details-api';
import { CommunityUiIcon } from './CommunityUiIcon';
import { useRef, useState } from 'react';
import type { OwnProfileDetailsDto, ProfileDetailsFieldDto, ProfileDetailsVisibilityDto } from '@community-connect/api-contracts';
import { profileAboutGroups, useProfileAbout } from './ProfileAbout';
import { updateOwnProfileDetails } from './profile-details-api';
import { createPrivacyPatch, hasProfileValue, publicPreview, type PrivacyDraft } from './profile-privacy-model';
import { getApiErrorMessage } from '../../services/api-error';
import './profile-privacy.css';

type Props={state:ReturnType<typeof useProfileAbout>;scope:string;canUpdate:boolean;profilePrivate:boolean;onEditProfile:()=>void;onAbout:()=>void};
function Glyph({name}:{name:string}){return <CommunityUiIcon name={name} className="ccpa-icon"/>;}
function PrivacyFields({data,scope,canUpdate,profilePrivate,onSaved,onAbout}:{data:OwnProfileDetailsDto;scope:string;canUpdate:boolean;profilePrivate:boolean;onSaved:(value:OwnProfileDetailsDto)=>void;onAbout:()=>void}){
  const [draft,setDraft]=useState<PrivacyDraft>({});
  const [preview,setPreview]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const lock=useRef(false);
  const [birthDraft,setBirthDraft]=
    useState<ProfileDetailsVisibilityDto|null>(null);

  const birthVisibility=getBirthdayVisibility(data);

  const birthChoice=birthDraft??birthVisibility;

  const patch={
    ...createPrivacyPatch(data,draft),
    ...(data.birthDate&&birthChoice!==birthVisibility
      ?{birth_date_visibility:birthChoice}
      :{})
  };
  const changed=Object.keys(patch).length;
  const entries=profileAboutGroups.flatMap(g=>g.fields);
  const populated=entries.filter(e=>hasProfileValue(data.fields[e.key]?.value));
  const visible=publicPreview(data,profilePrivate);
  const visibleBirthday=
    !profilePrivate &&
    birthVisibility==='PUBLIC' &&
    data.birthDate
      ?data.birthDate.slice(5).split('-').reverse().join('/')
      :null;

  const publicCount=
    Object.keys(visible).length+(visibleBirthday?1:0);
  function change(field:ProfileDetailsFieldDto,visibility:ProfileDetailsVisibilityDto){
    if(!canUpdate||lock.current||!hasProfileValue(data.fields[field]?.value))return;
    setDraft(old=>({...old,[field]:visibility}));setError('');setNotice('');
  }
  async function save(){
    if(lock.current||!canUpdate||!changed)return;
    lock.current=true;setBusy(true);setError('');setNotice('');
    try{const result=await updateOwnProfileDetails(scope,data.userId,patch);onSaved(result);setDraft({});setBirthDraft(null);setNotice('Đã lưu quyền riêng tư.');}
    catch(e){setError(getApiErrorMessage(e));}
    finally{lock.current=false;setBusy(false);}
  }
  return <>
    <div className="ccpp-stats"><div><Glyph name="public"/><strong>{publicCount}</strong><span>Mục mở rộng đang công khai</span></div><div><Glyph name="lock"/><strong>{populated.length+(data.birthDate?1:0)-publicCount}</strong><span>Mục mở rộng đang được bảo vệ</span></div></div>
    <div className="ccpp-switch" role="group" aria-label="Chế độ quản lý"><button type="button" aria-pressed={!preview} onClick={()=>setPreview(false)}>Quản lý hiển thị</button><button type="button" aria-pressed={preview} onClick={()=>setPreview(true)}>Xem với tư cách</button></div>
    {notice&&<p className="ccpp-notice" role="status">{notice}</p>}{error&&<p className="ccpp-error" role="alert">{error}</p>}
    {preview?<section className="ccpp-preview"><h3>Thông tin giới thiệu mà thành viên khác có thể xem</h3><p className="ccp-hint">Mô phỏng dữ liệu mở rộng đã lưu cho thành viên đã đăng nhập và đủ quyền. Không mô phỏng ảnh, bài viết, quan hệ chặn hoặc toàn bộ trang cá nhân.</p>{changed>0&&<p className="ccp-hint">Các thay đổi chưa lưu không xuất hiện trong bản xem trước.</p>}{profilePrivate?<div className="ccpp-empty"><Glyph name="lock"/><strong>Hồ sơ đang riêng tư</strong><p>Thông tin mở rộng không hiển thị với người khác.</p></div>:publicCount===0?<div className="ccpp-empty"><Glyph name="visibility_off"/><strong>Chưa có thông tin công khai</strong></div>:<>
      {visibleBirthday&&
        <div className="ccpp-preview-row">
          <Glyph name="cake"/>
          <div>
            <small>Ngày sinh</small>
            <strong>{visibleBirthday}</strong>
          </div>
        </div>
      }
      {profileAboutGroups.map(g=>{const fields=g.fields.filter(e=>visible[e.key]!==undefined);return fields.length?<section className="ccpp-group" key={g.id}><h4>{g.label}</h4>{fields.map(e=><div key={e.key} className="ccpp-preview-row"><Glyph name={e.icon}/><div><small>{e.label}</small><strong>{Array.isArray(visible[e.key])?(visible[e.key] as string[]).join(' · '):visible[e.key]}</strong></div></div>)}</section>:null;})}</>}</section>:<>
      <p className="ccp-hint">Thông tin mới mặc định chỉ mình bạn. Không công khai thông tin nhận dạng, địa chỉ cụ thể hoặc thông tin liên hệ cá nhân. Thay đổi chỉ có hiệu lực sau khi lưu. Hãy lưu hoặc hủy trước khi chuyển sang chỉnh sửa thông tin.</p>
      {profilePrivate&&<p className="ccpp-note"><Glyph name="lock"/> Hồ sơ riêng tư luôn ưu tiên hơn thiết lập công khai từng mục.</p>}
      {profileAboutGroups.map(g=><section className="ccpp-group" key={g.id}><h3>{g.label}</h3>{g.fields.map(e=>{const f=data.fields[e.key];const present=hasProfileValue(f?.value);const current=present?(draft[e.key]??f.visibility):'PRIVATE';return <div className="ccpp-row" key={e.key}><Glyph name={e.icon}/><div className="ccpp-row-label"><strong>{e.label}</strong><small>{present?(current==='PUBLIC'&&!profilePrivate?'Thành viên đủ quyền có thể xem':'Chỉ mình tôi'):'Chưa cập nhật'}</small></div><label className="ccpp-select"><Glyph name={current==='PUBLIC'?'public':'lock'}/><select aria-label={`Quyền riêng tư ${e.label}`} disabled={!canUpdate||busy||!present} value={current} onChange={ev=>change(e.key,ev.target.value==='PUBLIC'?'PUBLIC':'PRIVATE')}><option value="PRIVATE">Chỉ mình tôi</option><option value="PUBLIC">Công khai</option></select></label></div>;})}</section>)}
      <section className="ccpp-group">
        <h3>Ngày sinh</h3>

        <div className="ccpp-row">
          <Glyph name="cake"/>

          <div className="ccpp-row-label">
            <strong>Ngày và tháng sinh</strong>
            <small>Năm sinh được giữ riêng tư.</small>
          </div>

          <label className="ccpp-select">
            <Glyph name={birthChoice==='PUBLIC'?'public':'lock'}/>
            <select
              aria-label="Quyền hiển thị ngày sinh"
              disabled={!canUpdate||busy||!data.birthDate}
              value={birthChoice}
              onChange={e=>setBirthDraft(
                e.target.value==='PUBLIC'?'PUBLIC':'PRIVATE'
              )}
            >
              <option value="PRIVATE">Chỉ mình tôi</option>
              <option value="PUBLIC">Công khai</option>
            </select>
          </label>
        </div>
      </section>

      <section className="ccpp-group">
        <h3>Bảo mật tài khoản</h3>{['Năm sinh','Email đăng nhập','Số điện thoại tài khoản'].map(label=><div key={label} className="ccpp-row"><Glyph name="lock"/><div className="ccpp-row-label"><strong>{label}</strong></div><span className="ccpp-fixed">Chỉ mình tôi</span></div>)}</section>
      <div className="ccpp-footer"><button type="button" className="ccpp-secondary" disabled={busy||changed>0} onClick={onAbout}>Chỉnh sửa thông tin</button><span className="ccpp-spacer"/><button type="button" className="ccpp-secondary" disabled={!changed||busy} onClick={()=>{setDraft({});setBirthDraft(null);setError('');setNotice('');}}>Hủy thay đổi</button><button type="button" className="ccpp-primary" disabled={!canUpdate||!changed||busy} onClick={()=>void save()}>{busy?'Đang lưu…':changed?`Lưu ${changed} thay đổi`:'Lưu thay đổi'}</button></div>
    </>}
  </>;
}
export function ProfilePrivacyPanel({state,scope,canUpdate,profilePrivate,onEditProfile,onAbout}:Props){
  const data=state.data&&'birthDate' in state.data?state.data:null;
  return <section className="ccw-panel ccpp-panel"><header><h2>Quyền riêng tư</h2><p className="ccp-hint">Quản lý ai có thể xem thông tin trên trang cá nhân.</p></header><div className="ccpp-global"><Glyph name={profilePrivate?'lock':'public'}/><div><strong>Hồ sơ {profilePrivate?'riêng tư':'công khai'}</strong><p className="ccp-hint">Quyền hiển thị chung của hồ sơ.</p></div>{canUpdate&&<button type="button" className="ccpp-secondary" onClick={onEditProfile}>Thay đổi</button>}</div>{state.loading?<p role="status">Đang tải quyền riêng tư…</p>:state.error||!data?<div role="alert" className="ccpp-error">Không thể tải thông tin quyền riêng tư. <button type="button" className="ccpp-secondary" onClick={state.retry}>Thử lại</button></div>:<PrivacyFields key={`${scope}:${data.userId}`} data={data} scope={scope} canUpdate={canUpdate} profilePrivate={profilePrivate} onSaved={state.acceptSaved} onAbout={onAbout}/>}<a className="ccpp-settings" href="/settings/privacy">Quản lý phiên đăng nhập</a></section>;
}
