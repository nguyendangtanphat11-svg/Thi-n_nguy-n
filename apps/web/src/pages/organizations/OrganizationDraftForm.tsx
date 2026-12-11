import {groupMediaApi} from '../../features/groups/group-media-api';
import {request} from '../../features/community/workspace-api';
import {organizationOwnerBrandingUnavailable,useOrganizationOwnerBranding} from '../../features/organizations/organization-branding-capability';

// ORG-008.2-BRANDING

import {useEffect,useRef,useState,type FormEvent} from 'react';
import {createOrganizationDraft,editOrganizationDraft,listDraftAreas,draftPayload,organizationDraftDescription,type AreaOption} from '../../features/organizations/organization-draft.api';
import type {OrganizationProfile} from '../../features/organizations/organization-api.types';
import {getApiErrorMessage} from '../../services/api-error';
import './organization-draft.css';

function useDraftImage(file:File|null){

 const [url,setUrl]=useState('');

 useEffect(()=>{

  if(!file){
   setUrl('');
   return;
  }

  const next=URL.createObjectURL(file);

  setUrl(next);

  return ()=>URL.revokeObjectURL(next);

 },[file]);

 return url;

}

function parseDraftBranding(value:unknown,slot:'logo'|'cover'){

 if(!value||typeof value!=='object')return '';

 const data=value as Record<string,unknown>;

 const max=(slot==='logo'?2:5)*1024*1024;

 if(
  !['image/jpeg','image/png'].includes(
   String(data.mimeType)
  )||
  typeof data.imageBase64!=='string'||
  data.imageBase64.length>4*Math.ceil(max/3)||
  data.imageBase64.length%4!==0||
  !/^[A-Za-z0-9+/]+={0,2}$/.test(data.imageBase64)
 )return '';

 return 'data:'+data.mimeType+
  ';base64,'+data.imageBase64;

}

