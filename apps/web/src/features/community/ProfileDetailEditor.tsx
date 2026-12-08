// QA-PROFILE-003
import {getBirthdayVisibility} from './profile-details-api';
import { useRef, useState, type FormEvent } from 'react';
import type { OwnProfileDetailsDto, ProfileDetailsFieldDto, ProfileDetailsPatchDto, ProfileDetailsVisibilityDto } from '@community-connect/api-contracts';
import { updateOwnProfileDetails } from './profile-details-api';
import { getApiErrorMessage } from '../../services/api-error';

export type EditableProfileField = ProfileDetailsFieldDto | 'birth_date';
const limits = { nickname:80, gender:40, occupation:120, workplace:150, job_title:120, university:150, major:120, high_school:150, current_city:120, hometown:120, website_url:500, github_url:500, facebook_url:500, linkedin_url:500 } as const;
function isList(key: EditableProfileField): key is 'languages'|'interests'|'community_interests' {
  return key === 'languages' || key === 'interests' || key === 'community_interests';
}
export function buildProfileFieldPatch(field: EditableProfileField, raw: string, visibility: ProfileDetailsVisibilityDto): ProfileDetailsPatchDto {
  const value = raw.trim();
  if (field === 'birth_date') {
    if (value) {
      const date = new Date(`${value}T00:00:00.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==value || value<'1000-01-01' || value>new Date().toISOString().slice(0,10)) throw new Error('Ngày sinh không hợp lệ.');
    }
    return { birth_date: value || null };
  }
  let cleaned: string | string[] | null = value || null;
  if (isList(field)) {
    const list = [...new Set(value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
    if(list.length>20 || list.some(x=>[...x].length>80 || /[\u0000-\u001f\u007f]/u.test(x))) throw new Error('Tối đa 20 mục, mỗi mục không quá 80 ký tự.');
    cleaned=list.length?list:null;
  } else if (value) {
    if ([...value].length>limits[field] || /[\u0000-\u001f\u007f]/u.test(value)) throw new Error(`Nội dung không hợp lệ hoặc vượt quá ${limits[field]} ký tự.`);
    if(field.endsWith('_url')) {
      let url: URL;
      try { url=new URL(value); } catch { throw new Error('Vui lòng nhập liên kết HTTPS hợp lệ.'); }
      if(url.protocol!=='https:' || !url.hostname || url.username || url.password || [...url.href].length>500) throw new Error('Vui lòng nhập liên kết HTTPS hợp lệ.');
      cleaned=url.href;
    }
  }
  return { [field]:cleaned, [`${field}_visibility`]:cleaned===null?'PRIVATE':visibility } as ProfileDetailsPatchDto;
}
export function ProfileDetailEditor({field,label,data,scope,profilePrivate,onSaved,onCancel}:{field:EditableProfileField;label:string;data:OwnProfileDetailsDto;scope:string;profilePrivate:boolean;onSaved:(data:OwnProfileDetailsDto)=>void;onCancel:()=>void}) {
  const previous=field==='birth_date'?data.birthDate:data.fields[field].value;
  const [raw,setRaw]=useState(Array.isArray(previous)?previous.join('\n'):previous??'');
  const [visibility,setVisibility]=useState<ProfileDetailsVisibilityDto>(field==='birth_date'?getBirthdayVisibility(data):data.fields[field].visibility);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [confirmDelete,setConfirmDelete]=useState(false);
  const lock=useRef(false);
  async function save(remove=false) {
    if(lock.current)return;

    if(
      field==='birth_date'&&
      !remove&&
      !validProfileBirthDate(raw)
    ){
      setError('Vui lòng chọn ngày sinh hợp lệ.');
      return;
    }
    setError('');
    let patch:ProfileDetailsPatchDto;
    try { patch={
      ...buildProfileFieldPatch(field,remove?'':raw,visibility),
      ...(field==='birth_date'
        ?{birth_date_visibility:remove?'PRIVATE':visibility}
        :{})
    }; }
    catch(e) {setError(e instanceof Error?e.message:'Thông tin không hợp lệ.');return;}
    lock.current=true;setBusy(true);
    try {const result=await updateOwnProfileDetails(scope,data.userId,patch);onSaved(result);}
    catch(e){setError(getApiErrorMessage(e));}
    finally{lock.current=false;setBusy(false);}
  }
  function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();void save();}
  const list=isList(field);
  return <form className="ccpa-edit" onSubmit={submit} aria-label={`Chỉnh sửa ${label}`}>
    {field==='birth_date'?
      <VietnameseBirthdayPicker
        value={raw}
        onChange={setRaw}
        disabled={busy}
      />
    :
      <label className="ccpa-edit-label">
        <span>{label}</span>
        {list?
          <textarea
            autoFocus
            rows={4}
            value={raw}
            onChange={e=>setRaw(e.target.value)}
            disabled={busy}
            placeholder="Mỗi mục trên một dòng"
          />
        :
          <input
            autoFocus
            type={field.endsWith('_url')?'url':'text'}
            value={raw}
            onChange={e=>setRaw(e.target.value)}
            disabled={busy}
            maxLength={limits[field as keyof typeof limits]}
          />
        }
      </label>
    }
    {list&&<small>Mỗi dòng một mục, tối đa 20 mục, 80 ký tự/mục.</small>}
    <label className="ccpa-edit-privacy">
      <span>Ai có thể xem?</span>
      <select
        value={visibility}
        disabled={busy}
        onChange={e=>setVisibility(
          e.target.value==='PUBLIC'?'PUBLIC':'PRIVATE'
        )}
      >
        <option value="PRIVATE">Chỉ mình tôi</option>
        <option value="PUBLIC">
          {field==='birth_date'
            ?'Công khai ngày và tháng'
            :'Công khai'}
        </option>
      </select>
    </label>

    {field==='birth_date'&&
      <p className="ccpa-edit-hint">
        Năm sinh không hiển thị với người khác.
      </p>
    }
    {visibility==='PUBLIC'&&<p className="ccpa-edit-hint">{profilePrivate?'Hồ sơ đang riêng tư. Mục này chỉ hiển thị cho người khác nếu hồ sơ được chuyển sang công khai.':'Thành viên đủ quyền có thể xem mục này. Không nhập địa chỉ cụ thể hoặc thông tin xác thực.'}</p>}
    {error&&<p role="alert" className="ccpa-edit-error">{error}</p>}
    {confirmDelete?<div className="ccpa-delete-confirm"><p>Xóa thông tin này khỏi hồ sơ?</p><button type="button" disabled={busy} onClick={()=>void save(true)}>Xác nhận xóa</button><button type="button" disabled={busy} onClick={()=>setConfirmDelete(false)}>Giữ lại</button></div>:<div className="ccpa-edit-actions">{previous!==null&&<button className="ccpa-edit-delete" type="button" disabled={busy} onClick={()=>setConfirmDelete(true)}>Xóa</button>}<span/><button type="button" disabled={busy} onClick={onCancel}>Hủy</button><button className="ccpa-edit-save" disabled={busy} type="submit">{busy?'Đang lưu…':'Lưu'}</button></div>}
  </form>;
}


// QA-PROFILE-002

function validProfileBirthDate(value:string){

  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)){
    return false;
  }

  if(value<'1000-01-01')return false;

  const date=new Date(value+'T00:00:00.000Z');

  return Number.isFinite(date.getTime())&&
    date.toISOString().slice(0,10)===value&&
    value<=new Date().toISOString().slice(0,10);

}

function VietnameseBirthdayPicker({
  value,
  onChange,
  disabled
}:{
  value:string;
  onChange:(value:string)=>void;
  disabled:boolean;
}){

  const [year='',month='',day='']=value.split('-');

  const currentYear=new Date().getFullYear();

  const maxDay=month
    ?new Date(
        Number(year)||2000,
        Number(month),
        0
      ).getDate()
    :31;

  const pad=(n:number)=>String(n).padStart(2,'0');

  function change(
    part:'day'|'month'|'year',
    next:string
  ){

    const y=part==='year'?next:year;
    const m=part==='month'?next:month;

    let d=part==='day'?next:day;

    if(y&&m&&d){

      const limit=new Date(
        Number(y),
        Number(m),
        0
      ).getDate();

      if(Number(d)>limit)d='';

    }

    onChange([y,m,d].join('-'));

  }

  const controlStyle={
    width:'100%',
    minWidth:0,
    minHeight:42,
    font:'inherit',
    border:'1px solid #b9ccc2',
    borderRadius:8,
    padding:'8px 10px',
    background:'#fff',
    color:'#19372f'
  };

  return <fieldset
    style={{
      border:0,
      padding:0,
      margin:0,
      minWidth:0
    }}>

    <legend style={{
      fontWeight:600,
      marginBottom:10
    }}>
      Ngày sinh
    </legend>

    <div style={{
      display:'grid',
      gridTemplateColumns:'repeat(3,minmax(0,1fr))',
      gap:8
    }}>

      <select
        aria-label="Ngày sinh"
        value={day}
        required
        disabled={disabled}
        style={controlStyle}
        onChange={e=>change('day',e.target.value)}
      >
        <option value="">Ngày</option>

        {Array.from({length:maxDay},(_,i)=>i+1)
          .map(n=>
            <option key={n} value={pad(n)}>
              {n}
            </option>
          )
        }

      </select>

      <select
        aria-label="Tháng sinh"
        value={month}
        required
        disabled={disabled}
        style={controlStyle}
        onChange={e=>change('month',e.target.value)}
      >
        <option value="">Tháng</option>

        {Array.from({length:12},(_,i)=>i+1)
          .map(n=>
            <option key={n} value={pad(n)}>
              Tháng {n}
            </option>
          )
        }

      </select>

      <select
        aria-label="Năm sinh"
        value={year}
        required
        disabled={disabled}
        style={controlStyle}
        onChange={e=>change('year',e.target.value)}
      >
        <option value="">Năm</option>

        {Array.from(
          {length:currentYear-999},
          (_,i)=>currentYear-i
        ).map(n=>
          <option key={n} value={String(n)}>
            {n}
          </option>
        )}

      </select>

    </div>

  </fieldset>;

}
