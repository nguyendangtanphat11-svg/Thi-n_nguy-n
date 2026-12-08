// ORG-SIMPLE.04.2.14.4A-FIX.01

import {
  useCampaignRefresh
} from '../../features/organizations/campaign-sync';

// ORG-SIMPLE.04.2.13B-FIX-V2

import {
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';

import {request}
  from '../../features/organizations/campaign-sync';

import {getApiErrorMessage}
  from '../../services/api-error';

import {DemoDonationScope}
  from './CampaignDemoDonation';

import {confirmDialog,showNotice}
  from '../../shared/site-dialog';

import './campaign-demo-donation.css';

type Mode='registration'|'status';

type Summary={
  campaignId:string;
  simulation:true;
  targetVolunteers:number;
  registeredCount:number;
  registered:boolean;
};

function parseSummary(
  value:unknown,
  campaignId:string
):Summary{

  const data=value as Summary;

  if(
    !data||
    data.campaignId!==campaignId||
    data.simulation!==true||
    !Number.isSafeInteger(data.targetVolunteers)||
    data.targetVolunteers<=0||
    !Number.isSafeInteger(data.registeredCount)||
    data.registeredCount<0||
    typeof data.registered!=='boolean'
  ){
    throw new Error('Invalid volunteer response');
  }

  return data;

}

function VolunteerForm({
  scope,campaignId,mode
}:{
  scope:string;
  campaignId:string;
  mode:Mode;
}){

  const [data,setData]=useState<Summary>();
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [revision,refresh]=useState(0);
  useCampaignRefresh(campaignId,'volunteer',()=>refresh(n=>n+1));

  const active=useRef<AbortController|null>(null);
  const mounted=useRef(false);
  const confirming=useRef(false);

  const path='/campaigns/'+campaignId+
    '/demo-volunteers';

  const eventName='cc:volunteer-changed:'+campaignId;

  useEffect(()=>{

    mounted.current=true;

    return()=>{
      mounted.current=false;
      active.current?.abort();
    };

  },[]);

  useEffect(()=>{

    function synchronize(){
      refresh(n=>n+1);
    }

    window.addEventListener(eventName,synchronize);

    return()=>window.removeEventListener(
      eventName,synchronize
    );

  },[eventName]);

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError('');

    void request(
      path,scope,'GET',undefined,
      controller.signal
    ).then(value=>{

      const result=parseSummary(value,campaignId);

      if(!controller.signal.aborted){
        setData(result);
      }

    }).catch(reason=>{

      if(!controller.signal.aborted){
        setData(undefined);
        setError(getApiErrorMessage(reason));
      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return()=>controller.abort();

  },[path,scope,campaignId,revision]);

  async function change(){

    if(
      mode!=='registration'||
      !data||busy||loading||
      active.current||confirming.current
    )return;

    const action=data.registered
      ?'CANCEL':'REGISTER';

    if(
      action==='REGISTER'&&
      data.registeredCount>=data.targetVolunteers
    )return;

    confirming.current=true;

    try{

      const confirmed=await confirmDialog(

        action==='REGISTER'
          ?'Xác nhận đăng ký tình nguyện mô phỏng?'
          :'Bạn có muốn hủy đăng ký?',

        {
          title:action==='REGISTER'
            ?'Đăng ký tham gia'
            :'Hủy đăng ký'
        }

      );

      if(!confirmed||!mounted.current)return;

    }finally{

      confirming.current=false;

    }

    if(!mounted.current||active.current)return;

    const controller=new AbortController();

    active.current=controller;

    setBusy(true);
    setError('');

    try{

      const result=parseSummary(
        await request(
          path,scope,'POST',{action},
          controller.signal
        ),
        campaignId
      );

      if(
        result.registered!==(action==='REGISTER')
      ){
        throw new Error('Invalid registration status');
      }

      if(controller.signal.aborted)return;

      setData(result);

      window.dispatchEvent(
        new Event(eventName)
      );

      await showNotice(
        result.registered
          ?'Đăng ký mô phỏng thành công.'
          :'Đã hủy đăng ký.',
        {kind:'success'}
      );

    }catch(reason){

      if(!controller.signal.aborted){

        setData(undefined);

        setError(
          getApiErrorMessage(reason)+
          ' Hãy tải lại để kiểm tra trạng thái.'
        );

      }

    }finally{

      if(active.current===controller){

        active.current=null;

        if(!controller.signal.aborted){
          setBusy(false);
        }

      }

    }

  }

  const remaining=data
    ?Math.max(
      0,data.targetVolunteers-data.registeredCount
    )
    :0;

  const progress=data
    ?Math.min(
      100,
      data.registeredCount/data.targetVolunteers*100
    )
    :0;

  return <section className="ccvol-fix">

    {loading&&
      <p role="status">Đang tải dữ liệu...</p>
    }

    {error&&<div role="alert">

      <p>{error}</p>

      <button
        type="button"
        className="ccvol-outline"
        disabled={busy||loading}
        onClick={()=>refresh(n=>n+1)}>

        Thử lại

      </button>

    </div>}

    {data&&!loading&&<>

      <div className="ccvol-summary">

        <small>Tiến độ tuyển tình nguyện viên</small>

        <div className="ccvol-number">

          <strong>{data.registeredCount}</strong>

          <span> / {data.targetVolunteers} người</span>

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

        <div className="ccvol-meta">

          <small>Còn {remaining} vị trí</small>

          <small>{progress.toFixed(1)}%</small>

        </div>

      </div>

      {data.registered&&

        <div className="ccvol-success">

          Bạn đã đăng ký tham gia mô phỏng.

        </div>

      }

      {mode==='registration'?

        <button
          type="button"
          className={data.registered
            ?'ccvol-outline'
            :'ccvol-primary'}
          disabled={
            busy||
            (!data.registered&&remaining===0)
          }
          onClick={()=>void change()}>

          {busy
            ?'Đang xử lý...'
            :data.registered
              ?'Hủy đăng ký'
              :remaining===0
                ?'Đã đủ số lượng'
                :'Đăng ký tham gia'}

        </button>

        :<div className="ccvol-personal">

          <strong>Trạng thái của bạn</strong>

          <p>
            {data.registered
              ?'Đã đăng ký'
              :'Chưa đăng ký'}
          </p>

        </div>

      }

      <small>
        Tình nguyện trực tuyến mô phỏng.
        Không phải đăng ký tham gia thực tế.
      </small>

    </>}

  </section>;

}

export default function CampaignVolunteerDemo({
  campaignId,
  isTest,
  mode='registration'
}:{
  campaignId:string;
  isTest?:boolean;
  mode?:Mode;
}){

  const scope=useContext(DemoDonationScope);

  const enabled=import.meta.env.DEV&&
    isTest===true&&
    ['localhost','127.0.0.1','[::1]']
      .includes(window.location.hostname);

  if(!enabled){
    return <p>Đăng ký tình nguyện chưa được mở.</p>;
  }

  if(!scope){
    return <p>Đăng nhập để đăng ký tham gia mô phỏng.</p>;
  }

  return <VolunteerForm
    key={scope+':'+campaignId+':'+mode}
    scope={scope}
    campaignId={campaignId}
    mode={mode}
  />;

}