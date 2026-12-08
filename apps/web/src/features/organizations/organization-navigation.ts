import type {AuthState} from '../../routes/auth-state';

export const organizationRoutes = [
 {id:'organizations',path:'/organizations',label:'Tổ chức của tôi'},
 {id:'organization-memberships',path:'/organization-memberships',label:'Thành viên & đăng ký'},
 {id:'campaigns',path:'/campaigns',label:'Chiến dịch'},
 {id:'campaign-registrations',path:'/campaign-registrations',label:'Đăng ký chiến dịch'},
 {id:'organization-resources',path:'/organization-resources',label:'Nguồn lực'},
 {id:'campaign-progress',path:'/campaign-progress',label:'Tiến độ & báo cáo'},
 {id:'organization-dashboard',path:'/organization-dashboard',label:'Tổng quan tổ chức'},
] as const;
export const adminOrganizationRoute = {id:'admin-organization-review',path:'/admin/organization-review',label:'Xác minh tổ chức & chiến dịch'} as const;
export type OrganizationPath = typeof organizationRoutes[number]['path'];
export function findOrganizationRoute(pathname:string){return organizationRoutes.find(r=>r.path===pathname);}
export function canShowOrganizationNavigation(auth:AuthState){return auth.status==='authenticated'&&!auth.roles.includes('ADMIN');}
// Visibility only. Existing ADMIN guard and server MFA/RBAC remain mandatory.
export function canShowAdminOrganizationNavigation(auth:AuthState){return auth.status==='authenticated'&&auth.roles.includes('ADMIN')&&auth.permissions.includes('verification.review');}
