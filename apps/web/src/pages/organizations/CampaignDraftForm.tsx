import CampaignScheduleField from './CampaignScheduleField';
// FIX-ORG-013.5A-V3
import {
  formatAmount,
  makeContribution,
  validAmount,
  validVolunteers,
  type CampaignType
} from '../../features/organizations/campaign-contribution';

import {
  useEffect,
  useRef,
  useState,
  type FormEvent
} from 'react';

import {
  createCampaign,
  editCampaign,
  draftPayload,
  localDateInput,
  localDateIso
} from '../../features/organizations/campaign-draft.api';

import type {
  CampaignCategory,
  CampaignProfile,
  OrganizationProfile
} from '../../features/organizations/organization-api.types';

import {
  getApiErrorMessage
} from '../../services/api-error';

import './organization-draft.css';
import './campaign-create-v2.css';

type Props={
  scope:string;
  org:OrganizationProfile;
  categories:CampaignCategory[];
  initial?:CampaignProfile;
  onSaved:(campaign:CampaignProfile)=>void;
  onCancel:()=>void;
};

function formatDate(value:string){

  if(!value)return 'Chưa thiết lập';

  const date=new Date(value);

  if(!Number.isFinite(date.getTime())){
    return 'Chưa thiết lập';
  }

  return date.toLocaleString('vi-VN',{
    dateStyle:'medium',
    timeStyle:'short'
  });
}

