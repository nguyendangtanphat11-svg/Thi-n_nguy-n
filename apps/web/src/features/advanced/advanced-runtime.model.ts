import {guideFor,type GuideKey} from './advanced-preview.model';
export function mapEmbedUrl(dev:boolean,enabled:unknown,key:unknown):string|null {
 if(!dev||enabled!=='true'||typeof key!=='string'||!/^[A-Za-z0-9_-]{20,100}$/.test(key))return null;
 const url=new URL('https://www.google.com/maps/embed/v1/view');url.search=new URLSearchParams({key,center:'10.776,106.700',zoom:'10',maptype:'roadmap',language:'vi'}).toString();return url.toString();
}
const concise:Readonly<Record<GuideKey,string>>=Object.freeze({SYSTEM_OVERVIEW:'Community Connect gồm các phân hệ cộng đồng, hỗ trợ và tổ chức. Hãy phân biệt tính năng thử nghiệm với tính năng đã triển khai.',PRIVACY:'Bảo vệ mật khẩu, mã xác thực và thông tin cá nhân. Dùng cài đặt quyền riêng tư và chức năng báo cáo phù hợp.',REPORT_HELP:'Dùng chức năng báo cáo đã mở hoặc kênh hỗ trợ chính thức. Không tự đi xác minh sự cố nguy hiểm.',ACCOUNT_HELP:'Quản lý hồ sơ trong cài đặt tài khoản. Không chia sẻ mật khẩu hoặc mã xác thực với Nova.'});
export type GuideResponse={answer:string;mode:'OLLAMA_SELECTED_GUIDE'|'OFFLINE_GUIDE'};
export function checkedGuide(key:GuideKey,value:unknown):GuideResponse|null{
 const g=guideFor(key);if(!g||!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 if(Object.keys(v).length!==4||v.guideKey!==key||v.previewOnly!==true||(v.mode!=='OLLAMA_SELECTED_GUIDE'&&v.mode!=='OFFLINE_GUIDE'))return null;
 if(v.answer!==g.answer&&(v.mode!=='OLLAMA_SELECTED_GUIDE'||v.answer!==concise[key]))return null;
 return {answer:v.answer as string,mode:v.mode};
}
