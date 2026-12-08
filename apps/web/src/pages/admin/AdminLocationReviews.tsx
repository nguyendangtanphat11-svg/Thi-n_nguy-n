import AdminLocationActions from './AdminLocationActions';
import AdminLocationVerification from './AdminLocationVerification';
import {useEffect,useRef,useState} from 'react';
import {isId,request} from '../../features/community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import './admin-location-reviews.css';

type Decision='APPROVED'|'REJECTED';

type ReviewItem={

 id:string;

 name:string;

 areaId:string;

 categoryId:string;

 categoryName:string;

 officialSource:string;

 publicInstitution:true;

 status:'PENDING';

 createdAt:string;

 publicationStatus:'NOT_PUBLISHED';

};

type ReviewPage={

 items:ReviewItem[];

 nextCursor:string|null;

 scopeCount:number;

};

const root='/admin/location-suggestions';

const obj=(value:unknown):
 value is Record<string,unknown>=>

 !!value&&
 typeof value==='object'&&
 !Array.isArray(value);

function reviewItem(value:unknown):
 value is ReviewItem{

 return obj(value)&&

  isId(value.id)&&

  isId(value.areaId)&&

  isId(value.categoryId)&&

  typeof value.name==='string'&&

  typeof value.categoryName==='string'&&

  typeof value.officialSource==='string'&&

  value.publicInstitution===true&&

  value.status==='PENDING'&&

  value.publicationStatus==='NOT_PUBLISHED'&&

  typeof value.createdAt==='string'&&

  Number.isFinite(Date.parse(value.createdAt));

}

function parsePage(value:unknown):ReviewPage{

 if(

  !obj(value)||

  !Array.isArray(value.items)||

  value.items.length>20||

  !value.items.every(reviewItem)||

  !(value.nextCursor===null||
    isId(value.nextCursor))||

  typeof value.scopeCount!=='number'||

  !Number.isSafeInteger(value.scopeCount)||

  value.scopeCount<0

 ){

  throw createInvalidResponseError();

 }

 return {

  items:value.items,

  nextCursor:value.nextCursor,

  scopeCount:value.scopeCount

 };

}

function ReviewCard({
 item,
 busy,
 onDecide
}:{
 item:ReviewItem;
 busy:boolean;
 onDecide:(
  item:ReviewItem,
  decision:Decision,
  reason:string,
  reviewed:boolean
 )=>Promise<void>;
}){

 const [reason,setReason]=useState('');

 const [reviewed,setReviewed]=useState(false);

 const [decision,setDecision]=
  useState<Decision>('APPROVED');

 return (
  <article className="ccal-card">

   <header>

    <div>

     <small>Hồ sơ #{item.id}</small>

     <h3>{item.name}</h3>

     <p>{item.categoryName}</p>

    </div>

    <span className="ccal-pending">
     Chờ duyệt
    </span>

   </header>

   <div className="ccal-information">

    <span>
     Mã địa bàn: {item.areaId}
    </span>

    <span>

     Ngày gửi: {
      new Date(item.createdAt)
       .toLocaleString('vi-VN')
     }

    </span>

   </div>

   <div className="ccal-source">

    <strong>Nguồn do thành viên cung cấp</strong>

    <p>{item.officialSource}</p>

    <small>

     Nguồn chưa được hệ thống xác minh.
     Không tự động mở hoặc truy cập URL.

    </small>

   </div>

   <form onSubmit={event=>{

    event.preventDefault();

    const note=reason.trim();

    if(
     busy||
     note.length<5||
     (decision==='APPROVED'&&!reviewed)
    )return;

    void onDecide(
     item,decision,note,reviewed
    );

   }}>

    <fieldset disabled={busy}>

     <label>

      Quyết định

      <select

       value={decision}

       onChange={event=>{
        setDecision(
         event.target.value==='REJECTED'
          ?'REJECTED':'APPROVED'
        );
       }}

      >

       <option value="APPROVED">
        Duyệt hồ sơ
       </option>

       <option value="REJECTED">
        Từ chối
       </option>

      </select>

     </label>

     <label className="ccal-check">

      <input

       type="checkbox"

       checked={reviewed}

       onChange={event=>
        setReviewed(event.target.checked)
       }

       required={decision==='APPROVED'}

      />

      <span>

       Đã kiểm tra nguồn và xác nhận
       đây là cơ sở công cộng.

      </span>

     </label>

     <label>

      Lý do quyết định

      <textarea

       value={reason}

       required

       minLength={5}

       maxLength={500}

       rows={3}

       onChange={event=>
        setReason(event.target.value)
       }

       placeholder="Ghi nhận kết quả kiểm tra..."

      />

     </label>

     <small className="ccal-counter">
      {reason.length}/500
     </small>

     <button

      type="submit"

      className={
       decision==='APPROVED'
        ?'ccal-button ccal-primary'
        :'ccal-button ccal-danger'
      }

      disabled={
       busy||
       reason.trim().length<5||
       (decision==='APPROVED'&&!reviewed)
      }

     >

      {busy
       ?'Đang xử lý...'
       :decision==='APPROVED'
        ?'Duyệt hồ sơ':'Từ chối hồ sơ'}

     </button>

    </fieldset>

   </form>

   <small>

    Duyệt hồ sơ không đồng nghĩa với
    công bố địa điểm lên bản đồ.

   </small>

  </article>
 );

}