export function CampaignDraftForm({
  scope,
  org,
  categories,
  initial,
  onSaved,
  onCancel
}:Props){

  const [title,setTitle]=useState(
    initial?.title??''
  );

  const [description,setDescription]=useState(
    initial?.description??''
  );

  const [goal,setGoal]=useState(
    initial?.goal??''
  );

  const [category,setCategory]=useState(
    initial?.categoryId??''
  );

  const [start,setStart]=useState(
    initial?localDateInput(initial.startsAt):''
  );

  const [end,setEnd]=useState(
    initial?localDateInput(initial.endsAt):''
  );

  const existing=initial?.contribution;

  const [campaignType,setCampaignType]=
    useState<CampaignType>(
      existing?.campaignType??'VOLUNTEER'
    );

  const [targetAmount,setTargetAmount]=
    useState(
      existing?.campaignType==='FUNDRAISING'
        ?existing.targetAmount
        :''
    );

  const [targetVolunteers,setTargetVolunteers]=
    useState(
      existing?.campaignType==='VOLUNTEER'
        ?String(existing.targetVolunteers)
        :''
    );

  const [requirements,setRequirements]=
    useState(
      existing?.campaignType==='VOLUNTEER'
        ?existing.requirements
        :''
    );

  const validContribution=Boolean(initial)||(

    campaignType==='FUNDRAISING'

      ?validAmount(targetAmount)

      :validVolunteers(targetVolunteers)&&
       requirements.trim().length<=4000

  );

  const [busy,setBusy]=useState(false);

  const [unknown,setUnknown]=useState(false);

  const [error,setError]=useState('');

  const active=useRef<AbortController|null>(null);

  const selectedCategory=categories.find(
    item=>item.id===category
  );

  const validTime=
    Number.isFinite(Date.parse(start))&&
    Number.isFinite(Date.parse(end))&&
    Date.parse(start)>=Date.now()&&
    Date.parse(end)>Date.parse(start);

  const canSave=
    !busy&&
    !unknown&&
    !!org.areaId&&
    !!selectedCategory&&
    !!title.trim()&&
    !!description.trim()&&
    validTime&&validContribution;

  useEffect(()=>()=>{

    active.current?.abort();

    active.current=null;

  },[]);

  async function save(
    event:FormEvent<HTMLFormElement>
  ){

    event.preventDefault();

    if(active.current||!canSave||!org.areaId){
      return;
    }

    setError('');

    let input;

    try{

      input=draftPayload({
        title,
        description,
        goal,
        categoryId:category,
        areaId:org.areaId,
        startsAt:localDateIso(start),
        endsAt:localDateIso(end)
      },org.areaId);

    }catch{

      setError(
        'Kiểm tra nội dung, danh mục và thời gian. '+
        'Ngày bắt đầu không được ở quá khứ, '+
        'ngày kết thúc phải sau ngày bắt đầu.'
      );

      return;
    }

    const controller=new AbortController();

    active.current=controller;

    setBusy(true);

    try{

      const saved=initial

        ?await editCampaign(
          scope,
          org,
          initial,
          input,
          controller.signal
        )

        :await createCampaign(
          scope,
          org,
          {
            ...input,
            contribution:makeContribution(
              campaignType,
              targetAmount,
              targetVolunteers,
              requirements
            )
          },
          controller.signal
        );

      if(!controller.signal.aborted){
        onSaved(saved);
      }

    }catch(reason){

      if(!controller.signal.aborted){

        setError(getApiErrorMessage(reason));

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

  return <section className="cc-campaign-create">

    <header className="cc-campaign-create-header">

      <div>

        <span className="cc-campaign-eyebrow">
          QUẢN LÝ CHIẾN DỊCH
        </span>

        <h1>
          {initial
            ?'Chỉnh sửa chiến dịch'
            :'Tạo chiến dịch mới'}
        </h1>

        <p>
          Xây dựng kế hoạch hoạt động
          thiện nguyện của tổ chức.
        </p>

      </div>

      <button
        type="button"
        className="cc-campaign-secondary"
        disabled={busy}
        onClick={onCancel}>
        ← Quay lại
      </button>

    </header>

    <form onSubmit={save}>

      <div className="cc-campaign-create-layout">

        <main className="cc-campaign-fields">

          <section className="cc-campaign-form-card">

            <h2>Hình thức đóng góp</h2>

            {initial&&!existing

              ?<p className="cc-campaign-warning">

                Chiến dịch cũ chưa có cấu hình đóng góp.

              </p>

              :<fieldset disabled={busy||unknown||!!initial}>

                <div className="cc-campaign-type-grid">

                  <button
                    type="button"
                    className="cc-campaign-type-card"
                    aria-pressed={campaignType==='FUNDRAISING'}
                    onClick={()=>setCampaignType('FUNDRAISING')}>

                    <span className="cc-campaign-type-icon">
                      ₫
                    </span>

                    <strong>Quyên góp</strong>

                    <small>Đóng góp bằng chuyển khoản</small>

                  </button>

                  <button
                    type="button"
                    className="cc-campaign-type-card"
                    aria-pressed={campaignType==='VOLUNTEER'}
                    onClick={()=>setCampaignType('VOLUNTEER')}>

                    <span className="cc-campaign-type-icon">
                      ♡
                    </span>

                    <strong>Tình nguyện</strong>

                    <small>Đóng góp bằng công sức</small>

                  </button>

                </div>

                {campaignType==='FUNDRAISING'

                  ?<>

                    <label>

                      Mục tiêu quyên góp (VNĐ) *

                      <input
                        required
                        inputMode="numeric"
                        maxLength={18}
                        placeholder="Ví dụ: 50000000"
                        value={targetAmount}
                        onChange={e=>setTargetAmount(
                          e.target.value.replace(/[^0-9]/g,'')
                        )}
                      />

                    </label>

                    <div className="cc-campaign-target-value">

                      {formatAmount(targetAmount)}

                    </div>

                    <small>
                      Chế độ thử nghiệm.
                      Chưa tiếp nhận chuyển khoản thật.
                    </small>

                  </>

                  :<>

                    <label>

                      Số tình nguyện viên cần tuyển *

                      <input
                        required
                        type="number"
                        min={1}
                        max={100000}
                        step={1}
                        placeholder="Ví dụ: 50"
                        value={targetVolunteers}
                        onChange={e=>setTargetVolunteers(
                          e.target.value
                        )}
                      />

                    </label>

                    <label>

                      Yêu cầu tình nguyện viên

                      <textarea
                        rows={4}
                        maxLength={4000}
                        placeholder="Kỹ năng và yêu cầu tham gia..."
                        value={requirements}
                        onChange={e=>setRequirements(
                          e.target.value
                        )}
                      />

                      <small>
                        {requirements.length}/4000
                      </small>

                    </label>

                  </>

                }

              </fieldset>

            }

            {initial&&existing&&

              <p>
                Cấu hình đóng góp hiện được giữ nguyên
                khi chỉnh sửa thông tin chung.
              </p>

            }

          </section>

          <section className="cc-campaign-form-card">

            <h2>Thông tin chiến dịch</h2>

            <fieldset disabled={busy||unknown}>

              <label>
                Tên chiến dịch *

                <input
                  required
                  maxLength={200}
                  placeholder="Nhập tên chiến dịch"
                  value={title}
                  onChange={e=>setTitle(e.target.value)}
                />

                <small>{title.length}/200</small>

              </label>

              <label>

                Danh mục *

                <select
                  required
                  value={category}
                  onChange={e=>setCategory(e.target.value)}
                >

                  <option value="">
                    Chọn danh mục
                  </option>

                  {categories.map(item=>

                    <option
                      key={item.id}
                      value={item.id}>

                      {item.name}

                    </option>

                  )}

                </select>

              </label>

              {!categories.length&&

                <p className="cc-campaign-warning">
                  Chưa tải được danh mục chiến dịch.
                  Vui lòng kiểm tra lại danh mục
                  đang hoạt động.
                </p>

              }

              <label>

                Giới thiệu chiến dịch *

                <textarea
                  required
                  rows={6}
                  maxLength={4000}
                  value={description}
                  placeholder="Giới thiệu lý do và nội dung hoạt động..."
                  onChange={e=>setDescription(e.target.value)}
                />

                <small>{description.length}/4000</small>

              </label>

              <label>

                Mục tiêu chiến dịch

                <textarea
                  rows={4}
                  maxLength={4000}
                  value={goal}
                  placeholder="Kết quả và giá trị mong muốn đạt được..."
                  onChange={e=>setGoal(e.target.value)}
                />

                <small>{goal.length}/4000</small>

              </label>

            </fieldset>

          </section>

          <section className="cc-campaign-form-card">

            <h2>Thời gian hoạt động</h2>

            <fieldset disabled={busy||unknown}>

              <div className="cc-campaign-date-grid">

                <div style={{display:"grid",gap:6,width:"100%"}}>

                  Bắt đầu *

                  <CampaignScheduleField label="Bắt đầu" defaultTime="08:00"
                    required
                    type="datetime-local"
                    step="60"
                    value={start.slice(0,16)}
                    onChange={e=>setStart(e.target.value)}
                  />

                </div>

                <div style={{display:"grid",gap:6,width:"100%"}}>

                  Kết thúc *

                  <CampaignScheduleField label="Kết thúc" defaultTime="17:00"
                    required
                    type="datetime-local"
                    step="60"
                    value={end.slice(0,16)}
                    onChange={e=>setEnd(e.target.value)}
                  />

                </div>

              </div>

              {start&&end&&!validTime&&

                <p
                  role="status"
                  className="cc-campaign-warning">

                  Kiểm tra lại thời gian bắt đầu
                  và kết thúc.

                </p>

              }

            </fieldset>

            <small>
              Thời gian hiển thị theo giờ địa phương.
            </small>

          </section>

          <section className="cc-campaign-form-card">

            <h2>Đơn vị tổ chức</h2>

            <div className="cc-campaign-organization">

              <span className="cc-campaign-avatar">

                {org.name.slice(0,1).toUpperCase()}

              </span>

              <div>

                <strong>{org.name}</strong>

                <small>
                  Địa bàn: {org.areaId
                    ?'#'+org.areaId
                    :'Chưa thiết lập'}
                </small>

              </div>

            </div>

            <p>
              Địa bàn được lấy từ hồ sơ tổ chức.
              Chỉ chọn danh mục và hoạt động
              được hệ thống hỗ trợ.
            </p>

          </section>

        </main>

        <aside className="cc-campaign-preview">

          <h2>Xem trước chiến dịch</h2>

          <article className="cc-campaign-preview-card">

            <div className="cc-campaign-preview-cover">

              <span>COMMUNITY CONNECT</span>

              <strong>Ảnh bìa chiến dịch</strong>

              <small>
                Bổ sung ảnh sau khi tạo hồ sơ
              </small>

            </div>

            <div className="cc-campaign-preview-body">

              <span className="cc-campaign-category">

                {selectedCategory?.name
                  ??'Danh mục chiến dịch'}

              </span>

              <h3>
                {title.trim()||'Tên chiến dịch'}
              </h3>

              <div className="cc-campaign-organization">

                <span className="cc-campaign-avatar">

                  {org.name.slice(0,1).toUpperCase()}

                </span>

                <div>

                  <strong>{org.name}</strong>

                  <small>Đơn vị tổ chức</small>

                </div>

              </div>

              <div className="cc-campaign-preview-section">

                <h4>Giới thiệu</h4>

                <p>
                  {description.trim()
                    ||'Mô tả chiến dịch...'}
                </p>

              </div>

              <div className="cc-campaign-preview-section">

                <h4>Mục tiêu</h4>

                <p>
                  {goal.trim()||'Chưa nhập mục tiêu.'}
                </p>

              </div>

              {(!initial||existing)&&

                <section className="cc-campaign-preview-target">

                  <small>

                    {campaignType==='FUNDRAISING'
                      ?'Mục tiêu quyên góp'
                      :'Mục tiêu tình nguyện'}

                  </small>

                  <strong>

                    {campaignType==='FUNDRAISING'

                      ?formatAmount(targetAmount)

                      :validVolunteers(targetVolunteers)

                        ?Number(targetVolunteers)
                          .toLocaleString('vi-VN')+' người'

                        :'Chưa thiết lập'}

                  </strong>

                  <div className="cc-campaign-preview-track"/>

                  <small>
                    Chưa bắt đầu · Bản xem trước
                  </small>

                </section>

              }

              <dl className="cc-campaign-preview-dates">

                <div>
                  <dt>Bắt đầu</dt>
                  <dd>{formatDate(start)}</dd>
                </div>

                <div>
                  <dt>Kết thúc</dt>
                  <dd>{formatDate(end)}</dd>
                </div>

              </dl>

              <span className="cc-campaign-draft-badge">
                Chưa công khai
              </span>

            </div>

          </article>

          <p className="cc-campaign-preview-note">

            Đây là bản xem trước,
            chưa phải chiến dịch công khai.

          </p>

        </aside>

      </div>

      {error&&

        <p role="alert" className="cc-campaign-error">
          {error}
        </p>

      }

      {unknown&&

        <p role="status" className="cc-campaign-warning">

          Chưa xác nhận được kết quả lưu.
          Quay lại danh sách và kiểm tra
          trước khi thử tạo lại.

        </p>

      }

      <footer className="cc-campaign-create-footer">

        <div>

          <strong>Lưu hồ sơ chiến dịch</strong>

          <small>
            Chiến dịch mới ở trạng thái chờ duyệt,
            chưa bắt đầu hoạt động.
          </small>

        </div>

        <div className="cc-campaign-actions">

          <button
            type="button"
            className="cc-campaign-secondary"
            disabled={busy}
            onClick={onCancel}>

            {unknown?'Về danh sách':'Hủy'}

          </button>

          <button
            type="submit"
            className="cc-campaign-primary"
            disabled={!canSave}>

            {busy
              ?'Đang lưu...'
              :initial
                ?'Lưu thay đổi'
                :'Tạo chiến dịch'}

          </button>

        </div>

      </footer>

    </form>

  </section>;
}