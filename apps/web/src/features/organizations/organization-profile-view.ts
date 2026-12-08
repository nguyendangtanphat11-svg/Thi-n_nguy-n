import type { OrganizationProfile, OrganizationStatus } from './organization-api.types';
export const organizationStatusLabels:Record<OrganizationStatus,string>={PENDING:'Chờ xét duyệt',APPROVED:'Đã phê duyệt',REJECTED:'Bị từ chối',SUSPENDED:'Đình chỉ',ARCHIVED:'Đã lưu trữ'};
export const verificationLabels={PENDING:'Chờ xác minh',APPROVED:'Đã xác minh',REJECTED:'Bị từ chối',REVOKED:'Đã thu hồi',EXPIRED:'Hết hạn'} as const;
export const reasonLabels={INSUFFICIENT_EVIDENCE:'Minh chứng chưa đủ',INCONSISTENT_INFORMATION:'Thông tin không nhất quán',OUT_OF_SCOPE:'Ngoài phạm vi'} as const;
export function filterOrganizations(rows:readonly OrganizationProfile[],search:string,status:OrganizationStatus|'ALL'){
 const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('vi').replace(/đ/g,'d');
 const q=normalize(search.trim());return rows.filter(r=>(status==='ALL'||r.status===status)&&(!q||normalize(r.name).includes(q)));
}
export function displayDate(value:string){return new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));}
