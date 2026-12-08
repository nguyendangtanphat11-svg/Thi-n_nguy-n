import {useEffect,useState} from 'react';
const units=['Cái','Quyển','Cuốn','Bộ','Chiếc','Đôi','Hộp','Túi','Gói','Thùng','Chai','Kg','Gram','Lít','Suất','Mét','Tấm'];
const conditions=['Mới','Như mới','Đã qua sử dụng - còn tốt','Đã qua sử dụng - có dấu hiệu hao mòn'];
const OTHER='__OTHER__';
export function ChoiceField({name,label,options,initial='',value,onChange,required=true,maxLength=30}:{name?:string;label:string;options:readonly string[];initial?:string;value?:string;onChange?:(value:string)=>void;required?:boolean;maxLength?:number}){
 const [selected,setSelected]=useState(options.includes(initial)?initial:initial?OTHER:'');
 const [custom,setCustom]=useState(initial&&!options.includes(initial)?initial:'');
 const actual=value??(selected===OTHER?custom:selected);
 return <div className="ccma-choice-field"><label>{label}{required?' *':''}<select required={required} value={selected} onChange={e=>{const next=e.target.value;setSelected(next);onChange?.(next===OTHER?custom:next);}}><option value="">Chọn {label.toLowerCase()}</option>{options.map(x=><option key={x} value={x}>{x}</option>)}<option value={OTHER}>Khác</option></select></label>
 {selected===OTHER&&<label>Nhập {label.toLowerCase()} khác<input required maxLength={maxLength} value={custom} onChange={e=>{setCustom(e.target.value);onChange?.(e.target.value);}}/></label>}
 {name&&<input type="hidden" name={name} value={actual}/>}</div>;
}
export function UnitField({name,initial,onChange}:{name?:string;initial?:string;onChange?:(value:string)=>void}){return <ChoiceField label="Đơn vị" options={units} {...(name!==undefined?{name}:{})} {...(initial!==undefined?{initial}:{})} {...(onChange?{onChange}:{})}/>;}
export function ConditionField({initial}:{initial?:string}){return <ChoiceField name="conditionNote" label="Tình trạng vật phẩm" options={conditions} required={false} maxLength={255} {...(initial!==undefined?{initial}:{})}/>;}
const quantityPattern='(?:0|[1-9][0-9]{0,8})(?:[.][0-9]{1,3})?';
export function QuantityField({name,initial='',value,onChange}:{name?:string;initial?:string;value?:string;onChange?:(value:string)=>void}){
 const [local,setLocal]=useState(initial);const actual=value??local;
 return <label>Số lượng *<input name={name} type="text" required inputMode="decimal" pattern={quantityPattern} maxLength={13} value={actual} placeholder="VD: 10 hoặc 2.5" onChange={e=>{const x=e.target.value.replace(',','.');if(/^[0-9]{0,9}(?:[.][0-9]{0,3})?$/.test(x)){setLocal(x);onChange?.(x);}}}/><small className="ccw-muted">Lớn hơn 0; tối đa 3 số thập phân.</small></label>;
}

// QA-MA-004.3

export function DescriptionField({
 required,
 initial='',
 kind='support'
}:{
 required:boolean;
 initial?:string;
 kind?:'support'|'resource';
}){

 const [text,setText]=useState(initial);

 const support=kind==='support';

 return <section className="ccma-intro-field">

  <label>

   <span className="ccma-intro-heading">

    Giới thiệu bài viết
    {required?' *':''}

   </span>

   <small className="ccma-intro-hint">

    {support

     ?'Chia sẻ hoàn cảnh, lý do cần hỗ trợ và mục đích sử dụng vật phẩm.'

     :'Giới thiệu vật phẩm, tình trạng sử dụng và lý do muốn cho tặng.'}

   </small>

   <textarea

    required={required}

    name="description"

    maxLength={4000}

    rows={6}

    value={text}

    onChange={e=>setText(e.target.value)}

    placeholder={support

     ?'Viết câu chuyện và nhu cầu hỗ trợ của bạn...'

     :'Viết nội dung giới thiệu vật phẩm cho tặng...'}

   />

  </label>

  <div className="ccma-intro-footer">

   <small>

    Không ghi địa chỉ riêng, số điện thoại
    hoặc thông tin cá nhân nhạy cảm.

   </small>

   <span className="ccma-count">

    {text.length}/4000

   </span>

  </div>

 </section>;

}

function Preview({file}:{file:File}){const [url,setUrl]=useState('');useEffect(()=>{const u=URL.createObjectURL(file);setUrl(u);return()=>URL.revokeObjectURL(u);},[file]);return url?(file.type==='video/mp4'?<video src={url} controls playsInline preload="metadata"/>:<img src={url} alt="Ảnh vật phẩm xem trước"/>):null;}
export function MutualAidMediaPicker({files,onChange,disabled,enabled,video,progress}:{files:File[];onChange:(files:File[])=>void;disabled:boolean;enabled:boolean;video:boolean;progress:number}){
 const [error,setError]=useState('');
 function add(next:File[]){const all=[...files,...next];if(all.length>10||all.filter(f=>f.type==='video/mp4').length>1||all.some(f=>!['image/jpeg','image/png',...(video?['video/mp4']:[])].includes(f.type)||f.size<1||f.size>(f.type==='video/mp4'?100:8)*1024*1024)){setError('Tối đa 10 tệp, ảnh JPEG/PNG 8 MiB mỗi tệp; tối đa một MP4 100 MiB nếu video khả dụng.');return;}setError('');onChange(all);}
 return <fieldset className="ccma-form-section" disabled={disabled||!enabled}><legend>Thêm vào bài viết</legend><p className="ccw-muted">Chỉ chọn ảnh/video vật phẩm, không chứa khuôn mặt, địa chỉ riêng, giấy tờ hoặc thông tin nhạy cảm. Chỉ công khai tệp khi bạn đã đồng ý.</p>
 {!enabled?<p role="status">Upload chưa được bật hoặc chưa đủ cấu hình lưu trữ.</p>:<div className="ccma-media-chooser"><label className="ccma-media-button"><svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 17 6-6 4 4 3-3 5 5"/></svg> Chọn ảnh<input type="file" accept="image/jpeg,image/png" multiple onChange={e=>{add(Array.from(e.currentTarget.files??[]));e.currentTarget.value='';}}/></label><label className="ccma-media-button"><svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="5" width="12" height="14" rx="3"/><path d="m15 10 6-4v12l-6-4"/></svg> Chọn video<input type="file" accept="video/mp4" disabled={!video||disabled} onChange={e=>{add(Array.from(e.currentTarget.files??[]));e.currentTarget.value='';}}/></label>{!video&&<small className="ccw-muted">Video chưa khả dụng trong cấu hình hiện tại.</small>}</div>}
 <small className="ccw-muted">{files.length}/10 tệp · Ảnh tối đa 8 MiB · MP4 tối đa 100 MiB, 5 phút (nếu bật).</small>{error&&<p role="alert" className="ccma-feedback">{error}</p>}
 {files.length>0&&<div className="ccma-media-grid">{files.map((f,i)=><article key={`${f.name}:${f.lastModified}:${i}`}><Preview file={f}/><small>{f.type==='video/mp4'?'Video':'Ảnh'} {i+1} · {i<progress?'Đã tải lên':'Xem trước trên máy'}</small>{!disabled&&<button type="button" className="ccw-button ccw-outline" onClick={()=>onChange(files.filter((_,j)=>j!==i))}>Gỡ</button>}</article>)}</div>}
 </fieldset>;
}
