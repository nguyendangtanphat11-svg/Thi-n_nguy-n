import {useRef} from 'react';
import {organizationApi} from '../../features/organizations/organization-api';
import type {OrganizationProfile,OrganizationRemovalAction} from '../../features/organizations/organization-api.types';
import {ManagementAction} from './ManagementAction';

const copy:Record<OrganizationRemovalAction,{label:string;description:string}>={
  DELETE_DRAFT:{label:'Xóa tổ chức nháp',description:'Xóa vĩnh viễn bản nháp chưa gửi xác minh và chưa có dữ liệu liên quan.'},
  ARCHIVE_DRAFT:{label:'Lưu trữ bản nháp',description:'Chuyển bản nháp sang mục đã lưu trữ và giữ lại dữ liệu hồ sơ.'},
  WITHDRAW_SUBMISSION:{label:'Rút hồ sơ xác minh',description:'Dừng xét duyệt và chuyển tổ chức sang mục đã lưu trữ. Minh chứng và lịch sử được giữ lại.'},
  ARCHIVE_UNUSED:{label:'Lưu trữ tổ chức',description:'Gỡ tổ chức khỏi danh sách công khai. Các chiến dịch chưa hoạt động đủ điều kiện sẽ bị hủy. Hồ sơ và lịch sử được giữ lại.'},
};

export default function OrganizationLifecycleAction({scope,org,reload}:{
  scope:string;org:OrganizationProfile;reload:(changed:boolean)=>void;
}){
  const changed=useRef(false);
  const action=org.removalAction;
  if(!action)return null;
  return <ManagementAction
    key={`${org.id}:${org.updatedAt}:${action}`}
    {...copy[action]}
    run={async signal=>{
      changed.current=false;
      await organizationApi.remove(scope,org,action,signal);
      changed.current=true;
    }}
    reload={()=>reload(changed.current)}
  />;
}
