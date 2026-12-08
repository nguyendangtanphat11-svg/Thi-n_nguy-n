// ORG-FIX.01
// ORG-UI.06.7.3

import {useEffect,useState} from 'react';

import {publishProductionCampaign} from '../../features/organizations/production-organization.api';
import {request}
  from '../../features/community/workspace-api';

import type {CampaignProfile}
  from '../../features/organizations/organization-api.types';

import {campaignHistory,type CampaignHistory}
  from '../../features/organizations/campaign-draft.api';

import {closureActions,closeCampaign}
  from '../../features/organizations/management-actions.api';

import {ManagementAction} from './ManagementAction';

import './campaign-card-actions.css';

export default function CampaignCardActions({
  scope,
  campaign,
  onOpen,
  reload
}:{
  scope:string;
  campaign:CampaignProfile;
  onOpen:()=>void;
  reload:()=>void;
}){

  const [open,setOpen]=useState(false);

  const [history,setHistory]=
    useState<CampaignHistory|null>(null);

  const [failed,setFailed]=useState(false);

  const orgId=campaign.organizationId;

  useEffect(()=>{

    if(!open)return;

    const controller=new AbortController();

    void campaignHistory(
      scope,
      orgId,
      campaign.id,
      controller.signal
    ).then(data=>{

      if(!controller.signal.aborted){
        setHistory(data);
      }

    },()=>{

      if(!controller.signal.aborted){
        setFailed(true);
      }

    });

    return()=>controller.abort();

  },[open,scope,orgId,campaign.id,campaign.updatedAt]);

  const canDelete=

    !failed&&

    campaign.status==='PENDING'&&

    history!==null&&

    history.items.length===0&&

    !history.hasMore;

  async function publication(
    action:'PUBLISH_DEMO'|'WITHDRAW',
    signal:AbortSignal
  ){

    if(import.meta.env.PROD){

      if(action==='PUBLISH_DEMO'){

        await publishProductionCampaign(
          scope,
          orgId,
          campaign.id,
          campaign.updatedAt,
          signal
        );

      }else{

        await closeCampaign(
          scope,
          orgId,
          campaign,
          history,
          'CANCEL',
          signal
        );

      }

      return;
    }

    const result=await request(
      '/me/organizations/'+orgId+
      '/campaigns/'+campaign.id+
      '/publication',
      scope,
      'POST',
      {
        action,
        expectedUpdatedAt:campaign.updatedAt
      },
      signal
    ) as {
      campaignId?:unknown;
      published?:unknown;
      status?:unknown
    };

    if(
      result?.campaignId!==campaign.id||
      (
        action==='PUBLISH_DEMO'
          ?result.published!==true
          :result.status!=='CANCELLED'
      )
    ){
      throw new Error('Unconfirmed publication result');
    }

  }

  async function deleteDraft(signal:AbortSignal){

    const result=await request(

      '/me/organizations/'+orgId+

      '/campaigns/'+campaign.id+

      '/delete-draft',

      scope,

      'POST',

      {
        expectedUpdatedAt:campaign.updatedAt
      },

      signal

    ) as {

      organizationId?:unknown;

      campaignId?:unknown;

      deleted?:unknown;

    };

    if(
      !result||
      result.organizationId!==orgId||
      result.campaignId!==campaign.id||
      result.deleted!==true
    ){

      throw new Error('Delete result not confirmed');

    }

  }

  return <div className="cc-campaign-card-actions">

    <button

      type="button"

      className="cc-campaign-more"

      aria-label={'Quản lý '+campaign.title}

      aria-expanded={open}

      onClick={()=>{

        if(!open){
          setHistory(null);
          setFailed(false);
        }

        setOpen(v=>!v);

      }}>

      •••

    </button>

    {open&&

      <div className="cc-campaign-action-menu">

        <button

          type="button"

          className="cc-campaign-open"

          onClick={onOpen}>

          Quản lý chiến dịch

        </button>

        {!history&&!failed&&

          <small role="status">

            Đang kiểm tra quyền thao tác...

          </small>

        }

        {failed&&

          <small role="alert">

            Không thể kiểm tra hồ sơ chiến dịch.
            Hãy tải lại dữ liệu.

          </small>

        }

        {!failed&&history&&

          closureActions(campaign,history).map(action=>

            <ManagementAction

              key={action}

              label={action==='CANCEL'

                ?'Hủy chiến dịch'

                :'Kết thúc chiến dịch'}

              description="Giữ lại lịch sử chiến dịch. Backend sẽ kiểm tra điều kiện thực hiện."

              run={signal=>closeCampaign(

                scope,

                orgId,

                campaign,

                history,

                action,

                signal

              )}

              reload={reload}

            />

          )

        }

        {(
          import.meta.env.DEV
            ?['PENDING','APPROVED'].includes(campaign.status)
            :import.meta.env.PROD&&canDelete
         )&&

          <ManagementAction
            label={import.meta.env.PROD?'C\u00f4ng b\u1ed1 chi\u1ebfn d\u1ecbch':'Công bố chiến dịch mẫu'}
            description={import.meta.env.PROD?'C\u00f4ng b\u1ed1 chi\u1ebfn d\u1ecbch h\u1ee3p l\u1ec7.':'Hiển thị chiến dịch mẫu tại Khám phá trên localhost, không nhận tiền thật. Chỉ công bố dữ liệu mẫu không chứa thông tin cá nhân.'}
            run={signal=>publication('PUBLISH_DEMO',signal)}
            reload={reload}
          />

        }

        {['PENDING','APPROVED'].includes(campaign.status)&&

          <ManagementAction
            label="Gỡ chiến dịch"
            description="Hủy chiến dịch chưa hoạt động, giữ lại hồ sơ xác minh và lịch sử."
            run={signal=>publication('WITHDRAW',signal)}
            reload={reload}
          />

        }

        {canDelete&&

          <div className="cc-campaign-delete">

            <ManagementAction

              label="Xóa chiến dịch"

              description="Xóa vĩnh viễn bản nháp đủ điều kiện. Thao tác này không thể hoàn tác."

              run={deleteDraft}

              reload={reload}

            />

          </div>

        }

        {!failed&&history&&!canDelete&&

          <small>

            Chiến dịch không đủ điều kiện xóa bản nháp.

          </small>

        }

      </div>

    }

  </div>;

}