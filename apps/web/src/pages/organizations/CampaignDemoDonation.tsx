// ORG-SIMPLE.04.2.14.4A-FIX.01

import {
  useCampaignRefresh
} from '../../features/organizations/campaign-sync';

// ORG-SIMPLE.04.2.13E-B
import {AccountAvatar} from '../../features/community/AccountAvatar';

// ORG-SIMPLE.04.2.13E-A
import {createPortal as createDonationHistoryPortal} from 'react-dom';

// ORG-SIMPLE.04.2.7C

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent
} from 'react';

import {request}
  from '../../features/organizations/campaign-sync';

import {getApiErrorMessage}
  from '../../services/api-error';

import {showNotice}
  from '../../shared/site-dialog';

import './campaign-demo-donation.css';
import './organization-marketplace-v2.css';

export const DemoDonationScope=
  createContext<string|null>(null);

type CampaignData={
  id:string;
  isTest?:boolean;
  contribution?:{
    campaignType?:string;
    targetAmount?:string|null;
  }|null;
};

type Summary={
  campaignId:string;
  simulation:true;
  targetAmount:string;
  totalAmount:string;
  donationCount:number;
  saved:boolean;
};

type Pending={
  publicIdentity:boolean;
  amount:string;
  requestId:string;
  referralCode?:string;
};


const money=(value:string|number|bigint)=>
  BigInt(value).toLocaleString('vi-VN')+' đ';

function parseSummary(
  value:unknown,
  campaignId:string,
  saved:boolean
):Summary{

  const data=value as Summary;

  if(
    !data||
    data.campaignId!==campaignId||
    data.simulation!==true||
    typeof data.targetAmount!=='string'||
    !/^[1-9][0-9]{0,17}$/.test(data.targetAmount)||
    typeof data.totalAmount!=='string'||
    !/^[0-9]{1,30}$/.test(data.totalAmount)||
    !Number.isSafeInteger(data.donationCount)||
    data.donationCount<0||
    data.saved!==saved
  ){

    throw new Error('Invalid donation response');

  }

  return data;

}


// ORG-SIMPLE.04.2.8

// ORG-SIMPLE.04.2.13E-FIX.04
type DonationHistoryItem={
  isOwn?:boolean;
  userId?:string|null;

  id:string;

  amount:string;

  displayName:string;

  createdAt:string;

};

type DonationHistoryPage={

  campaignId:string;

  simulation:true;

  items:DonationHistoryItem[];

  nextCursor:string|null;

};

function parseDonationHistory(

  value:unknown,

  campaignId:string

):DonationHistoryPage{

  const page=value as DonationHistoryPage;

  if(

    !page||

    page.campaignId!==campaignId||

    page.simulation!==true||

    !Array.isArray(page.items)||

    page.items.length>20||

    !(

      page.nextCursor===null||

      (

        typeof page.nextCursor==='string'&&

        /^[1-9][0-9]{0,19}$/.test(page.nextCursor)

      )

    )||

    page.items.some(item=>

      !item||

      typeof item.id!=='string'||

      !/^[1-9][0-9]{0,19}$/.test(item.id)||

      typeof item.amount!=='string'||

      !/^[1-9][0-9]{0,7}$/.test(item.amount)||

      Number(item.amount)<1000||

      Number(item.amount)>10000000||

      typeof item.displayName!=='string'||
      !item.displayName.trim()||
      item.displayName.length>100||

      (
        item.displayName==='Người ủng hộ ẩn danh'
          ?item.userId!=null
          :(
            typeof item.userId!=='string'||
            !/^[1-9][0-9]{0,19}$/.test(item.userId)
          )
      )||

      !Number.isFinite(Date.parse(item.createdAt))

    )

  ){

    throw new Error('Invalid donation history');

  }

  return page;

}

