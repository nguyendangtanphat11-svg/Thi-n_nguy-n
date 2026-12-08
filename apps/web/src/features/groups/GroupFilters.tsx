import { useId, useState, type FormEvent } from 'react';
import type { GroupCategory, GroupFilters as Filters } from './group.types';
import { isId } from '../community/workspace-api';
export function GroupFilters({categories,busy,onApply}: {categories:GroupCategory[];busy:boolean;onApply:(filters:Filters)=>void}) {
 const [q,setQ]=useState(''),[category,setCategory]=useState(''),[area,setArea]=useState(''),[expanded,setExpanded]=useState(false);
 const [applied,setApplied]=useState<Filters>({});const panelId=useId();
 const invalid=!!area.trim()&&!isId(area.trim());
 const count=Number(!!applied.categoryId)+Number(!!applied.areaId);
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy||invalid)return;const filters:Filters={...(q.trim()?{q:q.trim()}:{}),...(category?{categoryId:category}:{}),...(area.trim()?{areaId:area.trim()}: {})};setApplied(filters);onApply(filters);setExpanded(false);}
 return <form className="ccw-form ccgl-filters" onSubmit={submit}>
  <div className="ccgl-search-row">
   <input type="search" aria-label="Tên nhóm" maxLength={200} value={q} onChange={e=>setQ(e.target.value)} placeholder="Tìm kiếm nhóm…"/>
   <button className="ccw-button ccw-outline" disabled={busy||invalid}>Tìm</button>
   <button type="button" className="ccw-button ccw-outline" aria-expanded={expanded} aria-controls={panelId} onClick={()=>setExpanded(v=>!v)}>Bộ lọc{count?` (${count})`:''}</button>
  </div>
  <div id={panelId} hidden={!expanded}>
   <div className="ccgl-filter-fields">
    <label>Danh mục<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">Tất cả danh mục</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label>Mã khu vực (không bắt buộc)<input inputMode="numeric" maxLength={20} value={area} onChange={e=>setArea(e.target.value)}/></label>
    <div className="cc-group-actions"><button className="ccw-button ccw-primary" disabled={busy||invalid}>Áp dụng</button><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>{setQ('');setCategory('');setArea('');setApplied({});onApply({});setExpanded(false);}}>Đặt lại</button></div>
   </div>
  </div>
  {invalid&&<small role="alert">Mã khu vực không hợp lệ. Mở bộ lọc để chỉnh sửa.</small>}
 </form>;
}
