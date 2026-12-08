import {AccountAvatar}
  from '../../features/community/AccountAvatar';

// ORG-UI.04.1 - Shared community avatar

import './organization-members-v2.css';
import {organizationApi} from '../../features/organizations/organization-api';
import {request} from '../../features/community/workspace-api';
import {canLeave,leaveMembership} from '../../features/organizations/management-actions.api';
import {ManagementAction} from './ManagementAction';
import {useEffect,useState,useRef} from 'react';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import type {Page} from '../../features/organizations/organization-api.types';
import {MEMBER_STATUSES} from '../../features/organizations/organization-api.types';
import {displayDate} from '../../features/organizations/organization-profile-view';
import {organizationMembershipApi,memberRoleLabels,memberStatusLabels,canViewManaged,filterMemberships} from '../../features/organizations/organization-membership.api';
import type {ManagedMembership,OwnMembership,MemberStatus} from '../../features/organizations/organization-membership.api';
import './organization-center.css';
import './organization-membership.css';

type Read<T>={key:string;data:T}|{key:string;failed:true};
function useRead<T>(key:string,load:(s:AbortSignal)=>Promise<T>){const [state,set]=useState<Read<T>>();useEffect(()=>{const c=new AbortController();void Promise.resolve().then(()=>load(c.signal)).then(data=>{if(!c.signal.aborted)set({key,data});},()=>{if(!c.signal.aborted)set({key,failed:true});});return()=>c.abort();},[key]);return state?.key===key?state:undefined;}
function Pager({index,hasNext,prev,next}:{index:number;hasNext:boolean;prev:()=>void;next:()=>void}){return <nav className="cco-pagination" aria-label="Phân trang thành viên"><button type="button" className="ccw-button ccw-outline" disabled={!index} onClick={prev}>Trang trước</button><span>Trang {index+1}</span><button type="button" className="ccw-button ccw-outline" disabled={!hasNext} onClick={next}>Trang sau</button></nav>;}
function useCursor(){const [cursor,setCursor]=useState<string|null>(null);const [stack,setStack]=useState<(string|null)[]>([]);return {cursor,index:stack.length,prev:()=>{if(stack.length){setCursor(stack[stack.length-1]??null);setStack(a=>a.slice(0,-1));}},next:(n:string|null)=>{if(n){setStack(a=>[...a,cursor]);setCursor(n);}}};}
function ErrorPanel({retry,managed=false}:{retry:()=>void;managed?:boolean}){return <div className="cco-panel ccm-error" role="alert"><p>{managed?'Danh sách quản lý chưa khả dụng. API có thể đang khóa hoặc bạn không còn quyền truy cập.':'Không thể tải dữ liệu đăng ký. Kiểm tra phiên đăng nhập và cấu hình API.'}</p><button type="button" className="ccw-button ccw-outline" onClick={retry}>Thử lại</button></div>;}
function MemberRow({m,own=false}:{m:ManagedMembership;own?:boolean}){return <div className="ccm-row"><div className="ccm-identity"><strong>{own?"Vai trò của bạn":`Thành viên #${m.membershipId}`}</strong><small>{displayDate(m.createdAt)}</small></div><span>{memberRoleLabels[m.memberRole]}</span><span className="cco-status" data-status={m.status}>{memberStatusLabels[m.status]}</span></div>;}
// ORG-UI.04 - Compact member actions

const decisionLabels={

  APPROVE:'Chấp nhận',

  REJECT:'Từ chối',

  PROMOTE:'Chuyển thành quản lý',

  DEMOTE:'Chuyển thành thành viên',

  REMOVE:'Xóa khỏi tổ chức'

} as const;

type Decision=keyof typeof decisionLabels;

