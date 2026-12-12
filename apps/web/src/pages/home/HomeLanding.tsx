import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { request, workspaceApi, isId } from '../../features/community/workspace-api';
import { AidCatalogCover } from '../community/PublicAidMedia';
import { paths } from '../../routes/paths';
import { loadHomeDirectory } from './home-directory';
import './home-live.css';

type Scope = string | null;
type Kind = 'community' | 'support' | 'resource' | 'volunteer' | 'organizations' | 'campaigns';
type Row = Record<string, unknown>;
type Entry = {id:string;title:string;href:string;description:string;meta:string;imagePath?:string;postMediaId?:string;kind:Kind;goal?:string};
type Result = {status:'loading'|'ready'|'error';items:Entry[];reason?:string};
const config = {
  support:{endpoint:'/support/requests',href:paths.mutualAid,prefix:'/support/requests/'},
  resource:{endpoint:'/resources',href:paths.mutualAid,prefix:'/resources/'},
  volunteer:{endpoint:'/volunteer/tasks',href:paths.volunteers,prefix:''},
  organizations:{endpoint:'/public/organizations',href:paths.organizations,prefix:'/organizations/'},
  campaigns:{endpoint:'/public/campaigns',href:paths.campaigns,prefix:'/campaigns/'},
} as const;
const obj=(x:unknown):Row => x&&typeof x==='object'&&!Array.isArray(x)?x as Row:{};
const str=(x:unknown):string=>typeof x==='string'?x.trim():'';
const date=(x:unknown):string=>typeof x==='string'&&Number.isFinite(Date.parse(x))?new Date(x).toLocaleDateString('vi-VN'):'';
function goal(row:Row){const c=obj(row.contribution);if(c.campaignType==='FUNDRAISING'&&typeof c.targetAmount==='string'&&/^\d{1,18}$/.test(c.targetAmount))return BigInt(c.targetAmount).toLocaleString('vi-VN')+' đ';if(c.campaignType==='VOLUNTEER'&&typeof c.targetVolunteers==='number'&&Number.isSafeInteger(c.targetVolunteers)&&c.targetVolunteers>0)return c.targetVolunteers.toLocaleString('vi-VN')+' người';return undefined;}
function normalize(value:unknown,kind:Kind):Entry[]{
  const source=obj(value).items;if(!Array.isArray(source))throw new Error('Unexpected list response');
  const seen=new Set<string>();const items:Entry[]=[];
  for(const item of source){const row=obj(item);if(typeof row.id!=='string'||!isId(row.id))throw new Error('Invalid public identifier');if((row.isTest===true && !((kind==='organizations'||kind==='campaigns') && (import.meta.env?.DEV === true && typeof window !== 'undefined' && ['localhost','127.0.0.1','[::1]','::1'].includes(window.location.hostname))))||seen.has(row.id))continue;const id=row.id;
    const title=str(row.title)||str(row.name)||(kind==='community'&&str(row.content)?'Bài viết cộng đồng':'');if(!title)throw new Error('Unexpected title field');
    let entry:Entry={id,title:row.isTest===true?'[Mô phỏng] '+title:title,kind,href:kind==='community'?'/posts/'+id:config[kind].prefix?config[kind].prefix+id:config[kind].href,description:str(row.description),meta:date(row.createdAt)};
    if(kind==='community'){const media=Array.isArray(row.media)?row.media:[];const first=media.map(x=>obj(obj(x).media)).find(m=>typeof m.id==='string'&&isId(m.id)&&['image/jpeg','image/png'].includes(str(m.mimeType)));entry={...entry,description:str(row.content),meta:date(row.createdAt),postMediaId:first?str(first.id):undefined};}
    if(kind==='organizations'){entry.imagePath=row.hasLogo===true?`/public/organizations/${id}/branding/logo`:undefined;entry.meta='';}
    if(kind==='campaigns'){entry.imagePath=`/public/campaigns/${id}/images/0`;const ends=date(row.endsAt);entry.meta=[str(row.organizationName),ends?'Đến '+ends:''].filter(Boolean).join(' · ');entry.goal=goal(row);}
    if(kind==='volunteer'){entry.meta=[date(row.startsAt),date(row.endsAt)].filter(Boolean).join(' – ');}
    seen.add(id);items.push(entry);
  }
  return items.slice(0,kind==='community'?4:kind==='organizations'?3:6);
}
function useList(kind:Kind,scope:Scope,directoryRevision=0){
 const [result,setResult]=useState<Result>({status:'loading',items:[]});const [revision,reload]=useState(0);
 useEffect(()=>{const ctrl=new AbortController();setResult(previous=>previous.status==='ready'?previous:{status:'loading',items:[]});
 const task=kind==='community'?workspaceApi.feed(scope,null,undefined,ctrl.signal):
  kind==='organizations'||kind==='campaigns'
   ?loadHomeDirectory(cursor=>{
     const url=config[kind].endpoint+(cursor?`?cursor=${encodeURIComponent(cursor)}`:'');
     return request(url,scope,'GET',undefined,ctrl.signal);
    },kind==='organizations'?3:6)
   :request(config[kind].endpoint,scope,'GET',undefined,ctrl.signal);
 void Promise.resolve(task).then(v=>{const items=normalize(v,kind);if(!ctrl.signal.aborted)setResult({status:'ready',items});}).catch((error:unknown)=>{if(!ctrl.signal.aborted){const e=obj(error);const status=typeof e.status==='number'&&e.status>=400&&e.status<=599?String(e.status):'client';const reason=e.code==='SESSION_CHANGED'?'SESSION_CHANGED':status;setResult({status:'error',items:[],reason});}});
 return()=>ctrl.abort();},[kind,scope,revision,directoryRevision]);
 return {...result,retry:()=>reload(x=>x+1)};
}
function Media({item,scope,logo=false}:{item:Entry;scope:Scope;logo?:boolean}){
 const ref=useRef<HTMLDivElement>(null);const [near,setNear]=useState(false);const [src,setSrc]=useState('');const [failed,setFailed]=useState(false);
 useEffect(()=>{const node=ref.current;if(!node||near)return;if(typeof IntersectionObserver==='undefined'){setNear(true);return;}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);observer.disconnect();}},{rootMargin:'160px'});observer.observe(node);return()=>observer.disconnect();},[near]);
 useEffect(()=>{if(!near)return;const ctrl=new AbortController();setSrc('');setFailed(false);
 if(!item.imagePath&&!item.postMediaId)return()=>ctrl.abort();
 const task=item.postMediaId?workspaceApi.postImage(scope,item.id,item.postMediaId,ctrl.signal):request(item.imagePath!,scope,'GET',undefined,ctrl.signal).then(v=>{const r=obj(v);const mime=str(r.mimeType),data=str(r.imageBase64);if(!['image/jpeg','image/png'].includes(mime)||!data||data.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw new Error('Invalid public image');return `data:${mime};base64,${data}`;});
 void task.then(url=>{if(!ctrl.signal.aborted)setSrc(url);}).catch(()=>{if(!ctrl.signal.aborted)setFailed(true);});return()=>ctrl.abort();},[near,item.id,item.imagePath,item.postMediaId,scope]);
 return <div ref={ref} className={'clive-media'+(logo?' clive-logo':'')}>
 {item.kind==='support'||item.kind==='resource'?<AidCatalogCover scope={scope} kind={item.kind} id={item.id} title={item.title}/>:src&&!failed?<img src={src} alt={logo?'Logo '+item.title:'Ảnh của '+item.title} loading="lazy" onError={()=>setFailed(true)}/>:<span className="clive-no-image">{logo?(item.title.replace(/^\[Mô phỏng\]\s*/u,'').trim().slice(0,1)||'T').toLocaleUpperCase('vi'):failed?'Ảnh chưa khả dụng':(!item.imagePath&&!item.postMediaId)?'Chưa có ảnh công khai':'Đang tải ảnh…'}</span>}
 </div>;
}
function Head({title,href,children,kicker}:{title:string;href:string;children?:ReactNode;kicker?:string}){return <div className="clive-head"><div>{kicker&&<span className="clive-editorial-kicker">{kicker}</span>}<h2>{title}</h2>{children}</div><a className="clive-link" href={href}>Xem tất cả <span aria-hidden="true">→</span></a></div>}
function State({result,children,label,emptyDetail,emptyAction}:{
 result:Result&{retry:()=>void};children:ReactNode;label:string;emptyDetail?:string;emptyAction?:ReactNode;
}){
 if(result.status==='loading')return <div className="clive-state clive-state-loading" role="status" data-home-state="loading"><span className="clive-spinner" aria-hidden="true"/><span>Đang tải dữ liệu…</span></div>;
 if(result.status==='error')return <div className="clive-state clive-notice clive-notice-error" role="status" data-home-state="error" data-live-error={result.reason??'client'}><span className="clive-notice-icon" aria-hidden="true">!</span><div className="clive-notice-copy"><strong>Không thể tải dữ liệu</strong><p>Chưa thể tải {label}. Vui lòng thử lại.</p></div><button type="button" onClick={result.retry}>Thử lại</button></div>;
 if(!result.items.length)return <div className="clive-state clive-notice clive-notice-empty" data-home-state="empty"><span className="clive-notice-icon" aria-hidden="true">i</span><div className="clive-notice-copy" role="status"><strong>Chưa có {label} công khai</strong><p>{emptyDetail??'Hiện chưa có nội dung phù hợp để hiển thị.'}</p>{emptyAction}</div></div>;
 return <>{children}</>;
}
function Card({item,scope}:{item:Entry;scope:Scope}){return <article className="clive-card" data-live-kind={item.kind} data-live-id={item.id}><a href={item.href}><Media item={item} scope={scope}/><div className="clive-card-copy"><h3>{item.title}</h3>{item.meta&&<p className="clive-meta">{item.meta}</p>}{item.goal&&<p className="clive-goal">Mục tiêu: <strong>{item.goal}</strong></p>}{item.description&&<p className="clive-excerpt">{item.description}</p>}</div></a></article>}
function Rail({items,scope,label}:{items:Entry[];scope:Scope;label:string}){
 const ref=useRef<HTMLDivElement>(null);
 const wrap=useRef<HTMLDivElement>(null);
 const [paused,setPaused]=useState(false),[overflow,setOverflow]=useState(false),[hover,setHover]=useState(false),[focus,setFocus]=useState(false),[reduced,setReduced]=useState(false);
 useEffect(()=>{const q=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(q.matches);update();q.addEventListener('change',update);return()=>q.removeEventListener('change',update);},[]);
 useEffect(()=>{const n=ref.current;if(!n)return;const update=()=>setOverflow(n.scrollWidth>n.clientWidth+3);update();const ro=new ResizeObserver(update);ro.observe(n);Array.from(n.children).forEach(c=>ro.observe(c));return()=>ro.disconnect();},[items]);
 const move=(direction:number)=>{const n=ref.current;if(!n)return;const cards=Array.from(n.children) as HTMLElement[];const first=cards[0],second=cards[1];if(!first||!second)return;const step=second.offsetLeft-first.offsetLeft;const max=n.scrollWidth-n.clientWidth;if(max<=3)return;const left=direction>0?(n.scrollLeft>=max-3?0:Math.min(max,n.scrollLeft+step)):(n.scrollLeft<=3?max:Math.max(0,n.scrollLeft-step));n.scrollTo({left,behavior:reduced?'auto':'smooth'});};
 useEffect(()=>{if(!overflow||paused||hover||focus||reduced)return;const timer=window.setInterval(()=>{const n=ref.current;if(!n||document.hidden)return;const r=n.getBoundingClientRect();if(r.bottom<=0||r.top>=window.innerHeight)return;move(1);},4500);return()=>window.clearInterval(timer);},[overflow,paused,hover,focus,reduced,items]);
 return <div ref={wrap} className="clive-auto-rail" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setFocus(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false);}} onTouchStart={()=>setPaused(true)}>
 <div ref={ref} className="clive-rail" aria-label={label}>{items.map(item=><Card key={item.id} item={item} scope={scope}/>)}</div>
 {overflow&&<div className="clive-rail-controls"><button type="button" onClick={()=>move(-1)} aria-label={'Xem trước: '+label}>←</button>{!reduced&&<button type="button" aria-label={(paused?'Bật':'Tạm dừng')+' tự động chuyển: '+label} onClick={()=>setPaused(v=>!v)}>{paused?'Tiếp tục':'Tạm dừng'}</button>}<button type="button" onClick={()=>move(1)} aria-label={'Xem tiếp: '+label}>→</button></div>}
 </div>;
}

