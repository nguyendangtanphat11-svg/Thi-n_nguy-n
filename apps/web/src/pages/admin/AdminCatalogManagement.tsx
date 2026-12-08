// ADMIN-02C.8B
import {useState,useRef} from 'react';
import {useAdminRead} from '../../features/admin/useAdminRead';
import {request,isId} from '../../features/community/workspace-api';
import {
  createInvalidResponseError,
  getApiErrorMessage
} from '../../services/api-error';

const catalogs=[
  ['posts','Bài viết cộng đồng'],
  ['groups','Nhóm cộng đồng'],
  ['campaigns','Chiến dịch thiện nguyện'],
  ['support','Yêu cầu hỗ trợ'],
  ['resources','Vật phẩm cho tặng'],
  ['skills','Kỹ năng tình nguyện'],
  ['locations','Địa điểm cộng đồng'],
  ['areas','Khu vực hành chính'],
  ['incidents','Danh mục sự cố']
] as const;

type Kind=typeof catalogs[number][0];

type Row={
  id:string;
  name:string;
  description:string;
  code:string;
  areaType:string;
  parentId:string;
  active:boolean;
  references:number;
  revision:string;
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
      typeof r.code!=='string'||
      typeof r.areaType!=='string'||
      typeof r.parentId!=='string'||
      typeof r.active!=='boolean'||
      typeof r.references!=='number'||
      !Number.isSafeInteger(r.references)||
      r.references<0||
      typeof r.revision!=='string'||
      !/^[a-f0-9]{64}$/.test(r.revision)
    ){
      throw createInvalidResponseError();
    }

    return r as Row;
  });

  return {
    items,
    nextCursor:v.nextCursor as string|null
  };
}