export default function OrganizationDraftForm({scope,initial,onSaved,onCancel}:{scope:string;initial?:OrganizationProfile;onSaved:(profile:OrganizationProfile)=>void;onCancel:()=>void}){
 const branding=useOrganizationOwnerBranding(scope);
 // ORG-008.1
 const [publicType,setPublicType]=useState('');
 const [publicScope,setPublicScope]=useState('');
 const [publicWebsite,setPublicWebsite]=useState('');

 const [name,setName]=useState(initial?.name??'');const [description,setDescription]=useState(initial?.description??'');const [areaId,setAreaId]=useState(initial?.areaId??'');
 const draftDescription=organizationDraftDescription(description,initial?undefined:{
  type:publicType,scope:publicScope,website:publicWebsite
 });
 const descriptionTooLong=draftDescription.length>draftDescription.maxLength;
 const [areas,setAreas]=useState<AreaOption[]|null>(null);const [areaError,setAreaError]=useState(false);const [revision,reload]=useState(0);
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [uncertain,setUncertain]=useState(false);const active=useRef<AbortController|null>(null);
 useEffect(()=>{const c=new AbortController();setAreas(null);setAreaError(false);void listDraftAreas(scope,c.signal).then(v=>{if(!c.signal.aborted)setAreas(v);},()=>{if(!c.signal.aborted)setAreaError(true);});return()=>c.abort();},[scope,revision]);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 
 const [logoFile,setLogoFile]=useState<File|null>(null);
 const [coverFile,setCoverFile]=useState<File|null>(null);

 const [storedLogo,setStoredLogo]=useState('');
 const [storedCover,setStoredCover]=useState('');

 const [savedDraft,setSavedDraft]=
  useState<OrganizationProfile|null>(null);

 const [mediaProgress,setMediaProgress]=useState('');

 const logoPreview=useDraftImage(logoFile);
 const coverPreview=useDraftImage(coverFile);

 useEffect(()=>{

  setStoredLogo('');
  setStoredCover('');

  if(!branding.read||!initial)return;

  const controller=new AbortController();

  const base='/me/organizations/'+initial.id+'/branding/';

  async function loadImage(slot:'logo'|'cover',setImage:(image:string)=>void){
   const image=await request(
    base+slot,
    scope,
    'GET',
    undefined,
    controller.signal
   );

   if(!controller.signal.aborted){
    setImage(parseDraftBranding(image,slot));
   }

  }

  void loadImage('logo',setStoredLogo).catch(()=>{});
  void loadImage('cover',setStoredCover).catch(()=>{});

  return ()=>controller.abort();

 },[scope,initial?.id,initial?.updatedAt,branding.read]);

 function selectBranding(
  slot:'logo'|'cover',
  file:File|null
 ){

  if(!branding.write||busy||uncertain)return;

  if(!file)return;

  const limit=(slot==='logo'?2:5)*1024*1024;

  if(!['image/jpeg','image/png'].includes(file.type)){

   setError('Chỉ hỗ trợ ảnh JPG hoặc PNG.');

   return;
  }

  if(file.size<=0||file.size>limit){

   setError(
    slot==='logo'
     ?'Ảnh đại diện không được vượt quá 2 MB.'
     :'Ảnh bìa không được vượt quá 5 MB.'
   );

   return;
  }

  setError('');

  if(slot==='logo'){
   setLogoFile(file);
  }else{
   setCoverFile(file);
  }

 }

async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(active.current||uncertain||descriptionTooLong||!areas?.some(a=>a.id===areaId))return;setError('');
  if(!initial&&(!publicType||!publicScope.trim())){
  setError('Vui lòng nhập loại hình và lĩnh vực hoạt động.');
  return;
 }

 let input;try{input=draftPayload({
 name,
 description:draftDescription.value,
 areaId
});}catch{setError('Kiểm tra lại tên, mô tả và khu vực.');return;}
  const c=new AbortController();active.current=c;setBusy(true);
  let persisted:OrganizationProfile|null=null;

  try{

   setMediaProgress('Đang lưu hồ sơ tổ chức...');

   let saved=initial

    ?await editOrganizationDraft(
      scope,
      initial.id,
      initial.updatedAt,
      input,
      c.signal
     )

    :await createOrganizationDraft(
      scope,
      input,
      c.signal
     );

   persisted=saved;

   const selections=branding.write?[
    {slot:'logo',kind:'avatar',file:logoFile},
    {slot:'cover',kind:'cover',file:coverFile}
   ] as const:[];

   for(const selection of selections){

    if(!selection.file)continue;

    if(c.signal.aborted)return;

    setMediaProgress(

     selection.slot==='logo'
      ?'Đang lưu ảnh đại diện...'
      :'Đang lưu ảnh bìa...'

    );

    const prepared=await groupMediaApi.prepare(

     scope,
     selection.kind,
     selection.file,
     undefined,
     c.signal

    );

    const mediaId=await groupMediaApi.upload(

     scope,
     selection.kind,
     prepared,
     c.signal

    );

    const result=await request(

     '/me/organizations/'+saved.id+
      '/branding/'+selection.slot,

     scope,
     'PATCH',
     {
      mediaId,
      expectedUpdatedAt:saved.updatedAt
     },
     c.signal

    ) as {
     mediaId?:unknown;
     updatedAt?:unknown;
    };

    if(
     !result||
     result.mediaId!==mediaId||
     typeof result.updatedAt!=='string'||
     !Number.isFinite(Date.parse(result.updatedAt))||
     Date.parse(result.updatedAt)<=
      Date.parse(saved.updatedAt)
    ){
     throw new Error('Invalid branding response');
    }

    // Use the new version for the next image.
    saved={
     ...saved,
     updatedAt:result.updatedAt
    };

    persisted=saved;

   }

   if(!c.signal.aborted){

    setMediaProgress('');

    onSaved(saved);

   }

  }

  catch(e){

   if(!c.signal.aborted){

    setMediaProgress('');

    if(persisted){

     setSavedDraft(persisted);

     setError(
      'Hồ sơ đã được lưu. Chưa xác nhận lưu đủ hình ảnh. '+
      'Hãy mở lại hồ sơ để kiểm tra và bổ sung ảnh còn thiếu.'
     );

    }else{

     setError(getApiErrorMessage(e));

    }

    // Do not create a duplicate organization.
    setUncertain(true);

   }

  }
  finally{if(active.current===c){active.current=null;if(!c.signal.aborted)setBusy(false);}}
 }
 return <section className="cco-panel cco-draft"><h2>{initial?'Chỉnh sửa hồ sơ nháp':'Tạo tổ chức mới'}</h2><p>Chỉ nhập thông tin hoạt động chung và địa bàn hành chính. Không nhập địa chỉ riêng, số điện thoại cá nhân hoặc dữ liệu người tham gia.</p>
 <details className="org-preview-v3" open>
  <summary>Xem trước hồ sơ tổ chức</summary>

  <div
 className="org-preview-banner"
 style={{
  height:180,
  padding:0,
  overflow:'hidden',
  position:'relative'
 }}
