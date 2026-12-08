import {
    AnalyticsPanel
} from '../../features/admin/AdminIntegrationPanels';

import {AdminCenterLayout} from '../../layouts/AdminCenterLayout';

import {
  adminNavigation,
  type AdminLink
} from '../../routes/admin-navigation';

import {Icon} from '../../components/ui';
import {useAdminRead} from '../../features/admin/useAdminRead';
import {createInvalidResponseError} from '../../services/api-error';

import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';

const metrics=[
  'users',
  'activeUsers',
  'posts',
  'groups',
  'organizations',
  'campaigns',
  'supportRequests',
  'resources',
  'volunteers',
  'supportRegistrations',
  'resourceRegistrations',
  'agreements',
  'agreed',
  'pendingOrganizations',
  'pendingReports'
] as const;

type Metric=typeof metrics[number];

type Activity={
  day:string;
  posts:number;
  support:number;
  resources:number;
};

type Overview={
  generatedAt:string;
  totals:Record<Metric,number|null>;
  activity:Activity[];
};

const fmt=new Intl.NumberFormat('vi-VN');

function record(
  value:unknown
):value is Record<string,unknown>{

  return !!value&&
    typeof value==='object'&&
    !Array.isArray(value);
}

function validCount(value:unknown):value is number{

  return typeof value==='number'&&
    Number.isSafeInteger(value)&&
    value>=0;
}

function parse(value:unknown):Overview{

  if(
    !record(value)||
    typeof value.generatedAt!=='string'||
    !Number.isFinite(Date.parse(value.generatedAt))||
    !record(value.totals)||
    !Array.isArray(value.activity)||
    value.activity.length!==7
  ){
    throw createInvalidResponseError();
  }

  const rawTotals=value.totals;
  const totals={} as Overview['totals'];

  for(const key of metrics){

    const n=rawTotals[key];

    if(n===null){

      if(
        key!=='users'&&
        key!=='activeUsers'&&
        key!=='pendingOrganizations'
      ){
        throw createInvalidResponseError();
      }

      totals[key]=null;

    }else{

      if(!validCount(n)){
        throw createInvalidResponseError();
      }

      totals[key]=n;
    }
  }

  const activity=value.activity.map(
    (row:unknown):Activity=>{

      if(
        !record(row)||
        typeof row.day!=='string'||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.day)||
        !validCount(row.posts)||
        !validCount(row.support)||
        !validCount(row.resources)
      ){
        throw createInvalidResponseError();
      }

      return {
        day:row.day,
        posts:row.posts,
        support:row.support,
        resources:row.resources
      };
    }
  );

  return {
    generatedAt:value.generatedAt,
    totals,
    activity
  };
}

type CardConfig={
  key:Metric;
  label:string;
  route:string;
};

const cards:CardConfig[]=[

  {
    key:'users',
    label:'Người dùng',
    route:'adminUserDirectory'
  },

  {
    key:'posts',
    label:'Bài viết cộng đồng',
    route:'moderation'
  },

  {
    key:'groups',
    label:'Nhóm cộng đồng',
    route:'adminGroupsManagement'
  },

  {
    key:'organizations',
    label:'Tổ chức',
    route:'adminOrganizationDirectory'
  },

  {
    key:'campaigns',
    label:'Chiến dịch',
    route:'adminCampaignDirectory'
  },

  {
    key:'supportRequests',
    label:'Yêu cầu hỗ trợ',
    route:'adminAidSupport'
  },

  {
    key:'resources',
    label:'Vật phẩm cho tặng',
    route:'adminAidResources'
  },

  {
    key:'volunteers',
    label:'Hồ sơ tình nguyện viên',
    route:'adminAidActivity'
  }

];

function MetricCards({
  data,links
}:{
  data:Overview;
  links:AdminLink[];
}){

  return <div className="cca-v3-metrics">

    {cards.map(card=>{

      const value=data.totals[card.key];

      if(value===null)return null;

      const link=links.find(
        item=>item.id===card.route
      );

      const content=<>

        <div className="cca-v3-metric-head">

          <span>{card.label}</span>

          {link&&
            <Icon name={link.icon} size="sm"/>
          }

        </div>

        <strong>{fmt.format(value)}</strong>

        {card.key==='users'&&
          data.totals.activeUsers!==null
          ?<small>
            {fmt.format(data.totals.activeUsers)}
            {' đang hoạt động'}
          </small>
          :<small>
            {link?'Xem danh sách':'Tổng bản ghi'}
          </small>
        }

      </>;

      return link

        ?<a
          key={card.key}
          href={link.href}
          className="cca-v3-metric"
        >{content}</a>

        :<div
          key={card.key}
          className="cca-v3-metric"
        >{content}</div>;
    })}

  </div>;
}