export function CampaignDonationHistory({
  campaignId,
  scope,
  donationCount,
  embedded=false
}:{
  campaignId:string;
  scope:string;
  donationCount:number;
  embedded?:boolean;
}){

  const [open,setOpen]=useState(embedded);

  const [page,setPage]=
    useState<DonationHistoryPage>();

  const [cursor,setCursor]=
    useState<string|null>(null);

  const [error,setError]=useState('');

  const [revision,refresh]=useState(0);
  useCampaignRefresh(campaignId,'donation',()=>refresh(n=>n+1));

  useEffect(()=>{

    if(!open)return;

    const controller=new AbortController();

    setPage(undefined);

    setError('');

    const path=

      '/campaigns/'+campaignId+

      '/demo-donations/history'+

      (

        cursor

          ?'?beforeId='+encodeURIComponent(cursor)

          :''

      );

    void request(

      path,

      scope,

      'GET',

      undefined,

      controller.signal

    ).then(value=>{

      const result=parseDonationHistory(

        value,campaignId

      );

      if(!controller.signal.aborted){

        setPage(result);

      }

    }).catch(reason=>{

      if(!controller.signal.aborted){

        setError(getApiErrorMessage(reason));

      }

    });

    return()=>controller.abort();

  },[campaignId,scope,open,cursor,revision,donationCount]);

  return <section className="ccdh">
    {embedded?
      <header className="ccdh-tab-heading">
        <strong>
          {donationCount.toLocaleString('vi-VN')} lượt ủng hộ
        </strong>
      </header>
      :
<button

      className="ccdh-toggle"

      type="button"

      aria-expanded={open}

      onClick={()=>{

        setCursor(null);

        setOpen(v=>!v);

      }}>

      <strong>Danh sách ủng hộ</strong>

      <span>{donationCount} lượt {open?'−':'+'}</span>

    </button>
    }

    {open&&<>

      <small>

        Lịch sử đóng góp mô phỏng.

        Bạn có thể xem danh tính của mình. Danh tính người khác tuân theo quyền công khai.

      </small>

      {error?

        <div role="alert">

          <p>{error}</p>

          <button

            type="button"

            onClick={()=>refresh(v=>v+1)}>

            Tải lại

          </button>

        </div>

        :!page?

          <p role="status">Đang tải danh sách...</p>

          :page.items.length===0?

            <p className="ccdh-empty">

              Chưa có lượt ủng hộ nào.

            </p>

            :<div className="ccdh-list">

              {page.items.map(item=>

                <article

                  key={item.id}

                  className="ccdh-row">

                  <div className="ccdh-avatar">
  <AccountAvatar
    userId={
      item.displayName==='Người ủng hộ ẩn danh'
        ?undefined
        :item.userId??undefined
    }
    name={item.displayName}
    size="md"
  />
</div>

                  <div className="ccdh-person">

                    <strong>{item.displayName}</strong>
{item.isOwn===true&&
  <small style={{
    color:'#16664f',
    fontWeight:600
  }}>
    Khoản ủng hộ của bạn
  </small>
}

                    <small>

                      {new Date(item.createdAt)
                        .toLocaleString('vi-VN')}

                    </small>

                  </div>

                  <strong className="ccdh-amount">

                    +{money(item.amount)}

                  </strong>

                </article>

              )}

            </div>

      }

      {page&&(cursor||page.nextCursor)&&

        <div className="ccdh-pagination">

          <button

            type="button"

            disabled={!cursor}

            onClick={()=>setCursor(null)}>

            Trang đầu

          </button>

          <button

            type="button"

            disabled={!page.nextCursor}

            onClick={()=>setCursor(page.nextCursor)}>

            Trang tiếp

          </button>

        </div>

      }

    </>}

  </section>;

}