export default function AdminLocationReviews({
 scope
}:{
 scope:string;
}){

 const [opened,setOpened]=useState(false);

 const [cursor,setCursor]=
  useState<string|null>(null);

 const [revision,refresh]=useState(0);

 const [page,setPage]=
  useState<ReviewPage|null>(null);

 const [loading,setLoading]=useState(false);

 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const [notice,setNotice]=useState('');

 const mutation=
  useRef<AbortController|null>(null);

 useEffect(()=>{
  return ()=>mutation.current?.abort();
 },[scope]);

 useEffect(()=>{

  if(!opened)return;

  const controller=new AbortController();

  setPage(null);

  setLoading(true);

  setError('');

  const query=cursor
   ?'?cursor='+encodeURIComponent(cursor)
   :'';

  void request(

   root+'/queue'+query,

   scope,

   'GET',

   undefined,

   controller.signal

  ).then(value=>{

   const result=parsePage(value);

   if(!controller.signal.aborted){

    setPage(result);

   }

  }).catch(()=>{

   if(!controller.signal.aborted){

    setError(
     'Không thể tải hàng đợi. Kiểm tra quyền ADMIN, MFA và cấu hình.'
    );

   }

  }).finally(()=>{

   if(!controller.signal.aborted){

    setLoading(false);

   }

  });

  return ()=>controller.abort();

 },[scope,opened,cursor,revision]);

 async function decide(

  item:ReviewItem,

  decision:Decision,

  reason:string,

  reviewed:boolean

 ){

  if(mutation.current)return;

  if(!window.confirm(
   decision==='APPROVED'
    ?'Duyệt hồ sơ này? Địa điểm chưa được công bố.'
    :'Xác nhận từ chối hồ sơ này?'
  ))return;

  const controller=new AbortController();

  mutation.current=controller;

  setBusy(true);

  setError('');

  setNotice('');

  try{

   const response=await request(

    root+'/'+item.id+'/decision',

    scope,

    'POST',

    {

     decision,

     reason,

     expectedCreatedAt:item.createdAt,

     sourceReviewed:reviewed

    },

    controller.signal

   );

   if(

    !obj(response)||

    response.id!==item.id||

    response.status!==decision||

    response.locationId!==null||

    response.publicationStatus!=='NOT_PUBLISHED'

   ){

    throw createInvalidResponseError();

   }

   if(!controller.signal.aborted){

    setNotice(
     decision==='APPROVED'
      ?'Đã duyệt hồ sơ. Chưa công bố địa điểm.'
      :'Đã từ chối hồ sơ.'
    );

    setPage(null);

    refresh(value=>value+1);

   }

  }catch{

   if(!controller.signal.aborted){

    setError(
     'Chưa xác nhận được kết quả. Hãy tải lại danh sách trước khi thao tác tiếp.'
    );

    setPage(null);

   }

  }finally{

   if(mutation.current===controller){

    mutation.current=null;

   }

   if(!controller.signal.aborted){

    setBusy(false);

   }

  }

 }

 return (
  <section className="ccal-panel">

   <header className="ccal-header">

    <div>

     <h2>Kiểm duyệt địa điểm thiện nguyện</h2>

     <p>Quản lý đề xuất theo địa bàn được phân công.</p>

    </div>

    <button

     type="button"

     className="ccal-button"

     disabled={busy}

     aria-expanded={opened}

     onClick={()=>setOpened(value=>!value)}

    >

     {opened?'Thu gọn':'Mở hàng đợi'}

    </button>

   </header>

   {opened&&(

    <>

     <div className="ccal-toolbar">

      <div>

       <strong>
        {page?page.items.length:'—'}
       </strong>

       <small>Hồ sơ đã tải</small>

      </div>

      <div>

       <strong>
        {page?page.scopeCount:'—'}
       </strong>

       <small>Địa bàn được phân công</small>

      </div>

      <button

       type="button"

       className="ccal-button"

       disabled={busy||loading}

       onClick={()=>refresh(value=>value+1)}

      >

       Làm mới

      </button>

     </div>

     {loading&&
      <p role="status">Đang tải hàng đợi...</p>}

     {error&&
      <p role="alert" className="ccal-error">
       {error}
      </p>}

     {notice&&
      <p role="status" className="ccal-success">
       {notice}
      </p>}

     {page&&page.scopeCount===0&&(

      <p>ADMIN chưa được phân công địa bàn.</p>

     )}

     {page&&page.scopeCount>0&&
      page.items.length===0&&(

      <p>Không có hồ sơ chờ duyệt tại trang này.</p>

     )}

     {page?.items.map(item=>(

      <ReviewCard

       key={item.id}

       item={item}

       busy={busy||loading}

       onDecide={decide}

      />

     ))}

     <footer className="ccal-pagination">

      {cursor&&(

       <button

        type="button"

        className="ccal-button"

        disabled={busy||loading}

        onClick={()=>setCursor(null)}

       >

        Trang đầu

       </button>

      )}

      {page?.nextCursor&&(

       <button

        type="button"

        className="ccal-button"

        disabled={busy||loading}

        onClick={()=>setCursor(page.nextCursor)}

       >

        Trang sau

       </button>

      )}

     </footer>

    </>

   )}

   <AdminLocationVerification key={scope} scope={scope}/>
   <AdminLocationActions key={scope} scope={scope}/>
  </section>
 );

}