>

 {(coverPreview||storedCover)?

  <img
   src={coverPreview||storedCover}
   alt="Ảnh bìa tổ chức"
   style={{
    width:'100%',
    height:'100%',
    display:'block',
    objectFit:'cover'
   }}
  />

  :

  <span>COMMUNITY CONNECT</span>

 }

</div>

  <div className="org-preview-identity">
    <span
 className="org-preview-avatar"
 style={{
  width:76,
  height:76,
  flexShrink:0,
  overflow:'hidden',
  borderRadius:'50%',
  padding:0
 }}
>

 {(logoPreview||storedLogo)?

  <img
   src={logoPreview||storedLogo}
   alt="Ảnh đại diện tổ chức"
   style={{
    width:'100%',
    height:'100%',
    display:'block',
    objectFit:'cover'
   }}
  />

  :

  name.trim().slice(0,1).toUpperCase()||'T'

 }

</span>

    <div>
      <h3>{name.trim()||'Tên tổ chức'}</h3>
      <small>
        {areas?.find(item=>item.id===areaId)?.name
          ||'Chưa chọn địa bàn'}
      </small>
    </div>
  </div>

  <div className="org-preview-content">
    <h4>Giới thiệu tổ chức</h4>
    <p>{description.trim()||'Chưa có giới thiệu.'}</p>
    <small>Bản xem trước riêng tư</small>
  </div>
</details>

{!branding.write&&<p className="cco-note" role="status">
  {branding.loading?'Đang kiểm tra khả năng tải ảnh.':branding.read?'Hiện chỉ có thể xem hình ảnh đã lưu.':organizationOwnerBrandingUnavailable} Bạn vẫn có thể lưu hồ sơ.
</p>}

<div style={{
 display:'grid',
 gridTemplateColumns:
  'repeat(auto-fit,minmax(min(100%,240px),1fr))',
 gap:16,
 marginBlock:18
}}>

 <div style={{
  border:'1px solid #d8e4dc',
  borderRadius:12,
  padding:16
 }}>

  <strong>Ảnh đại diện tổ chức</strong>

  <p className="cco-note">
   JPG, PNG · Tối đa 2 MB · Nên dùng ảnh vuông.
  </p>

  <label className="ccw-button ccw-outline" aria-disabled={!branding.write||busy||uncertain}>

   {logoFile?'Đổi ảnh đại diện':'Chọn ảnh đại diện'}

   <input
    type="file"
    accept="image/jpeg,image/png"
    disabled={!branding.write||busy||uncertain}
    style={{display:'none'}}
    onChange={e=>{
     selectBranding(
      'logo',
      e.target.files?.[0]??null
     );
     e.target.value='';
    }}
   />

  </label>

  {logoFile&&<>

   <p style={{overflowWrap:'anywhere'}}>
    {logoFile.name}
   </p>

   <button
    type="button"
    className="ccw-button ccw-outline"
    disabled={busy||uncertain}
    onClick={()=>setLogoFile(null)}
   >
    Bỏ ảnh đã chọn
   </button>

  </>}

 </div>

 <div style={{
  border:'1px solid #d8e4dc',
  borderRadius:12,
  padding:16
 }}>

  <strong>Ảnh bìa tổ chức</strong>

  <p className="cco-note">
   JPG, PNG · Tối đa 5 MB · Nên dùng ảnh ngang.
  </p>

  <label className="ccw-button ccw-outline" aria-disabled={!branding.write||busy||uncertain}>

   {coverFile?'Đổi ảnh bìa':'Chọn ảnh bìa'}

   <input
    type="file"
    accept="image/jpeg,image/png"
    disabled={!branding.write||busy||uncertain}
    style={{display:'none'}}
    onChange={e=>{
     selectBranding(
      'cover',
      e.target.files?.[0]??null
     );
     e.target.value='';
    }}
   />

  </label>

  {coverFile&&<>

   <p style={{overflowWrap:'anywhere'}}>
    {coverFile.name}
   </p>

   <button
    type="button"
    className="ccw-button ccw-outline"
    disabled={busy||uncertain}
    onClick={()=>setCoverFile(null)}
   >
    Bỏ ảnh đã chọn
   </button>

  </>}

 </div>

