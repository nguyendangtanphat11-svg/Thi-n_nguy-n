import {useState} from 'react';
import {useAdminRead} from './useAdminRead';

type Metric={
  id:string;
  label:string;
  total:number;
  detailLabel?:string;
  detail?:number;
};

type Snapshot={
  source:'MYSQL';
  generatedAt:string;
  metrics:Metric[];
};

function record(
  value:unknown
):value is Record<string,unknown>{

  return !!value&&
    typeof value==='object'&&
    !Array.isArray(value);

}

function count(
  value:unknown
):value is number{

  return typeof value==='number'&&
    Number.isSafeInteger(value)&&
    value>=0;

}

function parse(value:unknown):Snapshot{

  if(
    !record(value)||
    value.source!=='MYSQL'||
    typeof value.generatedAt!=='string'||
    !Number.isFinite(Date.parse(value.generatedAt))||
    !Array.isArray(value.metrics)
  ){
    throw new Error('Dữ liệu thống kê không hợp lệ.');
  }

  for(const item of value.metrics){

    if(
      !record(item)||
      typeof item.id!=='string'||
      typeof item.label!=='string'||
      !count(item.total)||
      (
        item.detail!==undefined&&
        (
          !count(item.detail)||
          item.detail>item.total||
          typeof item.detailLabel!=='string'
        )
      )
    ){
      throw new Error('Chỉ số thống kê không hợp lệ.');
    }

  }

  return value as unknown as Snapshot;

}

function Statistics({
  scope
}:{scope:string}){

  const {data,error,retry}=useAdminRead(
    scope,
    '/moderation/nova/statistics',
    parse
  );

  return <div className="ccw-stack">

    <div className="cca-nova-stat-toolbar">

      <small>

        {data
          ?'Cập nhật: '+new Date(
            data.generatedAt
          ).toLocaleString('vi-VN')
          :'Nguồn: Database MySQL'}

      </small>

      <button
        type="button"
        className="ccw-button ccw-outline"
        onClick={retry}
      >Làm mới dữ liệu</button>

    </div>

    {error&&
      <p role="alert" className="ccw-error">
        {error}
      </p>
    }

    {!data&&!error&&
      <p role="status">
        Đang truy vấn database...
      </p>
    }

    {data&&

      <div className="cca-nova-stat-grid">

        {data.metrics.map(metric=>

          <article
            className="cca-nova-stat-card"
            key={metric.id}
          >

            <span>{metric.label}</span>

            <strong>
              {metric.total.toLocaleString('vi-VN')}
            </strong>

            {metric.detail!==undefined&&

              <>

                <div className="cca-nova-stat-detail">

                  <small>{metric.detailLabel}</small>

                  <b>
                    {metric.detail.toLocaleString('vi-VN')}
                  </b>

                </div>

                <progress
                  aria-label={metric.detailLabel}
                  value={metric.detail}
                  max={Math.max(1,metric.total)}
                />

              </>

            }

          </article>

        )}

      </div>

    }

    <small className="ccw-muted">
      Chỉ số tổng hợp theo bản ghi và trạng thái.
      Không phải số liệu tài chính hoặc số người
      đã nhận hỗ trợ thực tế.
    </small>

  </div>;

}

export default function AdminNovaStatistics(
  {scope}:{scope:string}
){

  const [opened,setOpened]=useState(false);

  return <section className="ccw-panel ccw-stack cca-nova-statistics">

    <header className="cca-nova-stat-heading">

      <div>

        <span className="ccw-kicker">
          SYSTEM INSIGHTS
        </span>

        <h2>Tra cứu dữ liệu hệ thống</h2>

        <p>
          Xem số liệu trực tiếp từ database,
          không cần gọi nhà cung cấp AI.
        </p>

      </div>

      <button
        type="button"
        className={
          'ccw-button '+
          (opened?'ccw-outline':'ccw-primary')
        }
        aria-expanded={opened}
        onClick={()=>setOpened(v=>!v)}
      >
        {opened?'Đóng thống kê':'Tra cứu dữ liệu'}
      </button>

    </header>

    {opened
      ?<Statistics key={scope} scope={scope}/>
      :<div className="cca-nova-stat-preview">

        <strong>Thống kê theo yêu cầu</strong>

        <p>
          Người dùng, cộng đồng, tổ chức,
          chiến dịch và hoạt động tương trợ.
        </p>

      </div>
    }

  </section>;

}