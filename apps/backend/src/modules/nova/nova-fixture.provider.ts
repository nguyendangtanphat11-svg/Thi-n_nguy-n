// 11.9.1, 11.9.3–4: offline curated system guide, never a live model call.
import { canUseNovaContext } from '../advanced/advanced-access.policy.js';
export const NOVA_GUIDES = Object.freeze({
  SYSTEM_OVERVIEW: Object.freeze({question:'Hệ thống có chức năng gì?',answer:'Community Connect có các phân hệ cộng đồng, hỗ trợ và tổ chức. Các chức năng thử nghiệm được phân biệt với chức năng đã triển khai.',source:'SYSTEM_GUIDE'}),
  PRIVACY: Object.freeze({question:'Làm sao bảo vệ thông tin cá nhân?',answer:'Không chia sẻ mật khẩu, mã xác thực, địa chỉ riêng hoặc thông tin liên hệ cá nhân. Sử dụng tùy chọn quyền riêng tư và báo cáo nội dung không phù hợp.',source:'SYSTEM_GUIDE'}),
  REPORT_HELP: Object.freeze({question:'Làm sao báo cáo nội dung?',answer:'Sử dụng chức năng báo cáo nếu đã được mở trong hệ thống. Nếu cần trợ giúp, liên hệ quản trị viên qua kênh hỗ trợ chính thức. Không tự đi xác minh sự cố nguy hiểm.',source:'SYSTEM_GUIDE'}),
  ACCOUNT_HELP: Object.freeze({question:'Làm sao quản lý tài khoản?',answer:'Mở mục hồ sơ và cài đặt tài khoản. Không cung cấp mật khẩu hoặc mã xác thực cho trợ lý.',source:'SYSTEM_GUIDE'})
} as const);
export type NovaGuideKey=keyof typeof NOVA_GUIDES;
export function isNovaGuideKey(v:unknown):v is NovaGuideKey{return typeof v==='string'&&Object.hasOwn(NOVA_GUIDES,v);}
export const NOVA_TITLES=Object.freeze(['Hướng dẫn hệ thống','Quyền riêng tư','Trợ giúp tài khoản'] as const);
export function isNovaTitle(v:unknown):v is typeof NOVA_TITLES[number]{return typeof v==='string'&&NOVA_TITLES.some(t=>t===v);}
export function buildNovaContext(key:unknown){if(!isNovaGuideKey(key))return null;const g=NOVA_GUIDES[key];if(!canUseNovaContext(g.source,true))return null;return Object.freeze({key,source:g.source,question:g.question,answer:g.answer});}
export function classifyNovaFixture(key:unknown){return isNovaGuideKey(key)?Object.freeze({label:'SYSTEM_GUIDE' as const,previewOnly:true as const,automatedAction:false as const}):null;}
export const NOVA_PROVIDER=Object.freeze({mode:'OFFLINE_GUIDE' as const,externalCalls:false as const,tools:false as const,classificationWrites:false as const});
