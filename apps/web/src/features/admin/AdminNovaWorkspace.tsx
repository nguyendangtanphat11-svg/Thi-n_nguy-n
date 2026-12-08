import AdminNovaProviders from './AdminNovaProviders';

import AdminNovaStatistics from './AdminNovaStatistics';

import AdminNovaChat from './AdminNovaChat';

import {useAdminRead} from './useAdminRead';

type Provider={
  id:string;
  name:string;
  model:string|null;
  configured:boolean;
};

type NovaStatus={
  enabled:boolean;
  selectedProvider:string|null;
  order:string[];
  providers:Provider[];
  settings:{label:string;enabled:boolean}[];
};

function record(v:unknown):v is Record<string,unknown>{
  return !!v&&typeof v==='object'&&!Array.isArray(v);
}

function parse(v:unknown):NovaStatus{

  if(
    !record(v)||
    typeof v.enabled!=='boolean'||
    !(v.selectedProvider===null||
      typeof v.selectedProvider==='string')||
    !Array.isArray(v.order)||
    !v.order.every(x=>typeof x==='string')||
    !Array.isArray(v.providers)||
    !Array.isArray(v.settings)||
    !v.providers.every(p=>
      record(p)&&
      typeof p.id==='string'&&
      typeof p.name==='string'&&
      typeof p.configured==='boolean'&&
      (p.model===null||typeof p.model==='string')
    )||
    !v.settings.every(s=>
      record(s)&&
      typeof s.label==='string'&&
      typeof s.enabled==='boolean'
    )
  ){
    throw new Error('Phản hồi Nova không hợp lệ.');
  }

  return v as unknown as NovaStatus;
}

export default function AdminNovaWorkspace(
  {scope}:{scope:string}
){

  const {data,error,retry}=useAdminRead(
    scope,
    '/moderation/nova/status',
    parse
  );

  return <div className="ccw-stack cca-nova-v1">

    <header className="cca-nova-heading">

      <div>

        <span className="ccw-kicker">
          COMMUNITY CONNECT AI
        </span>

        <h1>Nova ADMIN</h1>

        <p>
          Trung tâm quản lý trợ lý AI của hệ thống.
        </p>

      </div>

      <button
        type="button"
        className="ccw-button ccw-outline"
        onClick={retry}
      >Làm mới cấu hình</button>

    </header>

    <AdminNovaProviders key={scope} scope={scope}/>


    <AdminNovaStatistics key={scope} scope={scope}/>


    <AdminNovaChat key={scope} scope={scope}/>


    {error&&
      <p role="alert" className="ccw-error">
        {error}
      </p>
    }

    {!data&&!error&&
      <section className="ccw-panel" role="status">
        Đang đọc cấu hình Nova...
      </section>
    }

    {data&&<>

      <div className="cca-nova-metrics">

        <article>
          <span>Nova AI</span>
          <strong>
            {data.enabled?'Đã bật':'Đã tắt'}
          </strong>
        </article>

        <article>
          <span>Provider đã cấu hình</span>
          <strong>
            {data.providers.filter(p=>p.configured).length}
            /{data.providers.length}
          </strong>
        </article>

        <article>
          <span>Provider được chọn</span>
          <strong>
            {data.selectedProvider??'Chưa thiết lập'}
          </strong>
        </article>

      </div>

      <section className="ccw-panel ccw-stack">

        <h2>Nhà cung cấp AI</h2>

        <p className="ccw-muted">
          Trạng thái cấu hình, chưa kiểm tra kết nối.
        </p>

        <div className="cca-nova-providers">

          {data.providers.map(p=>

            <article key={p.id}>

              <div className="cca-nova-provider-head">

                <strong>{p.name}</strong>

                <span
                  className="cca-nova-status"
                  data-ready={p.configured}
                >
                  {p.configured
                    ?'Đã cấu hình'
                    :'Chưa cấu hình'}
                </span>

              </div>

              <small>
                {p.id==='OLLAMA'?'Local AI':'Cloud AI'}
              </small>

              <div className="cca-nova-model">

                <small>Model</small>

                <strong>
                  {p.model??'Chưa thiết lập'}
                </strong>

              </div>

              <small>Chưa kiểm tra kết nối trực tiếp</small>

            </article>

          )}

        </div>

      </section>

      <div className="cca-nova-settings-grid">

        <section className="ccw-panel ccw-stack">

          <h2>Cấu hình vận hành</h2>

          {data.settings.map(s=>

            <div className="cca-nova-setting" key={s.label}>

              <span>{s.label}</span>

              <span
                className="cca-nova-status"
                data-ready={s.enabled}
              >
                {s.enabled?'Đã bật':'Đã tắt'}
              </span>

            </div>

          )}

        </section>

        <section className="ccw-panel ccw-stack">

          <h2>Thứ tự nhà cung cấp</h2>

          {data.order.length?

            data.order.map((p,i)=>

              <div className="cca-nova-setting" key={p}>
                <strong>{i+1}. {p}</strong>
              </div>

            )

          :<p>Chưa thiết lập thứ tự.</p>}

          <div className="cca-nova-model">

            <strong>Quản trị chỉ đọc</strong>

            <p>
              Không hiển thị API Key.
              Không tự động gọi AI.
              Không tự động sửa hoặc xóa dữ liệu.
            </p>

          </div>

        </section>

      </div>

    </>}

  </div>;
}