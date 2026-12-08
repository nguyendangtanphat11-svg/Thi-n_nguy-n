import {useEffect,useRef,useState} from 'react';
import {
 isId,request
} from '../../features/community/workspace-api';

import './location-directory.css';

type Scope=string|null;

export type PublicLocation={

 id:string;
 name:string;

 categoryId:string;
 categoryName:string;

 areaId:string;
 areaName:string;

 organizationId:string;
 organizationName:string;

 verifiedUntil:string;

 status:'VERIFIED';

 locationPrecision:'AREA_ONLY';

};

type Category={
 id:string;
 name:string;
};

type Page={
 items:PublicLocation[];
 nextCursor:string|null;
};

const reasons=[
 ['OUTDATED','Địa điểm đã ngừng hoạt động'],
 ['INCORRECT_INFORMATION','Thông tin không chính xác'],
 ['PRIVACY_CONCERN','Vi phạm quyền riêng tư'],
 ['FRAUD','Nghi ngờ lừa đảo'],
 ['OTHER','Vấn đề khác']
] as const;

const obj=(v:unknown):
 v is Record<string,unknown>=>
 !!v&&typeof v==='object'&&!Array.isArray(v);

function location(v:unknown):v is PublicLocation{

 return obj(v)&&

  isId(v.id)&&

  isId(v.categoryId)&&

  isId(v.areaId)&&

  isId(v.organizationId)&&

  typeof v.name==='string'&&

  typeof v.categoryName==='string'&&

  typeof v.areaName==='string'&&

  typeof v.organizationName==='string'&&

  typeof v.verifiedUntil==='string'&&

  Number.isFinite(Date.parse(v.verifiedUntil))&&

  v.status==='VERIFIED'&&

  v.locationPrecision==='AREA_ONLY';

}

function parsePage(v:unknown):Page{

 if(

  !obj(v)||

  !Array.isArray(v.items)||

  v.items.length>20||

  !v.items.every(location)||

  !(v.nextCursor===null||isId(v.nextCursor))

 ){

  throw new Error('INVALID_RESPONSE');

 }

 return {

  items:v.items,

  nextCursor:v.nextCursor

 };

}

function category(v:unknown):v is Category{

 return obj(v)&&
  isId(v.id)&&
  typeof v.name==='string';

}

// ==========================================
// DIRECTORY STATE
// ==========================================

export function useLocationDirectory(
 scope:Scope,
 enabled:boolean
){

 const [query,setQuery]=useState('');

 const [categoryId,setCategoryId]=useState('');

 const [cursor,setCursor]=
  useState<string|null>(null);

 const [revision,revise]=useState(0);

 const [clock,setClock]=useState(Date.now());

 const [selectedId,selectLocation]=
  useState<string|null>(null);

 const [state,setState]=useState<{
  key:string;
  page?:Page;
  error?:string;
 }|null>(null);

 const [categoryState,setCategoryState]=
  useState<{
   scope:Scope;
   items:Category[];
   error?:string;
  }|null>(null);

 const key=JSON.stringify([
  scope,enabled,query,categoryId,cursor,revision
 ]);

 useEffect(()=>{

  if(!enabled)return;

  setClock(Date.now());

  const timer=window.setInterval(
   ()=>setClock(Date.now()),
   30000
  );

  return ()=>window.clearInterval(timer);

 },[enabled]);

 useEffect(()=>{

  if(!enabled)return;

  const c=new AbortController();

  setCategoryState(null);

  void request(
   '/location-categories',
   scope,'GET',undefined,c.signal
  ).then(value=>{

   if(
    !Array.isArray(value)||
    !value.every(category)
   ){

    throw new Error('INVALID_CATEGORIES');

   }

   if(!c.signal.aborted){

    setCategoryState({
     scope,
     items:value
    });

   }

  }).catch(()=>{

   if(!c.signal.aborted){

    setCategoryState({
     scope,
     items:[],
     error:'Không thể tải danh mục.'
    });

   }

  });

  return ()=>c.abort();

 },[scope,enabled,revision]);

 useEffect(()=>{

  if(!enabled)return;

  const c=new AbortController();

  const search=new URLSearchParams();

  if(query)search.set('q',query);

  if(categoryId){
   search.set('categoryId',categoryId);
  }

  if(cursor)search.set('cursor',cursor);

  const suffix=search.toString();

  void request(

   '/locations'+(suffix?'?'+suffix:''),

   scope,

   'GET',

   undefined,

   c.signal

  ).then(value=>{

   const page=parsePage(value);

   if(!c.signal.aborted){

    setState({key,page});

    setClock(Date.now());

   }

  }).catch(()=>{

   if(!c.signal.aborted){

    setState({

     key,

     error:'Không thể tải danh bạ địa điểm.'

    });

   }

  });

  return ()=>c.abort();

 },[
  scope,enabled,query,categoryId,cursor,key
 ]);

 const current=enabled&&state?.key===key
  ?state
  :null;

 const items=(current?.page?.items??[])
  .filter(item=>
   Date.parse(item.verifiedUntil)>clock
  );

 function refresh(){

  selectLocation(null);

  setCursor(null);

  revise(value=>value+1);

 }

 function search(q:string,category:string){

  setQuery(q.trim().slice(0,100));

  setCategoryId(category);

  setCursor(null);

  selectLocation(null);

  revise(value=>value+1);

 }

 function changePage(next:string|null){

  selectLocation(null);

  setCursor(next);

 }

 return {

  items,

  query,

  categoryId,

  cursor,

  categories:categoryState?.scope===scope
   ?categoryState.items:[],

  categoriesError:categoryState?.scope===scope
   ?categoryState.error:undefined,

  nextCursor:current?.page?.nextCursor??null,

  loading:enabled&&!current,

  error:current?.error,

  selectedId,

  selectLocation,

  search,

  refresh,

  changePage

 };

}

