import CampaignVolunteerManagement,{type VolunteerAvailability} from './CampaignVolunteerManagement';
// ORG-SIMPLE.04.2.5

import {
  useEffect,useRef,useState,
  type FormEvent
} from 'react';

import {request,isId}
  from '../../features/community/workspace-api';

import {getApiErrorMessage}
  from '../../services/api-error';

import './campaign-activity.css';

type Kind='ANNOUNCEMENT'|'PROGRESS'|'REPORT';

type Item={
  id:string;
  type:Kind;
  title:string;
  body:string;
  createdAt:string;
  published?:boolean;
};

type Page={
  campaignId:string;
  items:Item[];
  nextCursor:string|null;
};

function parsePage(value:unknown,id:string):Page{

  const page=value as Page;

  if(!page||
     page.campaignId!==id||
     !Array.isArray(page.items)||
     page.items.length>20||
     !(page.nextCursor===null||isId(page.nextCursor))||
     page.items.some(i=>
       !i||
       !isId(i.id)||
       !['ANNOUNCEMENT','PROGRESS','REPORT'].includes(i.type)||
       typeof i.title!=='string'||
       typeof i.body!=='string'||
       !Number.isFinite(Date.parse(i.createdAt))
     )
  ){
    throw new Error('Invalid activity response');
  }

  return page;
}

export default function CampaignActivityDrafts({
  scope,orgId,campaignId,report=false
}:{
  scope:string;
  orgId:string;
  campaignId:string;
  report?:boolean;
}){

  const [type,setType]=useState<Kind>(report?'REPORT':'ANNOUNCEMENT');
  const [title,setTitle]=useState('');
  const [body,setBody]=useState('');
  const [publishDemo,setPublishDemo]=useState(false);

  const [page,setPage]=useState<Page>();
  const [cursor,setCursor]=useState<string|null>(null);
  const [revision,refresh]=useState(0);

  const [busy,setBusy]=useState(false);
  const [unknown,setUnknown]=useState(false);

  const [readError,setReadError]=useState('');
  const [writeError,setWriteError]=useState('');
  const [notice,setNotice]=useState('');

  const active=useRef<AbortController|null>(null);

  const path='/me/organizations/'+orgId+
    '/campaigns/'+campaignId+(report?'/report-drafts':'/activity-drafts');

  useEffect(()=>{

    const c=new AbortController();

    setPage(undefined);
    setReadError('');

    const query=cursor
      ?'?beforeId='+encodeURIComponent(cursor)
      :'';

    void request(
      path+query,scope,'GET',undefined,c.signal
    ).then(value=>{

      const result=parsePage(value,campaignId);

      if(!c.signal.aborted){
        setPage(result);
        setUnknown(false);
      }

    }).catch(reason=>{

      if(!c.signal.aborted){
        setReadError(getApiErrorMessage(reason));
      }

    });

    return()=>c.abort();

  },[path,scope,cursor,revision,campaignId]);

  useEffect(()=>()=>active.current?.abort(),[]);

  async function save(e:FormEvent<HTMLFormElement>){

    e.preventDefault();

    if(active.current||!page||unknown||
       !title.trim()||!body.trim())return;

    const c=new AbortController();
    active.current=c;

    setBusy(true);
    setWriteError('');
    setNotice('');

    try{

      const result=await request(
        path,scope,'POST',
        {
          type,
          title:title.trim(),
          body:body.trim(),
          publishDemo
        },
        c.signal
      ) as Record<string,unknown>;

      if(
        !result||
        !isId(result.id)||
        result.campaignId!==campaignId||
        result.saved!==true
      ){
        throw new Error('Invalid save response');
      }

      if(!c.signal.aborted){

        setTitle('');
        setBody('');
        setPublishDemo(false);

        window.dispatchEvent(
          new Event('cc:activity-changed:'+campaignId)
        );
        setNotice(report?'Đã lưu báo cáo.':'Đã lưu bài cập nhật.');

        setCursor(null);
        refresh(v=>v+1);

      }

    }catch(reason){

      if(!c.signal.aborted){

        setWriteError(
          getApiErrorMessage(reason)+
          ' Hãy tải lại lịch sử trước khi thử lưu tiếp.'
        );

        setUnknown(true);

      }

    }finally{

      if(active.current===c){

        active.current=null;

        if(!c.signal.aborted)setBusy(false);

      }

    }

  }

  return <section className="ccca-workspace">

    <form
      className="cco-panel ccca-composer"
      onSubmit={save}>

      <header>

        <h2>{report?"Tạo báo cáo kết quả":"Viết bài cập nhật"}</h2>

        <small>{publishDemo?'Công bố bản mẫu':'Bản nháp riêng tư'}</small>
      </header>

      <div className="ccca-types" style={report?{display:"none"}:undefined}>

        <button
          type="button"
          disabled={busy}
          aria-pressed={type==='ANNOUNCEMENT'}
          onClick={()=>setType('ANNOUNCEMENT')}>

          Thông báo

        </button>

        <button
          type="button"
          disabled={busy}
          aria-pressed={type==='PROGRESS'}
          onClick={()=>setType('PROGRESS')}>

          Cập nhật tiến độ

        </button>

      </div>

      <input
        required
        maxLength={200}
        value={title}
        disabled={busy}
        aria-label="Tiêu đề"
        placeholder={report?"Tiêu đề báo cáo...":"Tiêu đề bài viết..."}
        onChange={e=>setTitle(e.target.value)}
      />

      <textarea
        required
        rows={5}
        maxLength={2000}
        value={body}
        disabled={busy}
        aria-label="Nội dung"
        placeholder={report?"Công việc đã thực hiện và kết quả đạt được...":"Nội dung cập nhật chiến dịch..."}
        onChange={e=>setBody(e.target.value)}
      />

      <label className="ccactivity-publish">

  <input
    type="checkbox"
    checked={publishDemo}
    disabled={busy}
    onChange={e=>setPublishDemo(e.target.checked)}
  />

  <span>

    <strong>Công bố trên chiến dịch mẫu</strong>

    <small>
      Người xem chiến dịch có thể đọc nội dung này
      trong môi trường thử nghiệm.
      Không nhập dữ liệu cá nhân hoặc thông tin liên hệ.
    </small>

  </span>

</label>

      {notice&&<p role="status">{notice}</p>}

      {writeError&&
        <p role="alert">{writeError}</p>
      }

      <footer>

        <small>{body.length}/2000</small>

        <button
          type="submit"
          className="ccw-button ccw-primary"
          disabled={
            busy||unknown||!page||
            !title.trim()||!body.trim()
          }>

          {busy?'Đang lưu...':
              publishDemo?'Công bố bản mẫu':
              report?'Lưu báo cáo':'Lưu bài cập nhật'}

        </button>

      </footer>

    </form>

    <div className="ccca-heading">

      <h2>{report?"Lịch sử báo cáo":"Hoạt động gần đây"}</h2>

      <button
        type="button"
        className="ccw-button ccw-outline"
        disabled={busy}
        onClick={()=>refresh(v=>v+1)}>

        Tải lại

      </button>

    </div>

    {readError?

      <p className="cco-panel" role="alert">
        {readError}
      </p>

      :!page?

        <p role="status">Đang tải hoạt động...</p>

        :page.items.length===0?

          <p className="cco-panel">
            {report?"Chưa có báo cáo trong trang này.":"Chưa có bài cập nhật trong trang này."}
          </p>

          :page.items.map(item=>

            <article
              className="cco-panel ccca-entry"
              key={item.id}>

              <header>

                <span className="ccca-type">
                  {item.type==='ANNOUNCEMENT'
                    ?'Thông báo'
                    :item.type==='REPORT'?'Báo cáo':'Cập nhật tiến độ'}
                </span>

                <small>
                  {new Date(item.createdAt)
                    .toLocaleString('vi-VN')}
                </small>

              </header>

              <h3>{item.title}</h3>

              <p>{item.body}</p>

              <small>
  {item.published
    ?'Đã công bố bản mẫu'
    :'Bản nháp riêng tư'}
</small>

            </article>

          )

    }

    {page&&(cursor||page.nextCursor)&&

      <footer className="ccca-pager">

        <button
          type="button"
          disabled={!cursor||busy}
          onClick={()=>setCursor(null)}>
          Trang đầu
        </button>

        <button
          type="button"
          disabled={!page.nextCursor||busy}
          onClick={()=>setCursor(page.nextCursor)}>
          Trang sau
        </button>

      </footer>

    }

  </section>;
}

