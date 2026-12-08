import type {ReactNode} from 'react';
const icons:Record<string,ReactNode>={
 image:<><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/></>,
 video:<><rect x="3" y="5" width="12" height="14" rx="2"/><path d="m15 10 6-4v12l-6-4"/></>,
 users:<><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/></>,
 like:<path d="M7 10v11H3V10h4Zm0 10h11a2 2 0 0 0 2-1.6l2-8A2 2 0 0 0 20 8h-5l1-4a2 2 0 0 0-4-1L7 10"/>,
 comment:<path d="M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.8L3 21l1.3-4.8A9 9 0 1 1 21 11.5Z"/>,
 save:<path d="M6 3h12v18l-6-4-6 4z"/>,
 pin:<path d="m16 3 5 5-4 1-3 5v3l-3 3-3-6-6-3 3-3h3l5-3 1-4ZM9 15l-6 6"/>,
 star:<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>,
 more:<><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
 edit:<path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4"/>,
 trash:<><path d="M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></>,
 send:<path d="m3 3 19 9-19 9 3-9-3-9Zm3 9h16"/>,
 refresh:<><path d="M20 7a9 9 0 0 0-15-2L3 8m0-5v5h5M4 17a9 9 0 0 0 15 2l2-3m0 5v-5h-5"/></>,
};
export function GroupFeedIcon({name}:{name:keyof typeof icons}){return <svg className="ccgf-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{icons[name]}</svg>}
export function groupFeedTime(value:string){const date=new Date(value),delta=Date.now()-date.getTime();if(!Number.isFinite(delta)||delta<0)return date.toLocaleString('vi-VN');const mins=Math.floor(delta/60000);if(mins<1)return 'Vừa xong';if(mins<60)return `${mins} phút`;if(mins<1440)return `${Math.floor(mins/60)} giờ`;if(mins<10080)return `${Math.floor(mins/1440)} ngày`;return date.toLocaleDateString('vi-VN');}
