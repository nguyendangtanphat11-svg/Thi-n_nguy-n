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

const presets=[
  20000,
  50000,
  100000,
  200000,
  500000,
  1000000
];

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
      (!pending&&!valid)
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

    {open&&

      <form onSubmit={submit}>

        <h3>Ủng hộ chiến dịch</h3>

<label style={{
  display:'flex',
  alignItems:'flex-start',
  gap:10,
  padding:'12px 0',
  cursor:busy||!!pending?'default':'pointer'
}}>
  <input
    type="checkbox"
    checked={publicIdentity}
    disabled={busy||!!pending}
    style={{
      width:18,
      height:18,
      flexShrink:0,
      marginTop:2
    }}
    onChange={event=>
      setPublicIdentity(event.target.checked)
    }
  />

  <span>
    Công khai tên và ảnh đại diện khi ủng hộ
  </span>
</label>

        <small>
          Mô phỏng, không sử dụng tiền thật.
        </small>

        <div className="ccdd-presets">

          {presets.map(n=>

            <button
              key={n}
              type="button"
              disabled={busy||!!pending}
              aria-pressed={amount===String(n)}
              onClick={()=>setAmount(String(n))}>

              {money(n)}

            </button>

          )}

        </div>

        <label>

          Số tiền mô phỏng

          <input
            inputMode="numeric"
            maxLength={8}
            disabled={busy||!!pending}
            value={amount}
            onChange={e=>setAmount(
              e.target.value.replace(/\D/g,'')
            )}
          />

        </label>

        {pending&&

          <small>

            Yêu cầu đang xử lý:
            {' '+money(pending.amount)}.

            Nếu kết quả chưa rõ, thử lại cùng
            yêu cầu này trước khi rời trang.

          </small>

        }

        <div className="ccdd-actions">

          <button
            type="button"
            disabled={busy||!!pending}
            onClick={()=>setOpen(false)}>

            Hủy

          </button>

          <button

            type="submit"

            className="ccdd-primary"

            disabled={
              busy||loading||
              (!pending&&!valid)
            }>

            {busy
              ?'Đang xử lý...'
              :pending
                ?'Thử lại yêu cầu'
                :'Xác nhận ủng hộ'}

          </button>

        </div>

      </form>

    }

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