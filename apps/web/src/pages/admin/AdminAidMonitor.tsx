import {useState,type FormEvent} from 'react';
import {useAdminRead} from '../../features/admin/useAdminRead';
import {isId} from '../../features/community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';

const sections=[
  ['support-registrations','Đăng ký hỗ trợ'],
  ['resource-registrations','Đăng ký nhận vật phẩm'],
  ['volunteers','Tình nguyện viên'],
  ['volunteer-tasks','Nhiệm vụ tình nguyện'],
  ['volunteer-registrations','Đăng ký tình nguyện'],
  ['agreements','Thỏa thuận tương trợ']
] as const;

type Kind=typeof sections[number][0];

const labels:Record<string,string>={
  PENDING:'Chờ phản hồi',
  APPROVED:'Đã chấp nhận',
  ACTIVE:'Hoạt động',
  AVAILABLE:'Sẵn sàng',
  OPEN:'Đang mở',
  REJECTED:'Từ chối',
  CANCELLED:'Đã hủy',
  COMPLETED:'Hoàn thành',
  IN_PROGRESS:'Đang thực hiện',
  WAITING:'Chờ xác nhận',
  AGREED:'Đã thỏa thuận',
  DISPUTED:'Tranh chấp',
  NO_RECEIPT:'Chưa nhận hỗ trợ',
  APPLIED_PARTIAL:'Hoàn thành một phần',
  APPLIED_FULL:'Hoàn thành toàn bộ',
  VOID:'Đã hủy kết quả',
  NO_AGREEMENT:'Chưa có thỏa thuận',
  SUSPENDED:'Đình chỉ'
};

type Row={
  id:string;
  title:string;
  participant:string;
  reference:string;
  status:string;
  progress:string;
  createdAt:string;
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
      typeof r.title!=='string'||
      typeof r.participant!=='string'||
      typeof r.reference!=='string'||
      typeof r.status!=='string'||
      typeof r.progress!=='string'||
      typeof r.createdAt!=='string'||
      !Number.isFinite(Date.parse(r.createdAt))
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

function translate(value:string){
  return value.replace(
    /\b[A-Z][A-Z_]+\b/g,
    word=>labels[word]??word
  );
}

function MonitorTable({scope,kind}:{
  scope:string;
  kind:Kind;
}){

  const [filters,setFilters]=useState('');
  const [pages,setPages]=useState<string[]>([]);
  const [inputError,setInputError]=useState('');

  const cursor=pages.at(-1);

  const {data,error,retry}=useAdminRead(
    scope,
    '/moderation/aid-monitor/'+kind+
      '?limit=20&'+filters+
      (cursor?'&cursor='+cursor:''),
    parse
  );

  function search(e:FormEvent<HTMLFormElement>){

    e.preventDefault();

    const form=new FormData(e.currentTarget);
    const id=String(form.get('id')??'').trim();
    const status=String(form.get('status')??'').trim();

    if(id&&!isId(id)){
      setInputError('ID không hợp lệ.');
      return;
    }

    const params=new URLSearchParams();

    if(id)params.set('id',id);
    if(status)params.set('status',status);

    setInputError('');
    setPages([]);
    setFilters(params.toString());
    retry();
  }

  return <section className="ccw-panel ccw-stack">

    <div className="ccw-section-head">

      <h3>
        {sections.find(x=>x[0]===kind)?.[1]}
      </h3>

      <button
        className="ccw-button ccw-outline"
        onClick={()=>retry()}
      >Làm mới</button>

    </div>

    <form className="ccw-form" onSubmit={search}>

      <label>Mã bản ghi
        <input
          name="id"
          inputMode="numeric"
          maxLength={20}
          placeholder="Nhập ID"
        />
      </label>

      <label>Trạng thái
        <select name="status">
          <option value="">Tất cả</option>

          {(kind==='agreements'
            ?['WAITING','AGREED','CANCELLED']
            :kind==='support-registrations'
              ?[
                  'PENDING','APPROVED','REJECTED',
                  'IN_PROGRESS','COMPLETED','CANCELLED'
                ]
              :[
                  'PENDING','APPROVED','ACTIVE','AVAILABLE',
                  'OPEN','REJECTED','IN_PROGRESS',
                  'COMPLETED','CANCELLED','SUSPENDED'
                ]
          ).map(s=>
            <option key={s} value={s}>
              {labels[s]??s}
            </option>
          )}
        </select>
      </label>

      <button className="ccw-button ccw-primary">
        Tìm kiếm
      </button>

    </form>

    {inputError&&
      <p role="alert" className="ccw-error">{inputError}</p>
    }

    {error&&
      <p role="alert" className="ccw-error">{error}</p>
    }

    {!data&&!error&&<p>Đang tải dữ liệu...</p>}

    {data&&<>

      {!data.items.length&&
        <p>Không có dữ liệu phù hợp.</p>
      }

      <div className="cca-post-table-wrap">

        <table className="cca-post-table">
          <thead>
            <tr>
              <th>Nội dung</th>
              <th>Người tham gia</th>
              <th>Liên kết</th>
              <th>Trạng thái</th>
              <th>Tiến độ</th>
              <th>Ngày tạo</th>
            </tr>
          </thead>

          <tbody>
            {data.items.map(row=>
              <tr key={row.id}>
                <td>
                  <strong>{row.title}</strong>
                  <small>#{row.id}</small>
                </td>
                <td>{row.participant}</td>
                <td>{row.reference}</td>
                <td>{labels[row.status]??row.status}</td>
                <td>{translate(row.progress)}</td>
                <td>
                  {new Date(row.createdAt).toLocaleString('vi-VN')}
                </td>
              </tr>
            )}
          </tbody>

        </table>

      </div>

      <div className="ccw-decision-actions">

        <button
          className="ccw-button ccw-outline"
          disabled={!pages.length}
          onClick={()=>setPages(p=>p.slice(0,-1))}
        >Trang trước</button>

        <button
          className="ccw-button ccw-outline"
          disabled={!data.nextCursor}
          onClick={()=>{
            const next=data.nextCursor;
            if(next)setPages(p=>[...p,next]);
          }}
        >Trang sau</button>

      </div>

    </>}

  </section>;
}

export function AdminAidMonitor({scope}:{scope:string}){

  const [kind,setKind]=useState<Kind>('support-registrations');

  return <div className="ccw-stack">

    <header>
      <h2>Theo dõi hoạt động tương trợ</h2>
      <p className="ccw-muted">
        Theo dõi trạng thái đăng ký, thỏa thuận và kết quả hỗ trợ.
      </p>
    </header>

    <div className="ccw-panel ccw-decision-actions">

      {sections.map(([key,label])=>
        <button
          key={key}
          type="button"
          className={'ccw-button '+(
            kind===key?'ccw-primary':'ccw-outline'
          )}
          aria-pressed={kind===key}
          onClick={()=>setKind(key)}
        >{label}</button>
      )}

    </div>

    <MonitorTable
      key={kind}
      scope={scope}
      kind={kind}
    />

  </div>;
}