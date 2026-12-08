import {useEffect,useRef,useState} from 'react';
import {request} from '../../features/community/workspace-api';
import './admin-location-reviews.css';

type Mode='publication'|'reports';

type Item={
 id:string;
 name:string;
 areaName:string;
 timestamp:string;
 organizationName?:string;
 verifiedUntil?:string;
 locationId?:string;
 reason?:string;
 locationStatus?:string;
};

type Page={
 items:Item[];
 nextCursor:string|null;
};

const roots={
 publication:'/admin/locations',
 reports:'/admin/location-reports'
};

const queues={
 publication:'/publication-queue',
 reports:'/queue'
};

const reasonLabels:Record<string,string>={
 OUTDATED:'Địa điểm đã ngừng hoạt động',
 INCORRECT_INFORMATION:'Thông tin không chính xác',
 PRIVACY_CONCERN:'Vi phạm quyền riêng tư',
 FRAUD:'Nghi ngờ lừa đảo',
 OTHER:'Vấn đề khác'
};

const statusLabels:Record<string,string>={
 PENDING:'Chờ xử lý',
 VERIFIED:'Đã xác minh',
 HIDDEN:'Đã ẩn'
};

function object(value:unknown):
 value is Record<string,unknown>{
 return !!value&&
  typeof value==='object'&&
  !Array.isArray(value);
}

function id(value:unknown):value is string{
 return typeof value==='string'&&
  /^[1-9]\d{0,19}$/.test(value);
}

function date(value:unknown):value is string{
 return typeof value==='string'&&
  Number.isFinite(Date.parse(value));
}

function invalid():never{
 throw new Error('INVALID_RESPONSE');
}

function parsePage(value:unknown,mode:Mode):Page{

 if(
  !object(value)||
  !Array.isArray(value.items)||
  value.items.length>20||
  !(value.nextCursor===null||id(value.nextCursor))
 ){
  return invalid();
 }

 const items:Item[]=value.items.map(
  (raw:unknown)=>{

   if(!object(raw)||!id(raw.id)){
    return invalid();
   }

   if(mode==='publication'){

    if(
     typeof raw.name!=='string'||
     typeof raw.areaName!=='string'||
     typeof raw.organizationName!=='string'||
     !date(raw.updatedAt)||
     !date(raw.verifiedUntil)||
     raw.status!=='READY_FOR_PUBLICATION'
    ){
     return invalid();
    }

    return {
     id:raw.id,
     name:raw.name,
     areaName:raw.areaName,
     organizationName:raw.organizationName,
     verifiedUntil:raw.verifiedUntil,
     timestamp:raw.updatedAt
    };

   }

   if(
    !id(raw.locationId)||
    typeof raw.locationName!=='string'||
    typeof raw.reason!=='string'||
    typeof raw.locationStatus!=='string'||
    !date(raw.createdAt)||
    raw.status!=='PENDING'
   ){
    return invalid();
   }

   return {
    id:raw.id,
    name:raw.locationName,
    areaName:typeof raw.areaName==='string'
     ?raw.areaName:'Địa bàn',
    locationId:raw.locationId,
    locationStatus:raw.locationStatus,
    reason:raw.reason,
    timestamp:raw.createdAt
   };

  }
 );

 return {
  items,
  nextCursor:value.nextCursor
 };

}