export function CampaignActivityWorkspace(props:{
  scope:string;
  orgId:string;
  campaignId:string;
}){

  const [tab,setTab]=useState<
    'activity'|'report'|'volunteers'
  >('activity');

  const [availability,setAvailability]=useState<
    VolunteerAvailability
  >('loading');

  const volunteerTab=
    availability==='available'||
    availability==='error';

  const selected=
    tab==='volunteers'&&!volunteerTab
      ?'activity':tab;

  return <div className="ccca-workspace">

    <nav
      className="ccca-types"
      aria-label="Quản lý hoạt động">

      <button
        type="button"
        aria-pressed={selected==='activity'}
        onClick={()=>setTab('activity')}>

        Bài cập nhật

      </button>

      <button
        type="button"
        aria-pressed={selected==='report'}
        onClick={()=>setTab('report')}>

        Báo cáo kết quả

      </button>

      {volunteerTab&&

        <button
          type="button"
          aria-pressed={selected==='volunteers'}
          onClick={()=>setTab('volunteers')}>

          Tình nguyện viên

        </button>

      }

    </nav>

    <div hidden={selected!=='activity'}>

      <CampaignActivityDrafts {...props}/>

    </div>

    <div hidden={selected!=='report'}>

      <CampaignActivityDrafts {...props} report/>

    </div>

    <div hidden={selected!=='volunteers'}>

      <CampaignVolunteerManagement

        {...props}

        visible={selected==='volunteers'}

        onAvailability={setAvailability}

      />

    </div>

  </div>;

}