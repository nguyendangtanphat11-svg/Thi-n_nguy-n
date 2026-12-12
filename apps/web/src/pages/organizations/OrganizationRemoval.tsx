// ORG-FIX.02

import {useEffect,useState} from 'react';

import {organizationApi}
  from '../../features/organizations/organization-api';

import type {OrganizationProfile}
  from '../../features/organizations/organization-api.types';

import OrganizationLifecycleAction from './OrganizationLifecycleAction';

export default function OrganizationRemoval({

  id,
  scope

}:{

  id:string;
  scope:string;

}){

  const [org,setOrg]=
    useState<OrganizationProfile|null>(null);

  useEffect(()=>{

    const controller=new AbortController();

    // The existing owner-only endpoint checks membership.

    void organizationApi.detail(

      scope,

      id,

      controller.signal

    ).then(data=>{

      if(
        !controller.signal.aborted&&
        data.id===id
      ){

        setOrg(data);

      }

    }).catch(()=>{

      if(!controller.signal.aborted){

        setOrg(null);

      }

    });

    return()=>controller.abort();

  },[scope,id]);

  if(org?.id!==id||org.removalAction!=='ARCHIVE_UNUSED')return null;

  return <OrganizationLifecycleAction scope={scope} org={org} reload={changed=>{
    if(changed)window.location.assign('/organizations?view=mine');
    else window.location.reload();
  }}/>;
}