</div>

{mediaProgress&&

 <p role="status" className="cco-note">
  {mediaProgress}
 </p>

}


<form onSubmit={submit}><fieldset disabled={busy||uncertain}>
{!initial&&<>

 <label>
  Loại hình tổ chức *

  <select
   required
   value={publicType}
   onChange={e=>setPublicType(e.target.value)}
  >

   <option value="">
    Chọn loại hình tổ chức
   </option>

   <option>Quỹ từ thiện</option>

   <option>Tổ chức xã hội</option>

   <option>Nhóm thiện nguyện</option>

   <option>Doanh nghiệp xã hội</option>

   <option>Tổ chức phi lợi nhuận</option>

   <option>Khác</option>

  </select>

 </label>

 <label>
  Lĩnh vực hoạt động *

  <input
   required
   maxLength={200}
   value={publicScope}
   onChange={e=>setPublicScope(e.target.value)}
   placeholder="Giáo dục, môi trường, hỗ trợ cộng đồng..."
  />

 </label>

 <label>
  Website chính thức của tổ chức

  <input
   type="url"
   maxLength={300}
   value={publicWebsite}
   onChange={e=>setPublicWebsite(e.target.value)}
   placeholder="https://..."
  />

 </label>

 <p className="cco-note">

  Chỉ nhập thông tin công khai của tổ chức.
  Không nhập giấy tờ tùy thân, số điện thoại
  cá nhân, địa chỉ riêng hoặc dữ liệu nhạy cảm.

 </p>

</>}
<label>Tên tổ chức *<input required maxLength={200} value={name} onChange={e=>setName(e.target.value)}/></label>
<label>Mô tả tổ chức
 <textarea maxLength={draftDescription.maxLength} rows={5} value={description} onChange={e=>setDescription(e.target.value)} aria-invalid={descriptionTooLong||undefined}/>
 <small>{draftDescription.length}/{draftDescription.maxLength}</small>
</label>
{descriptionTooLong&&<p role="alert">Rút ngắn mô tả còn tối đa {draftDescription.maxLength} ký tự.</p>}
<label>Tỉnh / thành phố *<select required value={areaId} onChange={e=>setAreaId(e.target.value)} disabled={!areas?.length}><option value="">Chọn khu vực</option>{areas?.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></fieldset>
 {areaError?<div role="alert">Không tải được danh mục địa bàn. <button type="button" disabled={busy} onClick={()=>reload(n=>n+1)}>Thử lại</button></div>:areas===null?<p role="status">Đang tải địa bàn…</p>:areas.length===0?<p role="alert">Danh mục địa bàn trống. Cần kiểm tra dữ liệu hành chính.</p>:null}
 {error&&<p role="alert">{error}</p>}{uncertain&&<p role="status">Hãy quay lại danh sách và kiểm tra hồ sơ trước khi thử lại. Không tự động gửi lại yêu cầu ghi.</p>}
 <p className="cco-note">Hồ sơ ở trạng thái chờ duyệt; chưa được công khai và chưa được xác minh.</p><div className="cco-draft-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={savedDraft?()=>onSaved(savedDraft):onCancel}>{savedDraft?'Mở hồ sơ đã lưu':uncertain?'Về hồ sơ / danh sách':'Hủy'}</button><button type="submit" className="ccw-button ccw-primary" disabled={busy||uncertain||descriptionTooLong||!name.trim()||!areas?.some(a=>a.id===areaId)}>{busy?'Đang lưu…':initial?'Lưu thay đổi':'Tạo tổ chức'}</button></div></form></section>;
}
