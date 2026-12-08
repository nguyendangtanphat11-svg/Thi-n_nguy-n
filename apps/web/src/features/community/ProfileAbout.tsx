// QA-PROFILE-003
import {getBirthdayVisibility,getPublicBirthday} from './profile-details-api';
import { CommunityUiIcon } from './CommunityUiIcon';
import { useEffect, useState, type ReactNode } from 'react';
import type { OwnProfileDetailsDto, PublicProfileDetailsDto, ProfileDetailsFieldDto } from '@community-connect/api-contracts';
import { getOwnProfileDetails, getPublicProfileDetails } from './profile-details-api';
import { ProfileDetailEditor, type EditableProfileField } from './ProfileDetailEditor';
import { getApiErrorMessage } from '../../services/api-error';
import { useProfileRevision } from './profile-sync';
import './profile-about.css';

export const PROFILE_ABOUT_ENABLED = import.meta.env.VITE_PROFILE_DETAILS_ENABLED === 'true';
type Details = OwnProfileDetailsDto | PublicProfileDetailsDto;
type Entry = { key: ProfileDetailsFieldDto; label: string; icon: string };
export const profileAboutGroups: { id: string; label: string; fields: Entry[] }[] = [
  { id:'work', label:'Công việc và học vấn', fields:[{key:'occupation',label:'Nghề nghiệp',icon:'work'},{key:'workplace',label:'Nơi làm việc',icon:'business'},{key:'job_title',label:'Chức vụ',icon:'badge'},{key:'university',label:'Trường đại học',icon:'school'},{key:'major',label:'Ngành học',icon:'menu_book'},{key:'high_school',label:'Trường THPT',icon:'school'}]},
  { id:'places', label:'Nơi sống', fields:[{key:'current_city',label:'Thành phố hiện tại',icon:'home'},{key:'hometown',label:'Quê quán',icon:'location_on'}]},
  { id:'basic', label:'Thông tin cơ bản', fields:[{key:'nickname',label:'Biệt danh',icon:'person'},{key:'gender',label:'Giới tính',icon:'person'},{key:'languages',label:'Ngôn ngữ',icon:'translate'}]},
  { id:'interests', label:'Sở thích', fields:[{key:'interests',label:'Sở thích',icon:'favorite'}]},
  { id:'community', label:'Hoạt động cộng đồng', fields:[{key:'community_interests',label:'Lĩnh vực quan tâm',icon:'volunteer_activism'}]},
  { id:'links', label:'Liên kết cá nhân', fields:[{key:'website_url',label:'Website',icon:'language'},{key:'github_url',label:'GitHub',icon:'link'},{key:'facebook_url',label:'Facebook',icon:'link'},{key:'linkedin_url',label:'LinkedIn',icon:'link'}]},
];
const groups = profileAboutGroups;
type Result = { key:string; data:Details|null; error:string };
export function useProfileAbout(scope:string,userId:string,own:boolean,refresh=0) {
  const revision=useProfileRevision();
  const [retry,setRetry]=useState(0);
  const key=JSON.stringify([scope,userId,own,refresh,revision,retry]);
  const [result,setResult]=useState<Result|null>(null);
  useEffect(()=>{
    if(!PROFILE_ABOUT_ENABLED)return;
    const a=new AbortController();
    const load=own?getOwnProfileDetails:getPublicProfileDetails;
    void load(scope,userId,a.signal).then(data=>{if(!a.signal.aborted)setResult({key,data,error:''});}).catch(e=>{if(!a.signal.aborted)setResult({key,data:null,error:getApiErrorMessage(e)});});
    return()=>a.abort();
  },[key,scope,userId,own]);
  const current=result?.key===key?result:null;
  return { data:current?.data??null, error:current?.error??'', loading:PROFILE_ABOUT_ENABLED&&!current, retry:()=>setRetry(v=>v+1), acceptSaved:(data:OwnProfileDetailsDto)=>{if(own&&data.userId===userId)setResult({key,data,error:''});} };
}
type AboutState=ReturnType<typeof useProfileAbout>;
function readField(data:Details|null,key:ProfileDetailsFieldDto){
  if(!data)return null;
  if('birthDate' in data){const f=data.fields[key];return f?.value==null?null:{value:f.value,visibility:f.visibility};}
  const value=data.fields[key];return value==null?null:{value,visibility:null};
}
function Glyph({name}:{name:string}){return <CommunityUiIcon name={name} className="ccpa-icon"/>;}
function Field({entry,data,summary=false}:{entry:Entry;data:Details|null;summary?:boolean}){
  const f=readField(data,entry.key);
  if(!f|| (summary&&f.visibility==='PRIVATE'))return null;
  return <div className="ccpa-field"><Glyph name={entry.icon}/><div className="ccpa-value"><span className="ccpa-label">{entry.label}</span>{Array.isArray(f.value)?<div className="ccpa-chips">{f.value.map((v,i)=><span key={`${i}:${v}`}>{v}</span>)}</div>:entry.key.endsWith('_url')?<a href={f.value} target="_blank" rel="noopener noreferrer">{f.value}</a>:<strong>{f.value}</strong>}</div>{f.visibility&&<span className="ccpa-visibility" title={f.visibility==='PUBLIC'?'Công khai':'Chỉ mình tôi'}><Glyph name={f.visibility==='PUBLIC'?'public':'lock'}/><span className="ccpa-sr">{f.visibility==='PUBLIC'?'Công khai':'Chỉ mình tôi'}</span></span>}</div>;
}
function Status({state}:{state:AboutState}){return state.loading?<p className="ccp-hint" role="status">Đang tải thông tin giới thiệu…</p>:state.error?<div className="ccpa-status"><p role="alert">Không thể tải thông tin giới thiệu.</p><button type="button" onClick={state.retry}>Thử lại</button></div>:null;}
const summaryKeys:ProfileDetailsFieldDto[]=['workplace','occupation','university','current_city','hometown','interests','community_interests','website_url'];
export function ProfileAboutIntro({state,onAbout}:{state:AboutState;onAbout:()=>void}){
  const entries=summaryKeys.flatMap(k=>groups.flatMap(g=>g.fields.filter(f=>f.key===k)));
  const visible=entries.filter(e=>{const f=readField(state.data,e.key);return f&&f.visibility!=='PRIVATE';});
  return <div className="ccpa-intro"><Status state={state}/>{visible.map(e=><Field key={e.key} entry={e} data={state.data} summary/>)}<button className="ccpa-more" type="button" onClick={onAbout}>Xem thông tin giới thiệu</button></div>;
}
export function ProfileAbout({state,basic,contact,own=false,profilePrivate=false,editScope}:{state:AboutState;basic:ReactNode;contact?:ReactNode;own?:boolean;profilePrivate?:boolean;editScope?:string}){
  const [selected,setSelected]=useState('overview');
  const [editing,setEditing]=useState<EditableProfileField|null>(null);
  const [notice,setNotice]=useState('');
  const editable=own&&editScope&&state.data&&'birthDate' in state.data&&!state.loading&&!state.error?state.data:null;
  function start(field:EditableProfileField){setNotice('');setEditing(field);}
  function saved(data:OwnProfileDetailsDto){state.acceptSaved(data);setEditing(null);setNotice('Đã lưu thông tin.');}
  function editor(field:EditableProfileField,label:string){return editable&&editScope&&editing===field?<ProfileDetailEditor key={field} field={field} label={label} data={editable} scope={editScope} profilePrivate={profilePrivate} onSaved={saved} onCancel={()=>setEditing(null)}/>:null;}
  const active=groups.find(g=>g.id===selected);
  const categories=[{id:'overview',label:'Tổng quan'},...groups.map(({id,label})=>({id,label})),...(own?[{id:'contact',label:'Thông tin liên hệ'}]:[])];
  const shown=selected==='overview'?groups:active?[active]:[];
  return <section className="ccw-panel ccpa-about"><h2>Giới thiệu</h2><div className="ccpa-layout"><nav className="ccpa-nav" aria-label="Danh mục giới thiệu">{categories.map(g=><button type="button" key={g.id} aria-current={selected===g.id?'true':undefined} disabled={editing!==null} onClick={()=>{setSelected(g.id);setNotice('');}}>{g.label}</button>)}</nav><div className="ccpa-content"><h3>{categories.find(g=>g.id===selected)?.label}</h3>{own&&profilePrivate&&<p className="ccpa-note"><Glyph name="lock"/> Hồ sơ riêng tư: người khác không xem được thông tin mở rộng.</p>}<Status state={state}/>{notice&&<p role="status" className="ccpa-edit-notice">{notice}</p>}{(selected==='overview'||selected==='basic')&&basic}{selected==='contact'&&contact}{!editable&&selected==='overview'&&!state.loading&&!state.error&&state.data&&!groups.some(g=>g.fields.some(e=>readField(state.data,e.key)))&&!('birthDate' in state.data&&state.data.birthDate)&&!getPublicBirthday(state.data)&&<p className="ccp-hint">Chưa có thông tin giới thiệu bổ sung.</p>}{shown.map(g=>{
    const entries=editable?g.fields:g.fields.filter(e=>readField(state.data,e.key));
    const birth=g.id==='basic'&&state.data
      ?('birthDate' in state.data
        ?state.data.birthDate
        :getPublicBirthday(state.data))
      :null;

    const birthdayPublic=
      getBirthdayVisibility(state.data)==='PUBLIC';
    if(!entries.length&&!birth&&!editable)return selected==='overview'?null:<p key={g.id} className="ccp-hint">{!state.loading&&!state.error?'Chưa có thông tin được hiển thị.':''}</p>;
    return <section className="ccpa-group" key={g.id}>{selected==='overview'&&<h4>{g.label}</h4>}{entries.map(e=>editing===e.key&&editable?<div key={e.key}>{editor(e.key,e.label)}</div>:<div className="ccpa-edit-row" key={e.key}>{readField(state.data,e.key)?<Field entry={e} data={state.data}/>:editable?<button type="button" className="ccpa-add" disabled={editing!==null} onClick={()=>start(e.key)}><Glyph name="add_circle_outline"/> Thêm {e.label.toLocaleLowerCase('vi')}</button>:null}{editable&&readField(state.data,e.key)&&<button type="button" className="ccpa-edit-pencil" disabled={editing!==null} onClick={()=>start(e.key)} aria-label={`Chỉnh sửa ${e.label}`} title={`Chỉnh sửa ${e.label}`}><Glyph name="edit"/></button>}</div>)}{g.id==='basic'&&(editing==='birth_date'&&editable?editor('birth_date','Ngày sinh'):birth?<div className="ccpa-edit-row"><div className="ccpa-field"><Glyph name="cake"/><div className="ccpa-value"><span className="ccpa-label">Ngày sinh</span><strong>{birth.split('-').reverse().join('/')}</strong></div>{own&&
  <span className="ccpa-visibility"
    title={birthdayPublic?'Công khai ngày và tháng':'Chỉ mình tôi'}>
    <Glyph name={birthdayPublic?'public':'lock'}/>
    <span className="ccpa-sr">
      {birthdayPublic?'Công khai ngày và tháng':'Chỉ mình tôi'}
    </span>
  </span>
}</div>{editable&&<button type="button" className="ccpa-edit-pencil" disabled={editing!==null} onClick={()=>start('birth_date')} aria-label="Chỉnh sửa ngày sinh"><Glyph name="edit"/></button>}</div>:editable?<button type="button" className="ccpa-add" disabled={editing!==null} onClick={()=>start('birth_date')}><Glyph name="add_circle_outline"/> Thêm ngày sinh</button>:null)}</section>;
  })}</div></div></section>;
}
