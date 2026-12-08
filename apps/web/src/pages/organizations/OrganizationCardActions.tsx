// ORG-UI.06.7.2

import {useState} from 'react';

import {
  request
} from '../../features/community/workspace-api';

import type {
  OrganizationProfile
} from '../../features/organizations/organization-api.types';

import {
  ManagementAction
} from './ManagementAction';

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

  const canDelete=org.status==='PENDING';

  const canArchive=org.status==='APPROVED';

  async function change(

    operation:'delete-draft'|'archive-unused',

    signal:AbortSignal

  ){

    const result=await request(

      '/me/organizations/'+org.id+'/'+operation,

      scope,

      'POST',

      {

        expectedUpdatedAt:org.updatedAt

      },

      signal

    ) as {

      organizationId?:unknown;

      deleted?:unknown;

      status?:unknown;

    };

    if(

      !result||

      result.organizationId!==org.id||

      (

        operation==='delete-draft'

        ?result.deleted!==true

        :result.status!=='ARCHIVED'

      )

    ){

      throw new Error('Unconfirmed result');

    }

  }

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

      {canDelete&&

        <ManagementAction

          label="Xóa tổ chức"

          description="Xóa vĩnh viễn bản nháp đủ điều kiện. Không thể hoàn tác."

          run={signal=>

            change('delete-draft',signal)

          }

          reload={reload}

        />

      }

      {canArchive&&

        <ManagementAction

          label="Lưu trữ tổ chức"

          description="Ẩn tổ chức chưa phát sinh hoạt động khỏi danh sách thông thường. Giữ lại hồ sơ xác minh và lịch sử."

          run={signal=>

            change('archive-unused',signal)

          }

          reload={reload}

        />

      }

      {!canDelete&&!canArchive&&

        <small>

          Trạng thái hiện tại không hỗ trợ xóa nhanh.

        </small>

      }

    </div>}

  </div>;

}