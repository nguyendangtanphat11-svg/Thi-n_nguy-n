import {allows} from './access-policy';
import type {AuthState} from './auth-state';
import {paths,type RouteId} from './paths';
import type {IconName} from '../components/ui/Icon';

type AdminRoute=Extract<RouteId,
  | 'admin'
  | 'analytics'
  | 'adminAdvancedPreview'
  | 'users'
  | 'adminUserDirectory'
  | 'adminRoles'
  | 'moderation'
  | 'adminComments'
  | 'adminMedia'
  | 'adminReports'
  | 'audit'
  | 'adminOrganizationReview'
  | 'adminGroupsManagement'
  | 'adminAidSupport'
  | 'adminAidResources'
  | 'adminAidActivity'
  | 'adminOrganizationDirectory'
  | 'adminCampaignDirectory'
  | 'adminCatalogManagement'
>;

export type AdminLink={
  id:AdminRoute;
  href:string;
  label:string;
  description:string;
  icon:IconName;
};

const destinations:readonly AdminLink[]=[

  {id:'admin',href:paths.admin,label:'Dashboard',description:'Tổng quan hệ thống',icon:'shield'},

  {id:'adminUserDirectory',href:paths.adminUserDirectory,label:'Tài khoản người dùng',description:'Quản lý tài khoản',icon:'person'},
  {id:'adminRoles',href:paths.adminRoles,label:'Vai trò và quyền',description:'Phân quyền hệ thống',icon:'shield'},
  {id:'users',href:paths.users,label:'Quản lý ADMIN',description:'Tài khoản quản trị',icon:'verified_user'},

  {id:'moderation',href:paths.moderation,label:'Bài viết cộng đồng',description:'Quản lý bài viết',icon:'folder_open'},
  {id:'adminComments',href:paths.adminComments,label:'Bình luận và phản hồi',description:'Quản lý bình luận',icon:'chat_bubble'},
  {id:'adminMedia',href:paths.adminMedia,label:'Hình ảnh và video',description:'Quản lý tệp đính kèm',icon:'folder_open'},
  {id:'adminGroupsManagement',href:paths.adminGroupsManagement,label:'Nhóm cộng đồng',description:'Quản lý nhóm và thành viên',icon:'groups'},

  {id:'adminAidSupport',href:paths.adminAidSupport,label:'Yêu cầu hỗ trợ',description:'Quản lý yêu cầu',icon:'volunteer_activism'},
  {id:'adminAidResources',href:paths.adminAidResources,label:'Vật phẩm cho tặng',description:'Quản lý nguồn lực',icon:'folder_open'},
  {id:'adminAidActivity',href:paths.adminAidActivity,label:'Đăng ký và hoạt động',description:'Theo dõi tiến độ tương trợ',icon:'groups'},

  {id:'adminOrganizationDirectory',href:paths.adminOrganizationDirectory,label:'Danh sách tổ chức',description:'Quản lý tổ chức',icon:'groups'},
  {id:'adminCampaignDirectory',href:paths.adminCampaignDirectory,label:'Chiến dịch thiện nguyện',description:'Quản lý chiến dịch',icon:'volunteer_activism'},
  {id:'adminOrganizationReview',href:paths.adminOrganizationReview,label:'Xác minh tổ chức',description:'Xử lý hồ sơ xác minh',icon:'verified_user'},

  {id:'adminCatalogManagement',href:paths.adminCatalogManagement,label:'Danh mục dữ liệu',description:'Quản lý danh mục hệ thống',icon:'folder_open'},
  {id:'adminReports',href:paths.adminReports,label:'Báo cáo vi phạm',description:'Xử lý báo cáo',icon:'shield'},
  {id:'audit',href:paths.audit,label:'Nhật ký của tôi',description:'Lịch sử thao tác cá nhân',icon:'folder_open'},

  // Preserve existing routes without adding sidebar placeholders.
  {id:'analytics',href:paths.analytics,label:'Phân tích và vận hành',description:'Phân tích hệ thống',icon:'shield'},
  {id:'adminAdvancedPreview',href:paths.adminAdvancedPreview,label:'Xem thử chức năng nâng cao',description:'Chức năng thử nghiệm',icon:'shield'}
];

export function adminNavigation(auth:AuthState):AdminLink[]{

  return destinations.filter(link=>
    allows({
      id:link.id,
      pathname:link.href,
      params:{}
    },auth)
  );
}

export const adminNavigationGroups:readonly {
  title:string;
  ids:readonly AdminRoute[];
}[]=[

  {title:'TỔNG QUAN',ids:['admin']},

  {title:'NGƯỜI DÙNG',ids:[
    'adminUserDirectory',
    'adminRoles',
    'users'
  ]},

  {title:'CỘNG ĐỒNG',ids:[
    'moderation',
    'adminComments',
    'adminMedia',
    'adminGroupsManagement'
  ]},

  {title:'TƯƠNG TRỢ',ids:[
    'adminAidSupport',
    'adminAidResources',
    'adminAidActivity'
  ]},

  {title:'TỔ CHỨC VÀ CHIẾN DỊCH',ids:[
    'adminOrganizationDirectory',
    'adminCampaignDirectory',
    'adminOrganizationReview'
  ]},

  {title:'HỆ THỐNG',ids:[
    'adminCatalogManagement',
    'adminReports',
    'audit'
  ]}
];