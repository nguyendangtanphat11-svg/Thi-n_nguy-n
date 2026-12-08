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

  if(import.meta.env.PROD && isTest!==true){

    if(!scope){
      return <p>{'\u0110\u0103ng nh\u1eadp \u0111\u1ec3 tham gia chi\u1ebfn d\u1ecbch.'}</p>;
    }

    return <OfficialVolunteerForm
      key={scope+':official:'+campaignId+':'+mode}
      scope={scope}
      campaignId={campaignId}
      mode={mode}
    />;

  }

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

// PROD-03.2C.3B
type OfficialVolunteerSummary={
 campaignId:string;
 simulation:false;
 targetVolunteers:number;
 registeredCount:number;
 approvedCount:number;
 status:'PENDING'|'APPROVED'|'REJECTED'|'CANCELLED'|'REMOVED'|null;
 accepting:boolean;
};

function parseOfficialVolunteer(
 raw:unknown,
 campaignId:string
):OfficialVolunteerSummary{

 const x=raw as OfficialVolunteerSummary;

 if(
  !x||
  x.campaignId!==campaignId||
  x.simulation!==false||
  !Number.isSafeInteger(x.targetVolunteers)||
  x.targetVolunteers<=0||
  !Number.isSafeInteger(x.registeredCount)||
  x.registeredCount<0||
  !Number.isSafeInteger(x.approvedCount)||
  x.approvedCount<0||
  x.approvedCount>x.registeredCount||
  ![null,'PENDING','APPROVED','REJECTED','CANCELLED','REMOVED'].includes(x.status)||
  typeof x.accepting!=='boolean'
 ){
  throw new Error('Invalid official enrollment response');
 }

 return x;
}

function OfficialVolunteerForm({
 scope,campaignId,mode
}:{
 scope:string;
 campaignId:string;
 mode:Mode;
}){

 const [data,setData]=useState<OfficialVolunteerSummary>();
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [revision,refresh]=useState(0);

 const active=useRef<AbortController|null>(null);
 const mounted=useRef(false);

 const base='/me/campaign-registrations/'+campaignId;
 const path=base+'/enrollment';

 useCampaignRefresh(
  campaignId,'volunteer',()=>refresh(n=>n+1)
 );

 useEffect(()=>{

  mounted.current=true;

  return()=>{
   mounted.current=false;
   active.current?.abort();
  };

 },[]);

 useEffect(()=>{

  const controller=new AbortController();

  setLoading(true);
  setError('');

  void request(
   path,scope,'GET',undefined,controller.signal
  ).then(raw=>{

   if(!controller.signal.aborted){
    setData(parseOfficialVolunteer(raw,campaignId));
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

 const cancellable=
  data?.status==='PENDING'||data?.status==='APPROVED';

 async function change(){

  if(
   !data||active.current||loading||busy||
   mode!=='registration'||
   (!cancellable&&!data.accepting)
  )return;

  const controller=new AbortController();

  active.current=controller;
  setBusy(true);
  setError('');

  try{

   const confirmed=await confirmDialog(
    cancellable
     ?'B\u1ea1n c\u00f3 mu\u1ed1n h\u1ee7y \u0111\u0103ng k\u00fd?'
     :'G\u1eedi y\u00eau c\u1ea7u tham gia chi\u1ebfn d\u1ecbch?',
    {title:'X\u00e1c nh\u1eadn'}
   );

   if(!confirmed||!mounted.current)return;

   await request(
    cancellable?base+'/cancel':path,
    scope,'POST',{},
    controller.signal
   );

   if(!controller.signal.aborted){
    setData(undefined);
    refresh(n=>n+1);
   }

  }catch(reason){

   if(!controller.signal.aborted){
    setError(getApiErrorMessage(reason));
    setData(undefined);
   }

  }finally{

   if(active.current===controller){
    active.current=null;

    if(mounted.current){
     setBusy(false);
    }
   }

  }

 }

 const labels={
  PENDING:'Ch\u1edd t\u1ed5 ch\u1ee9c x\u00e9t duy\u1ec7t',
  APPROVED:'\u0110\u00e3 \u0111\u01b0\u1ee3c ch\u1ea5p nh\u1eadn',
  REJECTED:'\u0110\u00e3 b\u1ecb t\u1eeb ch\u1ed1i',
  CANCELLED:'\u0110\u00e3 h\u1ee7y',
  REMOVED:'\u0110\u00e3 b\u1ecb lo\u1ea1i kh\u1ecfi chi\u1ebfn d\u1ecbch'
 };

 const progress=data
  ?Math.min(100,data.approvedCount/data.targetVolunteers*100)
  :0;

 return <section className="ccvol-fix">

  {loading&&<p role="status">
   {'\u0110ang t\u1ea3i d\u1eef li\u1ec7u...'}
  </p>}

  {error&&<div role="alert">
   <p>{error}</p>
   <button
    type="button"
    className="ccvol-outline"
    disabled={busy||loading}
    onClick={()=>refresh(n=>n+1)}>
    {'Th\u1eed l\u1ea1i'}
   </button>
  </div>}

  {data&&!loading&&<>

   <div className="ccvol-summary">

    <small>
     {'T\u00ecnh nguy\u1ec7n vi\u00ean \u0111\u00e3 \u0111\u01b0\u1ee3c duy\u1ec7t'}
    </small>

    <div className="ccvol-number">
     <strong>{data.approvedCount}</strong>
     <span> / {data.targetVolunteers}</span>
    </div>

    <div
     className="ccvol-progress"
     role="progressbar"
     aria-valuemin={0}
     aria-valuemax={100}
     aria-valuenow={progress}>
     <span style={{width:progress+'%'}}/>
    </div>

    <div className="ccvol-meta">
     <small>
      {'C\u00f2n '}
      {Math.max(0,data.targetVolunteers-data.registeredCount)}
      {' v\u1ecb tr\u00ed'}
     </small>
     <small>{progress.toFixed(1)}%</small>
    </div>

   </div>

   <p>
    {data.status
     ?labels[data.status]
     :'Ch\u01b0a \u0111\u0103ng k\u00fd'}
   </p>

   {mode==='registration'&&
    (cancellable||data.accepting)&&
    <button
     type="button"
     className={cancellable?'ccvol-outline':'ccvol-primary'}
     disabled={busy}
     onClick={()=>void change()}>
     {busy
      ?'\u0110ang x\u1eed l\u00fd...'
      :cancellable
       ?'H\u1ee7y \u0111\u0103ng k\u00fd'
       :'\u0110\u0103ng k\u00fd tham gia'}
    </button>}

   {!cancellable&&!data.accepting&&data.status===null&&
    <small>
     {'Chi\u1ebfn d\u1ecbch hi\u1ec7n kh\u00f4ng nh\u1eadn \u0111\u0103ng k\u00fd m\u1edbi.'}
    </small>}

  </>}

 </section>;
}