type Directory=
 ReturnType<typeof useLocationDirectory>;

function verifiedDate(value:string){

 return new Date(value)
  .toLocaleDateString('vi-VN');

}

// ==========================================
// SHARED LOCATION INFORMATION
// ==========================================

function LocationInformation({
 item
}:{
 item:PublicLocation;
}){

 return (

  <>

   <span className="ccld-verified">

    ✓ Đã xác minh

   </span>

   <dl className="ccld-information">

    <dt>Danh mục</dt>
    <dd>{item.categoryName}</dd>

    <dt>Khu vực</dt>
    <dd>{item.areaName}</dd>

    <dt>Tổ chức quản lý</dt>
    <dd>{item.organizationName}</dd>

    <dt>Hiệu lực xác minh</dt>
    <dd>{verifiedDate(item.verifiedUntil)}</dd>

   </dl>

  </>

 );

}

// ==========================================
// LOCATION REPORT FORM
// ==========================================

function ReportLocation({
 scope,item,onReported
}:{
 scope:string;
 item:PublicLocation;
 onReported:()=>void;
}){

 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const lock=useRef<AbortController|null>(null);

 useEffect(()=>()=>{
  lock.current?.abort();
 },[scope,item.id]);

 return (

  <details className="ccld-report">

   <summary>Báo cáo địa điểm</summary>

   <form onSubmit={async event=>{

    event.preventDefault();

    if(lock.current)return;

    const form=new FormData(
     event.currentTarget
    );

    const reason=form.get('reason');

    if(!reasons.some(
     option=>option[0]===reason
    )){

     setError('Vui lòng chọn lý do.');

     return;

    }

    const c=new AbortController();

    lock.current=c;

    setBusy(true);

    setError('');

    try{

     const result=await request(

      '/locations/'+item.id+'/reports',

      scope,'POST',{reason},c.signal

     );

     if(

      !obj(result)||

      !isId(result.id)||

      result.locationId!==item.id||

      result.status!=='PENDING'

     ){

      throw new Error('INVALID_RESPONSE');

     }

     if(!c.signal.aborted){

      onReported();

     }

    }catch{

     if(!c.signal.aborted){

      setError(

       'Chưa xác nhận được kết quả. Hãy làm mới danh bạ trước khi thử lại.'

      );

     }

    }finally{

     if(lock.current===c){

      lock.current=null;

     }

     if(!c.signal.aborted){

      setBusy(false);

     }

    }

   }}>

    <label>

     Lý do báo cáo

     <select
      name="reason"
      required
      defaultValue=""
      disabled={busy}
     >

      <option value="">Chọn lý do</option>

      {reasons.map(([value,label])=>(

       <option key={value} value={value}>

        {label}

       </option>

      ))}

     </select>

    </label>

    {error&&<p role="alert">{error}</p>}

    <button

     type="submit"

     className="ccld-button"

     disabled={busy}

    >

     {busy?'Đang gửi...':'Gửi báo cáo'}

    </button>

   </form>

  </details>

 );

}

