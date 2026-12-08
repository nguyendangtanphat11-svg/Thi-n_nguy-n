// ORG-SIMPLE.04.2.14.4A-FIX.01

import {
  useCampaignRefresh
} from '../../features/organizations/campaign-sync';

// ORG-SIMPLE.04.2.13D

import {
  useContext,
  useEffect,
  useState
} from 'react';

import {request}
  from '../../features/community/workspace-api';

import {getApiErrorMessage}
  from '../../services/api-error';

import {DemoDonationScope}
  from './CampaignDemoDonation';

import './campaign-activity.css';

type Item={
  id:string;
  type:'ANNOUNCEMENT'|'PROGRESS'|'REPORT';
  title:string;
  body:string;
  createdAt:string;
};

type Feed={
  campaignId:string;
  organizationName:string;
  simulation:true;
  items:Item[];
};

const labels={
  ANNOUNCEMENT:'Thông báo',
  PROGRESS:'Cập nhật tiến độ',
  REPORT:'Báo cáo kết quả'
};

function ActivityFeed({
  scope,campaignId
}:{
  scope:string;
  campaignId:string;
}){

  const [data,setData]=useState<Feed>();
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [revision,refresh]=useState(0);
  useCampaignRefresh(campaignId,'activity',()=>refresh(n=>n+1));

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError('');
    setData(undefined);

    void request(

      '/campaigns/'+campaignId+'/demo-activity',

      scope,

      'GET',

      undefined,

      controller.signal

    ).then(value=>{

      const x=value as Feed;

      if(
        !x||
        x.campaignId!==campaignId||
        x.simulation!==true||
        typeof x.organizationName!=='string'||
        !Array.isArray(x.items)||
        x.items.length>20||
        x.items.some(i=>
          !i||
          typeof i.id!=='string'||
          !/^[AR]-[1-9][0-9]*$/.test(i.id)||
          !['ANNOUNCEMENT','PROGRESS','REPORT'].includes(i.type)||
          typeof i.title!=='string'||
          typeof i.body!=='string'||
          !Number.isFinite(Date.parse(i.createdAt))
        )
      ){
        throw new Error('Invalid activity response');
      }

      if(!controller.signal.aborted){
        setData(x);
      }

    }).catch(reason=>{

      if(!controller.signal.aborted){
        setError(getApiErrorMessage(reason));
      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return()=>controller.abort();

  },[scope,campaignId,revision]);

  useEffect(()=>{

    const eventName='cc:activity-changed:'+campaignId;

    function reload(){
      refresh(n=>n+1);
    }

    window.addEventListener(eventName,reload);

    return()=>window.removeEventListener(
      eventName,reload
    );

  },[campaignId]);

  return <section className="ccactivity-feed">

    <header className="ccactivity-heading">

      <h2>Hoạt động chiến dịch</h2>

      <button
        type="button"
        className="cccp-outline"
        disabled={loading}
        onClick={()=>refresh(v=>v+1)}>

        Tải lại

      </button>

    </header>

    {loading&&
      <p role="status">Đang tải hoạt động...</p>
    }

    {error&&
      <p role="alert">{error}</p>
    }

    {!loading&&data&&(

      data.items.length===0?

        <div className="ccactivity-empty">

          <strong>Chưa có hoạt động công bố</strong>

          <p>
            Các thông báo và báo cáo mẫu
            của tổ chức sẽ xuất hiện tại đây.
          </p>

        </div>

        :data.items.map(item=>

          <article
            key={item.id}
            className="ccactivity-post">

            <header>

              <span
                className="ccactivity-avatar"
                aria-hidden="true">

                {data.organizationName
                  .slice(0,1)
                  .toLocaleUpperCase('vi-VN')}

              </span>

              <div>

                <strong>
                  {data.organizationName}
                </strong>

                <small>

                  {new Date(item.createdAt)
                    .toLocaleString('vi-VN')}

                </small>

              </div>

            </header>

            <span className="ccactivity-type">

              {labels[item.type]}

            </span>

            <h3>{item.title}</h3>

            <p>{item.body}</p>

            <small>Nội dung chiến dịch mẫu</small>

          </article>

        )

    )}

    <small>
      Hiển thị tối đa 20 hoạt động mới nhất.
    </small>

  </section>;

}

export default function CampaignPublishedActivity({
  campaignId,isTest
}:{
  campaignId:string;
  isTest?:boolean;
}){

  const scope=useContext(DemoDonationScope);

  if(
    !import.meta.env.DEV||
    isTest!==true||
    !['localhost','127.0.0.1','[::1]']
      .includes(window.location.hostname)
  ){

    return <p>
      Chưa có hoạt động công khai được cung cấp.
    </p>;

  }

  if(!scope){
    return <p>Đăng nhập để xem hoạt động mẫu.</p>;
  }

  return <ActivityFeed

    key={scope+':'+campaignId}

    scope={scope}

    campaignId={campaignId}

  />;

}