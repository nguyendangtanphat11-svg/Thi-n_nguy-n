// FIX-ADMIN-010A
import {AdminCatalogManagement} from './AdminCatalogManagement';
import {AdminAidManagement} from './AdminAidManagement';
import {useEffect,useState,useRef,type ReactNode,type FormEvent} from 'react';
import {useAdminRead} from '../../features/admin/useAdminRead';
import {request,isId} from '../../features/community/workspace-api';
import {getApiErrorMessage,createInvalidResponseError} from '../../services/api-error';

type GroupRow={
  id:string;
  ownerId:string;
  name:string;
  description:string|null;
  visibility:string;
  status:string;
  category:string;
  members:number;
  posts:number;
  createdAt:string;
  updatedAt:string;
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

  const items=v.items.map((r:unknown)=>{
    if(
      !record(r)||
      !isId(r.id)||
      !isId(r.ownerId)||
      typeof r.name!=='string'||
      !(r.description===null||typeof r.description==='string')||
      typeof r.visibility!=='string'||
      typeof r.status!=='string'||
      typeof r.category!=='string'||
      typeof r.members!=='number'||
      typeof r.posts!=='number'||
      typeof r.createdAt!=='string'||
      typeof r.updatedAt!=='string'
    ){
      throw createInvalidResponseError();
    }

    return r as GroupRow;
  });

  return {items,nextCursor:v.nextCursor as string|null};
}

const statuses:Record<string,string>={
  ACTIVE:'Hoạt động',
  SUSPENDED:'Đình chỉ',
  ARCHIVED:'Lưu trữ'
};

