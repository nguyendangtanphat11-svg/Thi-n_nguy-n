import {useEffect,useState} from 'react';
import {request} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';

type Capability=Readonly<{read:boolean;write:boolean}>;
const unavailable:Capability={read:false,write:false};

export const organizationOwnerBrandingUnavailable='Ảnh đại diện và ảnh bìa tổ chức hiện chưa khả dụng.';

export function parseOrganizationBrandingCapability(value:unknown):Capability{
  if(!value||typeof value!=='object'||Array.isArray(value))throw createInvalidResponseError();
  const {read,write}=value as Record<string,unknown>;
  if(typeof read!=='boolean'||typeof write!=='boolean'||(write&&!read))throw createInvalidResponseError();
  return {read,write};
}

export function useOrganizationOwnerBranding(scope:string|null){
  const [loaded,setLoaded]=useState<{scope:string;capability:Capability}>();
  useEffect(()=>{
    if(!scope)return;
    const controller=new AbortController();
    void request('/me/organizations/branding-capability',scope,'GET',undefined,controller.signal)
      .then(parseOrganizationBrandingCapability)
      .catch(()=>unavailable)
      .then(capability=>{
        if(!controller.signal.aborted)setLoaded({scope,capability});
      });
    return ()=>controller.abort();
  },[scope]);

  const capability=loaded?.scope===scope?loaded.capability:undefined;
  return {...(capability??unavailable),loading:!!scope&&!capability};
}

export const organizationOwnerBrandingAvailable=import.meta.env.DEV;
