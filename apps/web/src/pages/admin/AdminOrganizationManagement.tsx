// FIX-ADMIN-012
import {useState,useRef,useEffect,type ReactNode} from 'react';
import {useAdminRead} from '../../features/admin/useAdminRead';
import {request,isId} from '../../features/community/workspace-api';
import {uniqueById} from '../../features/organizations/directory-items';
import {getApiErrorMessage,createInvalidResponseError} from '../../services/api-error';
import {confirmDialog} from '../../shared/site-dialog';

type Kind='organizations'|'campaigns';

type Row={
  id:string;
  name:string;
  description:string;
  status:string;
  owner:string;
  updatedAt:string;
  counts:Record<string,number>;
  canDelete:boolean;
  organizationId?:string;
  canSuspend?:boolean;
};

function record(v:unknown):v is Record<string,unknown>{
  return !!v&&typeof v==='object'&&!Array.isArray(v);
}

function parse(v:unknown){

  if(
    !record(v)||
    !Array.isArray(v.items)||
    !(v.nextCursor===null||isId(v.nextCursor))
  ){
    throw createInvalidResponseError();
  }

  const items=v.items.map((r:unknown):Row=>{

    if(
      !record(r)||
      !isId(r.id)||
      typeof r.name!=='string'||
      typeof r.description!=='string'||
      typeof r.status!=='string'||
      typeof r.owner!=='string'||
      typeof r.updatedAt!=='string'||
      typeof r.canDelete!=='boolean'||
      (r.organizationId!==undefined&&!isId(r.organizationId))||
      (r.canSuspend!==undefined&&typeof r.canSuspend!=='boolean')||
      !record(r.counts)||
      !Object.values(r.counts).every(
        x=>typeof x==='number'&&Number.isInteger(x)&&x>=0
      )
    ){
      throw createInvalidResponseError();
    }

    return r as Row;
  });

  return {items:uniqueById(items),nextCursor:v.nextCursor as string|null};
}

const labels:Record<string,string>={
  campaigns:'Chiến dịch',
  members:'Thành viên',
  followers:'Theo dõi',
  donations:'Lượt ủng hộ thử nghiệm',
  volunteers:'Đăng ký tình nguyện thử nghiệm',
  registrations:'Đăng ký chiến dịch',
  reports:'Báo cáo',
  media:'Hình ảnh và video'
};

const statuses:Record<string,string>={
  APPROVED:'Đã duyệt',
  ACTIVE:'Đang hoạt động',
  PENDING:'Chờ xử lý',
  REJECTED:'Từ chối',
  SUSPENDED:'Đình chỉ',
  COMPLETED:'Hoàn thành',
  CANCELLED:'Đã hủy',
  DRAFT:'Bản nháp',
  ARCHIVED:'Đã lưu trữ',
  HIDDEN:'Đã ẩn'
};

