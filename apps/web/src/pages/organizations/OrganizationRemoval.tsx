// ORG-FIX.02

import {useEffect,useRef,useState} from 'react';

import {organizationApi}
  from '../../features/organizations/organization-api';

import {request}
  from '../../features/community/workspace-api';

import type {OrganizationProfile}
  from '../../features/organizations/organization-api.types';

import {ManagementAction} from './ManagementAction';

export default function OrganizationRemoval({

  id,
  scope

}:{

  id:string;
  scope:string;

}){

  const [org,setOrg]=
    useState<OrganizationProfile|null>(null);

  const success=useRef(false);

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

  if(
    !org||
    org.id!==id||
    org.status!=='APPROVED'
  )return null;

  const current=org;

  async function archive(signal:AbortSignal){

    const result=await request(

      '/me/organizations/'+id+'/archive-unused',

      scope,

      'POST',

      {

        expectedUpdatedAt:current.updatedAt

      },

      signal

    ) as {

      organizationId?:unknown;

      status?:unknown;

    };

    if(

      !result||

      result.organizationId!==id||

      result.status!=='ARCHIVED'

    ){

      throw new Error('Unconfirmed archive result');

    }

    success.current=true;

  }

  return <ManagementAction

        key={current.updatedAt}

        label="Xóa tổ chức khỏi công khai"

        description="Lưu trữ tổ chức và hủy các chiến dịch chưa hoạt động đủ điều kiện. Giữ lại hình ảnh, hồ sơ xác minh và lịch sử. Không thực hiện nếu còn nghĩa vụ đang mở."

        run={archive}

        reload={()=>{

          if(success.current){

            window.location.assign('/organizations');

          }else{

            window.location.reload();

          }

        }}

      />;
}