function ActivityChart({
  rows
}:{
  rows:Activity[];
}){

  const max=Math.max(
    1,
    ...rows.flatMap(row=>[
      row.posts,
      row.support,
      row.resources
    ])
  );

  return <section className="cca-v3-dashboard-panel">

    <h2>Hoạt động 7 ngày gần nhất</h2>

    <p className="ccw-muted">
      Số bản ghi được tạo mỗi ngày (UTC).
    </p>

    <div className="cca-v3-chart-legend">

      <span>
        <i data-series="posts"/>
        Bài viết
      </span>

      <span>
        <i data-series="support"/>
        Yêu cầu hỗ trợ
      </span>

      <span>
        <i data-series="resources"/>
        Vật phẩm
      </span>

    </div>

    <div
      className="cca-v3-chart"
      role="img"
      aria-label="Biểu đồ số bản ghi được tạo trong 7 ngày. Chi tiết ở bảng bên dưới."
    >

      {rows.map(row=>

        <div
          className="cca-v3-chart-day"
          key={row.day}
        >

          <div className="cca-v3-chart-bars">

            {(['posts','support','resources'] as const)
              .map(key=>

                <div
                  key={key}
                  data-series={key}
                  style={{
                    height:
                      row[key]===0
                        ?'0%'
                        :(row[key]/max*100)+'%'
                  }}
                  title={key+': '+row[key]}
                />

              )}

          </div>

          <small>
            {row.day.slice(8)}/
            {row.day.slice(5,7)}
          </small>

        </div>

      )}

    </div>

    {rows.every(row=>
      row.posts===0&&
      row.support===0&&
      row.resources===0
    )&&

      <p className="ccw-muted">
        Chưa có bản ghi mới trong khoảng thời gian này.
      </p>

    }

    <details className="cca-v3-chart-details">

      <summary>Xem số liệu chi tiết</summary>

      <div className="cca-post-table-wrap">

        <table className="cca-post-table">

          <thead>
            <tr>
              <th>Ngày UTC</th>
              <th>Bài viết</th>
              <th>Hỗ trợ</th>
              <th>Vật phẩm</th>
            </tr>
          </thead>

          <tbody>
            {rows.map(row=>

              <tr key={row.day}>
                <td>{row.day}</td>
                <td>{fmt.format(row.posts)}</td>
                <td>{fmt.format(row.support)}</td>
                <td>{fmt.format(row.resources)}</td>
              </tr>

            )}
          </tbody>

        </table>

      </div>

    </details>

  </section>;
}

