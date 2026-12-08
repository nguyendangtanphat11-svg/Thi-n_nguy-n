// ORG-SIMPLE.03.1

import {useEffect,useState} from 'react';

import {organizationApi}
  from '../../features/organizations/organization-api';

import {canDraft}
  from '../../features/organizations/campaign-draft.api';

import {getOrganizationVerificationHistory}
  from '../../features/organizations/organization-verification-read.api';

import type {
  OrganizationProfile,
  CampaignCategory
} from '../../features/organizations/organization-api.types';

import {CampaignDraftForm}
  from './CampaignDraftForm';

import {getApiErrorMessage}
  from '../../services/api-error';

type Ready={
  org:OrganizationProfile;
  categories:CampaignCategory[];
};

export default function OrganizationQuickCreate({
  id,
  scope,
  initialOpen=false
}:{
  id:string;
  scope:string;
  initialOpen?:boolean;
}){

  const [owner,setOwner]=
    useState<OrganizationProfile|null>(null);

  const [open,setOpen]=useState(initialOpen);

  const [ready,setReady]=useState<Ready|null>(null);

  const [loading,setLoading]=useState(false);

  const [error,setError]=useState('');

  const [notice,setNotice]=useState('');

  // The existing private owner endpoint
  // remains responsible for authorization.

  useEffect(()=>{

    const controller=new AbortController();

    void organizationApi.detail(
      scope,id,controller.signal
    ).then(data=>{

      if(!controller.signal.aborted&&data.id===id){
        setOwner(data);
      }

    }).catch(()=>{

      if(!controller.signal.aborted){
        setOwner(null);
      }

    });

    return()=>controller.abort();

  },[id,scope]);

  useEffect(()=>{

    if(!open)return;

    const controller=new AbortController();

    setLoading(true);
    setReady(null);
    setError('');

    void Promise.all([

      organizationApi.detail(
        scope,id,controller.signal
      ),

      organizationApi.campaignCategories(
        scope,controller.signal
      ),

      getOrganizationVerificationHistory(
        scope,id,controller.signal
      )

    ]).then(([org,categories,history])=>{

      if(controller.signal.aborted)return;

      if(org.id!==id||!canDraft(org,history)){
        setError(
          'Tổ chức chưa đủ điều kiện tạo chiến dịch.'
        );
        return;
      }

      if(!categories.length){
        setError(
          'Chưa có danh mục chiến dịch khả dụng.'
        );
        return;
      }

      setReady({org,categories});

    }).catch(reason=>{

      if(!controller.signal.aborted){
        setError(getApiErrorMessage(reason));
      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return()=>controller.abort();

  },[open,id,scope]);

  if(!owner||owner.id!==id)return null;

  return <section
    style={{
      padding:'0 16px 12px',
      display:'grid',
      gap:10
    }}>

    {!open&&

      <button
        type="button"
        className="ccw-button ccw-primary"
        onClick={()=>{

          setNotice('');
          setOpen(true);

        }}>

        + Tạo chiến dịch

      </button>

    }

    {notice&&

      <p role="status"
        style={{color:'#176b53'}}>

        {notice}

      </p>

    }

    {open&&<>

      {loading&&

        <p role="status">
          Đang tải form chiến dịch...
        </p>

      }

      {error&&

        <p role="alert"
          style={{color:'#b42318'}}>

          {error}

        </p>

      }

      {ready&&!loading&&!error&&

        <CampaignDraftForm

          scope={scope}

          org={ready.org}

          categories={ready.categories}

          onSaved={campaign=>{

            setNotice(
              'Đã tạo chiến dịch: '+campaign.title+
              '. Mở Quản lý tổ chức để tiếp tục.'
            );

            setOpen(false);

            setReady(null);

          }}

          onCancel={()=>{

            setOpen(false);
            setReady(null);

          }}

        />

      }

      {!ready&&

        <button
          type="button"
          className="ccw-button ccw-outline"
          onClick={()=>setOpen(false)}>

          Đóng

        </button>

      }

    </>}

  </section>;

}