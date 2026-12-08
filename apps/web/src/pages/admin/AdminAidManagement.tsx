// FIX-ADMIN-011
import {AdminAidMonitor} from './AdminAidMonitor';
import {useState,useRef,useEffect} from 'react';
import {useAdminRead} from '../../features/admin/useAdminRead';
import {request,isId} from '../../features/community/workspace-api';
import {getApiErrorMessage,createInvalidResponseError} from '../../services/api-error';

type Kind='support'|'resources';

type Row={
  id:string;
  ownerId:string;
  title:string;
  description:string;
  status:string;
  category:string;
  area:string;
  registrations:number;
  quantity:string;
  updatedAt:string;
  canManage:boolean;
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
      !isId(r.ownerId)||
      typeof r.title!=='string'||
      typeof r.description!=='string'||
      typeof r.status!=='string'||
      typeof r.category!=='string'||
      typeof r.area!=='string'||
      typeof r.quantity!=='string'||
      typeof r.updatedAt!=='string'||
      typeof r.registrations!=='number'||
      typeof r.canManage!=='boolean'
    ){
      throw createInvalidResponseError();
    }

    return r as Row;
  });

  return {items,nextCursor:v.nextCursor as string|null};
}

const states:Record<string,string>={
  PENDING:'Chờ xử lý',
  APPROVED:'Đã đăng',
  AVAILABLE:'Đang cho tặng',
  OPEN:'Đang cần hỗ trợ',
  IN_PROGRESS:'Đang thực hiện',
  COMPLETED:'Hoàn thành',
  CANCELLED:'Đã hủy',
  REJECTED:'Từ chối',
  FULFILLED:'Đã đáp ứng',
  HIDDEN:'Đã ẩn'
};

