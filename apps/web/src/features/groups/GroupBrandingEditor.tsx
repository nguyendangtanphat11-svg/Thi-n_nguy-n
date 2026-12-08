import { useEffect, useRef, useState } from 'react';
import { getApiErrorMessage } from '../../services/api-error';
import { groupMediaApi, type GroupMediaSlot } from './group-media-api';
import type { GroupDetail } from './group.types';
import './group-branding.css';

const label = (slot:GroupMediaSlot) => slot==='avatar'?'ảnh đại diện':'ảnh bìa';

// QA-GROUP-003

function SlotEditor({
  scope,group,slot,disabled,onChanged,onClose
}:{
  scope:string;
  group:GroupDetail;
  slot:GroupMediaSlot;
  disabled:boolean;
  onChanged:()=>void;
  onClose:()=>void;
}){

  const [file,setFile]=useState<File|null>(null);
  const [source,setSource]=useState('');
  const [ready,setReady]=useState(false);

  const [x,setX]=useState(50);
  const [y,setY]=useState(50);

  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [confirmRemove,setConfirmRemove]=useState(false);

  const dialog=useRef<HTMLDialogElement>(null);
  const picker=useRef<HTMLInputElement>(null);
  const image=useRef<HTMLImageElement>(null);

  const flight=useRef<AbortController|null>(null);

  const drag=useRef<{
    pointer:number;
    startX:number;
    startY:number;
    x:number;
    y:number;
    overflowX:number;
    overflowY:number;
  }|null>(null);

  const existing=slot==='avatar'
    ?group.avatarMediaId
    :group.coverMediaId;

  const blocked=disabled||busy;

  const clamp=(n:number)=>
    Math.max(0,Math.min(100,n));

  useEffect(()=>{

    const element=dialog.current;

    if(element&&!element.open){
      element.showModal();
    }

    return ()=>{
      flight.current?.abort();
      flight.current=null;

      if(element?.open)element.close();
    };

  },[]);

  useEffect(()=>{

    if(!file){
      setSource('');
      return;
    }

    const url=URL.createObjectURL(file);

    setSource(url);

    return ()=>URL.revokeObjectURL(url);

  },[file]);

  function choose(next:File|null){

    if(!next)return;

    setError('');

    const max=(slot==='avatar'?2:5)*1024*1024;

    if(!['image/jpeg','image/png'].includes(next.type)){
      setError('Vui lòng chọn ảnh JPG hoặc PNG.');
      return;
    }

    if(next.size>max||next.size===0){
      setError('Dung lượng ảnh không hợp lệ.');
      return;
    }

    setReady(false);
    setSource('');
    setFile(next);
    setX(50);
    setY(50);
    setConfirmRemove(false);

  }

  async function run(
    work:(signal:AbortSignal)=>Promise<void>
  ){

    if(disabled||flight.current)return;

    const controller=new AbortController();

    flight.current=controller;

    setBusy(true);
    setError('');

    try{

      await work(controller.signal);

    }catch(e){

      if(!controller.signal.aborted){
        setError(getApiErrorMessage(e));
      }

    }finally{

      if(flight.current===controller){
        flight.current=null;
        setBusy(false);
      }

    }

  }

  function save(){

    if(!file||!ready||confirmRemove)return;

    const selected=file;

    void run(async signal=>{

      // Prepare the final crop only when saving.
      const prepared=await groupMediaApi.prepare(
        scope,slot,selected,
        {enabled:true,x,y},
        signal
      );

      const mediaId=await groupMediaApi.upload(
        scope,slot,prepared,signal
      );

      await groupMediaApi.update(
        scope,group.id,slot,mediaId,signal
      );

      if(!signal.aborted){
        onChanged();
        onClose();
      }

    });

  }

  function remove(){

    if(!existing||!confirmRemove)return;

    void run(async signal=>{

      await groupMediaApi.update(
        scope,group.id,slot,null,signal
      );

      if(!signal.aborted){
        onChanged();
        onClose();
      }

    });

  }

  return <dialog
    ref={dialog}
    className="ccgb-modal"
    aria-label={'Cập nhật '+label(slot)}
    onCancel={e=>{
      e.preventDefault();
      if(!busy)onClose();
    }}
  >

    <header className="ccgb-modal-header">

      <h2>Cập nhật {label(slot)}</h2>

      <button
        type="button"
        className="ccgb-modal-close"
        aria-label="Đóng"
        disabled={busy}
        onClick={onClose}
      >
        ×
      </button>

    </header>

    <div className="ccgb-modal-body">

      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png"
        hidden
        disabled={blocked}
        onChange={e=>{
          choose(e.currentTarget.files?.[0]??null);
          e.currentTarget.value='';
        }}
      />

      <button
        type="button"
        className="ccgb-select-photo"
        disabled={blocked}
        onClick={()=>picker.current?.click()}
      >
        {file?'Chọn ảnh khác':'+ Tải ảnh lên'}
      </button>

      {source?

        <div className="ccgb-crop-area">

          <p className="ccgb-crop-hint">
            Kéo ảnh để điều chỉnh vị trí hiển thị
          </p>

          <div
            className={
              'ccgb-live-crop ccgb-live-'+slot
            }
            tabIndex={blocked?-1:0}
            aria-label="Vùng cắt ảnh. Dùng phím mũi tên để điều chỉnh."

            onKeyDown={e=>{

              if(blocked||!ready)return;

              const step=e.shiftKey?10:2;

              switch(e.key){

                case 'ArrowLeft':
                  setX(n=>clamp(n-step));
                  break;

                case 'ArrowRight':
                  setX(n=>clamp(n+step));
                  break;

                case 'ArrowUp':
                  setY(n=>clamp(n-step));
                  break;

                case 'ArrowDown':
                  setY(n=>clamp(n+step));
                  break;

                default:return;

              }

              e.preventDefault();

            }}

            onPointerDown={e=>{

              if(blocked||!ready||!image.current)return;

              if(!e.isPrimary||e.button!==0)return;

              const img=image.current;
              const box=e.currentTarget.getBoundingClientRect();

              const scale=Math.max(
                box.width/img.naturalWidth,
                box.height/img.naturalHeight
              );

              drag.current={
                pointer:e.pointerId,
                startX:e.clientX,
                startY:e.clientY,
                x,y,
                overflowX:Math.max(
                  0,img.naturalWidth*scale-box.width
                ),
                overflowY:Math.max(
                  0,img.naturalHeight*scale-box.height
                )
              };

              e.currentTarget.setPointerCapture(e.pointerId);

            }}

            onPointerMove={e=>{

              const d=drag.current;

              if(!d||d.pointer!==e.pointerId||blocked)return;

              if(d.overflowX>0){
                setX(clamp(
                  d.x-(e.clientX-d.startX)
                  /d.overflowX*100
                ));
              }

              if(d.overflowY>0){
                setY(clamp(
                  d.y-(e.clientY-d.startY)
                  /d.overflowY*100
                ));
              }

            }}

            onPointerUp={()=>{drag.current=null;}}
            onPointerCancel={()=>{drag.current=null;}}
            onLostPointerCapture={()=>{drag.current=null;}}

          >

            <img
              key={source}
              ref={image}
              src={source}
              alt={'Xem trước '+label(slot)}
              draggable={false}
              style={{objectPosition:`${x}% ${y}%`}}
              onLoad={()=>setReady(true)}
              onError={()=>{
                setReady(false);
                setError('Không thể đọc ảnh đã chọn.');
              }}
            />

          </div>

          <div className="ccgb-crop-tools">

            <button
              type="button"
              disabled={blocked}
              onClick={()=>{setX(50);setY(50);}}
            >
              Căn giữa ảnh
            </button>

            <small>
              {slot==='avatar'?'Tỷ lệ 1:1':'Tỷ lệ 3:1'}
            </small>

          </div>

        </div>

      :

        <div className="ccgb-upload-placeholder">

          <strong>Chọn {label(slot)} mới</strong>

          <small>
            JPG hoặc PNG · Tối đa
            {' '}{slot==='avatar'?'2':'5'} MB
          </small>

        </div>

      }

      {error&&<p className="ccw-error" role="alert">
        {error}
      </p>}

      {busy&&<p role="status">
        Đang xử lý thay đổi...
      </p>}

      {confirmRemove&&
        <div className="ccgb-remove-confirm">

          <p>Bạn muốn gỡ {label(slot)} hiện tại?</p>

          <button type="button"
            className="ccw-button ccw-danger"
            disabled={blocked}
            onClick={remove}>
            Xác nhận gỡ
          </button>

          <button type="button"
            className="ccw-button ccw-outline"
            disabled={blocked}
            onClick={()=>setConfirmRemove(false)}>
            Hủy
          </button>

        </div>
      }

    </div>

    <footer className="ccgb-modal-footer">

      {existing&&!confirmRemove&&
        <button
          type="button"
          className="ccgb-remove-link"
          disabled={blocked}
          onClick={()=>setConfirmRemove(true)}
        >
          Gỡ ảnh hiện tại
        </button>
      }

      <div className="ccgb-footer-actions">

        <button
          type="button"
          className="ccw-button ccw-outline"
          disabled={busy}
          onClick={onClose}
        >
          Hủy
        </button>

        <button
          type="button"
          className="ccw-button ccw-primary"
          disabled={blocked||!file||!ready||confirmRemove}
          onClick={save}
        >
          {busy?'Đang lưu…':'Lưu thay đổi'}
        </button>

      </div>

    </footer>

  </dialog>;

}

export function GroupBrandingEditor({scope,group,disabled,onChanged,initialSlot,onClose}:{scope:string;group:GroupDetail;disabled:boolean;onChanged:()=>void;initialSlot?:GroupMediaSlot;onClose?:()=>void}) {
  const [slot,setSlot]=useState<GroupMediaSlot|null>(initialSlot??null);
  if(group.membership?.status!=='ACTIVE'||group.adminCapabilities?.settings!==true)return null;
  if(slot)return <SlotEditor key={slot} scope={scope} group={group} slot={slot} disabled={disabled} onChanged={onChanged} onClose={()=>{setSlot(null);onClose?.();}}/>;
  return <div className="cc-group-actions ccgb-actions"><button type="button" className="ccw-button ccw-outline" disabled={disabled} onClick={()=>setSlot('avatar')}>Chỉnh sửa ảnh đại diện</button><button type="button" className="ccw-button ccw-outline" disabled={disabled} onClick={()=>setSlot('cover')}>Chỉnh sửa ảnh bìa</button></div>;
}
