import {
  approveProductionOrganization,
  canApproveProductionEvidence
} from '../../features/organizations/production-organization.api';
import type { ComponentProps } from 'react';
import {useEffect,useRef,useState} from 'react';
import type {ReviewDetail} from '../../features/organizations/admin-organization-review.api';
import {inspectEvidence,approveTestEvidence,canTestApproveSnapshot,type EvidenceInspection} from '../../features/organizations/admin-evidence-inspection.api';
import './admin-evidence-inspection.css';
const labels={PUBLIC_CHARTER:'Điều lệ công khai',PUBLIC_ACTIVITY_REPORT:'Báo cáo hoạt động công khai',ORGANIZATION_REGISTRATION:'Đăng ký tổ chức'};
function LocalAdminEvidenceInspection({scope,detail,reload,back}:{scope:string;detail:ReviewDetail;reload:()=>void;back:()=>void}){
 const [state,setState]=useState<'idle'|'loading'|'ready'|'error'|'approving'|'approved'|'unknown'>('idle');
 const [snapshot,setSnapshot]=useState<EvidenceInspection|null>(null);
 const [confirmed,setConfirmed]=useState(false);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 function hide(){setConfirmed(false);active.current?.abort();active.current=null;setSnapshot(null);setState('idle');}
 async function inspect(){if(active.current||state!=='idle')return;const controller=new AbortController();active.current=controller;setState('loading');
  try{const data=await inspectEvidence(scope,detail.key,detail.expectedUpdatedAt,controller.signal);if(!controller.signal.aborted){setSnapshot(data);setState('ready');}}
  catch{if(!controller.signal.aborted){setSnapshot(null);setState('error');}}
  finally{if(active.current===controller)active.current=null;}
 }
 async function approve(){
  if(active.current||state!=='ready'||!snapshot||!confirmed||!canTestApproveSnapshot(detail.key,detail.expectedUpdatedAt,snapshot))return;
  const controller=new AbortController();active.current=controller;setState('approving');
  try{await approveTestEvidence(
 scope,
 detail.key,
 detail.expectedUpdatedAt,
 snapshot,
 true,
 controller.signal,
 developmentApproval?'development':'test'
);if(!controller.signal.aborted){setSnapshot(null);setConfirmed(false);setState('approved');}}
  catch{if(!controller.signal.aborted){setSnapshot(null);setConfirmed(false);setState('unknown');}}
  finally{if(active.current===controller)active.current=null;}
 }
 if(!detail.actions.inspect||detail.key.kind!=='organization')return null;
 const e=detail.evidence;
 // ORG-008.4A

 const developmentApproval=
  detail.actions.approvalMode==='development';

 const testApproval=
  detail.actions.approvalMode==='test';

 const approvalEnabled=
  developmentApproval||testApproval;
 return <section className="ccar-inspection"><h4>Kiểm tra nội dung minh chứng</h4><p>Kiểm tra nội dung tài liệu tổ chức đã gửi. Chỉ sử dụng tài liệu công khai hoặc dữ liệu mẫu không chứa thông tin cá nhân. Mỗi lần kiểm tra được ghi nhật ký.</p>
 {state==='ready'&&snapshot?<><p role="status">Đã tải {snapshot.items.length} tài liệu. Đây không phải xác nhận tính xác thực.</p><p>Mã bộ minh chứng: <code className="ccar-digest">{snapshot.digest}</code></p>{snapshot.items.map(item=><details key={item.id}><summary>{labels[item.documentType]} · #{item.id}</summary><pre>{item.content}</pre><p>SHA-256: <code className="ccar-digest">{item.digest}</code></p></details>)}<button type="button" onClick={hide}>Ẩn nội dung</button>{approvalEnabled&&canTestApproveSnapshot(detail.key,detail.expectedUpdatedAt,snapshot)?<form onSubmit={e=>{e.preventDefault();void approve();}}><h4>Quyết định phê duyệt tổ chức</h4><p>ADMIN phải đối chiếu độc lập các tài liệu công khai của tổ chức. Kết quả trên Development chỉ có giá trị thử nghiệm, không phải xác minh pháp lý.</p><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Tôi đã kiểm tra và đối chiếu độc lập điều lệ, báo cáo hoạt động và xác nhận hồ sơ đủ điều kiện phê duyệt thử nghiệm.</label><button type="submit" disabled={!confirmed}>Phê duyệt tổ chức</button></form>:approvalEnabled?<p>Cần đủ điều lệ và báo cáo hoạt động trước khi phê duyệt thử.</p>:null}</>:state==='approving'?<p role="status">Đang gửi quyết định…</p>:state==='approved'?<><p role="status">Đã phê duyệt hồ sơ tổ chức trên môi trường Development.</p><button type="button" onClick={back}>Về hàng đợi</button></>:state==='unknown'?<><p role="alert">Không xác nhận được kết quả. Tải lại hàng đợi trước khi tiếp tục; không gửi lại tự động.</p><button type="button" onClick={back}>Về hàng đợi</button></>:state==='loading'?<><p role="status">Đang kiểm tra…</p><button type="button" onClick={hide}>Đóng</button></>:state==='error'?<><p role="alert">Không tải được minh chứng hoặc hồ sơ đã thay đổi. Tải lại hồ sơ trước khi tiếp tục.</p><button type="button" onClick={()=>{hide();reload();}}>Tải lại hồ sơ</button></>:<button type="button" disabled={!e||!e.items.length||e.items.length>5||e.invalidLinkCount!==0||e.hasMore} onClick={()=>void inspect()}>Kiểm tra minh chứng</button>}
 {/* ORG-008.7C */}

 <section style={{
  marginTop:20,
  padding:16,
  border:'1px solid #d4e2d9',
  borderRadius:10
 }}>

  <h4>Điều kiện phê duyệt tổ chức</h4>

  <div style={{
   display:'grid',
   gap:8,
   marginBlock:12
  }}>

   <div>

    Thông tin tổ chức: Đã tiếp nhận

   </div>

   <div>

    Số minh chứng hợp lệ: {e?.items.length??0}

   </div>

   <div>

    Điều lệ và báo cáo hoạt động: {

     snapshot&&canTestApproveSnapshot(
      detail.key,
      detail.expectedUpdatedAt,
      snapshot
     )

      ?'Đã tiếp nhận đủ loại tài liệu'
      :'Chưa xác nhận đầy đủ'

    }

   </div>

   <div>

    Kiểm tra nội dung: {

     state==='ready'
      ?'Đã tải nội dung minh chứng'
      :'Chưa hoàn tất'

    }

   </div>

  </div>

  {state!=='approved'&&!(

   state==='ready'&&
   snapshot&&
   approvalEnabled&&
   canTestApproveSnapshot(
    detail.key,
    detail.expectedUpdatedAt,
    snapshot
   )

  )&&<>

   <button
    type="button"
    disabled
    style={{
     background:'#16654c',
     color:'#ffffff',
     padding:'10px 18px',
     borderRadius:8,
     border:0,
     opacity:0.5,
     cursor:'not-allowed'
    }}
   >

    Phê duyệt tổ chức

   </button>

   <p role="status" style={{
    marginTop:8
   }}>

    {!approvalEnabled

     ?'Chức năng phê duyệt chưa được bật.'

     :!e||e.items.length===0

      ?'Chủ tổ chức chưa gửi minh chứng.'

      :e.invalidLinkCount!==0||e.hasMore||e.items.length>5

       ?'Danh sách minh chứng cần được kiểm tra lại.'

       :state!=='ready'

        ?'Hãy kiểm tra nội dung minh chứng trước.'

        :'Cần đủ điều lệ và báo cáo hoạt động.'

    }

   </p>

  </>}

  {state==='ready'&&snapshot&&
   approvalEnabled&&
   canTestApproveSnapshot(
    detail.key,
    detail.expectedUpdatedAt,
    snapshot
   )&&

    <p role="status">

     Hồ sơ đã có đủ loại minh chứng bắt buộc.
     ADMIN cần đối chiếu độc lập trước khi
     xác nhận phê duyệt thử nghiệm ở phía trên.

    </p>

  }

  <small>

   Kết quả phê duyệt trên Development
   chỉ có giá trị thử nghiệm nội bộ.

  </small>

 </section></section>;
}


// PROD-02.8F
type ProductionAdminProps =
  ComponentProps<typeof LocalAdminEvidenceInspection>;

function ProductionAdminEvidenceInspection({
  scope,
  detail,
  reload,
  back
}: ProductionAdminProps) {

  const [snapshot, setSnapshot] =
    useState<EvidenceInspection | null>(null);

  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");

  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => active.current?.abort();
  }, []);

  async function inspect() {

    if (active.current || unknown || approved) return;

    const controller = new AbortController();
    active.current = controller;

    setBusy(true);
    setError("");
    setConfirmed(false);

    try {

      const result = await inspectEvidence(
        scope,
        detail.key,
        detail.expectedUpdatedAt,
        controller.signal
      );

      if (!controller.signal.aborted) {
        setSnapshot(result);
      }

    } catch {

      if (!controller.signal.aborted) {
        setSnapshot(null);
        setError("Không đọc được minh chứng.");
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

  const approvalEnabled = detail.actions.approvalMode === 'production';
  const eligible = approvalEnabled && snapshot !== null &&
    canApproveProductionEvidence(
      detail.key,
      detail.expectedUpdatedAt,
      snapshot
    );

  async function approve() {

    if (
      !snapshot ||
      !eligible ||
      !confirmed ||
      active.current ||
      unknown ||
      approved
    ) return;

    const controller = new AbortController();
    active.current = controller;

    setBusy(true);
    setError("");

    try {

      await approveProductionOrganization(
        scope,
        detail.key,
        detail.expectedUpdatedAt,
        snapshot,
        confirmed,
        controller.signal
      );

      if (!controller.signal.aborted) {
        setApproved(true);
        setSnapshot(null);
        setConfirmed(false);
      }

    } catch {

      if (!controller.signal.aborted) {
        setUnknown(true);
        setSnapshot(null);
        setConfirmed(false);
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

  if (detail.key.kind !== "organization") return null;

  return (
    <section className="ccar-inspection">

      <h4>Xác minh tổ chức</h4>

      <p>
        ADMIN phải đối chiếu thông tin với nguồn độc lập.
        Việc đọc minh chứng không tự động xác nhận tính xác thực.
      </p>

      {error && <p role="alert">{error}</p>}

      {approved ? (
        <>
          <p role="status">
            Tổ chức đã được phê duyệt.
          </p>
          <button type="button" onClick={back}>
            Về danh sách tổ chức
          </button>
        </>
      ) : unknown ? (
        <>
          <p role="alert">
            Chưa xác nhận được kết quả phê duyệt.
            Không gửi lại tự động.
          </p>
          <button type="button" onClick={reload}>
            Tải lại hồ sơ
          </button>
        </>
      ) : (
        <>

          {!snapshot && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void inspect()}
            >
              {busy ? "Đang tải..." : "Kiểm tra minh chứng"}
            </button>
          )}

          {snapshot && (
            <>

              <p>
                Đã tải {snapshot.items.length} tài liệu.
              </p>

              {snapshot.items.map(item => (
                <details key={item.id}>
                  <summary>
                    {labels[item.documentType]} · #{item.id}
                  </summary>

                  <pre>{item.content}</pre>

                  <p>SHA-256: <code>{item.digest}</code></p>
                </details>
              ))}

              {!approvalEnabled ? (
                <p role="status">Chức năng phê duyệt chưa khả dụng.</p>
              ) : !eligible ? (
                <p role="status">
                  Hồ sơ chưa đủ minh chứng bắt buộc.
                </p>
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={confirmed}
                    disabled={busy}
                    onChange={event =>
                      setConfirmed(event.target.checked)
                    }
                  />

                  Tôi đã xác minh độc lập tính xác thực
                  của tổ chức và chịu trách nhiệm về quyết định.
                </label>
              )}

              {approvalEnabled && <button
                type="button"
                disabled={
                  busy || !confirmed || !eligible
                }
                onClick={() => void approve()}
              >
                {busy ? "Đang xử lý..." : "Phê duyệt tổ chức"}
              </button>}

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setSnapshot(null);
                  setConfirmed(false);
                }}
              >
                Ẩn minh chứng
              </button>

            </>
          )}
        </>
      )}
    </section>
  );
}

export function AdminEvidenceInspection(
  props: ProductionAdminProps
) {

  if (
    props.detail.actions.inspect &&
    (props.detail.actions.approvalMode === 'production' || props.detail.actions.approvalMode === null)
  ) {
    return (
      <ProductionAdminEvidenceInspection
        key={props.detail.expectedUpdatedAt}
        {...props}
      />
    );
  }

  return <LocalAdminEvidenceInspection {...props} />;
}
