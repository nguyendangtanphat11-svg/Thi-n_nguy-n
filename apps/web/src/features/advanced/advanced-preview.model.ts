// Local, synthetic preview only. Never use these IDs as database IDs.
export const SITES = Object.freeze([
 {key:'LIBRARY_A',category:'Thư viện công cộng',name:'Thư viện mẫu A',area:'Khu vực mẫu A',x:23,y:28},
 {key:'ADMIN_B',category:'Cơ quan hành chính',name:'Cơ quan mẫu B',area:'Khu vực mẫu B',x:70,y:36},
 {key:'EDUCATION_A',category:'Cơ sở giáo dục',name:'Cơ sở giáo dục mẫu A',area:'Khu vực mẫu A',x:46,y:72},
] as const);
export const SCENARIOS = Object.freeze([
 {key:'SIGNAGE_A',title:'Biển chỉ dẫn mẫu',area:'Khu vực mẫu A'},
 {key:'ACCESS_B',title:'Thông tin tiếp cận mẫu',area:'Khu vực mẫu B'},
 {key:'NOTICE_A',title:'Thông báo công cộng mẫu',area:'Khu vực mẫu A'},
] as const);
export const GUIDES = Object.freeze([
 {key:'SYSTEM_OVERVIEW',question:'Hệ thống có chức năng gì?',answer:'Community Connect có các phân hệ cộng đồng, hỗ trợ và tổ chức. Các chức năng thử nghiệm được phân biệt với chức năng đã triển khai.'},
 {key:'PRIVACY',question:'Làm sao bảo vệ thông tin cá nhân?',answer:'Không chia sẻ mật khẩu, mã xác thực, địa chỉ riêng hoặc thông tin liên hệ cá nhân. Sử dụng tùy chọn quyền riêng tư và báo cáo nội dung không phù hợp.'},
 {key:'REPORT_HELP',question:'Làm sao báo cáo nội dung?',answer:'Sử dụng chức năng báo cáo nếu đã được mở trong hệ thống. Nếu cần trợ giúp, liên hệ quản trị viên qua kênh hỗ trợ chính thức. Không tự đi xác minh sự cố nguy hiểm.'},
 {key:'ACCOUNT_HELP',question:'Làm sao quản lý tài khoản?',answer:'Mở mục hồ sơ và cài đặt tài khoản. Không cung cấp mật khẩu hoặc mã xác thực cho trợ lý.'},
] as const);
export type GuideKey=typeof GUIDES[number]['key'];
export type ScenarioKey=typeof SCENARIOS[number]['key'];
export const MESSAGE_ROWS=Object.freeze(Array.from({length:12},(_,i)=>Object.freeze({id:12-i,own:i%3===0,deleted:i===5,content:i===5?null:'Nội dung minh họa (kiểm thử)'})));
export function pageMessages(cursor:number|null,limit=4){
 if(!Number.isInteger(limit)||limit<1||limit>12||cursor!==null&&!MESSAGE_ROWS.some(r=>r.id===cursor))return {items:[],nextCursor:null};
 const all=MESSAGE_ROWS.filter(r=>cursor===null||r.id<cursor),items=all.slice(0,limit);
 return {items,nextCursor:all.length>limit?(items.at(-1)?.id??null):null};
}
export function filterSites(category:string,query:string){const q=query.trim().toLocaleLowerCase('vi');return SITES.filter(s=>(category===''||s.category===category)&&(!q||`${s.name} ${s.category} ${s.area}`.toLocaleLowerCase('vi').includes(q)));}
export function addScenario(rows:readonly ScenarioKey[],key:unknown):readonly ScenarioKey[]{const scenario=SCENARIOS.find(s=>s.key===key);return !scenario||rows.includes(scenario.key)?rows:[...rows,scenario.key];}
export function guideFor(key:unknown){return GUIDES.find(g=>g.key===key)??null;}
export type PreviewIdentity={status:string;userId?:string;sessionId?:string;roles?:readonly string[];permissions?:readonly string[]};
export function canPreview(id:string,auth:PreviewIdentity,dev:boolean){
 if(!dev)return false;
 if(id==='map'||id==='incident')return true;
 if(auth.status!=='authenticated'||!auth.userId||!auth.sessionId||!auth.roles?.length||!auth.roles.every(r=>['USER','VOLUNTEER','SPONSOR','COORDINATOR','ADMIN'].includes(r)))return false;
 const admin=auth.roles.includes('ADMIN'),has=(p:string)=>auth.permissions?.includes(p)===true;
 if(id==='adminAdvancedPreview')return admin&&(has('message.review_report')||has('verification.review')||has('coordination.review_incident'));
 if(admin||has('community.moderate'))return false;
 return id==='nova'||id==='messages'&&has('message.use')||id==='newIncident'&&has('incident.submit');
}
