// ORG-UI.02 - Compact campaign verification

import {useEffect,useRef,useState} from 'react';

import {submitCampaign}
  from '../../features/organizations/campaign-draft.api';

import type {
  CampaignProfile,
  OrganizationProfile
} from '../../features/organizations/organization-api.types';

import {getApiErrorMessage}
  from '../../services/api-error';

import '../../features/organizations/organization-navigation.css';

export function CampaignVerificationSubmit({
  scope,
  org,
  campaign,
  reload
}:{
  scope:string;
  org:OrganizationProfile;
  campaign:CampaignProfile;
  reload:()=>void;
}){

  const [open,setOpen]=useState(false);

  const [busy,setBusy]=useState(false);

  const [error,setError]=useState('');

  const [unknown,setUnknown]=useState(false);

  const active=useRef<AbortController|null>(null);

  useEffect(()=>()=>{

    active.current?.abort();

    active.current=null;

  },[]);

  async function submit(){

    if(
      !open||
      unknown||
      busy||
      active.current
    )return;

    const controller=new AbortController();

    active.current=controller;

    setBusy(true);

    setError('');

    try{

      await submitCampaign(
        scope,
        org,
        campaign,
        controller.signal
      );

      if(!controller.signal.aborted){
        reload();
      }

    }catch(e){

      if(!controller.signal.aborted){

        setError(getApiErrorMessage(e));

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

  return <section className="cco-panel ccorg-review">

    <div className="ccorg-review-heading">

      <div>

        <h3>Xét duyệt chiến dịch</h3>

        <p>
          Gửi hồ sơ đến quản trị viên để kiểm tra.
        </p>

      </div>

      {!open&&

        <button
          className="ccw-button ccw-primary"
          type="button"
          onClick={()=>setOpen(true)}>

          Gửi xét duyệt

        </button>

      }

    </div>

    {open&&

      <div className="ccorg-review-confirm">

        <strong>Xác nhận gửi chiến dịch?</strong>

        <p>
          Hồ sơ sẽ được khóa chỉnh sửa sau khi gửi.
          Gửi hồ sơ không đồng nghĩa với đã được
          phê duyệt hoặc bắt đầu hoạt động.
        </p>

        {error&&

          <p
            className="ccorg-review-error"
            role="alert">

            {error}

          </p>

        }

        {unknown?

          <button
            className="ccw-button ccw-outline"
            type="button"
            onClick={reload}>

            Kiểm tra lại trạng thái

          </button>

          :<div className="ccorg-review-actions">

            <button
              className="ccw-button ccw-outline"
              type="button"
              disabled={busy}
              onClick={()=>setOpen(false)}>

              Hủy

            </button>

            <button
              className="ccw-button ccw-primary"
              type="button"
              disabled={busy}
              onClick={()=>void submit()}>

              {busy?'Đang gửi...':'Xác nhận gửi'}

            </button>

          </div>

        }

      </div>

    }

  </section>;

}