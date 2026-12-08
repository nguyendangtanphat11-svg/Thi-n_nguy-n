import {
  submitProductionEvidence,
  productionEvidenceTypes,
  productionEvidenceLabels,
  type ProductionEvidenceType
} from '../../features/organizations/production-organization.api';
import type { ComponentProps } from 'react';
import {
 useEffect,
 useRef,
 useState,
 type FormEvent
} from 'react';

import type {
 OrganizationProfile
} from '../../features/organizations/organization-api.types';

import {
 submitEvidence,
 validEvidenceContent,
 type EvidenceType
} from '../../features/organizations/organization-evidence.api';

import {
 getApiErrorMessage
} from '../../services/api-error';

import './organization-verification-submit.css';

// ORG-008.7D

const documents=[
 {
  value:'PUBLIC_CHARTER',
  title:'Điều lệ hoạt động',
  description:'Mục đích thành lập, phạm vi và nguyên tắc hoạt động của tổ chức.'
 },
 {
  value:'PUBLIC_ACTIVITY_REPORT',
  title:'Báo cáo hoạt động',
  description:'Thông tin công khai về các chương trình và kết quả hoạt động.'
 }
] as const;

function LocalOrganizationEvidenceForm({
 scope,
 profile,
 verificationId,
 onCancel,
 onSaved
}:{
 scope:string;
 profile:OrganizationProfile;
 verificationId:string;
 onCancel:()=>void;
 onSaved:()=>void;
}){

 const [type,setType]=
  useState<EvidenceType>('PUBLIC_CHARTER');

 const [content,setContent]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false);
 const [failed,setFailed]=useState(false);
 const [error,setError]=useState('');

 const active=useRef<AbortController|null>(null);

 const byteCount=
  new TextEncoder().encode(content).length;

 const selected=documents.find(
  item=>item.value===type
 );

 const canSave=
  !busy&&
  !failed&&
  confirmed&&
  validEvidenceContent(content);

 useEffect(()=>{

  return()=>{

   active.current?.abort();

   active.current=null;

  };

 },[]);

 async function submit(
  e:FormEvent<HTMLFormElement>
 ){

  e.preventDefault();

  if(active.current||!canSave)return;

  const c=new AbortController();

  active.current=c;

  setBusy(true);
  setError('');

  try{

   await submitEvidence(
    scope,
    profile.id,
    verificationId,
    profile.updatedAt,
    type,
    content,
    confirmed,
    c.signal
   );

   if(!c.signal.aborted){

    setContent('');

    onSaved();

   }

  }catch(e){

   if(!c.signal.aborted){

    setError(getApiErrorMessage(e));
    setFailed(true);

   }

  }finally{

   if(active.current===c){

    active.current=null;

    if(!c.signal.aborted){

     setBusy(false);

    }

   }

  }

 }

 const fieldStyle={
  display:'flex',
  flexDirection:'column' as const,
  alignItems:'stretch',
  gap:8,
  width:'100%'
 };

 const inputStyle={
  display:'block',
  width:'100%',
  boxSizing:'border-box' as const,
  border:'1px solid #cedbd3',
  borderRadius:10,
  background:'var(--surface,#ffffff)',
  color:'inherit',
  padding:'12px 14px',
  font:'inherit'
 };

 return <section
  className="cco-panel"
  style={{
   width:'100%',
   maxWidth:850,
   margin:'0 auto',
   padding:'clamp(16px,3vw,28px)',
   boxSizing:'border-box',
   borderRadius:16
  }}
 >

  <header style={{marginBottom:24}}>

   <small style={{
    color:'#16654c',
    fontWeight:700,
    letterSpacing:1
   }}>

    XÁC MINH TỔ CHỨC

   </small>

   <h2 style={{
    margin:'8px 0',
    fontSize:26
   }}>

    Bổ sung hồ sơ minh chứng

   </h2>

   <p style={{margin:0}}>

    {profile.name}

    {' · Hồ sơ #'+verificationId}

   </p>

  </header>

  <div style={{
   border:'1px solid #d6e5dc',
   borderRadius:12,
   padding:16,
   marginBottom:24
  }}>

   <strong>Tài liệu cần bổ sung</strong>

   <div style={{
    display:'grid',
    gap:12,
    marginTop:14
   }}>

    {documents.map((item,index)=>

     <button
      key={item.value}
      type="button"
      disabled={busy||failed}
      aria-pressed={type===item.value}
      onClick={()=>{

       if(type===item.value)return;

       if(
        content.trim()&&
        !window.confirm(
         'Đổi loại tài liệu sẽ bỏ nội dung chưa lưu. Tiếp tục?'
        )
       )return;

       setType(item.value);
       setContent('');
       setConfirmed(false);
       setError('');

      }}
      style={{
       display:'flex',
       alignItems:'center',
       gap:14,
       width:'100%',
       padding:14,
       textAlign:'left',
       font:'inherit',
       color:'inherit',
       background:type===item.value
        ?'rgba(22,101,76,.07)'
        :'transparent',
       border:type===item.value
        ?'1px solid #16654c'
        :'1px solid #dce4df',
       borderRadius:10,
       cursor:busy||failed?'default':'pointer'
      }}
     >

      <span style={{
       display:'grid',
       placeItems:'center',
       width:42,
       height:42,
       borderRadius:10,
       background:'#e4efe8',
       color:'#16654c',
       flexShrink:0,
       fontWeight:700
      }}>

       {String(index+1).padStart(2,'0')}

      </span>

      <span style={{
       flex:1,
       display:'grid',
       gap:5
      }}>

       <strong>{item.title}</strong>

       <small>{item.description}</small>

      </span>

      <span style={{
       width:16,
       height:16,
       borderRadius:'50%',
       border:'1px solid #16654c',
       background:type===item.value
        ?'#16654c'
        :'transparent',
       flexShrink:0
      }}/>

     </button>

    )}

   </div>

   <p className="cco-note" style={{
    margin:'14px 0 0'
   }}>

    Cần gửi đủ hai loại minh chứng.
    Mỗi lần lưu sẽ gửi một tài liệu vào hồ sơ hiện tại.

   </p>

  </div>

  <form
   onSubmit={submit}
   style={{
    display:'flex',
    flexDirection:'column',
    alignItems:'stretch',
    gap:18
   }}
  >

   <label style={fieldStyle}>

    <strong>Loại tài liệu *</strong>

    <select
     value={type}
     disabled={busy||failed}
     onChange={e=>{

      const next:EvidenceType=
       e.target.value==='PUBLIC_ACTIVITY_REPORT'
        ?'PUBLIC_ACTIVITY_REPORT'
        :'PUBLIC_CHARTER';

      if(next===type)return;

      if(
       content.trim()&&
       !window.confirm(
        'Bạn có muốn bỏ nội dung chưa lưu?'
       )
      )return;

      setType(next);
      setContent('');
      setConfirmed(false);

     }}
     style={inputStyle}
    >

     {documents.map(item=>

      <option
       key={item.value}
       value={item.value}
      >

       {item.title}

      </option>

     )}

    </select>

   </label>

   <label style={fieldStyle}>

    <strong>Nội dung tài liệu *</strong>

    <small>{selected?.description}</small>

    <textarea
     rows={9}
     maxLength={16384}
     required
     value={content}
     disabled={busy||failed}
     placeholder="Nhập nội dung tài liệu công khai của tổ chức..."
     onChange={e=>{

      setContent(e.target.value);
      setConfirmed(false);

     }}
     style={{
      ...inputStyle,
      minHeight:220,
      resize:'vertical',
      lineHeight:1.65
     }}
    />

   </label>

   <div style={{
    display:'flex',
    justifyContent:'space-between',
    gap:12,
    flexWrap:'wrap',
    fontSize:13
   }}>

    <span>Tối đa 16 KiB/tài liệu</span>

    <span style={{
     color:byteCount>16384
      ?'#b42318'
      :'inherit'
    }}>

     {byteCount.toLocaleString('vi-VN')}/16.384 byte

    </span>

   </div>

   <div style={{
    padding:14,
    borderRadius:10,
    background:'rgba(22,101,76,.06)',
    fontSize:13,
    lineHeight:1.7
   }}>

    <strong>Lưu ý về minh chứng</strong>

    <p style={{margin:'6px 0 0'}}>

     Chỉ gửi tài liệu công khai của tổ chức
     hoặc tài liệu mẫu được ghi rõ là dữ liệu thử nghiệm.
     Không gửi giấy tờ tùy thân, địa chỉ riêng,
     thông tin liên hệ cá nhân hoặc dữ liệu nhạy cảm.
     Tối đa 5 tài liệu cho mỗi hồ sơ.

    </p>

   </div>

   <label style={{
    display:'flex',
    alignItems:'flex-start',
    gap:10
   }}>

    <input
     type="checkbox"
     checked={confirmed}
     disabled={busy||failed}
     onChange={e=>setConfirmed(e.target.checked)}
     style={{
      width:17,
      height:17,
      flexShrink:0,
      marginTop:3,
      accentColor:'#16654c'
     }}
    />

    <span>

     Tôi xác nhận tài liệu là nội dung công khai
     hoặc dữ liệu mẫu được ghi nhãn rõ ràng
     và không chứa thông tin cá nhân.

    </span>

   </label>

   {error&&

    <p role="alert" style={{
     color:'#b42318',
     margin:0
    }}>

     {error}

    </p>

   }

   {failed&&

    <p role="status">

     Chưa xác nhận được kết quả gửi.
     Hãy quay lại hồ sơ và kiểm tra
     trước khi thực hiện lại thao tác.

    </p>

   }

   <div style={{
    display:'flex',
    justifyContent:'flex-end',
    flexWrap:'wrap',
    gap:12,
    borderTop:'1px solid #dce5df',
    paddingTop:18
   }}>

    <button
     type="button"
     className="ccw-button ccw-outline"
     disabled={busy}
     onClick={onCancel}
    >

     {failed?'Kiểm tra lại hồ sơ':'Quay lại'}

    </button>

    <button
     type="submit"
     className="ccw-button ccw-primary"
     disabled={!canSave}
    >

     {busy?'Đang lưu...':'Lưu minh chứng'}

    </button>

   </div>

  </form>

 </section>;

}

