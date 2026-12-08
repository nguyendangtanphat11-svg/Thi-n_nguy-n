// ORG-SIMPLE.04.2.14.4A-FIX.01

import {
  useCampaignRefresh
} from '../../features/organizations/campaign-sync';

// ORG-SIMPLE.04.2.13E-FIX.05

import {
  AccountAvatar as ManagedVolunteerAvatar
} from '../../features/community/AccountAvatar';

function managedVolunteerIdentity(value:unknown){

  if(!value||typeof value!=='object'){
    return null;
  }

  const item=value as {
    displayName?:unknown;
    userId?:unknown;
  };

  if(
    typeof item.displayName!=='string'||
    !item.displayName.trim()||
    item.displayName.length>100||
    typeof item.userId!=='string'||
    !/^[1-9][0-9]{0,19}$/.test(item.userId)
  ){
    return null;
  }

  return {
    name:item.displayName.trim(),
    userId:item.userId
  };

}

// ORG-SIMPLE.04.2.13C

import {useEffect,useState} from 'react';

import {request}
  from '../../features/community/workspace-api';

import {getApiErrorMessage}
  from '../../services/api-error';

type Status='ALL'|'REGISTERED'|'CANCELLED';

export type VolunteerAvailability=
  'loading'|'available'|'unavailable'|'error';

type Item={
  number:number;
  status:'REGISTERED'|'CANCELLED';
  updatedAt:string;
};

type Summary={
  campaignId:string;
  simulation:true;
  applicable:true;
  target:number;
  registered:number;
  cancelled:number;
  remaining:number;
  page:number;
  hasMore:boolean;
  items:Item[];
};

export default function CampaignVolunteerManagement({

  scope,
  orgId,
  campaignId,
  visible,
  onAvailability

}:{

  scope:string;
  orgId:string;
  campaignId:string;
  visible:boolean;
  onAvailability:(value:VolunteerAvailability)=>void;

}){

  const [data,setData]=useState<Summary>();
  const [status,setStatus]=useState<Status>('ALL');
  const [page,setPage]=useState(1);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [revision,refresh]=useState(0);
  useCampaignRefresh(campaignId,'volunteer',()=>refresh(n=>n+1));

  const path='/me/organizations/'+orgId+
    '/campaigns/'+campaignId+
    '/demo-volunteer-management';

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError('');
    setData(undefined);

    const query=new URLSearchParams({
      status,
      page:String(page)
    });

    void request(
      path+'?'+query,
      scope,
      'GET',
      undefined,
      controller.signal
    ).then(value=>{

      if(controller.signal.aborted)return;

      const x=value as (Omit<Summary,"applicable">&{applicable:boolean})|undefined;

      if(
        !x||
        x.campaignId!==campaignId||
        x.simulation!==true
      ){
        throw new Error('Invalid management response');
      }

      if(x.applicable===false){
        onAvailability('unavailable');
        return;
      }

      const validNumber=(n:unknown)=>
        typeof n==='number'&&
        Number.isSafeInteger(n)&&n>=0;

      if(
        x.applicable!==true||
        !validNumber(x.target)||
        x.target<=0||
        !validNumber(x.registered)||
        !validNumber(x.cancelled)||
        !validNumber(x.remaining)||
        x.remaining!==Math.max(0,x.target-x.registered)||
        x.page!==page||
        typeof x.hasMore!=='boolean'||
        !Array.isArray(x.items)||
        x.items.length>20||
        x.items.some(i=>
          !i||
          !validNumber(i.number)||
          !['REGISTERED','CANCELLED'].includes(i.status)||
          !Number.isFinite(Date.parse(i.updatedAt))
        )
      ){
        throw new Error('Invalid volunteer records');
      }

      setData({...x,applicable:true});

      onAvailability('available');

    }).catch(reason=>{

      if(!controller.signal.aborted){

        setError(getApiErrorMessage(reason));

        onAvailability('error');

      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return()=>controller.abort();

  },[
    path,scope,campaignId,status,page,
    revision,visible,onAvailability
  ]);

  useEffect(()=>{

    const eventName='cc:volunteer-changed:'+campaignId;

    function reload(){
      refresh(n=>n+1);
    }

    window.addEventListener(eventName,reload);

    return()=>window.removeEventListener(
      eventName,reload
    );

  },[campaignId]);

  const progress=data
    ?Math.min(100,data.registered/data.target*100)
    :0;

  return <section className="ccvm">

    <header className="ccvm-header">

      <h2>Quản lý tình nguyện viên</h2>

      <button
        type="button"
        disabled={loading}
        onClick={()=>refresh(v=>v+1)}>

        Tải lại

      </button>

    </header>

    <small>Đăng ký tình nguyện trực tuyến mô phỏng.</small>

    {loading&&
      <p role="status">Đang tải danh sách...</p>
    }

    {error&&
      <p role="alert">{error}</p>
    }

    {data&&!loading&&<>

      <div className="ccvm-stats">

        {[
          ['Mục tiêu',data.target],
          ['Đã đăng ký',data.registered],
          ['Còn lại',data.remaining],
          ['Đã hủy',data.cancelled]
        ].map(([label,count])=>

          <div key={label}>

            <small>{label}</small>

            <strong>{count}</strong>

          </div>

        )}

      </div>

      <div
        className="ccvol-progress"
        role="progressbar"
        aria-label="Tiến độ tuyển"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}>

        <span style={{
          width:progress+'%'
        }}/>

      </div>

      <small>
        Đã đạt {progress.toFixed(1)}% mục tiêu.
      </small>

      <div className="ccvm-filters">

        {([
          ['ALL','Tất cả'],
          ['REGISTERED','Đã đăng ký'],
          ['CANCELLED','Đã hủy']
        ] as const).map(([value,label])=>

          <button
            key={value}
            type="button"
            aria-pressed={status===value}
            onClick={()=>{

              setStatus(value);
              setPage(1);

            }}>

            {label}

          </button>

        )}

      </div>

      {!data.items.length?

        <p className="ccvm-empty">

          Không có lượt đăng ký phù hợp.

        </p>

        :data.items.map(item=>

          <article
            key={item.number}
            className="ccvm-member">

            <div className="ccvm-avatar">

  <ManagedVolunteerAvatar
    userId={
      managedVolunteerIdentity(item)?.userId
    }
    name={
      managedVolunteerIdentity(item)?.name
        ??'Tình nguyện viên'
    }
    size="md"
  />

</div>

            <div className="ccvm-person">

              <strong>

                {managedVolunteerIdentity(item)?.name
  ??'Tình nguyện viên #'+item.number}

              </strong>

              <small>

                {new Date(item.updatedAt)
                  .toLocaleString('vi-VN')}

              </small>

            </div>

            <span
              className="ccvm-status"
              data-status={item.status}>

              {item.status==='REGISTERED'
                ?'Đã đăng ký'
                :'Đã hủy'}

            </span>

          </article>

        )

      }

      <footer className="ccvm-header">

        <button
          type="button"
          disabled={page===1}
          onClick={()=>setPage(v=>v-1)}>

          Trang trước

        </button>

        <small>Trang {page}</small>

        <button
          type="button"
          disabled={!data.hasMore||page>=9999}
          onClick={()=>setPage(v=>v+1)}>

          Trang sau

        </button>

      </footer>

      <small>
        Danh sách mô phỏng chỉ đọc,
        không chứa thông tin liên hệ.
      </small>

    </>}

  </section>;

}