function Groups({scope}:{scope:string}){

  const [filter,setFilter]=useState('');
  const [pages,setPages]=useState<string[]>([]);
  const [selected,select]=useState<GroupRow|null>(null);
  const [name,setName]=useState('');
  const [description,setDescription]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const lock=useRef(false);

  const dialogRef=useRef<HTMLDialogElement>(null);

  const memberLock=useRef(false);
  const [memberBusy,setMemberBusy]=useState(false);

  const selectedId=selected?.id;
  const working=busy||memberBusy;

  function updateMemberBusy(value:boolean){
    memberLock.current=value;
    setMemberBusy(value);
  }

  function closeDetail(){
    if(lock.current||memberLock.current)return;
    select(null);
    setError('');
  }

  useEffect(()=>{

    const dialog=dialogRef.current;

    if(!selectedId||!dialog)return;

    if(!dialog.open){
      dialog.showModal();
    }

    return ()=>{
      if(dialog.open)dialog.close();
    };

  },[selectedId]);

  const cursor=pages.at(-1);

  const {data,error:loadError,retry}=useAdminRead(
    scope,
    '/moderation/groups?limit=20&'+filter+
      (cursor?'&cursor='+cursor:''),
    parse
  );

  function search(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(lock.current)return;

    const form=new FormData(e.currentTarget);
    const params=new URLSearchParams();

    for(const key of ['q','status']){
      const value=String(form.get(key)??'').trim();
      if(value)params.set(key,value);
    }

    setFilter(params.toString());
    setPages([]);
    select(null);
    setError('');
    setNotice('');
    retry();
  }

  function open(row:GroupRow){
    if(lock.current)return;
    select(row);
    setName(row.name);
    setDescription(row.description??'');
    setError('');
    setNotice('');
  }

  async function manage(action:'EDIT'|'DELETE'){

    if(!selected||lock.current||memberLock.current)return;

    const row=selected;

    if(action==='EDIT'&&!name.trim())return;

    if(action==='DELETE'){



      if(!window.confirm(
        'Xóa vĩnh viễn nhóm "'+row.name+
        '" cùng bài viết, bình luận, thành viên và dữ liệu phụ thuộc? Không thể khôi phục.'
      ))return;
    }

    lock.current=true;
    setBusy(true);
    setError('');
    setNotice('');

    try{

      const result=await request(
        '/moderation/groups/'+row.id+'/manage',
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
          ?'Đã xóa vĩnh viễn nhóm.'
          :'Đã cập nhật thông tin nhóm.'
      );

      select(null);
      retry();

    }catch(e){
      setError(getApiErrorMessage(e));
    }finally{
      setBusy(false);
      lock.current=false;
    }
  }

  return <div className="ccw-stack cca-group-manager">

    <header className="cca-overview-head">

      <span className="ccw-kicker">
        QUẢN LÝ CỘNG ĐỒNG
      </span>

      <h1>Quản lý nhóm cộng đồng</h1>

      <p>
        Quản lý thông tin, thành viên và hoạt động nhóm.
      </p>

    </header>

    <section className="ccw-panel ccw-stack">

      <div className="ccw-section-head">

        <h2>Danh sách nhóm</h2>

        <button
          type="button"
          className="ccw-button ccw-outline"
          disabled={working}
          onClick={()=>{
            closeDetail();
            setNotice('');
            retry();
          }}
        >Làm mới</button>

      </div>

      <form
        className="ccw-form cca-group-filters"
        onSubmit={search}
      >

        <label>Tìm kiếm

          <input
            name="q"
            type="search"
            maxLength={100}
            placeholder="Tên nhóm hoặc ID"
            disabled={working}
          />

        </label>

        <label>Trạng thái

          <select name="status" disabled={working}>

            <option value="">Tất cả</option>

            {Object.entries(statuses).map(([k,v])=>
              <option key={k} value={k}>
                {v}
              </option>
            )}

          </select>

        </label>

        <button
          type="submit"
          className="ccw-button ccw-primary"
          disabled={working}
        >Tìm kiếm</button>

      </form>

      {loadError&&
        <p role="alert" className="ccw-error">
          {loadError}
        </p>
      }

      {!selected&&error&&
        <p role="alert" className="ccw-error">
          {error}
        </p>
      }

      {notice&&
        <p role="status" className="ccw-success">
          {notice}
        </p>
      }

      {!data&&!loadError&&
        <p role="status">
          Đang tải danh sách nhóm...
        </p>
      }

      {data&&<>

        {!data.items.length?

          <div className="cca-group-empty">
            <h3>Không tìm thấy nhóm</h3>
            <p>Thử thay đổi bộ lọc tìm kiếm.</p>
          </div>

        :<div className="cca-post-table-wrap">

          <table className="cca-post-table cca-group-table">

            <thead>
              <tr>
                <th scope="col">Tên nhóm</th>
                <th scope="col">Chủ nhóm</th>
                <th scope="col">Thành viên</th>
                <th scope="col">Bài viết</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>

            <tbody>

              {data.items.map(row=>

                <tr key={row.id}>

                  <td>

                    <div className="cca-group-row-name">

                      <div
                        className="cca-group-row-symbol"
                        aria-hidden="true"
                      >G</div>

                      <div>

                        <strong>{row.name}</strong>

                        <small>
                          #{row.id} · {row.category}
                        </small>

                        <small>
                          {row.visibility==='PUBLIC'
                            ?'Công khai'
                            :'Riêng tư'}
                        </small>

                      </div>

                    </div>

                  </td>

                  <td>#{row.ownerId}</td>
                  <td>{row.members}</td>
                  <td>{row.posts}</td>

                  <td>

                    <span
                      className="cca-group-status"
                      data-state={row.status}
                    >
                      {statuses[row.status]??row.status}
                    </span>

                  </td>

                  <td>

                    <button
                      type="button"
                      className="ccw-button ccw-outline"
                      disabled={working}
                      aria-haspopup="dialog"
                      onClick={()=>open(row)}
                    >Quản lý</button>

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>}

        <div className="cca-post-paging">

          <span className="ccw-muted">
            Trang {pages.length+1} · 20 nhóm/trang
          </span>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={working||!pages.length}
            onClick={()=>{
              closeDetail();
              setPages(p=>p.slice(0,-1));
            }}
          >Trang trước</button>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={working||!data.nextCursor}
            onClick={()=>{

              const next=data.nextCursor;

              if(next){
                closeDetail();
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
        className="cca-group-dialog"
        aria-labelledby="cca-group-dialog-title"
        onCancel={e=>{
          e.preventDefault();
          closeDetail();
        }}
      >

        <header className="cca-group-dialog-header">

          <div className="cca-group-identity">

            <div
              className="cca-group-symbol"
              aria-hidden="true"
            >G</div>

            <div>

              <span className="ccw-kicker">
                NHÓM CỘNG ĐỒNG · #{selected.id}
              </span>

              <h2 id="cca-group-dialog-title">
                {selected.name}
              </h2>

              <p className="ccw-muted">
                {selected.category}
                {' · '}
                {selected.visibility==='PUBLIC'
                  ?'Công khai'
                  :'Riêng tư'}
              </p>

            </div>

          </div>

          <button
            type="button"
            className="cca-group-close"
            disabled={working}
            aria-label="Đóng chi tiết nhóm"
            onClick={closeDetail}
          >×</button>

        </header>

        <div className="cca-group-dialog-body">

          <div className="cca-group-stats">

            <div>
              <span>Thành viên</span>
              <strong>{selected.members}</strong>
            </div>

            <div>
              <span>Bài viết</span>
              <strong>{selected.posts}</strong>
            </div>

            <div>
              <span>Trạng thái</span>

              <strong
                className="cca-group-state"
                data-state={selected.status}
              >
                {statuses[selected.status]??selected.status}
              </strong>
            </div>

          </div>

          {error&&
            <p role="alert" className="ccw-error">
              {error}
            </p>
          }

          <div className="cca-group-detail-grid">

            <section className="cca-group-edit">

              <h3>Thông tin nhóm</h3>

              <div className="ccw-form">

                <label>Tên nhóm

                  <input
                    value={name}
                    maxLength={200}
                    disabled={working}
                    onChange={e=>setName(e.target.value)}
                  />

                </label>

                <label>Mô tả

                  <textarea
                    rows={5}
                    maxLength={10000}
                    value={description}
                    disabled={working}
                    onChange={e=>setDescription(e.target.value)}
                  />

                </label>

              </div>

              <dl className="cca-group-facts">

                <dt>Chủ nhóm</dt>
                <dd>#{selected.ownerId}</dd>

                <dt>Danh mục</dt>
                <dd>{selected.category}</dd>

                <dt>Quyền hiển thị</dt>
                <dd>
                  {selected.visibility==='PUBLIC'
                    ?'Công khai'
                    :'Riêng tư'}
                </dd>

                <dt>Ngày tạo</dt>
                <dd>
                  {new Date(
                    selected.createdAt
                  ).toLocaleDateString('vi-VN')}
                </dd>

                <dt>Cập nhật</dt>
                <dd>
                  {new Date(
                    selected.updatedAt
                  ).toLocaleString('vi-VN')}
                </dd>

              </dl>

            </section>

            <fieldset
              className="cca-group-member-pane"
              disabled={busy}
            >

              <AdminGroupMembers
                key={selected.id}
                scope={scope}
                groupId={selected.id}
                onBusyChange={updateMemberBusy}
                onChanged={()=>{

                  retry();

                  select(current=>current?{
                    ...current,
                    members:Math.max(
                      0,current.members-1
                    )
                  }:current);

                }}
              />

            </fieldset>

          </div>

        </div>

        <footer className="cca-group-dialog-footer">

          <button
            type="button"
            className="ccw-button ccw-danger"
            disabled={working||(busy)}
            onClick={()=>void manage('DELETE')}
          >Xóa vĩnh viễn</button>

          <div className="cca-group-footer-right">

            <button
              type="button"
              className="ccw-button ccw-outline"
              disabled={working}
              onClick={closeDetail}
            >Đóng</button>

            <button
              type="button"
              className="ccw-button ccw-primary"
              disabled={
                working||
                !name.trim()||
                (
                  name.trim()===selected.name&&
                  description.trim()===
                    (selected.description??'')
                )
              }
              onClick={()=>void manage('EDIT')}
            >
              {busy?'Đang xử lý...':'Lưu chỉnh sửa'}
            </button>

          </div>

        </footer>

      </dialog>
    }

  </div>;
}

export function AdminContentTabs({
  scope,children
}:{
  scope:string;
  children:ReactNode;
}){

  const [tab,setTab]=useState<'POSTS'|'GROUPS'|'AID'|'CATALOG'>('POSTS');

  return <div className="ccw-stack">

    <div className="ccw-panel ccw-decision-actions">
      <button
        className={'ccw-button '+(
          tab==='POSTS'?'ccw-primary':'ccw-outline'
        )}
        aria-pressed={tab==='POSTS'}
        onClick={()=>setTab('POSTS')}
      >Quản lý bài viết</button>

      <button
        className={'ccw-button '+(
          tab==='GROUPS'?'ccw-primary':'ccw-outline'
        )}
        aria-pressed={tab==='GROUPS'}
        onClick={()=>setTab('GROUPS')}
      >Quản lý nhóm cộng đồng</button>

      <button
        className={'ccw-button '+(
          tab==='AID'?'ccw-primary':'ccw-outline'
        )}
        aria-pressed={tab==='AID'}
        onClick={()=>setTab('AID')}
      >Quản lý tương trợ</button>

      <button
        className={'ccw-button '+(
          tab==='CATALOG'?'ccw-primary':'ccw-outline'
        )}
        aria-pressed={tab==='CATALOG'}
        onClick={()=>setTab('CATALOG')}
      >Quản lý danh mục</button>
    </div>

    {tab==='POSTS'
      ?children
      :tab==='GROUPS'?<Groups key={scope} scope={scope}/>:tab==='AID'?<AdminAidManagement key={scope} scope={scope}/>:<AdminCatalogManagement key={scope} scope={scope}/>
    }

  </div>;
}

type MemberRow={
  id:string;
  userId:string;
  name:string;
  role:string;
  status:string;
  updatedAt:string;
  canRemove:boolean;
};

function parseMembers(v:unknown){

  if(
    !record(v)||
    !Array.isArray(v.items)||
    !(v.nextCursor===null||isId(v.nextCursor))
  ){
    throw createInvalidResponseError();
  }

  const items=v.items.map((r:unknown):MemberRow=>{

    if(
      !record(r)||
      !isId(r.id)||
      !isId(r.userId)||
      typeof r.name!=='string'||
      typeof r.role!=='string'||
      typeof r.status!=='string'||
      typeof r.updatedAt!=='string'||
      typeof r.canRemove!=='boolean'
    ){
      throw createInvalidResponseError();
    }

    return r as MemberRow;
  });

  return {items,nextCursor:v.nextCursor as string|null};
}

const memberRoles:Record<string,string>={
  OWNER:'Chủ nhóm',
  ADMIN:'Quản trị viên',
  MODERATOR:'Kiểm duyệt viên',
  MEMBER:'Thành viên'
};

const memberStates:Record<string,string>={
  ACTIVE:'Hoạt động',
  PENDING:'Chờ tham gia',
  REJECTED:'Từ chối',
  BANNED:'Bị cấm',
  LEFT:'Đã rời nhóm'
};

function AdminGroupMembers({
  scope,groupId,onChanged,onBusyChange
}:{
  scope:string;
  groupId:string;
  onChanged:()=>void;
  onBusyChange?:(busy:boolean)=>void;
}){

  const [query,setQuery]=useState('');
  const [pages,setPages]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const lock=useRef(false);

  const cursor=pages.at(-1);
  const base='/moderation/groups/'+groupId+'/members';

  const {data,error:loadError,retry}=useAdminRead(
    scope,
    base+'?limit=20'+
      (query?'&q='+encodeURIComponent(query):'')+
      (cursor?'&cursor='+cursor:''),
    parseMembers
  );

  async function remove(row:MemberRow){

    if(lock.current||!row.canRemove)return;

    if(!window.confirm(
      'Xóa '+row.name+' khỏi nhóm? Tài khoản và bài viết của người này không bị xóa.'
    ))return;

    lock.current=true;
    onBusyChange?.(true);
    setBusy(true);
    setError('');
    setNotice('');

    try{

      const result=await request(
        base+'/'+row.id+'/remove',
        scope,
        'POST',
        {
          confirmId:row.id,
          expectedUpdatedAt:row.updatedAt
        }
      );

      if(
        !record(result)||
        result.id!==row.id||
        result.status!=='DELETED'
      ){
        throw createInvalidResponseError();
      }

      setNotice('Đã xóa thành viên khỏi nhóm.');
      retry();
      onChanged();

    }catch(e){
      setError(getApiErrorMessage(e));
    }finally{
      lock.current=false;
      onBusyChange?.(false);
      setBusy(false);
    }
  }

  return <section className="ccw-panel ccw-stack">

    <h3>Danh sách thành viên</h3>

    <form
      className="ccw-form"
      onSubmit={e=>{
        e.preventDefault();
        if(lock.current)return;
        const form=new FormData(e.currentTarget);
        setQuery(String(form.get('q')??'').trim());
        setPages([]);
        retry();
      }}
    >

      <label>Tìm kiếm thành viên
        <input
          type="search"
          name="q"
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

    {(error||loadError)&&
      <p role="alert" className="ccw-error">
        {error||loadError}
      </p>
    }

    {notice&&
      <p role="status" className="ccw-success">{notice}</p>
    }

    {!data&&!loadError&&<p>Đang tải thành viên...</p>}

    {data&&<>

      {!data.items.length&&<p>Không tìm thấy thành viên.</p>}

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
                <td>{memberRoles[row.role]??row.role}</td>
                <td>{memberStates[row.status]??row.status}</td>
                <td>
                  {row.canRemove?
                    <button
                      type="button"
                      className="ccw-button ccw-danger"
                      disabled={busy}
                      onClick={()=>void remove(row)}
                    >Xóa khỏi nhóm</button>
                    :<span className="ccw-muted">—</span>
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

  </section>;
}

export {Groups as AdminGroupsDirectory};