function Directory({scope,kind}:{
  scope:string;
  kind:Kind;
}){

  const isOrg=kind==='organizations';
  const entity=isOrg?'tổ chức':'chiến dịch';

  const [filters,setFilters]=useState('');
  const [pages,setPages]=useState<string[]>([]);
  const [selected,select]=useState<Row|null>(null);
  const [name,setName]=useState('');
  const [description,setDescription]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const lock=useRef(false);

  const dialogRef=useRef<HTMLDialogElement>(null);
  const [confirmDeleteId,setConfirmDeleteId]=
    useState<string|null>(null);

  const memberLock=useRef(false);
  const [detailBusy,setDetailBusy]=useState(false);

  const working=busy||detailBusy;
  const selectedId=selected?.id;

  function updateDetailBusy(value:boolean){
    memberLock.current=value;
    setDetailBusy(value);
  }

  function closeDetail(){
    if(lock.current||memberLock.current)return;
    setConfirmDeleteId(null);
    setError('');
    select(null);
  }

  useEffect(()=>{

    const dialog=dialogRef.current;

    if(!selectedId||!dialog)return;

    if(!dialog.open)dialog.showModal();

    return ()=>{
      if(dialog.open)dialog.close();
    };

  },[selectedId]);

  const base='/moderation/organization-records/'+kind;
  const cursor=pages.at(-1);

  const {data,error:loadError,retry}=useAdminRead(
    scope,
    base+'?limit=20&'+filters+
      (cursor?'&cursor='+cursor:''),
    parse
  );

  function open(row:Row){
    setConfirmDeleteId(null);
    if(lock.current)return;
    select(row);
    setName(row.name);
    setDescription(row.description);
    setError('');
    setNotice('');
  }

  async function manage(action:'EDIT'|'DELETE'){

    if(!selected||lock.current||memberLock.current)return;

    const row=selected;

    if(action==='EDIT'&&(
      !name.trim()||(!isOrg&&!description.trim())
    ))return;

    if(action==='DELETE'){

      if(!row.canDelete)return;

      if(confirmDeleteId!==row.id){
        setConfirmDeleteId(row.id);
        setError('');
        return;
      }

      setConfirmDeleteId(null);
    }

    lock.current=true;
    setBusy(true);
    setError('');
    setNotice('');

    try{

      const result=await request(
        base+'/'+row.id+'/manage',
        scope,
        'POST',
        {
          action,
          updatedAt:row.updatedAt,
          ...(action==='EDIT'
            ?{
                name:name.trim(),
                description:description.trim()
              }
            :{confirmId:row.id})
        }
      );

      if(
        !record(result)||
        result.id!==row.id||
        result.status!==(action==='DELETE'?'DELETED':'UPDATED')
      ){
        throw createInvalidResponseError();
      }

      setNotice(
        action==='DELETE'
          ?'Đã xóa vĩnh viễn '+entity+'.'
          :'Đã lưu thông tin '+entity+'.'
      );

      select(null);
      retry();

    }catch(e){
      setError(getApiErrorMessage(e));
    }finally{
      lock.current=false;
      setBusy(false);
    }
  }

  async function suspend(){
    if(!selected?.canSuspend||!isId(selected.organizationId)||lock.current||memberLock.current)return;
    const row=selected;
    const campaignPath=`/admin/campaigns/review/${row.organizationId}/${row.id}/suspend`;
    lock.current=true;
    setBusy(true);
    setError('');
    setNotice('');
    try{
      if(!await confirmDialog(`Đình chỉ chiến dịch "${row.name}" và gỡ khỏi danh sách công khai?`,{
        confirmText:'Đình chỉ'
      }))return;
      const result=await request(campaignPath,scope,'POST',{
        action:'SUSPEND',expectedUpdatedAt:row.updatedAt
      });
      if(!record(result)||result.id!==row.id||result.organizationId!==row.organizationId||result.status!=='SUSPENDED'){
        throw createInvalidResponseError();
      }
      setNotice('Đã đình chỉ chiến dịch.');
      select(null);
      retry();
    }catch(e){
      setError(getApiErrorMessage(e));
    }finally{
      lock.current=false;
      setBusy(false);
    }
  }

  return <div className="ccw-stack cca-org-manager">

    <header className="cca-overview-head">
      <span className="ccw-kicker">
        TỔ CHỨC VÀ CHIẾN DỊCH
      </span>
      <h1>Quản lý {entity}</h1>
      <p>
        {isOrg
          ?'Quản lý thông tin và hoạt động của các tổ chức.'
          :'Quản lý các chiến dịch thiện nguyện.'}
      </p>
    </header>

    <section className="ccw-panel ccw-stack">

    <div className="ccw-section-head">
      <h2>Danh sách {entity}</h2>
      <button
        className="ccw-button ccw-outline"
        disabled={busy}
        onClick={()=>{select(null);retry();}}
      >Làm mới</button>
    </div>

    <form className="ccw-form" onSubmit={e=>{
      e.preventDefault();
      if(lock.current)return;
      const form=new FormData(e.currentTarget);
      const params=new URLSearchParams();

      for(const key of ['q','status']){
        const value=String(form.get(key)??'').trim();
        if(value)params.set(key,value);
      }

      setFilters(params.toString());
      setPages([]);
      select(null);
      retry();
    }}>

      <label>Tìm kiếm
        <input
          name="q"
          type="search"
          maxLength={100}
          placeholder={'Tên '+entity+' hoặc ID'}
        />
      </label>

      <label>Trạng thái
        <select name="status">
          <option value="">Tất cả</option>
          {Object.entries(statuses).map(([k,v])=>
            <option key={k} value={k}>{v}</option>
          )}
        </select>
      </label>

      <button
        className="ccw-button ccw-primary"
        disabled={busy}
      >Tìm kiếm</button>

    </form>

    {((!selected&&error)||loadError)&&
      <p role="alert" className="ccw-error">
        {loadError||(!selected?error:'')}
      </p>
    }

    {notice&&
      <p role="status" className="ccw-success">{notice}</p>
    }

    {!data&&!loadError&&<p>Đang tải dữ liệu...</p>}

    {data&&<>

      {!data.items.length&&
        <p>Không tìm thấy {entity} phù hợp.</p>
      }

      <div className="cca-post-table-wrap">
        <table className="cca-post-table">
          <thead>
            <tr>
              <th>Tên {entity}</th>
              <th>Trạng thái</th>
              <th>Hoạt động</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {data.items.map(row=>
              <tr key={row.id}>
                <td>
                  <strong>{row.name}</strong>
                  <small>#{row.id}</small>
                  {row.owner&&<small>{row.owner}</small>}
                </td>
                                <td>
                  <span
                    className="cca-org-status"
                    data-state={row.status}
                  >
                    {statuses[row.status]??row.status}
                  </span>
                </td>
                <td>
                  {Object.entries(row.counts).map(([k,v])=>
                    <small key={k}>
                      {labels[k]??k}: {v}
                    </small>
                  )}
                </td>
                <td>
                  <button
                    className="ccw-button ccw-outline"
                    disabled={busy}
                    onClick={()=>open(row)}
                  >Quản lý</button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="ccw-decision-actions">

        <button
          className="ccw-button ccw-outline"
          disabled={busy||!pages.length}
          onClick={()=>{
            select(null);
            setPages(p=>p.slice(0,-1));
          }}
        >Trang trước</button>

        <button
          className="ccw-button ccw-outline"
          disabled={busy||!data.nextCursor}
          onClick={()=>{
            const next=data.nextCursor;
            if(next){
              select(null);
              setPages(p=>[...p,next]);
            }
          }}
        >Trang sau</button>

      </div>

    </>}

        </section>

    {selected&&

      <dialog
        ref={dialogRef}
        className="cca-org-dialog"
        aria-labelledby="cca-org-dialog-title"
        onCancel={e=>{
          e.preventDefault();
          closeDetail();
        }}
      >

        <header className="cca-org-dialog-header">

          <div className="cca-org-identity">

            <div className="cca-org-symbol" aria-hidden="true">
              {isOrg?'TC':'CD'}
            </div>

            <div>

              <span className="ccw-kicker">
                {isOrg?'TỔ CHỨC':'CHIẾN DỊCH'}
                {' · #'+selected.id}
              </span>

              <h2 id="cca-org-dialog-title">
                {selected.name}
              </h2>

              <span
                className="cca-org-status"
                data-state={selected.status}
              >
                {statuses[selected.status]??selected.status}
              </span>

            </div>

          </div>

          <button
            type="button"
            className="cca-org-close"
            disabled={working}
            aria-label="Đóng chi tiết"
            onClick={closeDetail}
          >×</button>

        </header>

        <div className="cca-org-dialog-body">

          <div className="cca-org-stats">

            {Object.entries(selected.counts).map(([key,value])=>

              <div key={key}>
                <span>{labels[key]??key}</span>
                <strong>
                  {value.toLocaleString('vi-VN')}
                </strong>
              </div>

            )}

          </div>

          {error&&

            <p role="alert" className="ccw-error">
              {error}
            </p>

          }

          <div className="cca-org-detail-grid">

            <section className="cca-org-editor">

              <h3>Chỉnh sửa {entity}</h3>

              <div className="ccw-form">

                <label>Tên {entity}

                  <input
                    value={name}
                    maxLength={200}
                    disabled={working}
                    onChange={e=>setName(e.target.value)}
                  />

                </label>

                <label>Mô tả

                  <textarea
                    rows={6}
                    maxLength={10000}
                    value={description}
                    disabled={working}
                    onChange={e=>setDescription(e.target.value)}
                  />

                </label>

              </div>

              <div className="cca-org-revision">

                <span>Cập nhật lần cuối</span>

                <strong>
                  {new Date(
                    selected.updatedAt
                  ).toLocaleString('vi-VN')}
                </strong>

              </div>

              <div className="cca-org-save-row">

                <button
                  type="button"
                  className="ccw-button ccw-primary"
                  disabled={
                    working||
                    !name.trim()||
                    (!isOrg&&!description.trim())||
                    (
                      name.trim()===selected.name&&
                      description.trim()===selected.description
                    )
                  }
                  onClick={()=>void manage('EDIT')}
                >
                  {busy?'Đang xử lý...':'Lưu chỉnh sửa'}
                </button>

              </div>

            </section>

            <fieldset
              className="cca-org-information"
              disabled={busy}
            >

              <AdminOrganizationDetail
                key={kind+':'+selected.id}
                scope={scope}
                kind={kind}
                id={selected.id}
                onBusyChange={updateDetailBusy}
                onChanged={()=>retry()}
              />

            </fieldset>

          </div>

          {confirmDeleteId===selected.id&&

            <section className="cca-org-confirm">

              <strong>Xác nhận xóa vĩnh viễn</strong>

              <p>
                Bạn có chắc chắn muốn xóa
                {entity} "{selected.name}" và các dữ liệu
                phụ thuộc đủ điều kiện?
              </p>

              <p>Thao tác này không thể hoàn tác.</p>

              <div className="cca-org-confirm-actions">

                <button
                  type="button"
                  className="ccw-button ccw-outline"
                  disabled={working}
                  onClick={()=>setConfirmDeleteId(null)}
                >Hủy</button>

                <button
                  type="button"
                  className="ccw-button cca-org-confirm-button"
                  disabled={working||!selected.canDelete}
                  onClick={()=>void manage('DELETE')}
                >Xác nhận xóa</button>

              </div>

            </section>

          }

          {!selected.canDelete&&

            <p className="ccw-muted">
              Dữ liệu còn quan hệ nghiệp vụ cần xử lý
              trước khi có thể xóa vĩnh viễn.
            </p>

          }

        </div>

        <footer className="cca-org-dialog-footer">

          {!isOrg&&selected.canSuspend&&isId(selected.organizationId)&&<button
            type="button"
            className="ccw-button ccw-outline"
            disabled={working}
            onClick={()=>void suspend()}
          >Đình chỉ chiến dịch</button>}

          <button
            type="button"
            className="ccw-button ccw-danger"
            disabled={
              working||
              !selected.canDelete||
              confirmDeleteId===selected.id
            }
            onClick={()=>void manage('DELETE')}
          >Xóa vĩnh viễn</button>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={working}
            onClick={closeDetail}
          >Đóng</button>

        </footer>

      </dialog>
    }

  </div>;
}

export function AdminOrganizationTabs({
  scope,
  children,
  canManage
}:{
  scope:string;
  children:ReactNode;
  canManage:boolean;
}){

  const [tab,setTab]=useState<Kind|'review'>(
    canManage?'organizations':'review'
  );

  return <div className="ccw-stack">

    <header className="ccar-heading">
      <p className="ccar-kicker">ADMIN CENTER</p>
      <h1>Quản lý tổ chức và chiến dịch</h1>
      <p>Quản lý hoạt động thiện nguyện trên hệ thống.</p>
    </header>

    <div className="ccar-tabs">

      {canManage&&<>

        <button
          type="button"
          aria-pressed={tab==='organizations'}
          onClick={()=>setTab('organizations')}
        >Tổ chức</button>

        <button
          type="button"
          aria-pressed={tab==='campaigns'}
          onClick={()=>setTab('campaigns')}
        >Chiến dịch</button>

      </>}

      <button
        type="button"
        aria-pressed={tab==='review'}
        onClick={()=>setTab('review')}
      >Xác minh tổ chức</button>

    </div>

    {tab==='review'||!canManage
      ?children
      :<Directory key={tab} scope={scope} kind={tab}/>
    }

  </div>;
}

type OrgMember={
  id:string;
  userId:string;
  name:string;
  role:string;
  status:string;
  canRemove:boolean;
};

function parseDetail(v:unknown){

  if(
    !record(v)||
    !Array.isArray(v.facts)||
    !Array.isArray(v.items)||
    !(v.nextCursor===null||isId(v.nextCursor))
  ){
    throw createInvalidResponseError();
  }

  const facts=v.facts.map((r:unknown)=>{

    if(
      !record(r)||
      typeof r.label!=='string'||
      typeof r.value!=='string'
    ){
      throw createInvalidResponseError();
    }

    return {label:r.label,value:r.value};
  });

  const items=v.items.map((r:unknown):OrgMember=>{

    if(
      !record(r)||
      !isId(r.id)||
      !isId(r.userId)||
      typeof r.name!=='string'||
      typeof r.role!=='string'||
      typeof r.status!=='string'||
      typeof r.canRemove!=='boolean'
    ){
      throw createInvalidResponseError();
    }

    return r as OrgMember;
  });

  return {
    facts,
    items:uniqueById(items),
    nextCursor:v.nextCursor as string|null
  };
}

const orgMemberRoles:Record<string,string>={
  OWNER:'Chủ sở hữu',
  MANAGER:'Quản lý',
  MEMBER:'Thành viên'
};

function AdminOrganizationDetail({
  scope,kind,id,onChanged,onBusyChange
}:{
  scope:string;
  kind:Kind;
  id:string;
  onChanged:()=>void;
  onBusyChange?:(busy:boolean)=>void;
}){

  const [q,setQ]=useState('');
  const [pages,setPages]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const lock=useRef(false);

  const cursor=pages.at(-1);
  const base='/moderation/organization-records/'+kind+'/'+id;

  const {data,error:loadError,retry}=useAdminRead(
    scope,
    base+'/detail?limit=20'+
      (q?'&q='+encodeURIComponent(q):'')+
      (cursor?'&cursor='+cursor:''),
    parseDetail
  );

  function formatFact(value:string){

    if(
      /^\d{4}-\d{2}-\d{2}T/.test(value)&&
      Number.isFinite(Date.parse(value))
    ){
      return new Date(value).toLocaleString('vi-VN');
    }

    return value;
  }

  async function remove(row:OrgMember){

    if(lock.current||!row.canRemove)return;

    if(!window.confirm(
      'Xóa vĩnh viễn tư cách thành viên của '+row.name+
      '? Tài khoản người dùng không bị xóa.'
    ))return;

    lock.current=true;
    onBusyChange?.(true);
    setBusy(true);
    setError('');
    setNotice('');

    try{

      const result=await request(
        '/moderation/organizations/'+id+
        '/members/'+row.id+'/remove',
        scope,
        'POST',
        {
          confirmId:row.id,
          expectedRole:'MEMBER',
          expectedStatus:'ACTIVE'
        }
      );

      if(
        !record(result)||
        result.id!==row.id||
        result.status!=='DELETED'
      ){
        throw createInvalidResponseError();
      }

      setNotice('Đã xóa thành viên khỏi tổ chức.');
      retry();
      onChanged();

    }catch(e){
      setError(getApiErrorMessage(e));
    }finally{
      setBusy(false);
      lock.current=false;
      onBusyChange?.(false);
    }
  }

  return <section className="ccw-panel ccw-stack">

    <h3>Thông tin chi tiết</h3>

    {(error||loadError)&&
      <p role="alert" className="ccw-error">
        {error||loadError}
      </p>
    }

    {notice&&
      <p role="status" className="ccw-success">{notice}</p>
    }

    {!data&&!loadError&&<p>Đang tải dữ liệu...</p>}

    {data&&<>

      <div className="cca-post-table-wrap">
        <table className="cca-post-table">
          <tbody>
            {data.facts.map(f=>
              <tr key={f.label}>
                <th scope="row">{f.label}</th>
                <td style={{whiteSpace:'pre-wrap'}}>
                  {formatFact(f.value)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {kind==='organizations'&&<>

        <h3>Thành viên tổ chức</h3>

        <form className="ccw-form" onSubmit={e=>{
          e.preventDefault();
          if(lock.current)return;
          const form=new FormData(e.currentTarget);
          setQ(String(form.get('q')??'').trim());
          setPages([]);
          retry();
        }}>

          <label>Tìm kiếm thành viên
            <input
              name="q"
              type="search"
              maxLength={100}
              placeholder="Tên hoặc ID người dùng"
              disabled={busy}
            />
          </label>

          <button
            className="ccw-button ccw-primary"
            disabled={busy}
          >Tìm kiếm</button>

        </form>

        {!data.items.length&&<p>Không có thành viên phù hợp.</p>}

        <div className="cca-post-table-wrap">
          <table className="cca-post-table">
            <thead>
              <tr>
                <th>Thành viên</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {data.items.map(row=>
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                    <small>#{row.userId}</small>
                  </td>
                  <td>{orgMemberRoles[row.role]??row.role}</td>
                  <td>{statuses[row.status]??row.status}</td>
                  <td>
                    {row.canRemove?
                      <button
                        type="button"
                        className="ccw-button ccw-danger"
                        disabled={busy}
                        onClick={()=>void remove(row)}
                      >Xóa khỏi tổ chức</button>
                      :<span>—</span>
                    }
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="ccw-decision-actions">

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={busy||!pages.length}
            onClick={()=>setPages(p=>p.slice(0,-1))}
          >Trang trước</button>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={busy||!data.nextCursor}
            onClick={()=>{
              const next=data.nextCursor;
              if(next)setPages(p=>[...p,next]);
            }}
          >Trang sau</button>

        </div>

      </>}

    </>}

  </section>;
}
export {Directory as AdminOrganizationDirectory};
