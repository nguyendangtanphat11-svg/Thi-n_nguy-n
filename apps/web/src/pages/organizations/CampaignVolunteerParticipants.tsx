// ORG-SIMPLE.04.2.14.4A-FIX.01

import {
  useCampaignRefresh
} from '../../features/organizations/campaign-sync';

// ORG-SIMPLE.04.2.13E-FINAL.1
// ORG-SIMPLE.04.2.13E-FINAL

import {
  useContext,
  useEffect,
  useState
} from 'react';

import {request}
  from '../../features/organizations/campaign-sync';

import {AccountAvatar}
  from '../../features/community/AccountAvatar';

import {DemoDonationScope}
  from './CampaignDemoDonation';

type Participant={
  number:number;
  displayName:string|null;
  userId:string|null;
  isOwn:boolean;
};

type Page={
  campaignId:string;
  simulation:true;
  page:number;
  registered:boolean;
  publicIdentity:boolean;
  hasMore:boolean;
  items:Participant[];
};

function parsePage(
  value:unknown,
  campaignId:string,
  page:number
):Page{

  const data=value as Page;

  if(
    !data||
    data.campaignId!==campaignId||
    data.simulation!==true||
    data.page!==page||
    typeof data.registered!=='boolean'||
    typeof data.publicIdentity!=='boolean'||
    typeof data.hasMore!=='boolean'||
    !Array.isArray(data.items)||
    data.items.length>20||
    data.items.some((item,index)=>
      !item||
      item.number!==(page-1)*20+index+1||
      typeof item.isOwn!=='boolean'||
      !(
        (
          item.displayName===null&&
          item.userId===null
        )||
        (
          typeof item.displayName==='string'&&
          item.displayName.trim().length>0&&
          item.displayName.length<=100&&
          typeof item.userId==='string'&&
          /^[1-9][0-9]{0,19}$/.test(item.userId)
        )
      )
    )
  ){
    throw new Error('Invalid participant data');
  }

  return data;
}

function ParticipantList({
  scope,
  campaignId
}:{
  scope:string;
  campaignId:string;
}){

  const [data,setData]=useState<Page|null>(null);
  const [page,setPage]=useState(1);
  const [revision,refresh]=useState(0);
  useCampaignRefresh(campaignId,'volunteer',()=>refresh(n=>n+1));
  const [error,setError]=useState('');
  

  const path='/campaigns/'+campaignId+
    '/demo-volunteers/participants';

  useEffect(()=>{

    const controller=new AbortController();

    setData(null);
    setError('');

    void request(
      path+'?page='+page,
      scope,
      'GET',
      undefined,
      controller.signal
    ).then(value=>{

      if(!controller.signal.aborted){
        setData(parsePage(value,campaignId,page));
      }

    }).catch(()=>{

      if(!controller.signal.aborted){
        setError('Không thể tải danh sách tình nguyện viên.');
      }

    });

    return ()=>controller.abort();

  },[path,scope,page,campaignId,revision]);

  return <section style={{
    display:'grid',
    gap:12,
    width:'100%',
    minWidth:0
  }}>

    <header style={{
      display:'flex',
      alignItems:'center',
      justifyContent:'space-between',
      gap:10
    }}>

      <strong>Danh sách thành viên</strong>

      <button
        type="button"
        className="cccp-outline"
        
        onClick={()=>refresh(n=>n+1)}>
        Tải lại
      </button>

    </header>

    {error&&<p role="alert">{error}</p>}

    {!data&&!error&&
      <p role="status">Đang tải danh sách...</p>
    }

    {data&&<>

      

      {!data.items.length&&
        <p>Chưa có tình nguyện viên tham gia.</p>
      }

      {data.items.map(item=>

        <article key={item.number} style={{
          display:'flex',
          gap:12,
          alignItems:'center',
          padding:'12px 0',
          borderBottom:'1px solid #e2e9e5'
        }}>

          <AccountAvatar
            userId={item.userId??undefined}
            name={item.displayName??'Tình nguyện viên'}
            own={item.isOwn}
            size="md"
          />

          <div style={{
            flex:1,
            minWidth:0
          }}>

            <strong style={{
              display:'block',
              overflowWrap:'break-word'
            }}>
              {item.displayName??'Tình nguyện viên ẩn danh'}
              {item.isOwn?' (Bạn)':''}
            </strong>

            <small>Đã đăng ký tham gia</small>

          </div>

        </article>
      )}

      <footer style={{
        display:'flex',
        alignItems:'center',
        justifyContent:'space-between',
        gap:10
      }}>

        <button
          type="button"
          className="cccp-outline"
          disabled={page===1}
          onClick={()=>setPage(n=>n-1)}>
          Trang trước
        </button>

        <small>Trang {page}</small>

        <button
          type="button"
          className="cccp-outline"
          disabled={!data.hasMore||page>=9999}
          onClick={()=>setPage(n=>n+1)}>
          Trang sau
        </button>

      </footer>

      <small>
        Tên thành viên hiển thị theo quyền riêng tư của hồ sơ.
      </small>

    </>}

  </section>;

}

export default function CampaignVolunteerParticipants({
  campaignId,
  isTest
}:{
  campaignId:string;
  isTest?:boolean|undefined;
}){

  const scope=useContext(DemoDonationScope);

  if(
    !import.meta.env.DEV||
    isTest!==true||
    !['localhost','127.0.0.1','[::1]']
      .includes(window.location.hostname)
  ){
    return <p>Danh sách chưa khả dụng.</p>;
  }

  if(!scope){
    return <p>Đăng nhập để xem danh sách người tham gia.</p>;
  }

  return <ParticipantList
    key={scope+':'+campaignId}
    scope={scope}
    campaignId={campaignId}
  />;

}