function ReviewAction({
 mode,item,busy,onSubmit
}:{
 mode:Mode;
 item:Item;
 busy:boolean;
 onSubmit:(data:FormData)=>Promise<void>;
}){

 return (
  <article className="ccal-card">

   <header>

    <div>
     <small>Hồ sơ #{item.id}</small>
     <h3>{item.name}</h3>
     <p>{item.areaName}</p>
    </div>

    <span className="ccal-pending">
     {mode==='publication'
      ?'Chờ công bố':'Chờ xử lý'}
    </span>

   </header>

   {mode==='publication'?(

    <div className="ccal-source">

     <strong>Tổ chức quản lý</strong>
     <p>{item.organizationName}</p>

     <small>
      Xác minh có hiệu lực đến {
       new Date(item.verifiedUntil??'')
        .toLocaleString('vi-VN')
      }
     </small>

    </div>

   ):(

    <div className="ccal-source">

     <strong>Lý do báo cáo</strong>

     <p>
      {reasonLabels[item.reason??'']??'Vấn đề khác'}
     </p>

     <small>

      Trạng thái địa điểm: {
       statusLabels[item.locationStatus??'']
        ??item.locationStatus
      }

     </small>

    </div>

   )}

   <form onSubmit={event=>{

    event.preventDefault();

    if(!busy){
     void onSubmit(
      new FormData(event.currentTarget)
     );
    }

   }}>

    <fieldset disabled={busy}>

     {mode==='publication'?(

      <>

       <label className="ccal-check">

        <input
         name="safety"
         type="checkbox"
         required
        />

        <span>
         Đã đối chiếu hồ sơ xác minh và
         kiểm tra điều kiện công bố an toàn.
        </span>

       </label>

       <label className="ccal-check">

        <input
         name="consent"
         type="checkbox"
         required
        />

        <span>
         Đã có xác nhận đồng ý công bố
         thông tin cơ sở trong danh bạ.
        </span>

       </label>

      </>

     ):(

      <label>

       Quyết định xử lý

       <select name="decision" required defaultValue="">

        <option value="">Chọn quyết định</option>

        <option value="UPHELD">
         Xác nhận báo cáo và ẩn địa điểm
        </option>

        <option value="DISMISSED">
         Bác bỏ báo cáo
        </option>

       </select>

      </label>

     )}

     <label>

      Ghi chú quyết định

      <textarea
       name="reason"
       required
       minLength={10}
       maxLength={500}
       rows={3}
       placeholder="Ghi nhận kết quả kiểm tra..."
      />

     </label>

     <button
      type="submit"
      className="ccal-button ccal-primary"
      disabled={busy}
     >

      {busy?'Đang xử lý...':
       mode==='publication'
        ?'Công bố địa điểm'
        :'Lưu quyết định'}

     </button>

    </fieldset>

   </form>

  </article>
 );

}