// PROD-02.8F
type ProductionFormProps =
  ComponentProps<typeof LocalOrganizationEvidenceForm>;

function ProductionOrganizationEvidenceForm({
  scope,
  profile,
  verificationId,
  onCancel,
  onSaved
}: ProductionFormProps) {

  const [type, setType] =
    useState<ProductionEvidenceType>("PUBLIC_CHARTER");

  const [content, setContent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);

  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => active.current?.abort();
  }, []);

  const bytes = new TextEncoder().encode(content).length;

  const allowed =
    !busy &&
    !unknown &&
    confirmed &&
    validEvidenceContent(content);

  async function submit() {

    if (!allowed || active.current) return;

    const controller = new AbortController();

    active.current = controller;
    setBusy(true);

    try {

      await submitProductionEvidence(
        scope,
        profile.id,
        verificationId,
        profile.updatedAt,
        type,
        content,
        confirmed,
        controller.signal
      );

      if (!controller.signal.aborted) {
        setContent("");
        setConfirmed(false);
        onSaved();
      }

    } catch {

      if (!controller.signal.aborted) {
        setUnknown(true);
      }

    } finally {

      if (active.current === controller) {
        active.current = null;

        if (!controller.signal.aborted) {
          setBusy(false);
        }
      }
    }
  }

  return (
    <section className="cco-panel cco-content">

      <h2>Minh chứng xác minh tổ chức</h2>

      <p>
        Cung cấp thông tin tổ chức có thể xác minh độc lập.
        Không gửi giấy tờ tùy thân hoặc dữ liệu cá nhân.
      </p>

      <form onSubmit={event => {
        event.preventDefault();
        void submit();
      }}>

        <label>
          Loại minh chứng

          <select
            value={type}
            disabled={busy || unknown}
            onChange={event => {
              const next = productionEvidenceTypes.find(
                item => item === event.target.value
              );

              if (next) {
                setType(next);
                setConfirmed(false);
              }
            }}
          >
            {productionEvidenceTypes.map(item => (
              <option key={item} value={item}>
                {productionEvidenceLabels[item]}
              </option>
            ))}
          </select>
        </label>

        <label>
          Nội dung minh chứng

          <textarea
            rows={8}
            value={content}
            disabled={busy || unknown}
            onChange={event => {
              setContent(event.target.value);
              setConfirmed(false);
            }}
            placeholder="Nhập thông tin công khai của tổ chức..."
          />
        </label>

        <p>{bytes.toLocaleString("vi-VN")} / 16.384 byte</p>

        <label>
          <input
            type="checkbox"
            checked={confirmed}
            disabled={busy || unknown}
            onChange={event =>
              setConfirmed(event.target.checked)
            }
          />
          Tôi xác nhận đây là thông tin tổ chức chính xác,
          có thể kiểm chứng và không chứa dữ liệu cá nhân.
        </label>

        {unknown && (
          <p role="alert">
            Chưa xác nhận được kết quả lưu.
            Hãy quay lại hồ sơ để kiểm tra trước khi gửi lại.
          </p>
        )}

        <div className="cco-profile-actions">

          <button
            type="submit"
            className="ccw-button ccw-primary"
            disabled={!allowed}
          >
            {busy ? "Đang gửi..." : "Gửi minh chứng"}
          </button>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={busy}
            onClick={onCancel}
          >
            Quay lại hồ sơ
          </button>

        </div>
      </form>
    </section>
  );
}

export default function OrganizationEvidenceForm(
  props: ProductionFormProps
) {

  if (
    import.meta.env.PROD &&
    import.meta.env.VITE_PROD_ORGANIZATION_UI_ENABLED === "true"
  ) {
    return <ProductionOrganizationEvidenceForm {...props} />;
  }

  return <LocalOrganizationEvidenceForm {...props} />;
}
