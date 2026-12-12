import './organization-marketplace-v2.css';

export function OrganizationMarketplaceNav({active,canManage=false}:{active:'organizations'|'campaigns';canManage?:boolean}){
  return <nav className="ccorg-v2-nav" aria-label="Khám phá tổ chức và chiến dịch">
    <div className="ccorg-v2-tabs">
      <a href="/campaigns" aria-current={active==='campaigns'?'page':undefined}>Chiến dịch</a>
      <a href="/organizations?view=discover" aria-current={active==='organizations'?'page':undefined}>Tổ chức</a>
    </div>
    {canManage&&<a className="ccorg-v2-mine" href="/organizations?view=mine">Tổ chức của tôi</a>}
  </nav>;
}

export function DirectoryPager({page,previous,next,onPrevious,onNext}:{page:number;previous:boolean;next:string|null|undefined;onPrevious:()=>void;onNext:(cursor:string)=>void}){
  return <nav className="ccorg-v2-pager" aria-label="Phân trang danh mục">
    <button type="button" disabled={!previous} onClick={onPrevious}>← Trang trước</button>
    <span aria-live="polite">Trang {page}</span>
    <button type="button" disabled={!next} onClick={()=>{if(next)onNext(next);}}>Trang sau →</button>
  </nav>;
}
