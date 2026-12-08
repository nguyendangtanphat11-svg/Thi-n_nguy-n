
import {useEffect,useState} from 'react';
import type {AuthState} from '../../routes/auth-state';
import {adminOrganizationReviewApi} from '../../features/organizations/admin-organization-review.api';
import type {ReviewRow,ReviewDetail,ReviewPage} from '../../features/organizations/admin-organization-review.api';
import './admin-organization-review.css';
import {AdminCampaignEvidenceInspection} from './AdminCampaignEvidenceInspection';
import {AdminEvidenceInspection} from './AdminEvidenceInspection';
import {AdminReviewDecisionForm} from './AdminReviewDecisionForm';

type Read<T>={key:string;data:T}|{key:string;failed:true};
function useRead<T>(key:string,load:(signal:AbortSignal)=>Promise<T>){
 const [state,setState]=useState<Read<T>>();
 useEffect(()=>{const c=new AbortController();void Promise.resolve().then(()=>load(c.signal)).then(data=>{if(!c.signal.aborted)setState({key,data});},()=>{if(!c.signal.aborted)setState({key,failed:true});});return()=>c.abort();},[key]);
 return state?.key===key?state:undefined;
}
const format=(v:string)=>new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short'}).format(new Date(v));
const types:Record<string,string>={ORGANIZATION_REGISTRATION:'Đăng ký tổ chức',PUBLIC_CHARTER:'Điều lệ công khai',PUBLIC_ACTIVITY_REPORT:'Báo cáo hoạt động công khai'};
function Failure({retry}:{retry:()=>void}){return <div className="ccar-panel" role="alert"><p>Không tải được hồ sơ. Kiểm tra phiên ADMIN, quyền xét duyệt, trạng thái hồ sơ và cấu hình API.</p><button type="button" onClick={retry}>Thử lại</button></div>;}
function Detail({scope,row,back}:{scope:string;row:ReviewRow;back:()=>void}){
 const [rev,refresh]=useState(0);const r=useRead<ReviewDetail>(JSON.stringify([scope,row.kind,row.organizationId,row.verificationId,rev]),s=>adminOrganizationReviewApi.detail(scope,row,s));
 return <><div className="ccar-actions"><button type="button" onClick={back}>← Về hàng đợi</button></div>{!r?<p role="status">Đang tải hồ sơ…</p>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<><section className="ccar-panel"><p className="ccar-kicker">HỒ SƠ CHỜ XÁC MINH</p><h2>{r.data.title}</h2><dl className="ccar-facts"><div><dt>Mã tổ chức</dt><dd>{r.data.key.organizationId}</dd></div>{r.data.key.kind==='campaign'?<div><dt>Mã chiến dịch</dt><dd>{r.data.key.campaignId}</dd></div>:null}<div><dt>Mã xác minh</dt><dd>{r.data.key.verificationId}</dd></div><div><dt>Ngày gửi</dt><dd>{format(r.data.submittedAt)}</dd></div><div><dt>Cập nhật hồ sơ</dt><dd>{format(r.data.expectedUpdatedAt)}</dd></div><div><dt>Khu vực</dt><dd>{r.data.areaName??(r.data.areaId?`#${r.data.areaId}`:'Chưa xác định')}</dd></div></dl><h3>Mô tả</h3><p className="ccar-content">{r.data.description||'Chưa có mô tả.'}</p>{r.data.period?<><h3>Mục tiêu</h3><p className="ccar-content">{r.data.goal||'Chưa có mục tiêu.'}</p><p>Thời gian: {format(r.data.period.startsAt)} – {format(r.data.period.endsAt)}</p></>:null}</section><section className="ccar-panel"><h3>Minh chứng và quyết định</h3>{r.data.evidence?<><p>Danh sách metadata. Kiểm tra nội dung riêng bằng thao tác bên dưới.</p>{r.data.evidence.items.length?<ul>{r.data.evidence.items.map(x=><li key={x.id}>{x.documentType?types[x.documentType]:'Loại chưa nhận diện'} · {format(x.createdAt)} · Chưa kiểm tra</li>)}</ul>:<p>Chưa có metadata minh chứng hợp lệ.</p>}<p>Liên kết không hợp lệ trên trang: {r.data.evidence.invalidLinkCount}{r.data.evidence.hasMore?' · Còn minh chứng chưa liệt kê':''}</p></>:<p>API chi tiết chiến dịch chưa cung cấp danh sách minh chứng.</p>}{r.data.key.kind==='campaign'&&import.meta.env.DEV&&import.meta.env.VITE_CAMPAIGN_EVIDENCE_TEST_ENABLED==='true'?<AdminCampaignEvidenceInspection key={JSON.stringify([scope,r.data.key,r.data.expectedUpdatedAt,rev])} scope={scope} detail={r.data} reload={()=>refresh(n=>n+1)} back={back}/>:null}<AdminEvidenceInspection key={JSON.stringify([scope,r.data.key,r.data.expectedUpdatedAt,rev])} scope={scope} detail={r.data} reload={()=>refresh(n=>n+1)} back={back}/><AdminReviewDecisionForm key={JSON.stringify([scope,r.data.key,r.data.expectedUpdatedAt])} scope={scope} detail={r.data} back={back}/></section></>}</>;
}
function Queue({scope}:{scope:string}){

  const kind='organization' as const;

  const [cursors,setCursors]=
    useState<(string|null)[]>([null]);

  const [selected,select]=
    useState<ReviewRow|null>(null);

  const [rev,refresh]=useState(0);

  const cursor=cursors[cursors.length-1]??null;

  const r=useRead<ReviewPage>(
    JSON.stringify([scope,kind,cursor,rev]),
    signal=>adminOrganizationReviewApi.queue(
      scope,kind,cursor,20,signal
    )
  );

  function back(){
    select(null);
    refresh(n=>n+1);
  }

  return <div className="cca-verification-manager">

    <header className="cca-verification-heading">

      <div>

        <p className="ccar-kicker">
          TỔ CHỨC VÀ CHIẾN DỊCH
        </p>

        <h1>Xác minh tổ chức</h1>

        <p className="cca-verification-muted">
          Kiểm tra hồ sơ đăng ký và minh chứng
          của tổ chức thiện nguyện.
        </p>

      </div>

      {!selected&&

        <button
          type="button"
          className="cca-verification-refresh"
          onClick={()=>refresh(n=>n+1)}
        >Làm mới</button>

      }

    </header>

    {selected?

      <div className="cca-verification-detail">

        <Detail
          key={selected.verificationId}
          scope={scope}
          row={selected}
          back={back}
        />

      </div>

    :!r?

      <section
        className="ccar-panel"
        role="status"
      >
        Đang tải hồ sơ xác minh...
      </section>

    :'failed' in r?

      <Failure retry={()=>refresh(n=>n+1)}/>

    :<>

      <section className="cca-verification-summary">

        <div
          className="cca-verification-symbol"
          aria-hidden="true"
        >

          <svg
            width="27"
            height="27"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11"/>
            <path d="m9 12 2 2 4-4"/>
          </svg>

        </div>

        <div>

          <p className="cca-verification-muted">
            Hồ sơ chờ xác minh trên trang
          </p>

          <strong>
            {r.data.items.length}
            {r.data.nextCursor?'+':''}
          </strong>

        </div>

      </section>

      <section className="ccar-panel cca-verification-directory">

        <div className="ccar-actions">
          <h2>Danh sách hồ sơ xác minh</h2>
        </div>

        {r.data.items.length?

          <div className="cca-post-table-wrap">

            <table className="cca-post-table cca-verification-table">

              <thead>

                <tr>
                  <th scope="col">Tên tổ chức</th>
                  <th scope="col">Mã hồ sơ</th>
                  <th scope="col">Ngày gửi</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>

              </thead>

              <tbody>

                {r.data.items.map(row=>

                  <tr key={row.verificationId}>

                    <td>

                      <div className="cca-verification-org">

                        <span
                          className="cca-verification-org-icon"
                          aria-hidden="true"
                        >

                          <svg
                            width="21"
                            height="21"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                          >
                            <rect x="4" y="3" width="16" height="18" rx="2"/>
                            <path d="M9 21v-4h6v4M8 7h2m4 0h2M8 11h2m4 0h2"/>
                          </svg>

                        </span>

                        <div>
                          <strong>{row.title}</strong>
                          <small>Tổ chức #{row.organizationId}</small>
                        </div>

                      </div>

                    </td>

                    <td>#{row.verificationId}</td>

                    <td>{format(row.submittedAt)}</td>

                    <td>

                      <span className="cca-verification-pending">
                        Chờ xác minh
                      </span>

                    </td>

                    <td>

                      <button
                        type="button"
                        onClick={()=>select(row)}
                      >Xem hồ sơ</button>

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        :<div className="cca-verification-empty">

          <div
            className="cca-verification-empty-icon"
            aria-hidden="true"
          >

            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11"/>
              <path d="m9 12 2 2 4-4"/>
            </svg>

          </div>

          <h3>Không có hồ sơ chờ xác minh</h3>

          <p>
            Hồ sơ mới trong phạm vi quản lý
            sẽ xuất hiện tại đây để kiểm tra.
          </p>

        </div>}

        <nav
          className="cca-verification-pagination"
          aria-label="Phân trang"
        >

          <span className="cca-verification-muted">
            Trang {cursors.length} · Tối đa 20 hồ sơ/trang
          </span>

          <button
            type="button"
            disabled={cursors.length===1}
            onClick={()=>setCursors(c=>c.slice(0,-1))}
          >Trang trước</button>

          <button
            type="button"
            disabled={!r.data.nextCursor}
            onClick={()=>{

              const next=r.data.nextCursor;

              if(next)setCursors(c=>[...c,next]);

            }}
          >Trang sau</button>

        </nav>

      </section>

    </>}

  </div>;
}
// Render inside existing ADMIN-protected layout. Backend rechecks live MFA/RBAC.
export default function AdminOrganizationReviewPage({auth}:{auth:AuthState}){
 if(auth.status!=='authenticated'||!auth.roles.includes('ADMIN')||!auth.permissions.includes('verification.review'))return <p role="alert">Bạn không có quyền truy cập hàng đợi xác minh.</p>;
 return <section className="ccar-shell" key={JSON.stringify([auth.userId,auth.sessionId])}><Queue scope={auth.sessionId}/></section>;
}