export default function AdminLocationActions({
 scope
}:{
 scope:string;
}){

 const [opened,setOpened]=useState(false);

 const [mode,setMode]=
  useState<Mode>('publication');

 const [cursor,setCursor]=
  useState<string|null>(null);

 const [revision,refresh]=useState(0);

 const [page,setPage]=
  useState<Page|null>(null);

 const [loading,setLoading]=useState(false);
 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');

 const mutation=
  useRef<AbortController|null>(null);

 useEffect(()=>()=>{
  mutation.current?.abort();
 },[scope]);

 useEffect(()=>{

  if(!opened)return;

  const c=new AbortController();

  setPage(null);
  setLoading(true);
  setError('');

  const query=cursor
   ?'?cursor='+encodeURIComponent(cursor)
   :'';

  void request(
   roots[mode]+queues[mode]+query,
   scope,'GET',undefined,c.signal
  ).then(value=>{

   const result=parsePage(value,mode);

   if(!c.signal.aborted){
    setPage(result);
   }

  }).catch(()=>{

   if(!c.signal.aborted){
    setError(
     'Không thể tải hàng đợi. Kiểm tra API, quyền ADMIN và địa bàn.'
    );
   }

  }).finally(()=>{

   if(!c.signal.aborted){
    setLoading(false);
   }

  });

  return ()=>c.abort();

 },[scope,opened,mode,cursor,revision]);

 function changeMode(value:Mode){

  if(busy||value===mode)return;

  setMode(value);
  setPage(null);
  setCursor(null);
  setNotice('');
  setError('');

 }

 function reload(){

  if(busy)return;

  setPage(null);
  refresh(value=>value+1);

 }

 async function submit(
  item:Item,
  form:FormData
 ){

  if(mutation.current||!page)return;

  const reason=String(
   form.get('reason')??''
  ).trim();

  if(reason.length<10||reason.length>500){

   setError(
    'Ghi chú phải từ 10 đến 500 ký tự.'
   );

   return;
  }

  const decision=form.get('decision');

  let payload:Record<string,unknown>;
  let path:string;
  let confirmText:string;

  if(mode==='publication'){

   if(
    form.get('safety')!=='on'||
    form.get('consent')!=='on'
   ){

    setError('Chưa đủ điều kiện xác nhận.');
    return;

   }

   payload={
    expectedUpdatedAt:item.timestamp,
    reason,
    publicationSafetyReviewed:true,
    publicDirectoryConsentConfirmed:true
   };

   path=roots.publication+'/'+item.id+'/publish';

   confirmText=
    'Xác nhận công bố cơ sở này trong danh bạ?';

  }else{

   if(
    decision!=='UPHELD'&&
    decision!=='DISMISSED'
   ){

    setError('Vui lòng chọn quyết định.');
    return;

   }

   payload={
    decision,
    reason,
    expectedCreatedAt:item.timestamp
   };

   path=roots.reports+'/'+item.id+'/decision';

   confirmText=decision==='UPHELD'
    ?'Xác nhận báo cáo và ẩn địa điểm?'
    :'Xác nhận bác bỏ báo cáo?';

  }

  if(!window.confirm(confirmText))return;

  const c=new AbortController();

  mutation.current=c;
  setBusy(true);
  setNotice('');
  setError('');

  try{

   const response=await request(
    path,scope,'POST',payload,c.signal
   );

   if(!object(response)||response.id!==item.id){
    invalid();
   }

   if(mode==='publication'){

    if(
     response.status!=='VERIFIED'||
     response.locationPrecision!=='AREA_ONLY'
    ){
     invalid();
    }

   }else{

    if(
     response.locationId!==item.locationId||
     response.status!==decision||
     (
      decision==='UPHELD'&&
      response.locationStatus!=='HIDDEN'
     )
    ){
     invalid();
    }

   }

   if(!c.signal.aborted){

    setNotice(

     mode==='publication'
      ?'Đã công bố địa điểm thành công.'
      :decision==='UPHELD'
       ?'Đã xác nhận báo cáo và ẩn địa điểm.'
       :'Đã bác bỏ báo cáo. Hệ thống sẽ kiểm tra lại điều kiện hiển thị.'

    );

    setPage(null);
    setCursor(null);

    refresh(value=>value+1);

   }

  }catch{

   if(!c.signal.aborted){

    setPage(null);

    setError(
     'Chưa xác nhận được kết quả. Hãy làm mới hàng đợi trước khi thực hiện lại.'
    );

   }

  }finally{

   if(mutation.current===c){
    mutation.current=null;
   }

   if(!c.signal.aborted){
    setBusy(false);
   }

  }

 }

 const nextCursor=page?.nextCursor??null;

 return (
  <section className="ccal-panel">

   <header className="ccal-header">

    <div>

     <h2>Công bố và báo cáo địa điểm</h2>

     <p>
      Quản lý địa điểm theo phạm vi được phân công.
     </p>

    </div>

    <button
     type="button"
     className="ccal-button"
     disabled={busy}
     aria-expanded={opened}
     onClick={()=>{

      setOpened(value=>!value);
      setPage(null);

     }}
    >

     {opened?'Thu gọn':'Mở quản lý'}

    </button>

   </header>

   {opened&&(

    <>

     <div className="ccal-toolbar">

      <div style={{
       display:'flex',
       gap:8,
       flexWrap:'wrap'
      }}>

       <button
        type="button"
        disabled={busy}
        aria-pressed={mode==='publication'}
        className={
         'ccal-button'+
         (mode==='publication'?' ccal-primary':'')
        }
        onClick={()=>changeMode('publication')}
       >
        Chờ công bố
       </button>

       <button
        type="button"
        disabled={busy}
        aria-pressed={mode==='reports'}
        className={
         'ccal-button'+
         (mode==='reports'?' ccal-primary':'')
        }
        onClick={()=>changeMode('reports')}
       >
        Báo cáo địa điểm
       </button>

      </div>

      <button
       type="button"
       className="ccal-button"
       disabled={loading||busy}
       onClick={reload}
      >
       Làm mới
      </button>

     </div>

     {loading&&(
      <p role="status">Đang tải dữ liệu...</p>
     )}

     {error&&(
      <p role="alert" className="ccal-error">
       {error}
      </p>
     )}

     {notice&&(
      <p role="status" className="ccal-success">
       {notice}
      </p>
     )}

     {page&&(

      <small>
       {page.items.length} hồ sơ đã tải
      </small>

     )}

     {page&&page.items.length===0&&(

      <p>

       {mode==='publication'
        ?'Chưa có địa điểm đủ điều kiện công bố tại trang này.'
        :'Không có báo cáo chờ xử lý tại trang này.'}

      </p>

     )}

     {page?.items.map(item=>(

      <ReviewAction
       key={mode+':'+item.id}
       mode={mode}
       item={item}
       busy={busy||loading}
       onSubmit={data=>submit(item,data)}
      />

     ))}

     <footer className="ccal-pagination">

      {cursor&&(

       <button
        type="button"
        className="ccal-button"
        disabled={busy||loading}
        onClick={()=>{

         setPage(null);
         setCursor(null);

        }}
       >
        Trang đầu
       </button>

      )}

      {nextCursor&&(

       <button
        type="button"
        className="ccal-button"
        disabled={busy||loading}
        onClick={()=>{

         setPage(null);
         setCursor(nextCursor);

        }}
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