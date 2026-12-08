import {useEffect,useRef,useState} from 'react';
import {isId,request} from '../../features/community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import './admin-location-reviews.css';

const root='/admin/location-verifications';

type Proposal={
 id:string;
 name:string;
 areaId:string;
 categoryName:string;
 officialSource:string;
 createdAt:string;
};

type Organization={
 id:string;
 name:string;
 expiresAt:string;
};

type Page<T>={
 items:T[];
 nextCursor:string|null;
};

const object=(v:unknown):
 v is Record<string,unknown>=>
 !!v&&typeof v==='object'&&!Array.isArray(v);

const date=(v:unknown):v is string=>
 typeof v==='string'&&Number.isFinite(Date.parse(v));

function isProposal(v:unknown):v is Proposal{
 return object(v)&&
  isId(v.id)&&
  isId(v.areaId)&&
  typeof v.name==='string'&&
  typeof v.categoryName==='string'&&
  typeof v.officialSource==='string'&&
  date(v.createdAt)&&
  v.status==='APPROVED'&&
  v.verificationStatus==='AWAITING_VERIFICATION';
}

function isOrganization(v:unknown):v is Organization{
 return object(v)&&
  isId(v.id)&&
  typeof v.name==='string'&&
  date(v.expiresAt);
}

function parsePage<T>(
 value:unknown,
 valid:(v:unknown)=>v is T,
 limit:number
):Page<T>{

 if(
  !object(value)||
  !Array.isArray(value.items)||
  value.items.length>limit||
  !value.items.every(valid)||
  !(value.nextCursor===null||isId(value.nextCursor))
 ){
  throw createInvalidResponseError();
 }

 return {
  items:value.items,
  nextCursor:value.nextCursor
 };
}