function Charity({scope}:{scope:Scope}){const [kind,setKind]=useState<'support'|'resource'|'volunteer'>('support');return <section data-home-section="charity" className="clive-section clive-wrap"><Head kicker="Kết nối và sẻ chia" title="Hoạt động thiện nguyện" href={paths.mutualAid}/><div className="clive-filters" aria-label="Danh mục thiện nguyện">{([['support','Cần hỗ trợ'],['resource','Cho tặng'],['volunteer','Tình nguyện']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={kind===id} onClick={()=>setKind(id)}>{label}</button>)}</div><CharityList key={kind} kind={kind} scope={scope}/><div className="clive-shortcuts"><a href={paths.newRequest}>Đăng yêu cầu hỗ trợ →</a><a href={paths.newResource}>Đăng vật phẩm cho tặng →</a><a href={paths.volunteers}>Tìm hoạt động tình nguyện →</a></div></section>}
function CharityList({kind,scope}:{kind:'support'|'resource'|'volunteer';scope:Scope}){const list=useList(kind,scope);return <State result={list} label={kind==='support'?'yêu cầu hỗ trợ':kind==='resource'?'vật phẩm cho tặng':'hoạt động tình nguyện'}><Rail items={list.items} scope={scope} label="Hoạt động thiện nguyện"/></State>}
function LandingBrandIcon({name}:{name:'heart'|'people'|'hands'|'map'|'shield'|'arrow'}){
 const shapes={heart:<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>,people:<><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v3"/></>,hands:<><path d="m2 13 4-4 5 3m11 1-4-4-5 3-3 3 2 2 4-2M2 13l5 6 3 1m12-7-5 6-3 1M8 4c1-2 4-2 4 1 0-3 4-3 5-1 1 2-2 4-5 6C9 8 7 6 8 4Z"/></>,map:<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>,shield:<><path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Z"/><path d="m8 12 3 3 5-6"/></>,arrow:<path d="M4 12h15m-6-6 6 6-6 6"/>};
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

function LandingBrandArtwork() {
  return <div className="clive-brand-art" aria-hidden="true">
    <div className="clive-brand-art-glow" />
    <svg className="clive-brand-art-lines" viewBox="0 0 540 430" fill="none" preserveAspectRatio="xMidYMid meet">
      <circle cx="270" cy="215" r="167" stroke="#9cd9bb" strokeOpacity=".55" strokeDasharray="4 9"/>
      <circle cx="270" cy="215" r="126" stroke="#b9e4cb" strokeOpacity=".65"/>
      <path d="M270 215 119 103M270 215 422 119M270 215 116 330M270 215 425 326" stroke="#85ba9e" strokeWidth="2" strokeDasharray="5 7"/>
      <circle cx="119" cy="103" r="5" fill="#47a778"/><circle cx="422" cy="119" r="5" fill="#47a778"/><circle cx="116" cy="330" r="5" fill="#47a778"/><circle cx="425" cy="326" r="5" fill="#47a778"/>
    </svg>
    <div className="clive-brand-art-core"><LandingBrandIcon name="heart"/><span>Cùng nhau</span><small>Vì cộng đồng</small></div>
    <div className="clive-brand-float clive-brand-float--one"><span className="clive-brand-float-icon"><LandingBrandIcon name="people"/></span><span><b>Kết nối</b><small>Những tấm lòng</small></span></div>
    <div className="clive-brand-float clive-brand-float--two"><span className="clive-brand-float-icon"><LandingBrandIcon name="hands"/></span><span><b>Sẻ chia</b><small>Điều tử tế</small></span></div>
    <div className="clive-brand-float clive-brand-float--three"><span className="clive-brand-float-icon"><LandingBrandIcon name="map"/></span><span><b>Đồng hành</b><small>Khắp mọi nơi</small></span></div>
    <div className="clive-brand-float clive-brand-float--four"><span className="clive-brand-float-icon"><LandingBrandIcon name="shield"/></span><span><b>Tin cậy</b><small>Quyền riêng tư</small></span></div>
    <div className="clive-brand-art-caption"><span/> Một nền tảng, nhiều cách sẻ chia</div>
  </div>;
}
function Live({scope,canCreateOrganization,canManageCampaigns}:{scope:Scope;canCreateOrganization:boolean;canManageCampaigns:boolean}){
 const [directoryRevision,refreshDirectory]=useState(0);
 useEffect(()=>{
  function refresh(){if(document.visibilityState==='visible')refreshDirectory(value=>value+1);}
  function restore(event:PageTransitionEvent){if(event.persisted)refresh();}
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',restore);
  return()=>{
   document.removeEventListener('visibilitychange',refresh);
   window.removeEventListener('pageshow',restore);
  };
 },[]);
 const community=useList('community',scope);
 const campaigns=useList('campaigns',scope,directoryRevision);
 const organizations=useList('organizations',scope,directoryRevision);
 const novaEnabled=import.meta.env.VITE_NOVA_CHAT_ENABLED==='true';
 return <div className="cc-live-home" data-cc-home-version="live-03">
 <section data-home-section="hero" data-home-banner="brand-diagram" className="clive-brand-hero" aria-labelledby="clive-title">
 <div className="clive-brand-grid">
  <div className="clive-brand-copy">
   <div className="clive-brand-kicker"><span/><span>VÌ MỘT CỘNG ĐỒNG TỐT ĐẸP HƠN</span></div>
   <h1 id="clive-title">Kết nối những<br className="clive-brand-desktop-break"/> tấm lòng.<br/><em>Lan tỏa yêu thương.</em></h1>
   <p>Community Connect hướng đến một không gian để mọi người kết nối, sẻ chia và đồng hành trong những hành động có ý nghĩa. Bắt đầu từ những điều nhỏ bé, tạo nên thay đổi tích cực.</p>
   <div className="clive-brand-actions"><a className="clive-primary" href={paths.mutualAid}>Giúp đỡ cộng đồng <LandingBrandIcon name="arrow"/></a><a className="clive-brand-secondary" href={paths.feed}>Xem bảng tin</a></div>
   <div className="clive-brand-trust"><LandingBrandIcon name="shield"/><span>Kết nối có trách nhiệm · Tôn trọng quyền riêng tư</span></div>
  </div>
  <LandingBrandArtwork/>
 </div>
</section>
 
 <section data-home-section="community" className="clive-wrap clive-section"><Head kicker="Những câu chuyện được chia sẻ" title="Câu chuyện cộng đồng" href={paths.feed}/><State result={community} label="bài viết cộng đồng">{community.items.length>1?<Rail items={community.items} scope={scope} label="Câu chuyện cộng đồng"/>:community.items[0]&&<div className="clive-news clive-news-single"><Card item={community.items[0]} scope={scope}/></div>}</State><a className="clive-link" href={paths.groups}>Khám phá nhóm cộng đồng →</a></section>
 <Charity scope={scope}/>
 <section data-home-section="organizations" className="clive-org-section"><div className="clive-wrap clive-section">
  <Head kicker="Những đơn vị đồng hành" title="Tổ chức thiện nguyện" href={paths.organizations}/>
  <State result={organizations} label="tổ chức thiện nguyện"
   emptyDetail="Tổ chức sẽ xuất hiện tại đây sau khi được ADMIN xác minh và đủ điều kiện công khai."
   emptyAction={canCreateOrganization&&<a className="clive-link" href={`${paths.organizations}?view=mine&create=1`}>Tạo hồ sơ tổ chức →</a>}>
   <div className="clive-orgs">{organizations.items.map(item=><article key={item.id} className="clive-org" data-live-kind={item.kind} data-live-id={item.id}><Media item={item} scope={scope} logo/><h3>{item.title}</h3>{item.description&&<p className="clive-excerpt">{item.description}</p>}<a className="clive-link" href={item.href}>Xem hồ sơ →</a></article>)}</div>
  </State>
 </div></section>
 <section data-home-section="campaigns" className="clive-wrap clive-section">
  <Head kicker="Hành động vì cộng đồng" title="Chiến dịch thiện nguyện" href={paths.campaigns}/>
  <State result={campaigns} label="chiến dịch thiện nguyện"
   emptyDetail="Chiến dịch sẽ xuất hiện tại đây khi được tổ chức đủ điều kiện công bố."
   emptyAction={canManageCampaigns&&<a className="clive-link" href={`${paths.campaigns}?manage=1`}>Quản lý chiến dịch →</a>}>
   <Rail items={campaigns.items} scope={scope} label="Chiến dịch thiện nguyện"/>
  </State>
 </section>
 <section data-home-section="nova" className="clive-wrap clive-section"><div className="clive-nova"><div><span className="clive-editorial-kicker">Trợ lý thông minh</span><h2>Khám phá cùng Nova</h2><p>Trợ lý giúp bạn tìm hiểu các chức năng và thông tin thiện nguyện.</p></div>{novaEnabled?<a className="clive-primary" href={paths.nova}>Mở Nova →</a>:<small>Hiện chưa khả dụng.</small>}</div></section>
 </div>}
export function HomeLanding(){
 const {auth}=useAuth();
 if(auth.status!=='guest'&&auth.status!=='authenticated')return <div className="cc-live-home"><div className="clive-wrap clive-state" role="status">{auth.status==='loading'?'Đang khởi tạo phiên…':'Chưa thể xác định phiên truy cập.'}{auth.status!=='loading'&&<> <a href="/">Tải lại trang</a></>}</div></div>;
 const scope=auth.status==='authenticated'?auth.sessionId:null;
 const user=auth.status==='authenticated'&&!auth.roles.includes('ADMIN');
 return <Live key={scope??'guest'} scope={scope} canCreateOrganization={user&&auth.permissions.includes('verification.submit')} canManageCampaigns={user}/>;
}
