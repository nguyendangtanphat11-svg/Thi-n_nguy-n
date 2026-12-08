import { useEffect, useRef, useState, type FormEvent } from 'react';
import { groupApi } from './group-api';
import type { GroupCategory, GroupPolicy, GroupVisibility, GroupSummary } from './group.types';
import { isId } from '../community/workspace-api';
import { getApiErrorMessage } from '../../services/api-error';
import './groups.css';
import './create-group.css';

export function CreateGroupForm(props: {scope:string; onCreated:(group:GroupSummary)=>void; onCancel:()=>void}) {
 return <ScopedForm key={props.scope} {...props}/>;
}
function ScopedForm({scope,onCreated,onCancel}:{scope:string;onCreated:(group:GroupSummary)=>void;onCancel:()=>void}) {
 const [name,setName]=useState(''),[description,setDescription]=useState(''),[categoryId,setCategory]=useState(''),[areaId,setArea]=useState('');
 const [visibility,setVisibility]=useState<GroupVisibility>('PRIVATE');
 const [joinPolicy,setJoinPolicy]=useState<GroupPolicy>('REVIEW_REQUIRED'),[postPolicy,setPostPolicy]=useState<GroupPolicy>('REVIEW_REQUIRED');
 const [categories,setCategories]=useState<GroupCategory[]>([]),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0),[loadError,setLoadError]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[created,setCreated]=useState<GroupSummary|null>(null);
 const lock=useRef(false),live=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{const a=new AbortController();setLoading(true);setLoadError('');setCategories([]);setCategory('');
 void groupApi.categories(scope,a.signal).then(rows=>{if(!a.signal.aborted)setCategories(rows);}).catch(e=>{if(!a.signal.aborted)setLoadError(getApiErrorMessage(e));}).finally(()=>{if(!a.signal.aborted)setLoading(false);});return()=>a.abort();},[scope,retry]);
 const clean=(v:string)=>!v.includes('\0')&&!/[\uD800-\uDFFF]/u.test(v);
 const valid=!!name.trim()&&name.trim().length<=200&&description.trim().length<=5000&&clean(name)&&clean(description)&&categories.some(c=>c.id===categoryId)&&(!areaId.trim()||isId(areaId.trim()));
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current||loading||!valid||created)return;lock.current=true;setBusy(true);setError('');
 try{const group=await groupApi.create(scope,{name:name.trim(),description:description.trim()||null,categoryId,areaId:areaId.trim()||null,visibility,joinPolicy:visibility==='PRIVATE'?'REVIEW_REQUIRED':joinPolicy,postPolicy});if(live.current)setCreated(group);}
 catch(e){if(live.current)setError(getApiErrorMessage(e)+' Nếu kết quả chưa rõ, hãy kiểm tra Nhóm của tôi trước khi gửi lại.');}finally{lock.current=false;if(live.current)setBusy(false);}}
 if(created)return <section className="ccw-panel ccw-stack"><h2>Đã tạo nhóm</h2><p role="status">{created.name}</p><button type="button" className="ccw-button ccw-primary" onClick={()=>onCreated(created)}>Về danh sách nhóm của tôi</button></section>;
 return <section className="ccw-panel cc-group-create"><h2>Tạo nhóm cộng đồng</h2><p className="ccw-muted">Bạn sẽ trở thành chủ sở hữu nhóm sau khi tạo thành công.</p>
 {loadError&&<p role="alert" className="ccw-error">{loadError} <button type="button" disabled={busy||loading} onClick={()=>setRetry(n=>n+1)}>Thử lại</button></p>}
 <form className="ccw-form" onSubmit={submit}><fieldset disabled={busy||loading}>
 <label>Tên nhóm *<input required maxLength={200} value={name} onChange={e=>setName(e.target.value)} placeholder="Nhập tên nhóm"/></label>
 <label>Mô tả<textarea maxLength={5000} rows={4} value={description} onChange={e=>setDescription(e.target.value)}/><small>{description.length}/5000</small></label>
 <label>Danh mục *<select required value={categoryId} onChange={e=>setCategory(e.target.value)}><option value="">{loading?'Đang tải…':'Chọn danh mục'}</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 {!loading&&!loadError&&!categories.length&&<p role="status">Chưa có danh mục khả dụng.</p>}
 <label>Mã khu vực (không bắt buộc)<input inputMode="numeric" maxLength={20} value={areaId} onChange={e=>setArea(e.target.value)}/></label>
 {areaId.trim()&&!isId(areaId.trim())&&<p role="alert">Mã khu vực không hợp lệ.</p>}
 <label>Quyền riêng tư<select value={visibility} onChange={e=>{const v=e.target.value==='PUBLIC'?'PUBLIC':'PRIVATE';setVisibility(v);if(v==='PRIVATE')setJoinPolicy('REVIEW_REQUIRED');}}><option value="PRIVATE">Riêng tư</option><option value="PUBLIC">Công khai</option></select></label>
 <p className="ccw-muted">{visibility==='PRIVATE'?'Chỉ thành viên được phép xem bài viết riêng tư.':'Nhóm có thể xuất hiện trong trang khám phá công khai.'}</p>
 <label>Chính sách tham gia<select disabled={visibility==='PRIVATE'} value={joinPolicy} onChange={e=>setJoinPolicy(e.target.value==='DIRECT'?'DIRECT':'REVIEW_REQUIRED')}><option value="REVIEW_REQUIRED">Yêu cầu xét duyệt</option><option value="DIRECT">Tham gia trực tiếp</option></select></label>
 <label>Chính sách bài viết<select value={postPolicy} onChange={e=>setPostPolicy(e.target.value==='DIRECT'?'DIRECT':'REVIEW_REQUIRED')}><option value="REVIEW_REQUIRED">Duyệt trước khi đăng</option><option value="DIRECT">Đăng trực tiếp</option></select></label>
 </fieldset>{error&&<p role="alert" className="ccw-error">{error}</p>}
 <div className="cc-group-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={onCancel}>Hủy</button><button type="submit" className="ccw-button ccw-primary" disabled={busy||loading||!valid}>{busy?'Đang tạo…':'Tạo nhóm'}</button></div></form></section>;
}