function MemberDecision({

  scope,

  orgId,

  viewer,

  target,

  reload

}:{

  scope:string;

  orgId:string;

  viewer:OwnMembership;

  target:ManagedMembership;

  reload:()=>void;

}){

  const [selected,setSelected]=
    useState<Decision|null>(null);

  const [busy,setBusy]=useState(false);

  const [unknown,setUnknown]=useState(false);

  const active=useRef<AbortController|null>(null);

  useEffect(()=>()=>{

    active.current?.abort();

    active.current=null;

  },[]);

  if(
    viewer.status!=='ACTIVE'||
    !['OWNER','MANAGER'].includes(viewer.memberRole)||
    target.membershipId===viewer.membershipId||
    target.memberRole==='OWNER'||
    (
      target.memberRole==='MANAGER'&&
      viewer.memberRole!=='OWNER'
    )
  )return null;

  const actions:Decision[]=

    target.status==='PENDING'&&
    target.memberRole==='MEMBER'

      ?['APPROVE','REJECT']

      :target.status==='ACTIVE'

        ?[

          ...(viewer.memberRole==='OWNER'

            ?[target.memberRole==='MEMBER'

              ?'PROMOTE' as const

              :'DEMOTE' as const]

            :[]),

          'REMOVE'

        ]

        :[];

  if(!actions.length)return null;

  async function submit(){

    if(
      !selected||
      !actions.includes(selected)||
      busy||
      unknown||
      active.current
    )return;

    const controller=new AbortController();

    active.current=controller;

    setBusy(true);

    try{

      await request(

        '/me/organizations/'+orgId+
        '/members/'+target.membershipId+
        '/decision',

        scope,

        'POST',

        {
          action:selected,

          expectedStatus:target.status,

          expectedRole:target.memberRole
        },

        controller.signal

      );

      if(!controller.signal.aborted){

        reload();

      }

    }catch{

      if(!controller.signal.aborted){

        setUnknown(true);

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

  return <div className="ccmv2-actions">

    {!selected&&(

      target.status==='PENDING'

        ?<div className="ccmv2-request-actions">

          {actions.map(action=>

            <button

              type="button"

              key={action}

              className={
                action==='APPROVE'
                  ?'ccmv2-primary'
                  :'ccmv2-secondary'
              }

              onClick={()=>setSelected(action)}>

              {decisionLabels[action]}

            </button>

          )}

        </div>

        :<details className="ccmv2-menu">

          <summary aria-label="Thao tác thành viên">

            •••

          </summary>

          <div className="ccmv2-menu-items">

            {actions.map(action=>

              <button
                type="button"
                key={action}
                data-danger={action==='REMOVE'}
                onClick={()=>setSelected(action)}>

                {decisionLabels[action]}

              </button>

            )}

          </div>

        </details>

    )}

    {selected&&

      <div className="ccmv2-confirm">

        <strong>

          {decisionLabels[selected]}?

        </strong>

        {unknown?

          <>

            <p role="alert">

              Chưa xác nhận được kết quả.
              Hãy tải lại danh sách trước khi thử lại.

            </p>

            <button
              type="button"
              className="ccmv2-secondary"
              onClick={reload}>

              Tải lại danh sách

            </button>

          </>

          :<div className="ccmv2-request-actions">

            <button
              type="button"
              className="ccmv2-secondary"
              disabled={busy}
              onClick={()=>setSelected(null)}>

              Hủy

            </button>

            <button
              type="button"
              className="ccmv2-primary"
              disabled={busy}
              onClick={()=>void submit()}>

              {busy?'Đang xử lý...':'Xác nhận'}

            </button>

          </div>

        }

      </div>

    }

  </div>;

}

export function Managed({

  scope,

  orgId,

  viewer

}:{

  scope:string;

  orgId:string;

  viewer:OwnMembership;

}){

  const p=useCursor();

  const [rev,refresh]=useState(0);

  const [filter,setFilter]=
    useState<MemberStatus|'ALL'>('ACTIVE');

  const r=useRead<Page<ManagedMembership>>(

    JSON.stringify([
      scope,
      orgId,
      p.cursor,
      rev
    ]),

    signal=>organizationMembershipApi.managed(

      scope,

      orgId,

      {
        cursor:p.cursor,
        limit:20
      },

      signal

    )

  );

  const rows=
    r&&'data'in r?r.data.items:[];

  const visible=filterMemberships(
    rows,
    filter
  );

  return <section className="cco-panel ccmv2">

    <header className="ccmv2-heading">

      <div>

        <h2>Thành viên</h2>

        <p>Quản lý người tham gia tổ chức.</p>

      </div>

      <button
        type="button"
        className="ccmv2-secondary"
        onClick={()=>refresh(n=>n+1)}>

        Làm mới

      </button>

    </header>

    <nav
      className="ccmv2-tabs"
      aria-label="Lọc thành viên">

      {([

        ['ACTIVE','Đang tham gia'],

        ['PENDING','Yêu cầu tham gia'],

        ['ALL','Tất cả']

      ] as const).map(([value,label])=>

        <button
          type="button"
          key={value}
          aria-pressed={filter===value}
          onClick={()=>setFilter(value)}>

          {label}

          {r&&'data'in r&&

            <small>

              {filterMemberships(
                rows,value
              ).length}

            </small>

          }

        </button>

      )}

    </nav>

    {!r?

      <p role="status">

        Đang tải thành viên...

      </p>

      :'failed'in r?

        <ErrorPanel
          managed
          retry={()=>refresh(n=>n+1)}
        />

        :<>

          <div className="ccmv2-list">

            {visible.length?

              visible.map(m=>

                <article
                  className="ccmv2-entry"
                  key={m.membershipId+':'+rev}>

                  <div className="ccmv2-person">

                    <AccountAvatar

                      userId={m.identity?.userId}

                      own={
                        m.membershipId===
                        viewer.membershipId
                      }

                      name={
                        m.identity?.displayName??
                        (
                          m.memberRole==='OWNER'
                            ?'Chủ tổ chức'
                            :'Thành viên'
                        )
                      }

                      size="lg"

                    />

                    <div className="ccmv2-identity">

                      <strong>

                        {m.identity?.displayName??

                          (
                            m.membershipId===
                            viewer.membershipId

                              ?'Bạn'

                              :m.memberRole==='OWNER'

                                ?'Chủ tổ chức'

                                :'Thành viên #'+
                                  m.membershipId
                          )

                        }

                        {m.identity&&
                         m.membershipId===
                         viewer.membershipId&&

                          <small> (Bạn)</small>

                        }

                      </strong>

                      <small>

                        {memberRoleLabels[m.memberRole]}

                        {' · '}

                        {displayDate(m.createdAt)}

                      </small>

                    </div>

                    <span
                      className="cco-status"
                      data-status={m.status}>

                      {memberStatusLabels[m.status]}

                    </span>

                  </div>

                  <MemberDecision

                    scope={scope}

                    orgId={orgId}

                    viewer={viewer}

                    target={m}

                    reload={()=>refresh(n=>n+1)}

                  />

                </article>

              )

              :<div className="ccmv2-empty">

                <div aria-hidden="true">♙</div>

                <strong>

                  {filter==='PENDING'

                    ?'Không có yêu cầu trong trang này'

                    :'Không có thành viên phù hợp'}

                </strong>

              </div>

            }

          </div>

          <Pager

            index={p.index}

            hasNext={!!r.data.nextCursor}

            prev={p.prev}

            next={()=>p.next(r.data.nextCursor)}

          />

          <small className="ccmv2-note">

            Bộ lọc và số lượng hiển thị áp dụng
            cho trang dữ liệu hiện tại.

          </small>

        </>

    }

  </section>;

}

function Detail({scope,orgId,back}:{scope:string;orgId:string;back:()=>void}){const [rev,refresh]=useState(0);const [show,setShow]=useState(false);const r=useRead<OwnMembership>(JSON.stringify([scope,orgId,rev]),s=>organizationMembershipApi.detail(scope,orgId,s));return <><button type="button" className="ccw-button ccw-outline cco-back" onClick={back}>← Đăng ký của tôi</button>{!r?<p className="cco-panel" role="status">Đang tải…</p>:'failed'in r?<ErrorPanel retry={()=>refresh(n=>n+1)}/>:<><section className="cco-panel ccm-section"><h1><OrganizationName scope={scope} orgId={r.data.organizationId}/></h1><MemberRow m={r.data} own/>{canViewManaged(r.data)&&<button type="button" className="ccw-button ccw-outline cco-back" onClick={()=>setShow(v=>!v)}>{show?'Ẩn danh sách quản lý':'Xem danh sách quản lý'}</button>}{canLeave(r.data)&&<ManagementAction key={`${orgId}:${rev}`} label="Rời tổ chức / hủy yêu cầu" description="Kết thúc tư cách thành viên hoặc yêu cầu đang chờ. Hiện chưa hỗ trợ đăng ký lại; chủ tổ chức không được rời." run={signal=>leaveMembership(scope,r.data,signal)} reload={()=>{setShow(false);refresh(n=>n+1);}}/>}</section>{show&&canViewManaged(r.data)&&<Managed key={orgId} scope={scope} orgId={orgId} viewer={r.data}/>}</>}</>;}
function MembershipCenter({scope}:{scope:string}){const [selected,setSelected]=useState<string|null>(null);const p=useCursor();const [rev,refresh]=useState(0);const [filter,setFilter]=useState<MemberStatus|'ALL'>('ALL');const r=useRead<Page<OwnMembership>>(JSON.stringify([scope,p.cursor,rev]),s=>organizationMembershipApi.mine(scope,{cursor:p.cursor,limit:20},s));if(selected)return <Detail key={selected} scope={scope} orgId={selected} back={()=>{setSelected(null);refresh(n=>n+1);}}/>;return <><header className="cco-heading"><p className="cco-kicker">QUẢN LÝ TỔ CHỨC</p><h1>Tổ chức đang tham gia</h1><p>Quản lý các tổ chức bạn đang tham gia.</p></header><section className="cco-panel cco-filters"><label>Trạng thái<select value={filter} onChange={e=>setFilter(MEMBER_STATUSES.find(v=>v===e.target.value)??'ALL')}><option value="ALL">Tất cả</option>{MEMBER_STATUSES.map(s=><option key={s} value={s}>{memberStatusLabels[s]}</option>)}</select></label></section>{!r?<p role="status" className="cco-panel">Đang tải…</p>:'failed'in r?<ErrorPanel retry={()=>refresh(n=>n+1)}/>:<><div className="cco-panel ccm-section">{filterMemberships(r.data.items,filter).length?filterMemberships(r.data.items,filter).map(m=><article className="ccm-entry" key={m.membershipId}><h2><OrganizationName scope={scope} orgId={m.organizationId}/></h2><MemberRow m={m} own/><button type="button" className="ccw-button ccw-outline cco-back" onClick={()=>setSelected(m.organizationId)}>Xem chi tiết</button></article>):<p>{r.data.items.length?'Không có kết quả trong trang này.':'Bạn chưa có bản ghi thành viên tổ chức.'}</p>}</div><Pager index={p.index} hasNext={!!r.data.nextCursor} prev={p.prev} next={()=>p.next(r.data.nextCursor)}/></>}</>;}
export default function OrganizationMembershipPage({match,auth}:{match:RouteMatch;auth:AuthState}){if(auth.status!=='authenticated'||auth.roles.includes('ADMIN'))return null;return <WorkspaceFrame match={match} auth={auth}><div className="cco-shell" key={JSON.stringify([auth.userId,auth.sessionId,match.pathname])}><MembershipCenter scope={auth.sessionId}/></div></WorkspaceFrame>;}

// ORG-UI.02 - Authorized organization name

function OrganizationName({
  scope,
  orgId
}:{
  scope:string;
  orgId:string;
}){

  const result=useRead<string>(
    JSON.stringify([scope,orgId,'organization-name']),
    async signal=>{

      const org=await organizationApi.detail(
        scope,
        orgId,
        signal
      );

      return org.name;

    }
  );

  if(!result){
    return <>Đang tải tên tổ chức...</>;
  }

  if('failed'in result){
    return <>Tổ chức #{orgId}</>;
  }

  return <>{result.data}</>;

}