// ==========================================
// REAL LOCATION DETAIL
// ==========================================

function LocationDetail({
 scope,id,canReport,onReported,onClose
}:{
 scope:Scope;
 id:string;
 canReport:boolean;
 onReported:()=>void;
 onClose:()=>void;
}){

 const [item,setItem]=
  useState<PublicLocation|null>(null);

 const [error,setError]=useState('');

 useEffect(()=>{

  const c=new AbortController();

  setItem(null);

  setError('');

  void request(

   '/locations/'+id,

   scope,'GET',undefined,c.signal

  ).then(value=>{

   if(!location(value)||value.id!==id){

    throw new Error('INVALID_DETAIL');

   }

   if(!c.signal.aborted){

    setItem(value);

   }

  }).catch(()=>{

   if(!c.signal.aborted){

    setError(
     'Địa điểm không còn khả dụng hoặc chưa tải được thông tin.'
    );

   }

  });

  return ()=>c.abort();

 },[scope,id]);

 return (

  <section className="ccld-detail">

   <header>

    <strong>Thông tin chi tiết</strong>

    <button

     type="button"

     className="ccld-close"

     aria-label="Đóng chi tiết"

     onClick={onClose}

    >

     ×

    </button>

   </header>

   {error&&<p role="alert">{error}</p>}

   {!item&&!error&&(

    <p role="status">Đang tải chi tiết...</p>

   )}

   {item&&(

    <>

     <h3>{item.name}</h3>

     <LocationInformation item={item}/>

     <p className="ccld-note">

      Vị trí trên bản đồ là khu vực hành chính
      đại diện, không phải vị trí chính xác
      của cơ sở.

     </p>

     {scope&&canReport&&(

      <ReportLocation

       scope={scope}

       item={item}

       onReported={onReported}

      />

     )}

     {!scope&&(

      <a href="/login">

       Đăng nhập để báo cáo địa điểm

      </a>

     )}

    </>

   )}

  </section>

 );

}

// ==========================================
// SIDEBAR DIRECTORY
// ==========================================