function VerifyForm({
 scope,item,onSaved
}:{
 scope:string;
 item:Proposal;
 onSaved:(message:string)=>void;
}){

 const [organizations,setOrganizations]=
  useState<Page<Organization>|null>(null);

 const [cursor,setCursor]=useState<string|null>(null);
 const [revision,refresh]=useState(0);

 const [organizationId,setOrganizationId]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const mutation=useRef<AbortController|null>(null);

 useEffect(()=>()=>{
  mutation.current?.abort();
 },[scope,item.id]);

 useEffect(()=>{

  const c=new AbortController();

  setLoading(true);
  setOrganizations(null);
  setOrganizationId('');
  setError('');

  const query=cursor
   ?'?cursor='+encodeURIComponent(cursor)
   :'';

  void request(
   root+'/'+item.id+'/organizations'+query,
   scope,'GET',undefined,c.signal
  ).then(value=>{

   const page=parsePage(value,isOrganization,50);

   if(!c.signal.aborted){
    setOrganizations(page);
   }

  }).catch(()=>{

   if(!c.signal.aborted){
    setError('Không thể tải tổ chức đủ điều kiện.');
   }

  }).finally(()=>{

   if(!c.signal.aborted)setLoading(false);

  });

  return ()=>c.abort();

 },[scope,item.id,cursor,revision]);

 const selected=organizations?.items.find(
  row=>row.id===organizationId
 );

 return (
  <form onSubmit={async event=>{

   event.preventDefault();

   if(mutation.current||!selected)return;

   const data=new FormData(event.currentTarget);

   const text=(key:string)=>
    String(data.get(key)??'').trim();

   const latitude=Number(text('latitude'));
   const longitude=Number(text('longitude'));

   if(
    !text('latitude')||
    !text('longitude')||
    !Number.isFinite(latitude)||
    !Number.isFinite(longitude)||
    latitude< -90||latitude>90||
    longitude< -180||longitude>180
   ){
    setError('Tọa độ không hợp lệ.');
    return;
   }

   const payload={

    organizationId:selected.id,

    expectedCreatedAt:item.createdAt,

    publicAddress:text('address'),

    latitude,
    longitude,

    reason:text('reason'),

    officialSourceReviewed:
     data.get('source')==='on',

    organizationAssociationReviewed:
     data.get('organization')==='on',

    publicInstitutionConfirmed:
     data.get('institution')==='on',

    noResidentialOrSensitiveLocation:
     data.get('privacy')==='on'

   };

   if(
    !payload.officialSourceReviewed||
    !payload.organizationAssociationReviewed||
    !payload.publicInstitutionConfirmed||
    !payload.noResidentialOrSensitiveLocation||
    payload.publicAddress.length<5||
    payload.reason.length<10
   ){
    setError('Vui lòng hoàn tất các điều kiện xác minh.');
    return;
   }

   if(!window.confirm(
    'Lưu xác minh cơ sở này? Địa điểm chưa được công bố.'
   ))return;

   const c=new AbortController();

   mutation.current=c;
   setBusy(true);
   setError('');

   try{

    const value=await request(
     root+'/'+item.id+'/verify',
     scope,'POST',payload,c.signal
    );

    if(
     !object(value)||
     !isId(value.id)||
     !isId(value.verificationId)||
     value.suggestionId!==item.id||
     value.locationStatus!=='PENDING'||
     value.verificationStatus!=='VERIFIED'||
     value.publicationStatus!=='NOT_PUBLISHED'||
     !date(value.expiresAt)
    ){
     throw createInvalidResponseError();
    }

    if(!c.signal.aborted){

     onSaved(
      'Đã lưu xác minh. Hiệu lực đến '+
      new Date(value.expiresAt)
       .toLocaleString('vi-VN')+
      '. Địa điểm chưa được công bố.'
     );

    }

   }catch{

    if(!c.signal.aborted){

     setError(
      'Chưa xác nhận được kết quả. Hãy tải lại hàng đợi trước khi thử lại.'
     );

    }

   }finally{

    if(mutation.current===c){
     mutation.current=null;
    }

    if(!c.signal.aborted)setBusy(false);

   }

  }}>

   <fieldset disabled={busy||loading}>

    <div className="ccal-source">

     <strong>Nguồn cần đối chiếu</strong>
     <p>{item.officialSource}</p>

     <small>
      Không tự động mở hoặc truy cập đường dẫn này.
     </small>

    </div>

    <label>

     Tổ chức quản lý

     <select
      value={organizationId}
      required
      onChange={event=>
       setOrganizationId(event.target.value)
      }
     >

      <option value="">
       Chọn tổ chức đã xác minh
      </option>

      {organizations?.items.map(row=>(
       <option key={row.id} value={row.id}>
        {row.name}
       </option>
      ))}

     </select>

    </label>

    {loading&&<p role="status">Đang tải tổ chức...</p>}

    {organizations&&organizations.items.length===0&&(
     <p>
      Chưa có tổ chức đủ điều kiện ở trang này.
     </p>
    )}

    <div className="ccal-pagination">

     {cursor&&(
      <button
       type="button"
       className="ccal-button"
       onClick={()=>setCursor(null)}
      >
       Trang đầu
      </button>
     )}

     {organizations?.nextCursor&&(
      <button
       type="button"
       className="ccal-button"
       onClick={()=>setCursor(organizations.nextCursor)}
      >
       Xem thêm tổ chức
      </button>
     )}

     <button
      type="button"
      className="ccal-button"
      onClick={()=>refresh(v=>v+1)}
     >
      Làm mới tổ chức
     </button>

    </div>

    {selected&&(
     <small>
      Xác minh tổ chức có hiệu lực đến {
       new Date(selected.expiresAt)
        .toLocaleDateString('vi-VN')
      }
     </small>
    )}

    <label>

     Địa chỉ cơ sở công cộng

     <textarea
      name="address"
      required
      minLength={5}
      maxLength={500}
      rows={2}
     />

    </label>

    <label>

     Vĩ độ của cơ sở

     <input
      name="latitude"
      type="number"
      step="any"
      min={-90}
      max={90}
      required
     />

    </label>

    <label>

     Kinh độ của cơ sở

     <input
      name="longitude"
      type="number"
      step="any"
      min={-180}
      max={180}
      required
     />

    </label>

    <small>
     Chỉ sử dụng tọa độ cơ sở công cộng đã đối chiếu.
     Không dùng vị trí GPS của thành viên.
    </small>

    {[
     ['source','Đã đối chiếu nguồn chính thức'],
     ['organization','Đã xác nhận tổ chức quản lý'],
     ['institution','Đây là cơ sở công cộng'],
     ['privacy','Không phải địa điểm riêng tư hoặc nhạy cảm']
    ].map(([key,label])=>(
     <label className="ccal-check" key={key}>
      <input type="checkbox" name={key} required/>
      <span>{label}</span>
     </label>
    ))}

    <label>

     Ghi chú xác minh

     <textarea
      name="reason"
      required
      minLength={10}
      maxLength={500}
      rows={3}
      placeholder="Ghi nhận bằng chứng đã kiểm tra"
     />

    </label>

    <button
     type="submit"
     className="ccal-button ccal-primary"
     disabled={busy||loading||!selected}
    >

     {busy?'Đang lưu...':'Lưu kết quả xác minh'}

    </button>

   </fieldset>

   {error&&(
    <p role="alert" className="ccal-error">{error}</p>
   )}

  </form>
 );
}

