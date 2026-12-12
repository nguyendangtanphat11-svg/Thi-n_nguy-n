// ORG-UI.06.7.2

import {useState} from 'react';

import type {
  OrganizationProfile
} from '../../features/organizations/organization-api.types';

import OrganizationLifecycleAction from './OrganizationLifecycleAction';

import './organization-card-actions.css';

export default function OrganizationCardActions({

  scope,

  org,

  onOpen,

  reload

}:{

  scope:string;

  org:OrganizationProfile;

  onOpen:()=>void;

  reload:()=>void;

}){

  const [open,setOpen]=useState(false);

  return <div className="cc-org-card-actions">

    <button

      type="button"

      className="cc-org-more"

      aria-label={'Quản lý '+org.name}

      aria-expanded={open}

      onClick={()=>setOpen(v=>!v)}>

      •••

    </button>

    {open&&<div className="cc-org-action-menu">

      <button

        type="button"

        className="cc-org-open"

        onClick={onOpen}>

        Quản lý tổ chức

      </button>

      {org.removalAction
        ?<OrganizationLifecycleAction scope={scope} org={org} reload={reload}/>
        :<small>Trạng thái hiện tại không có thao tác xóa hoặc lưu trữ nhanh.</small>}

    </div>}

  </div>;

}