function DonationForm({
  campaignId,
  scope,
  historyTarget
}:{
  campaignId:string;
  scope:string;
  historyTarget?:HTMLElement|null|undefined;
}){

  const [open,setOpen]=useState(false);

  const [amount,setAmount]=useState('100000');
  const [demoName,setDemoName]=useState('');
  const [demoEmail,setDemoEmail]=useState('');
  const [demoMessage,setDemoMessage]=useState('');
  const [qrAmount,setQrAmount]=useState<string|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=dialog.current;
    if(open&&el&&!el.open)el.showModal();
    if(!open&&el?.open)el.close();
    return()=>{if(el?.open)el.close();};
  },[open]);

  const [summary,setSummary]=useState<Summary>();

  const [loading,setLoading]=useState(true);

  const [busy,setBusy]=useState(false);

  const [error,setError]=useState('');

  const [revision,refresh]=useState(0);
  useCampaignRefresh(campaignId,'donation',()=>refresh(n=>n+1));

  const [pending,setPending]=useState<Pending|null>(null);

  const [publicIdentity,setPublicIdentity]=
    useState(false);

  const active=useRef<AbortController|null>(null);

  const path=
    '/campaigns/'+campaignId+'/demo-donations';

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError('');

    void request(
      path,
      scope,
      'GET',
      undefined,
      controller.signal
    ).then(value=>{

      const result=parseSummary(
        value,campaignId,false
      );

      if(!controller.signal.aborted){
        setSummary(result);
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

  },[path,scope,campaignId,revision]);

  useEffect(
    ()=>()=>active.current?.abort(),
    []
  );

  const valid=
    /^[0-9]+$/.test(amount)&&
    Number.isSafeInteger(Number(amount))&&
    Number(amount)>=1000&&
    Number(amount)<=10000000;

  const percent=summary
    ?BigInt(summary.totalAmount)*1000n/
      BigInt(summary.targetAmount)
    :0n;

  const progress=Number(
    percent>1000n?1000n:percent
  )/10;

  const percentLabel=
    (percent/10n).toString()+'.'+
    (percent%10n).toString()+'%';

  async function submit(
    event:FormEvent<HTMLFormElement>
  ){

    event.preventDefault();

    if(
      active.current||
      loading||
      !summary||
      (!pending&&(!valid||qrAmount!==amount))
    ){
      return;
    }

    const controller=new AbortController();

    active.current=controller;

    setBusy(true);
    setError('');

    // Retry an uncertain request with the same ID.

    const submission:Pending=pending??{
      publicIdentity: publicIdentity,
      amount,
      requestId:crypto.randomUUID(),
      referralCode:currentReferral()
    };

    setPending(submission);

    try{

      const response=await request(

        path,

        scope,

        'POST',

        submission,

        controller.signal

      );

      const result=parseSummary(
        response,campaignId,true
      );

      if(controller.signal.aborted)return;

      setSummary(result);

      setPending(null);

      setOpen(false);
      setQrAmount(null);setDemoName('');setDemoEmail('');setDemoMessage('');

      await showNotice(

        'Đã ghi nhận '+
        money(submission.amount)+
        ' đóng góp mô phỏng.',

        {
          title:'Ủng hộ thành công',
          kind:'success'
        }

      );

    }catch(reason){

      if(!controller.signal.aborted){

        setError(
          getApiErrorMessage(reason)+
          ' Hãy thử lại cùng yêu cầu để tránh ghi trùng.'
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

  function closeDemo(){
    if(busy||pending)return;
    setOpen(false);setQrAmount(null);setDemoName('');setDemoEmail('');setDemoMessage('');
  }
  return <section className="ccdd-v2">

    <div className="ccdd-summary">

      <small>Tổng đóng góp mô phỏng</small>

      <strong>
        {summary?money(summary.totalAmount):'—'}
      </strong>

      <div
        className="ccdd-progress"
        role="progressbar"
        aria-label="Tiến độ mô phỏng"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={
          summary?progress:undefined
        }>

        <span style={{
          width:progress+'%'
        }}/>

      </div>

      <div className="ccdd-meta">

        <small>

          {summary
            ?summary.donationCount+' lượt ủng hộ'
            :'Chưa có dữ liệu'}

        </small>

        <small>
          {summary?percentLabel:'—'}
        </small>

      </div>

      {summary&&

        <small>

          Mục tiêu: {money(summary.targetAmount)}

        </small>

      }

    </div>

    {loading&&

      <small role="status">
        Đang tải dữ liệu...
      </small>

    }

    {error&&

      <p role="alert" style={{color:'#b42318'}}>

        {error}

      </p>

    }

    {!pending&&

      <button
        type="button"
        disabled={busy||loading}
        onClick={()=>{

          setLoading(true);

          refresh(n=>n+1);

        }}>

        Cập nhật tiến độ

      </button>

    }

    {!open&&

      <button
        type="button"
        className="ccdd-primary"
        disabled={
          busy||loading||!summary||!!error
        }
        onClick={()=>setOpen(true)}>

        Ủng hộ mô phỏng

      </button>

    }

    <dialog ref={dialog} className="ccorg-r3-donation-dialog" aria-labelledby="ccorg-r3-donation-title" onCancel={event=>{event.preventDefault();closeDemo();}}>
      <div className="ccorg-r3-donation-layout">
        <form className="ccorg-r3-donation-form" onSubmit={event=>{
          if(!pending&&qrAmount!==amount){event.preventDefault();if(valid)setQrAmount(amount);return;}
          void submit(event);
        }}>
          <header><button type="button" className="ccorg-r3-mobile-close" aria-label="Đóng form ủng hộ" disabled={busy||!!pending} onClick={closeDemo}>×</button><small>COMMUNITY CONNECT · DEMO</small><h2 id="ccorg-r3-donation-title">Ủng hộ chiến dịch</h2><p>Lan tỏa yêu thương bằng trải nghiệm đóng góp mô phỏng.</p></header>
          <label>Số tiền mô phỏng (VND)<input inputMode="numeric" maxLength={8} required value={amount} disabled={busy||!!pending} onChange={e=>{setAmount(e.target.value.replace(/\D/g,''));setQrAmount(null);}}/></label>
          <div className="ccdd-presets">{[10000,20000,50000,100000,200000,500000].map(n=><button key={n} type="button" disabled={busy||!!pending} aria-pressed={amount===String(n)} onClick={()=>{setAmount(String(n));setQrAmount(null);}}>{money(n)}</button>)}</div>
          <label>Lời chúc (tùy chọn)<textarea rows={2} maxLength={300} value={demoMessage} disabled={busy||!!pending} onChange={e=>setDemoMessage(e.target.value)} placeholder="Lời nhắn minh họa..."/></label>
          <h3>Thông tin minh họa</h3>
          <label>Họ và tên (tùy chọn)<input maxLength={100} value={demoName} disabled={busy||!!pending} onChange={e=>setDemoName(e.target.value)} placeholder="Tên mẫu" autoComplete="off"/></label>
          <label>Email (tùy chọn)<input type="email" maxLength={150} value={demoEmail} disabled={busy||!!pending} onChange={e=>setDemoEmail(e.target.value)} placeholder="demo@example.com" autoComplete="off"/></label>
          <small>Tên, email và lời chúc chỉ dùng minh họa trên form, không gửi hoặc lưu. Không cần nhập thông tin thật.</small>
          <label className="ccorg-r3-anonymous"><input type="checkbox" checked={!publicIdentity} disabled={busy||!!pending} onChange={e=>setPublicIdentity(!e.target.checked)}/><span>Ủng hộ ẩn danh</span></label>
          {!publicIdentity?null:<small>Tên và ảnh đại diện tài khoản chỉ hiển thị theo chính sách quyền riêng tư hiện có.</small>}
          {error&&<p role="alert" className="ccorg-r3-error">{error}</p>}
          {pending&&<small>Yêu cầu chưa xác nhận: {money(pending.amount)}. Thử lại cùng mã yêu cầu để tránh ghi trùng.</small>}
          <button type="submit" className="ccdd-primary" disabled={busy||loading||!summary||(!pending&&!valid)}>{busy?'Đang xử lý…':pending?'Thử lại yêu cầu':qrAmount===amount?'Xác nhận ủng hộ mô phỏng':'Tạo mã QR mô phỏng'}</button>
          <small>Không phát sinh giao dịch tiền thật. Tạo QR không ghi nhận đóng góp.</small>
        </form>
        <aside className="ccorg-r3-qr-panel">
          <button type="button" className="ccorg-r3-close" aria-label="Đóng form ủng hộ" disabled={busy||!!pending} onClick={closeDemo}>×</button>
          <span className="ccorg-r3-qr-kicker">TRẢI NGHIỆM MÔ PHỎNG</span><h2>Quét mã QR demo</h2>
          <div className="ccorg-r3-qr-card">
            {qrAmount&&qrAmount===amount?<svg viewBox="0 0 33 33" role="img" aria-label="QR chứa thông báo demo, không phải mã thanh toán" shapeRendering="crispEdges"><rect width="33" height="33" fill="white"/><path d="M4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM12 4h1v1h-1zM14 4h1v1h-1zM15 4h1v1h-1zM17 4h1v1h-1zM20 4h1v1h-1zM22 4h1v1h-1zM23 4h1v1h-1zM24 4h1v1h-1zM25 4h1v1h-1zM26 4h1v1h-1zM27 4h1v1h-1zM28 4h1v1h-1zM4 5h1v1h-1zM10 5h1v1h-1zM12 5h1v1h-1zM13 5h1v1h-1zM16 5h1v1h-1zM17 5h1v1h-1zM18 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM4 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM14 6h1v1h-1zM18 6h1v1h-1zM19 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM25 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM15 7h1v1h-1zM16 7h1v1h-1zM22 7h1v1h-1zM24 7h1v1h-1zM25 7h1v1h-1zM26 7h1v1h-1zM28 7h1v1h-1zM4 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM10 8h1v1h-1zM14 8h1v1h-1zM15 8h1v1h-1zM16 8h1v1h-1zM17 8h1v1h-1zM18 8h1v1h-1zM19 8h1v1h-1zM20 8h1v1h-1zM22 8h1v1h-1zM24 8h1v1h-1zM25 8h1v1h-1zM26 8h1v1h-1zM28 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM13 9h1v1h-1zM14 9h1v1h-1zM15 9h1v1h-1zM19 9h1v1h-1zM22 9h1v1h-1zM28 9h1v1h-1zM4 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM23 10h1v1h-1zM24 10h1v1h-1zM25 10h1v1h-1zM26 10h1v1h-1zM27 10h1v1h-1zM28 10h1v1h-1zM12 11h1v1h-1zM13 11h1v1h-1zM16 11h1v1h-1zM17 11h1v1h-1zM19 11h1v1h-1zM4 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM9 12h1v1h-1zM10 12h1v1h-1zM11 12h1v1h-1zM15 12h1v1h-1zM17 12h1v1h-1zM22 12h1v1h-1zM25 12h1v1h-1zM27 12h1v1h-1zM28 12h1v1h-1zM5 13h1v1h-1zM6 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h1v1h-1zM12 13h1v1h-1zM18 13h1v1h-1zM22 13h1v1h-1zM24 13h1v1h-1zM25 13h1v1h-1zM26 13h1v1h-1zM4 14h1v1h-1zM6 14h1v1h-1zM7 14h1v1h-1zM8 14h1v1h-1zM9 14h1v1h-1zM10 14h1v1h-1zM11 14h1v1h-1zM12 14h1v1h-1zM13 14h1v1h-1zM15 14h1v1h-1zM16 14h1v1h-1zM18 14h1v1h-1zM19 14h1v1h-1zM20 14h1v1h-1zM21 14h1v1h-1zM22 14h1v1h-1zM24 14h1v1h-1zM25 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM5 15h1v1h-1zM7 15h1v1h-1zM8 15h1v1h-1zM9 15h1v1h-1zM11 15h1v1h-1zM13 15h1v1h-1zM15 15h1v1h-1zM16 15h1v1h-1zM18 15h1v1h-1zM21 15h1v1h-1zM23 15h1v1h-1zM25 15h1v1h-1zM26 15h1v1h-1zM27 15h1v1h-1zM28 15h1v1h-1zM4 16h1v1h-1zM5 16h1v1h-1zM6 16h1v1h-1zM7 16h1v1h-1zM10 16h1v1h-1zM11 16h1v1h-1zM14 16h1v1h-1zM15 16h1v1h-1zM16 16h1v1h-1zM17 16h1v1h-1zM20 16h1v1h-1zM21 16h1v1h-1zM22 16h1v1h-1zM23 16h1v1h-1zM27 16h1v1h-1zM28 16h1v1h-1zM5 17h1v1h-1zM8 17h1v1h-1zM9 17h1v1h-1zM11 17h1v1h-1zM12 17h1v1h-1zM13 17h1v1h-1zM15 17h1v1h-1zM16 17h1v1h-1zM17 17h1v1h-1zM19 17h1v1h-1zM20 17h1v1h-1zM21 17h1v1h-1zM25 17h1v1h-1zM27 17h1v1h-1zM5 18h1v1h-1zM6 18h1v1h-1zM8 18h1v1h-1zM10 18h1v1h-1zM11 18h1v1h-1zM12 18h1v1h-1zM15 18h1v1h-1zM18 18h1v1h-1zM19 18h1v1h-1zM20 18h1v1h-1zM23 18h1v1h-1zM24 18h1v1h-1zM25 18h1v1h-1zM27 18h1v1h-1zM4 19h1v1h-1zM6 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM12 19h1v1h-1zM14 19h1v1h-1zM15 19h1v1h-1zM18 19h1v1h-1zM20 19h1v1h-1zM21 19h1v1h-1zM22 19h1v1h-1zM23 19h1v1h-1zM27 19h1v1h-1zM6 20h1v1h-1zM8 20h1v1h-1zM9 20h1v1h-1zM10 20h1v1h-1zM12 20h1v1h-1zM14 20h1v1h-1zM18 20h1v1h-1zM19 20h1v1h-1zM20 20h1v1h-1zM21 20h1v1h-1zM22 20h1v1h-1zM23 20h1v1h-1zM24 20h1v1h-1zM25 20h1v1h-1zM27 20h1v1h-1zM12 21h1v1h-1zM20 21h1v1h-1zM24 21h1v1h-1zM28 21h1v1h-1zM4 22h1v1h-1zM5 22h1v1h-1zM6 22h1v1h-1zM7 22h1v1h-1zM8 22h1v1h-1zM9 22h1v1h-1zM10 22h1v1h-1zM12 22h1v1h-1zM16 22h1v1h-1zM20 22h1v1h-1zM22 22h1v1h-1zM24 22h1v1h-1zM25 22h1v1h-1zM26 22h1v1h-1zM4 23h1v1h-1zM10 23h1v1h-1zM12 23h1v1h-1zM15 23h1v1h-1zM18 23h1v1h-1zM20 23h1v1h-1zM24 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM7 24h1v1h-1zM8 24h1v1h-1zM10 24h1v1h-1zM14 24h1v1h-1zM19 24h1v1h-1zM20 24h1v1h-1zM21 24h1v1h-1zM22 24h1v1h-1zM23 24h1v1h-1zM24 24h1v1h-1zM25 24h1v1h-1zM4 25h1v1h-1zM6 25h1v1h-1zM7 25h1v1h-1zM8 25h1v1h-1zM10 25h1v1h-1zM12 25h1v1h-1zM13 25h1v1h-1zM14 25h1v1h-1zM17 25h1v1h-1zM19 25h1v1h-1zM21 25h1v1h-1zM22 25h1v1h-1zM26 25h1v1h-1zM27 25h1v1h-1zM28 25h1v1h-1zM4 26h1v1h-1zM6 26h1v1h-1zM7 26h1v1h-1zM8 26h1v1h-1zM10 26h1v1h-1zM12 26h1v1h-1zM14 26h1v1h-1zM15 26h1v1h-1zM16 26h1v1h-1zM18 26h1v1h-1zM19 26h1v1h-1zM23 26h1v1h-1zM24 26h1v1h-1zM26 26h1v1h-1zM27 26h1v1h-1zM4 27h1v1h-1zM10 27h1v1h-1zM15 27h1v1h-1zM16 27h1v1h-1zM19 27h1v1h-1zM20 27h1v1h-1zM23 27h1v1h-1zM24 27h1v1h-1zM26 27h1v1h-1zM28 27h1v1h-1zM4 28h1v1h-1zM5 28h1v1h-1zM6 28h1v1h-1zM7 28h1v1h-1zM8 28h1v1h-1zM9 28h1v1h-1zM10 28h1v1h-1zM12 28h1v1h-1zM13 28h1v1h-1zM14 28h1v1h-1zM18 28h1v1h-1zM20 28h1v1h-1zM21 28h1v1h-1zM23 28h1v1h-1zM24 28h1v1h-1zM28 28h1v1h-1z" fill="#123b2c"/></svg>:<div className="ccorg-r3-qr-placeholder">▦<small>Chọn số tiền và tạo QR</small></div>}
            <strong>MÃ QR MÔ PHỎNG</strong><small>Không dùng để chuyển khoản hoặc thanh toán.</small>
          </div>
          <div className="ccorg-r3-qr-info"><h3>Thông tin mô phỏng</h3><dl><div><dt>Số tiền</dt><dd>{qrAmount===amount?money(amount):'—'}</dd></div><div><dt>Loại giao dịch</dt><dd>Demo nội bộ</dd></div><div><dt>Nội dung QR</dt><dd>Thông báo demo cố định</dd></div><div><dt>Trạng thái</dt><dd>{qrAmount===amount?'Chờ xác nhận mô phỏng':'Chưa tạo QR'}</dd></div></dl></div>
          <p>Không có ngân hàng, số tài khoản hoặc dữ liệu cá nhân trong mã QR. Xác nhận riêng để cập nhật tiến độ demo.</p>
        </aside>
      </div>
    </dialog>

    {summary&&

      <>

        

{historyTarget===undefined
  ? <CampaignDonationHistory
      campaignId={campaignId}
      scope={scope}
      donationCount={summary.donationCount}
    />
  : historyTarget
    ? createDonationHistoryPortal(
        <CampaignDonationHistory
          key={scope+':'+campaignId}
          campaignId={campaignId}
          scope={scope}
          donationCount={summary.donationCount}
          embedded
        />,
        historyTarget
      )
    : null
}

        <CampaignReferral
          key={scope+':'+campaignId}
          scope={scope}
          campaignId={campaignId}
        />

      </>

    }

    <small>

      Dữ liệu đóng góp mô phỏng được lưu riêng
      trong hệ thống. Không phát sinh giao dịch
      hoặc thanh toán thật.

    </small>

  </section>;

}

export default function CampaignDemoDonation({
  campaign,
  historyTarget
}:{
  campaign:CampaignData;
  historyTarget?:HTMLElement|null|undefined;
}){

  const scope=useContext(DemoDonationScope);

  const local=import.meta.env.DEV&&
    ['localhost','127.0.0.1','[::1]']
      .includes(window.location.hostname);

  if(
    !local||
    campaign.isTest!==true||
    campaign.contribution?.campaignType!=='FUNDRAISING'
  ){

    return <button
      className="ccdd-primary"
      type="button"
      disabled>

      Ủng hộ chưa khả dụng

    </button>;

  }

  if(!scope){

    return <small>

      Đăng nhập để sử dụng chức năng
      ủng hộ mô phỏng.

    </small>;

  }

  return <DonationForm
    key={scope+':'+campaign.id}
    historyTarget={historyTarget}

    campaignId={campaign.id}

    scope={scope}

  />;

}

// ORG-SIMPLE.04.2.9

type ReferralSummary={
  campaignId:string;
  simulation:true;
  code:string|null;
  totalAmount:string;
  donationCount:number;
};

const referralPattern=
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function currentReferral(){

  const value=new URLSearchParams(
    window.location.search
  ).get('ref');

  return value&&referralPattern.test(value)
    ?value.toLowerCase()
    :undefined;

}

function parseReferral(
  value:unknown,
  campaignId:string
):ReferralSummary{

  const r=value as ReferralSummary;

  if(
    !r||
    r.campaignId!==campaignId||
    r.simulation!==true||
    !(r.code===null||
      (typeof r.code==='string'&&
       referralPattern.test(r.code)))||
    typeof r.totalAmount!=='string'||
    !/^[0-9]{1,30}$/.test(r.totalAmount)||
    !Number.isSafeInteger(r.donationCount)||
    r.donationCount<0
  ){
    throw new Error('Invalid referral response');
  }

  return r;

}

function CampaignReferral({
  scope,campaignId
}:{
  scope:string;
  campaignId:string;
}){

  const [open,setOpen]=useState(false);
  const [data,setData]=useState<ReferralSummary>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const active=useRef<AbortController|null>(null);

  const path='/campaigns/'+campaignId+
    '/demo-donations/referral';

  const link=data?.code
    ?window.location.origin+
      '/campaigns/'+campaignId+
      '?ref='+encodeURIComponent(data.code)
    :'';

  useEffect(()=>()=>active.current?.abort(),[]);

  async function load(create=false){

    if(active.current)return;

    const controller=new AbortController();

    active.current=controller;

    setBusy(true);
    setError('');

    try{

      const result=await request(
        path,
        scope,
        create?'POST':'GET',
        create?{}:undefined,
        controller.signal
      );

      const parsed=parseReferral(
        result,campaignId
      );

      if(!controller.signal.aborted){
        setData(parsed);
      }

    }catch(reason){

      if(!controller.signal.aborted){
        setError(getApiErrorMessage(reason));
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

  useCampaignRefresh(
    campaignId,
    'donation',
    ()=>{
      if(open)void load();
    },
    open&&!busy
  );

  async function copyLink(){

    if(!link)return;

    try{

      await navigator.clipboard.writeText(link);

      await showNotice(
        'Đã sao chép liên kết chiến dịch mẫu.',
        {kind:'success'}
      );

    }catch{

      setError(
        'Không thể sao chép tự động. Hãy sao chép liên kết bên dưới.'
      );

    }

  }

  return <section className="ccref">

    <button
      type="button"
      className="ccref-toggle"
      aria-expanded={open}
      disabled={busy}
      onClick={()=>{

        const next=!open;

        setOpen(next);

        if(next)void load();

      }}>

      Đồng hành gây quỹ

      <span>{open?'−':'+'}</span>

    </button>

    {open&&<>

      <p>
        Chia sẻ chiến dịch và theo dõi kết quả
        đóng góp mô phỏng qua liên kết riêng.
      </p>

      {error&&<p role="alert">{error}</p>}

      {busy&&<small role="status">
        Đang tải dữ liệu...
      </small>}

      {!data?.code?

        <button
          type="button"
          className="ccdd-primary"
          disabled={busy||!data}
          onClick={()=>void load(true)}>

          Tạo liên kết đồng hành

        </button>

        :<>

          <div className="ccref-stats">

            <div>

              <small>Lượt ủng hộ qua giới thiệu</small>

              <strong>{data.donationCount}</strong>

            </div>

            <div>

              <small>Tổng đóng góp mô phỏng</small>

              <strong>{money(data.totalAmount)}</strong>

            </div>

          </div>

          <label>

            Liên kết giới thiệu

            <input
              readOnly
              value={link}
              onFocus={e=>e.target.select()}
            />

          </label>

          <button
            type="button"
            className="ccdd-primary"
            onClick={()=>void copyLink()}>

            Sao chép liên kết

          </button>

        </>

      }

      <button
        type="button"
        disabled={busy}
        onClick={()=>void load()}>

        Cập nhật kết quả

      </button>

      <small>

        Chỉ dùng dữ liệu mô phỏng.
        Không có tiền thưởng hoặc hoa hồng.

      </small>

    </>}

  </section>;

}



// ORG-SIMPLE.04.2.11

type LedgerItem={
  id:string;
  kind:'INCOME'|'EXPENSE';
  purpose:string;
  amount:string;
  createdAt:string;
};

type Ledger={
  campaignId:string;
  simulation:true;
  canWrite:boolean;
  saved:boolean;
  totalIncome:string;
  totalExpense:string;
  balance:string;
  items:LedgerItem[];
};

function parseLedger(
  value:unknown,
  campaignId:string,
  saved:boolean
):Ledger{

  const x=value as Ledger;
  const numeric=(v:unknown)=>
    typeof v==='string'&&/^[0-9]{1,30}$/.test(v);

  if(
    !x||
    x.campaignId!==campaignId||
    x.simulation!==true||
    typeof x.canWrite!=='boolean'||
    x.saved!==saved||
    !numeric(x.totalIncome)||
    !numeric(x.totalExpense)||
    !numeric(x.balance)||
    !Array.isArray(x.items)||
    x.items.length>5000||
    x.items.some(i=>
      !i||
      typeof i.id!=='string'||
      !/^(IN|OUT)-[1-9][0-9]*$/.test(i.id)||
      !['INCOME','EXPENSE'].includes(i.kind)||
      i.id.startsWith('IN-')!==(i.kind==='INCOME')||
      typeof i.purpose!=='string'||
      !numeric(i.amount)||
      BigInt(i.amount)<1000n||
      BigInt(i.amount)>10000000n||
      !Number.isFinite(Date.parse(i.createdAt))
    )
  ){
    throw new Error('Invalid ledger response');
  }

  const income=x.items.reduce(
    (sum,i)=>sum+(i.kind==='INCOME'
      ?BigInt(i.amount):0n),0n
  );

  const expense=x.items.reduce(
    (sum,i)=>sum+(i.kind==='EXPENSE'
      ?BigInt(i.amount):0n),0n
  );

  if(
    new Set(x.items.map(i=>i.id)).size!==x.items.length||
    income!==BigInt(x.totalIncome)||
    expense!==BigInt(x.totalExpense)||
    income-expense!==BigInt(x.balance)
  ){
    throw new Error('Invalid ledger totals');
  }

  return x;
}

export function CampaignFinanceLedger({
  scope,campaignId
}:{
  scope:string;
  campaignId:string;
}){

  const [data,setData]=useState<Ledger>();
  const [purpose,setPurpose]=useState('');
  const [amount,setAmount]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [revision,refresh]=useState(0);
  useCampaignRefresh(campaignId,'donation',()=>refresh(n=>n+1));
  const [filter,setFilter]=
    useState<'ALL'|'INCOME'|'EXPENSE'>('ALL');
  const [visible,setVisible]=useState(20);

  const [pending,setPending]=useState<{
    purpose:string;
    amount:string;
    requestId:string;
  }|null>(null);

  const active=useRef<AbortController|null>(null);

  const path='/campaigns/'+campaignId+
    '/demo-donations/ledger';

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError('');

    void request(
      path,scope,'GET',undefined,controller.signal
    ).then(value=>{

      const result=parseLedger(
        value,campaignId,false
      );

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

  useEffect(()=>()=>active.current?.abort(),[]);

  const valid=Boolean(
    data?.canWrite&&
    purpose.trim()&&
    /^[1-9][0-9]{0,7}$/.test(amount)&&
    Number(amount)>=1000&&
    Number(amount)<=10000000&&
    Number(amount)<=Number(data.balance)
  );

  async function submit(e:FormEvent<HTMLFormElement>){

    e.preventDefault();

    if(active.current||loading||
       !data?.canWrite||(!pending&&!valid))return;

    const controller=new AbortController();

    active.current=controller;

    setBusy(true);
    setError('');

    const submission=pending??{
      purpose:purpose.trim(),
      amount,
      requestId:crypto.randomUUID()
    };

    setPending(submission);

    try{

      const value=await request(
        path,scope,'POST',submission,controller.signal
      );

      const result=parseLedger(
        value,campaignId,true
      );

      if(controller.signal.aborted)return;

      setData(result);
      setPending(null);
      setPurpose('');
      setAmount('');

      await showNotice(
        'Đã ghi nhận khoản chi mô phỏng.',
        {kind:'success'}
      );

    }catch(reason){

      if(!controller.signal.aborted){

        setError(
          getApiErrorMessage(reason)+
          ' Kiểm tra số dư hoặc thử lại cùng yêu cầu.'
        );

      }

    }finally{

      if(active.current===controller){

        active.current=null;

        if(!controller.signal.aborted)setBusy(false);

      }

    }

  }

  function exportCsv(){

    if(!data||loading||busy||pending)return;

    const rows=[

      [
        'STT',
        'Thời gian UTC',
        'Nội dung',
        'Thu mô phỏng (VND)',
        'Chi mô phỏng (VND)'
      ],

      ...data.items.map((item,index)=>[
        String(index+1),
        item.createdAt,
        item.purpose,
        item.kind==='INCOME'?item.amount:'',
        item.kind==='EXPENSE'?item.amount:''
      ]),

      [
        '',
        '',
        'TỔNG CỘNG MÔ PHỎNG',
        data.totalIncome,
        data.totalExpense
      ],

      ['','','SỐ DƯ MÔ PHỎNG',data.balance,'']

    ];

    const escapeCell=(v:string)=>{

      const safe=/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(v)
        ?"'"+v:v;

      return '"'+safe.replace(/"/g,'""')+'"';

    };

    const csv=rows.map(
      row=>row.map(escapeCell).join(',')
    ).join('\r\n');

    const url=URL.createObjectURL(
      new Blob(['\uFEFF',csv],{
        type:'text/csv;charset=utf-8;'
      })
    );

    const a=document.createElement('a');

    a.href=url;

    a.download='sao-ke-thu-chi-mo-phong-'+
      campaignId+'.csv';

    document.body.append(a);

    try{
      a.click();
    }finally{
      a.remove();
      window.setTimeout(
        ()=>URL.revokeObjectURL(url),30000
      );
    }

  }

  const items=(data?.items??[]).filter(
    i=>filter==='ALL'||i.kind===filter
  );

  return <section className="ccledger">

    <header className="ccledger-header">

      <h2>Sao kê thu – chi</h2>

      <button
        type="button"
        disabled={busy||loading}
        onClick={()=>refresh(n=>n+1)}>

        Tải lại

      </button>

    </header>

    <small>
      Sổ thu chi mô phỏng, không phải chứng từ tài chính.
    </small>

    {error&&<p role="alert">{error}</p>}

    {loading&&<p role="status">Đang tải sao kê...</p>}

    {data&&!loading&&<>

      <div className="ccledger-summary">

        {[
          ['Tổng thu',data.totalIncome],
          ['Tổng chi',data.totalExpense],
          ['Số dư còn lại',data.balance]
        ].map(([label,value])=>

          <div key={label}>

            <small>{label}</small>

            <strong>{money(value!)}</strong>

          </div>

        )}

      </div>

      {data.canWrite&&

        <form onSubmit={submit}>

          <h3>Kê khai khoản chi mô phỏng</h3>

          <label>
            Mục đích sử dụng

            <input
              required
              value={purpose}
              maxLength={200}
              disabled={busy||!!pending}
              placeholder="Nội dung khoản chi..."
              onChange={e=>setPurpose(e.target.value)}
            />

          </label>

          <label>
            Số tiền mô phỏng

            <input
              required
              inputMode="numeric"
              maxLength={8}
              disabled={busy||!!pending}
              value={amount}
              onChange={e=>setAmount(
                e.target.value.replace(/\D/g,'')
              )}
            />

          </label>

          <small>
            Không nhập dữ liệu cá nhân hoặc thông tin ngân hàng.
            Khoản chi không được vượt quá số dư.
          </small>

          <button
            type="submit"
            className="ccdd-primary"
            disabled={busy||(!valid&&!pending)}>

            {busy?'Đang xử lý...':
              pending?'Thử lại yêu cầu':
              'Ghi nhận khoản chi'}

          </button>

        </form>

      }

      <div className="ccledger-header">

        <h3>Lịch sử thu – chi</h3>

        <button
          type="button"
          disabled={busy||!!pending}
          onClick={exportCsv}>

          Xuất CSV

        </button>

      </div>

      <div className="ccledger-filters">

        {([
          ['ALL','Tất cả'],
          ['INCOME','Khoản thu'],
          ['EXPENSE','Khoản chi']
        ] as const).map(([value,label])=>

          <button
            type="button"
            key={value}
            aria-pressed={filter===value}
            onClick={()=>{
              setFilter(value);
              setVisible(20);
            }}>

            {label}

          </button>

        )}

      </div>

      {!items.length?

        <p>Chưa có giao dịch mô phỏng phù hợp.</p>

        :items.slice(0,visible).map(item=>

          <article
            key={item.id}
            className="ccledger-row">

            <div>

              <strong>{item.purpose}</strong>

              <small>
                {new Date(item.createdAt)
                  .toLocaleString('vi-VN')}
              </small>

            </div>

            <strong className={
              item.kind==='INCOME'
                ?'ccledger-in':'ccledger-out'
            }>

              {item.kind==='INCOME'?'+':'−'}
              {money(item.amount)}

            </strong>

          </article>

        )

      }

      {items.length>visible&&

        <button
          type="button"
          onClick={()=>setVisible(n=>n+20)}>

          Xem thêm

        </button>

      }

    </>}

  </section>;

}