export function LocationDirectory({
 scope,directory,areaId,canReport,onChoose
}:{
 scope:Scope;
 directory:Directory;
 areaId:string;
 canReport:boolean;
 onChoose:(item:PublicLocation)=>void;
}){

 const [notice,setNotice]=useState('');

 const [draft,setDraft]=
  useState(directory.query);

 const [draftCategory,setDraftCategory]=
  useState(directory.categoryId);

 const rows=directory.items.filter(
  item=>!areaId||item.areaId===areaId
 );

 const selected=rows.find(
  item=>item.id===directory.selectedId
 );

 return (

  <section className="ccld-directory">

   <header>

    <div>

     <h2>Danh bạ địa điểm</h2>

     <small>Các cơ sở đã được xác minh</small>

    </div>

    <button

     type="button"

     className="ccld-button"

     onClick={()=>{

      setNotice('');

      directory.refresh();

     }}

     disabled={directory.loading}

    >

     Làm mới

    </button>

   </header>

   <form onSubmit={event=>{

    event.preventDefault();

    setNotice('');

    directory.search(draft,draftCategory);

   }}>

    <label>

     Tìm kiếm địa điểm

     <input

      value={draft}

      maxLength={100}

      placeholder="Tên cơ sở thiện nguyện..."

      onChange={event=>
       setDraft(event.target.value)
      }

     />

    </label>

    <label>

     Danh mục

     <select

      value={draftCategory}

      onChange={event=>
       setDraftCategory(event.target.value)
      }

     >

      <option value="">Tất cả danh mục</option>

      {directory.categories.map(item=>(

       <option key={item.id} value={item.id}>

        {item.name}

       </option>

      ))}

     </select>

    </label>

    <button
     type="submit"
     className="ccld-button ccld-primary"
    >

     Tìm địa điểm

    </button>

   </form>

   {directory.categoriesError&&(

    <small role="alert">

     {directory.categoriesError}

    </small>

   )}

   {directory.loading&&(

    <p role="status">Đang tải danh bạ...</p>

   )}

   {directory.error&&(

    <p role="alert">{directory.error}</p>

   )}

   {notice&&(

    <p className="ccld-success" role="status">

     {notice}

    </p>

   )}

   {!directory.loading&&!directory.error&&(

    <small>

     {rows.length} địa điểm tại trang hiện tại

    </small>

   )}

   {!directory.loading&&
    !directory.error&&
    rows.length===0&&(

    <div className="ccld-empty">

     <strong>Chưa có địa điểm phù hợp</strong>

     <p>

      Hãy chọn khu vực khác, thay đổi bộ lọc
      hoặc xem trang tiếp theo nếu có.

     </p>

    </div>

   )}

   {selected&&(

    <LocationDetail

     key={selected.id}

     id={selected.id}

     scope={scope}

     canReport={canReport}

     onClose={()=>directory.selectLocation(null)}

     onReported={()=>{

      setNotice(
       'Đã tiếp nhận báo cáo. Địa điểm sẽ được kiểm tra lại.'
      );

      directory.refresh();

     }}

    />

   )}

   <div className="ccld-list">

    {rows.map(item=>(

     <article

      key={item.id}

      className="ccld-card"

      data-selected={
       directory.selectedId===item.id
      }

     >

      <div className="ccld-category">

       {item.categoryName}

      </div>

      <h3>{item.name}</h3>

      <span className="ccld-verified">

       ✓ Đã xác minh

      </span>

      <p>{item.areaName}</p>

      <small>{item.organizationName}</small>

      <button

       type="button"

       className="ccld-button"

       onClick={()=>onChoose(item)}

      >

       Xem thông tin

      </button>

     </article>

    ))}

   </div>

   <footer>

    {directory.cursor&&(

     <button

      type="button"

      className="ccld-button"

      onClick={()=>directory.changePage(null)}

     >

      Trang đầu

     </button>

    )}

    {directory.nextCursor&&(

     <button

      type="button"

      className="ccld-button"

      onClick={()=>directory.changePage(
       directory.nextCursor
      )}

     >

      Trang sau

     </button>

    )}

   </footer>

   <small className="ccld-note">

    Danh sách và số lượng marker chỉ tính
    địa điểm ở trang dữ liệu hiện tại.

   </small>

  </section>

 );

}

// ==========================================
// MAP INFORMATION CARD
// ==========================================

export function LocationMapSummary({
 directory,areaId,onChoose
}:{
 directory:Directory;
 areaId:string;
 onChoose:(item:PublicLocation)=>void;
}){

 if(!areaId)return null;

 const rows=directory.items.filter(
  item=>item.areaId===areaId
 );

 if(!rows.length)return null;

 const selected=rows.find(
  item=>item.id===directory.selectedId
 );

 return (

  <aside

   className="ccld-map-summary"

   aria-label="Thông tin địa điểm trên bản đồ"

  >

   <header>

    <strong>

     {selected?'Thông tin địa điểm':rows[0]!.areaName}

    </strong>

    <small>

     {rows.length} cơ sở tại trang hiện tại

    </small>

   </header>

   {selected?(

    <>

     <h3>{selected.name}</h3>

     <LocationInformation item={selected}/>

     <button

      type="button"

      className="ccld-button"

      onClick={()=>directory.selectLocation(null)}

     >

      Xem danh sách trong khu vực

     </button>

    </>

   ):(

    <div className="ccld-map-results">

     {rows.map(item=>(

      <button

       type="button"

       key={item.id}

       onClick={()=>onChoose(item)}

      >

       <strong>{item.name}</strong>

       <small>{item.categoryName}</small>

       <span>✓ Đã xác minh</span>

      </button>

     ))}

    </div>

   )}

   <small className="ccld-note">

    Marker đại diện địa bàn, không phải
    tọa độ chính xác của cơ sở.

   </small>

  </aside>

 );

}