function SystemOverview({
  scope,links
}:{
  scope:string;
  links:AdminLink[];
}){

  const {data,error,retry}=useAdminRead(
    scope,
    '/admin/dashboard/overview',
    parse
  );

  return <div className="ccw-stack">

    <div className="cca-v3-dashboard-toolbar">

      <div>
        <h2>Thống kê hệ thống</h2>
        <p className="ccw-muted">
          Dữ liệu được đọc trực tiếp từ hệ thống.
        </p>
      </div>

      <button
        type="button"
        className="ccw-button ccw-outline"
        onClick={()=>retry()}
      >Làm mới</button>

    </div>

    {error&&

      <section className="ccw-panel" role="alert">

        <p className="ccw-error">{error}</p>

        <button
          className="ccw-button ccw-outline"
          onClick={()=>retry()}
        >Thử lại</button>

      </section>

    }

    {!data&&!error&&

      <section className="ccw-panel" role="status">
        Đang tải thống kê hệ thống...
      </section>

    }

    {data&&<>

      <MetricCards data={data} links={links}/>

      <div className="cca-v3-dashboard-grid">

        <ActivityChart rows={data.activity}/>

        <section className="cca-v3-dashboard-panel">

          <h2>Công việc cần xử lý</h2>

          {([
            {
              key:'pendingOrganizations',
              label:'Hồ sơ tổ chức chờ xác minh',
              route:'adminOrganizationReview'
            },
            {
              key:'pendingReports',
              label:'Báo cáo cộng đồng chờ xử lý',
              route:'adminReports'
            }
          ] as const).map(item=>{

            const value=data.totals[item.key];

            if(value===null)return null;

            const link=links.find(
              row=>row.id===item.route
            );

            return <div
              className="cca-v3-queue-row"
              key={item.key}
            >

              <div>
                <strong>{item.label}</strong>
                {link&&
                  <a href={link.href}>Xem danh sách</a>
                }
              </div>

              <span>{fmt.format(value)}</span>

            </div>;
          })}

          <p className="ccw-muted">
            Không đưa đăng ký tương trợ thông thường
            vào hàng đợi phê duyệt của ADMIN.
          </p>

        </section>

      </div>

      <section className="cca-v3-dashboard-panel">

        <h2>Tiến độ tương trợ</h2>

        <div className="cca-v3-aid-summary">

          {([
            ['supportRegistrations','Đăng ký hỗ trợ'],
            ['resourceRegistrations','Đăng ký nhận vật phẩm'],
            ['agreements','Tổng thỏa thuận'],
            ['agreed','Đã xác nhận thỏa thuận']
          ] as const).map(([key,label])=>

            <div key={key}>

              <span>{label}</span>

              <strong>
                {fmt.format(data.totals[key]??0)}
              </strong>

            </div>

          )}

        </div>

        <p className="ccw-muted">
          Đã thỏa thuận không đồng nghĩa với
          đã hoàn thành hỗ trợ thực tế.
        </p>

        {links.filter(
          link=>link.id==='adminAidActivity'
        ).map(link=>

          <a
            key={link.id}
            className="ccw-button ccw-outline"
            href={link.href}
          >Xem hoạt động tương trợ</a>

        )}

      </section>

      <p className="ccw-muted cca-v3-updated">

        Số liệu bao gồm các bản ghi còn trong hệ thống,
        không đồng nghĩa với số nội dung đang công khai.

        {' Cập nhật: '}

        {new Date(
          data.generatedAt
        ).toLocaleString('vi-VN')}

      </p>

    </>}

  </div>;
}

export default function AdminOverview({
  match,auth
}:{
  match:RouteMatch;
  auth:AuthState;
}){

  const links=adminNavigation(auth).filter(link=>
    link.id!=='admin'&&
    link.id!=='analytics'&&
    link.id!=='adminAdvancedPreview'
  );

  return <AdminCenterLayout match={match} auth={auth}>

    <div className="ccw-stack cca-v3-dashboard">

      <header className="cca-overview-head">

        <span className="ccw-kicker">
          ADMIN CENTER / V3.0
        </span>

        <h1>Tổng quan hệ thống</h1>

        <p>
          Quản lý nền tảng cộng đồng và hoạt động thiện nguyện.
        </p>

      </header>

      {auth.status==='authenticated'&&
        auth.roles.includes('ADMIN')&&
        auth.permissions.includes('community.moderate')

        ?<SystemOverview
          key={auth.sessionId}
          scope={auth.sessionId}
          links={links}
        />

        :<section className="ccw-panel">

          <h2>Thống kê hệ thống</h2>

          <p className="ccw-muted">
            Tài khoản chưa có quyền xem thống kê cộng đồng.
          </p>

        </section>

      }

      <section className="ccw-panel">

        <h2>Truy cập nhanh</h2>

        <div className="cca-quick-links">

          {links.map(link=>

            <a key={link.id} href={link.href}>

              <span className="cca-quick-icon">

                <Icon name={link.icon} size="lg"/>

              </span>

              <span>

                <strong>{link.label}</strong>

                <small>{link.description}</small>

              </span>

              <Icon name="chevron_right"/>

            </a>

          )}

        </div>

      </section>


    {/* PROD-02.12A.2 */}
    {import.meta.env.PROD &&
      import.meta.env.VITE_PROD_ADMIN_ANALYTICS_ENABLED === 'true' &&
      auth.status === 'authenticated' &&
      auth.roles.includes('ADMIN') && (

        <AnalyticsPanel
          key={JSON.stringify([
            auth.userId,
            auth.sessionId,
            [...auth.permissions].sort()
          ])}
          scope={auth.sessionId}
          permissions={auth.permissions}
        />

      )}

  </div></AdminCenterLayout>;
}
