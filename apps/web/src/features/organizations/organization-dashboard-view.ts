import { MEMBER_STATUSES, CAMPAIGN_STATUSES } from './organization-api.types';
import type { OrganizationDashboard } from './organization-api.types';
import { campaignStatusLabels } from './campaign-management-view';
export const memberLabels:Record<typeof MEMBER_STATUSES[number],string>={PENDING:'Chờ xét duyệt',ACTIVE:'Đang tham gia',REJECTED:'Bị từ chối',LEFT:'Đã rời tổ chức',REMOVED:'Bị loại bỏ'};
export interface Metric {label:string;value:number}
export function dashboardView(d:OrganizationDashboard){
 const headline:Metric[]=[{label:'Tổng bản ghi thành viên',value:d.members.total},{label:'Thành viên đang tham gia',value:d.members.byStatus.ACTIVE},{label:'Tổng chiến dịch',value:d.campaigns.total},{label:'Chiến dịch đang hoạt động',value:d.campaigns.byStatus.ACTIVE},{label:'Nhật ký tiến độ',value:d.progress.updateCount},{label:'Báo cáo kết quả',value:d.progress.reportCount}];
 const members:Metric[]=[...MEMBER_STATUSES.map(s=>({label:memberLabels[s],value:d.members.byStatus[s]})),{label:'Không nhận diện',value:d.members.unknown}];
 const campaigns:Metric[]=[...CAMPAIGN_STATUSES.map(s=>({label:campaignStatusLabels[s],value:d.campaigns.byStatus[s]})),{label:'Không nhận diện',value:d.campaigns.unknown}];
 const operational=d.operational.available?{volunteers:[{label:'Tổng nhiệm vụ',value:d.operational.volunteers.totalTasks},{label:'Trực thuộc tổ chức',value:d.operational.volunteers.organizationTasks},{label:'Thuộc chiến dịch',value:d.operational.volunteers.campaignTasks}],resources:[{label:'Số bản ghi nguồn lực tổ chức',value:d.operational.resources.recordCount}]}:null;
 return {headline,members,campaigns,operational};
}
export function barShare(value:number,total:number):number{return total>0?Math.max(0,Math.min(100,value/total*100)):0;}
export function formatCount(value:number):string{return new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0}).format(value);}