function Directory({scope,kind}:{
  scope:string;
  kind:Kind;
}){

  const [filters,setFilters]=useState('');
  const [pages,setPages]=useState<string[]>([]);

  const [editor,setEditor]=useState<Row|'new'|null>(null);
  const [name,setName]=useState('');
  const [description,setDescription]=useState('');
  const [code,setCode]=useState('');

  const special=kind==='areas'||kind==='incidents';
  const [active,setActive]=useState(true);

  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const lock=useRef(false);
  const cursor=pages.at(-1);

  const base='/moderation/catalogs/'+kind;

  const {data,error:loadError,retry}=useAdminRead(
    scope,
    base+'?limit=20&'+filters+
      (cursor?'&cursor='+cursor:''),
    parse
  );

  function open(row:Row|'new'){

    if(lock.current)return;

    setEditor(row);
    setName(row==='new'?'':row.name);
    setDescription(row==='new'?'':row.description);
    setCode(row==='new'?'':row.code);
    setActive(row==='new'?true:row.active);
    setError('');
    setNotice('');
  }

  async function save(remove=false){

    if(lock.current||editor===null)return;

    if(!remove&&!name.trim())return;

    if(!remove&&special&&editor==='new'){
      const limit=kind==='areas'?30:50;

      if(
        !/^[A-Za-z0-9_-]+$/.test(code.trim())||
        code.trim().length>limit
      ){
        setError('Mã danh mục không hợp lệ.');
        return;
      }
    }

    if(remove){

      if(editor==='new'||editor.references!==0)return;

      if(!window.confirm(
        'Xóa vĩnh viễn danh mục "'+
        editor.name+'" khỏi database?'
      ))return;
    }

    const action=remove
      ?'DELETE'
      :editor==='new'?'CREATE':'EDIT';

    const identity=editor==='new'
      ?{}
      :{
          id:editor.id,
          revision:editor.revision
        };

    const body={
      action,
      ...identity,
      ...(!remove?{
        name:name.trim(),
        description:special?'':description.trim(),
        ...(special&&editor==='new'
          ?{code:code.trim()}
          :{}),
        active
      }:{})
    };

    lock.current=true;
    setBusy(true);
    setError('');
    setNotice('');

    try{

      const result=await request(
        base+'/manage',
        scope,
        'POST',
        body
      );

      const expected=remove
        ?'DELETED'
        :action==='CREATE'?'CREATED':'UPDATED';

      if(
        !record(result)||
        !isId(result.id)||
        result.status!==expected||
        (editor!=='new'&&result.id!==editor.id)
      ){
        throw createInvalidResponseError();
      }

      setNotice(
        remove
          ?'Đã xóa vĩnh viễn danh mục.'
          :action==='CREATE'
            ?'Đã thêm danh mục.'
            :'Đã cập nhật danh mục.'
      );

      setEditor(null);
      setPages([]);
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

      <h3>{catalogs.find(x=>x[0]===kind)?.[1]}</h3>

      <button
        type="button"
        className="ccw-button ccw-primary"
        disabled={busy}
        onClick={()=>open('new')}
      >+ Thêm danh mục</button>

    </div>

    <form className="ccw-form" onSubmit={e=>{

      e.preventDefault();

      if(lock.current)return;

      const form=new FormData(e.currentTarget);
      const params=new URLSearchParams();

      for(const key of ['q','active']){

        const value=String(
          form.get(key)??''
        ).trim();

        if(value)params.set(key,value);
      }

      setFilters(params.toString());
      setPages([]);
      setEditor(null);
      retry();

    }}>

      <label>Tìm kiếm
        <input
          name="q"
          type="search"
          maxLength={150}
          placeholder="Tên danh mục"
        />
      </label>

      <label>Trạng thái
        <select name="active">
          <option value="">Tất cả</option>
          <option value="true">Đang sử dụng</option>
          <option value="false">Ngừng sử dụng</option>
        </select>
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
      <p role="status" className="ccw-success">
        {notice}
      </p>
    }

    {editor!==null&&

      <form
        className="ccw-panel ccw-form"
        onSubmit={e=>{
          e.preventDefault();
          void save();
        }}
      >

        <h3>
          {editor==='new'
            ?'Thêm danh mục'
            :'Chỉnh sửa #'+editor.id}
        </h3>

        <label>Tên danh mục
          <input
            required
            maxLength={150}
            value={name}
            disabled={busy}
            onChange={e=>setName(e.target.value)}
          />
        </label>

        {special?<>

          <label>
            {kind==='areas'?'Mã khu vực':'Mã sự cố'}

            <input
              value={code}
              maxLength={kind==='areas'?30:50}
              required
              disabled={busy||editor!=='new'}
              onChange={e=>setCode(e.target.value)}
              placeholder="Nhập mã duy nhất"
            />

          </label>

          {kind==='areas'&&<>

            <label>Loại khu vực
              <input
                readOnly
                value={
                  editor==='new'
                    ?'PROVINCE'
                    :editor.areaType
                }
              />
            </label>

            <label>Khu vực cha
              <input
                readOnly
                value={
                  editor==='new'||!editor.parentId
                    ?'Không có'
                    :'#'+editor.parentId
                }
              />
            </label>

            <p className="ccw-muted">
              Chỉ thêm khu vực cấp gốc.
              Không thay đổi cây phân cấp hiện có.
            </p>

          </>}

        </>:<label>Mô tả
          <textarea
            rows={4}
            maxLength={5000}
            value={description}
            disabled={busy}
            onChange={e=>setDescription(e.target.value)}
          />
        </label>}

        <label>Trạng thái
          <select
            value={String(active)}
            disabled={
              busy||
              (
                kind==='areas'&&
                editor!=='new'&&
                editor.references>0
              )
            }
            onChange={e=>setActive(e.target.value==='true')}
          >
            <option value="true">Đang sử dụng</option>
            <option value="false">Ngừng sử dụng</option>
          </select>
        </label>

        <div className="ccw-decision-actions">

          <button
            type="submit"
            className="ccw-button ccw-primary"
            disabled={busy||!name.trim()}
          >{busy?'Đang xử lý...':'Lưu thông tin'}</button>

          {editor!=='new'&&

            <button
              type="button"
              className="ccw-button ccw-danger"
              disabled={busy||editor.references>0}
              onClick={()=>void save(true)}
            >Xóa vĩnh viễn</button>

          }

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={busy}
            onClick={()=>setEditor(null)}
          >Hủy</button>

        </div>

        {editor!=='new'&&editor.references>0&&
          <p className="ccw-muted">
            Danh mục đang có {editor.references} liên kết.
            {kind==='areas'
              ?'Không thể xóa hoặc thay đổi trạng thái khu vực.'
              :'Có thể ngừng sử dụng nhưng chưa thể xóa.'}
          </p>
        }

      </form>
    }

    {!data&&!loadError&&<p>Đang tải danh mục...</p>}

    {data&&<>

      {!data.items.length&&
        <p>Không tìm thấy danh mục.</p>
      }

      <div className="cca-post-table-wrap">

        <table className="cca-post-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Tên danh mục</th>
              <th>Trạng thái</th>
              <th>Liên kết</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>

            {data.items.map(row=>

              <tr key={row.id}>
                <td>#{row.id}</td>
                <td>
                  <strong>{row.name}</strong>
                  {row.code&&<small>Mã: {row.code}</small>}
                  {row.areaType&&<small>Loại: {row.areaType}</small>}
                  {row.parentId&&<small>Khu vực cha #{row.parentId}</small>}
                  {row.description&&<small>{row.description}</small>}
                </td>
                <td>
                  {row.active
                    ?'Đang sử dụng'
                    :'Ngừng sử dụng'}
                </td>
                <td>{row.references}</td>
                <td>
                  <button
                    type="button"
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
          type="button"
          className="ccw-button ccw-outline"
          disabled={busy||!pages.length}
          onClick={()=>{
            setEditor(null);
            setPages(p=>p.slice(0,-1));
          }}
        >Trang trước</button>

        <button
          type="button"
          className="ccw-button ccw-outline"
          disabled={busy||!data.nextCursor}
          onClick={()=>{
            const next=data.nextCursor;
            if(next){
              setEditor(null);
              setPages(p=>[...p,next]);
            }
          }}
        >Trang sau</button>

      </div>

    </>}

  </section>;
}

export function AdminCatalogManagement({scope}:{
  scope:string;
}){

  const [kind,setKind]=useState<Kind>('posts');

  return <div className="ccw-stack">

    <header>
      <h2>Quản lý danh mục hệ thống</h2>
      <p className="ccw-muted">
        Thêm, chỉnh sửa và xóa danh mục dữ liệu.
      </p>
    </header>

    <div className="ccw-panel ccw-form">

      <label>Loại danh mục

        <select
          value={kind}
          onChange={e=>{
            const selected=catalogs.find(
              x=>x[0]===e.target.value
            );
            if(selected)setKind(selected[0]);
          }}
        >

          {catalogs.map(([key,label])=>
            <option key={key} value={key}>
              {label}
            </option>
          )}

        </select>

      </label>

    </div>

    <Directory
      key={kind}
      scope={scope}
      kind={kind}
    />

  </div>;
}