export default function AdminLocationVerification({
 scope
}:{
 scope:string;
}){

 const [opened,setOpened]=useState(false);
 const [cursor,setCursor]=useState<string|null>(null);
 const [revision,refresh]=useState(0);

 const [page,setPage]=useState<Page<Proposal>|null>(null);

 const [selected,setSelected]=useState<string|null>(null);

 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');

 useEffect(()=>{

  if(!opened)return;

  const c=new AbortController();

  setLoading(true);
  setPage(null);
  setSelected(null);
  setError('');

  const query=cursor
   ?'?cursor='+encodeURIComponent(cursor)
   :'';

  void request(
   root+'/queue'+query,
   scope,'GET',undefined,c.signal
  ).then(value=>{

   const result=parsePage(value,isProposal,20);

   if(!c.signal.aborted)setPage(result);

  }).catch(()=>{

   if(!c.signal.aborted){
    setError(
     'Không thể tải hàng đợi xác minh. Kiểm tra quyền và địa bàn ADMIN.'
    );
   }

  }).finally(()=>{

   if(!c.signal.aborted)setLoading(false);

  });

  return ()=>c.abort();

 },[scope,opened,cursor,revision]);

 return (
  <section className="ccal-panel">

   <header className="ccal-header">

    <div>
     <h2>Xác minh địa điểm</h2>
     <p>Hồ sơ đã duyệt, chờ xác minh cơ sở công cộng.</p>
    </div>

    <button
     type="button"
     className="ccal-button"
     aria-expanded={opened}
     onClick={()=>setOpened(v=>!v)}
    >
     {opened?'Thu gọn':'Mở hàng đợi xác minh'}
    </button>

   </header>

   {opened&&(

    <>

     <div className="ccal-toolbar">

      <span>
       {page?page.items.length+' hồ sơ đã tải':'Hàng đợi xác minh'}
      </span>

      <button
       type="button"
       className="ccal-button"
       disabled={loading}
       onClick={()=>refresh(v=>v+1)}
      >
       Làm mới
      </button>

     </div>

     {loading&&<p role="status">Đang tải...</p>}

     {error&&(
      <p role="alert" className="ccal-error">{error}</p>
     )}

     {notice&&(
      <p role="status" className="ccal-success">{notice}</p>
     )}

     {page&&page.items.length===0&&(
      <p>Không có hồ sơ chờ xác minh ở trang này.</p>
     )}

     {page?.items.map(item=>(

      <article className="ccal-card" key={item.id}>

       <header>

        <div>

         <small>Hồ sơ #{item.id}</small>
         <h3>{item.name}</h3>
         <p>{item.categoryName}</p>
         <small>Mã địa bàn: {item.areaId}</small>

        </div>

        <button
         type="button"
         className="ccal-button"
         aria-expanded={selected===item.id}
         onClick={()=>setSelected(
          selected===item.id?null:item.id
         )}
        >
         {selected===item.id?'Thu gọn':'Xác minh'}
        </button>

       </header>

       {selected===item.id&&(

        <VerifyForm
         key={item.id}
         scope={scope}
         item={item}
         onSaved={message=>{
          setNotice(message);
          setSelected(null);
          refresh(v=>v+1);
         }}
        />

       )}

      </article>

     ))}

     <footer className="ccal-pagination">

      {cursor&&(
       <button
        type="button"
        className="ccal-button"
        disabled={loading}
        onClick={()=>setCursor(null)}
       >
        Trang đầu
       </button>
      )}

      {page?.nextCursor&&(
       <button
        type="button"
        className="ccal-button"
        disabled={loading}
        onClick={()=>setCursor(page.nextCursor)}
       >
        Trang sau
       </button>
      )}

     </footer>

    </>

   )}

  </section>
 );
}