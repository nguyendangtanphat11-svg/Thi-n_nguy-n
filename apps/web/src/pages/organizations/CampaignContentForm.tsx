import CampaignScheduleField from './CampaignScheduleField';
// FIX-ORG-013.5A-V3
// ORG-SIMPLE.04.2.3

import {
  useEffect,
  useRef,
  useState,
  type FormEvent
} from 'react';

import type {
  CampaignProfile,
  CampaignCategory
} from '../../features/organizations/organization-api.types';

import {
  localDateInput,
  localDateIso,
  validCampaignDraftWindow
} from '../../features/organizations/campaign-draft.api';

import {request}
  from '../../features/community/workspace-api';

import {getApiErrorMessage}
  from '../../services/api-error';

import './organization-draft.css';

export default function CampaignContentForm({

  scope,

  campaign,

  categories,

  onSaved,

  onCancel

}:{

  scope:string;

  campaign:CampaignProfile;

  categories:CampaignCategory[];

  onSaved:()=>void;

  onCancel:()=>void;

}){

  const [title,setTitle]=
    useState(campaign.title);

  const [description,setDescription]=
    useState(campaign.description??'');

  const [goal,setGoal]=
    useState(campaign.goal??'');

  const [category,setCategory]=
    useState(campaign.categoryId);

  const initialStart=
    localDateInput(campaign.startsAt).slice(0,16);

  const initialEnd=
    localDateInput(campaign.endsAt).slice(0,16);

  const [start,setStart]=useState(initialStart);

  const [end,setEnd]=useState(initialEnd);

  const [busy,setBusy]=useState(false);

  const [error,setError]=useState('');

  const [uncertain,setUncertain]=useState(false);

  const active=useRef<AbortController|null>(null);

  useEffect(()=>()=>active.current?.abort(),[]);

  async function save(e:FormEvent<HTMLFormElement>){

    e.preventDefault();

    if(active.current||uncertain)return;

    setError('');

    if(
      !title.trim()||
      !description.trim()||
      !categories.some(c=>c.id===category)
    ){
      setError('Kiểm tra thông tin và danh mục.');
      return;
    }

    let startsAt:string;
    let endsAt:string;

    try{

      // Preserve the original timestamp
      // if the displayed minute is unchanged.

      startsAt=start===initialStart
        ?campaign.startsAt
        :localDateIso(start);

      endsAt=end===initialEnd
        ?campaign.endsAt
        :localDateIso(end);

    }catch{

      setError('Thời gian hoạt động không hợp lệ.');
      return;

    }

    if(!validCampaignDraftWindow(startsAt,endsAt)){
      setError('Chọn thời gian bắt đầu từ hiện tại trở đi và thời gian kết thúc sau thời gian bắt đầu.');
      return;
    }

    const controller=new AbortController();

    active.current=controller;

    setBusy(true);

    try{

      const result=await request(

        '/me/organizations/'+campaign.organizationId+
        '/campaigns/'+campaign.id,

        scope,

        'PATCH',

        {
          title:title.trim(),

          description:description.trim(),

          goal:goal.trim(),

          categoryId:category,

          startsAt,

          endsAt,

          expectedUpdatedAt:campaign.updatedAt

        },

        controller.signal

      ) as Record<string,unknown>;

      if(
        result?.id!==campaign.id||
        result.saved!==true
      ){
        throw new Error('Invalid response');
      }

      if(!controller.signal.aborted){
        onSaved();
      }

    }catch(reason){

      if(!controller.signal.aborted){

        setError(getApiErrorMessage(reason));

        setUncertain(true);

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

  return <section className="cco-panel cco-draft">

    <h2>Chỉnh sửa chiến dịch</h2>

    <form onSubmit={save}>

      <fieldset disabled={busy||uncertain}>

        <label>

          Tên chiến dịch *

          <input

            required

            maxLength={200}

            value={title}

            onChange={e=>setTitle(e.target.value)}

          />

        </label>

        <label>

          Danh mục *

          <select

            required

            value={category}

            onChange={e=>setCategory(e.target.value)}

          >

            {categories.map(c=>

              <option key={c.id} value={c.id}>

                {c.name}

              </option>

            )}

          </select>

        </label>

        <label>

          Câu chuyện chiến dịch *

          <textarea

            required

            rows={5}

            maxLength={4000}

            value={description}

            onChange={e=>setDescription(e.target.value)}

          />

        </label>

        <label>

          Nội dung mục tiêu

          <textarea

            rows={3}

            maxLength={4000}

            value={goal}

            onChange={e=>setGoal(e.target.value)}

          />

        </label>

        <div style={{display:"grid",gap:6,width:"100%"}}>

          Thời gian bắt đầu *

          <CampaignScheduleField label="Bắt đầu" defaultTime="08:00"

            type="datetime-local"

            step="60"

            required

            value={start}

            onChange={e=>setStart(e.target.value)}

          />

        </div>

        <div style={{display:"grid",gap:6,width:"100%"}}>

          Thời gian kết thúc *

          <CampaignScheduleField label="Kết thúc" defaultTime="17:00"

            type="datetime-local"

            step="60"

            required

            value={end}

            onChange={e=>setEnd(e.target.value)}

          />

        </div>

        <div style={{
          padding:14,
          background:'#edf4ef',
          borderRadius:8
        }}>

          <strong>Thông tin tài chính</strong>

          <p>

            Số tiền mục tiêu, số tiền đã nhận,
            giao dịch và sao kê không thể chỉnh sửa
            trong form này.

          </p>

        </div>

      </fieldset>

      {error&&<p role="alert">{error}</p>}

      {uncertain&&

        <p>

          Vui lòng quay lại và tải dữ liệu mới
          trước khi thử lưu lại.

        </p>

      }

      <div style={{
        display:'flex',
        justifyContent:'flex-end',
        gap:8,
        flexWrap:'wrap'
      }}>

        <button

          type="button"

          disabled={busy}

          className="ccw-button ccw-outline"

          onClick={onCancel}>

          {uncertain?'Quay lại':'Hủy'}

        </button>

        <button

          type="submit"

          className="ccw-button ccw-primary"

          disabled={busy||uncertain}>

          {busy?'Đang lưu...':'Lưu thay đổi'}

        </button>

      </div>

    </form>

  </section>;

}