function Directory({scope,kind}:{
  scope:string;
  kind:Kind;
}){

  const isSupport=kind==='support';

  const [filters,setFilters]=useState('');
  const [pages,setPages]=useState<string[]>([]);
  const [selected,select]=useState<Row|null>(null);
  const [title,setTitle]=useState('');
  const [description,setDescription]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const lock=useRef(false);

  const [confirmDeleteId,setConfirmDeleteId]=
    useState<string|null>(null);

  const dialogRef=useRef<HTMLDialogElement>(null);

  useEffect(()=>{

    const dialog=dialogRef.current;

    if(!selected||!dialog)return;

    if(!dialog.open){
      dialog.showModal();
    }

    return ()=>{
      if(dialog.open){
        dialog.close();
      }
    };

  },[selected]);

  const base='/moderation/aid/'+kind;
  const cursor=pages.at(-1);

  const {data,error:loadError,retry}=useAdminRead(
    scope,
    base+'?limit=20&'+filters+
      (cursor?'&cursor='+cursor:''),
    parse
  );

  function open(row:Row){
    if(lock.current)return;
    setConfirmDeleteId(null);
    if(lock.current)return;
    select(row);
    setTitle(row.title);
    setDescription(row.description);
    setError('');
    setNotice('');
  }

  async function manage(action:'EDIT'|'DELETE'){

    if(!selected||lock.current)return;

    const row=selected;

    if(action==='EDIT'&&(!title.trim()||!description.trim())){
      return;
    }

    if(action==='DELETE'){

      if(confirmDeleteId!==row.id){

        setError('');
        setConfirmDeleteId(row.id);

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
                title:title.trim(),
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
          ?'Đã xóa vĩnh viễn dữ liệu.'
          :'Đã lưu chỉnh sửa.'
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

  return <section className="ccw-panel ccw-stack">

    <div className="ccw-section-head">
      <h2>
        {isSupport?'Yêu cầu hỗ trợ':'Vật phẩm cho tặng'}
      </h2>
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
      const p=new URLSearchParams();

      for(const key of ['q','status']){
        const value=String(form.get(key)??'').trim();
        if(value)p.set(key,value);
      }

      setFilters(p.toString());
      setPages([]);
      select(null);
      retry();
    }}>

      <label>Tìm kiếm
        <input
          name="q"
          type="search"
          maxLength={100}
          placeholder="Tiêu đề hoặc ID"
        />
      </label>

      <label>Trạng thái
        <select name="status">
          <option value="">Tất cả</option>
          {Object.entries(states).map(([k,v])=>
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
        <p>Không có dữ liệu phù hợp.</p>
      }

      <div className="cca-post-table-wrap">
        <table className="cca-post-table">
          <thead>
            <tr>
              <th>Nội dung</th>
              <th>Người đăng</th>
              <th>Trạng thái</th>
              <th>Đăng ký</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {data.items.map(row=>
              <tr key={row.id}>
                <td>
                  <strong>{row.title}</strong>
                  <small>#{row.id} · {row.category}</small>
                  <small>{row.area}</small>
                  {row.quantity&&<small>{row.quantity}</small>}
                </td>
                <td>#{row.ownerId}</td>
                <td>{states[row.status]??row.status}</td>
                <td>{row.registrations}</td>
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

    {selected&&<dialog
      ref={dialogRef}
      className="cca-aid-dialog"
      aria-labelledby="cca-aid-detail-title"
      onCancel={e=>{
        e.preventDefault();
        if(!lock.current)select(null);
      }}
    >

      <section className="ccw-panel ccw-form">

      <span className="ccw-kicker">
        {isSupport?'YÊU CẦU HỖ TRỢ':'VẬT PHẨM CHO TẶNG'}
        {' · #'+selected.id}
      </span>

      <div className="ccw-section-head">
        <h3 id="cca-aid-detail-title">
          Chi tiết {isSupport?'yêu cầu':'vật phẩm'}
        </h3>
        <button
          className="ccw-button ccw-outline"
          disabled={busy}
          onClick={()=>select(null)}
        >Đóng</button>
      </div>

      <p>
        {states[selected.status]??selected.status}
        {' · '+selected.registrations+' đăng ký'}
      </p>

      {error&&
        <p role="alert" className="ccw-error">
          {error}
        </p>
      }

      <label>Tiêu đề
        <input
          value={title}
          maxLength={200}
          disabled={busy}
          onChange={e=>setTitle(e.target.value)}
        />
      </label>

      <label>Mô tả
        <textarea
          rows={5}
          maxLength={10000}
          value={description}
          disabled={busy}
          onChange={e=>setDescription(e.target.value)}
        />
      </label>

      <div className="ccw-decision-actions">

        <button
          className="ccw-button ccw-primary"
          disabled={
            busy||
            !title.trim()||!description.trim()
          }
          onClick={()=>void manage('EDIT')}
        >Lưu chỉnh sửa</button>

      </div>

      <div className="cca-aid-danger-zone">

        {confirmDeleteId===selected.id?

          <div className="cca-aid-confirm-delete">

            <strong>Xác nhận xóa vĩnh viễn</strong>

            <p>
              Bạn có chắc chắn muốn xóa
              {' "'+selected.title+'"'}
              và các đăng ký đủ điều kiện liên quan?
            </p>

            {selected.registrations>0&&

              <p className="cca-aid-confirm-meta">

                Có {selected.registrations} đăng ký liên quan.
                Hệ thống sẽ kiểm tra thỏa thuận,
                bàn giao và số lượng giữ chỗ.

              </p>

            }

            <p>
              Thao tác không thể hoàn tác.
            </p>

            <div className="cca-aid-confirm-actions">

              <button
                type="button"
                className="ccw-button ccw-outline"
                disabled={busy}
                onClick={()=>setConfirmDeleteId(null)}
              >Hủy</button>

              <button
                type="button"
                className="ccw-button cca-aid-confirm-button"
                disabled={busy}
                onClick={()=>void manage('DELETE')}
              >
                {busy?'Đang xóa...':'Xác nhận xóa'}
              </button>

            </div>

          </div>

        :<>

          <div>

            <strong>Xóa vĩnh viễn</strong>

            <p>
              Xóa bản ghi khỏi hệ thống.
              Không thể khôi phục sau khi xóa.
            </p>

          </div>

          <button
            type="button"
            className="ccw-button ccw-danger"
            disabled={busy}
            onClick={()=>void manage('DELETE')}
          >Xóa</button>

        </>}

      </div>

      </section>
    </dialog>}

  </section>;
}

export function AdminAidManagement({scope}:{scope:string}){

  const [kind,setKind]=useState<Kind|'monitor'>('support');

  return <div className="ccw-stack">

    <header className="cca-overview-head">
      <span className="ccw-kicker">ADMIN CENTER</span>
      <h2>Quản lý tương trợ</h2>
      <p>Quản lý yêu cầu hỗ trợ và vật phẩm cho tặng.</p>
    </header>

    <div className="ccw-panel ccw-decision-actions">
      <button
        className={'ccw-button '+(
          kind==='support'?'ccw-primary':'ccw-outline'
        )}
        onClick={()=>setKind('support')}
      >Yêu cầu hỗ trợ</button>

      <button
        className={'ccw-button '+(
          kind==='resources'?'ccw-primary':'ccw-outline'
        )}
        onClick={()=>setKind('resources')}
      >Vật phẩm cho tặng</button>

      <button
        className={'ccw-button '+(
          kind==='monitor'?'ccw-primary':'ccw-outline'
        )}
        onClick={()=>setKind('monitor')}
      >Đăng ký và hoạt động</button>
    </div>

    {kind==='monitor'?<AdminAidMonitor scope={scope}/>:<Directory key={kind} scope={scope} kind={kind}/>} 

  </div>;
}
export {Directory as AdminAidDirectory};
