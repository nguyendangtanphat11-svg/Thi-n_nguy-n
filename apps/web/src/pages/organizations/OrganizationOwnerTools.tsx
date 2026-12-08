import {useEffect,useRef,useState} from 'react';
import {request} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';
import OrganizationBranding from './OrganizationBranding';

type OwnerProfile={
  id:string;
  name:string;
  description:string|null;
  updatedAt:string;
  status:'APPROVED';
};

function parseOwner(
  value:unknown,
  id:string
):OwnerProfile{
  if(!value||typeof value!=='object'){
    throw new Error('Invalid organization profile');
  }

  const v=value as Record<string,unknown>;

  if(
    v.id!==id||
    v.status!=='APPROVED'||
    typeof v.name!=='string'||
    (v.description!==null&&typeof v.description!=='string')||
    typeof v.updatedAt!=='string'||
    !Number.isFinite(Date.parse(v.updatedAt))
  ){
    throw new Error('Invalid organization profile');
  }

  return v as OwnerProfile;
}

export default function OrganizationOwnerTools({
  id,scope
}:{
  id:string;
  scope:string;
}){
  const [profile,setProfile]=useState<OwnerProfile>();
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState<'info'|'media'|'manage'>('info');

  const [name,setName]=useState('');
  const [description,setDescription]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  const active=useRef<AbortController|null>(null);

  const path='/me/organizations/'+id+'/presentation';

  useEffect(()=>{
    const controller=new AbortController();

    void request(
      path,scope,'GET',undefined,controller.signal
    ).then(value=>{
      const p=parseOwner(value,id);

      if(!controller.signal.aborted){
        setProfile(p);
        setName(p.name);
        setDescription(p.description??'');
      }
    }).catch(()=>{
      if(!controller.signal.aborted)setProfile(undefined);
    });

    return()=>controller.abort();
  },[path,id,scope]);

  useEffect(()=>()=>active.current?.abort(),[]);

  async function save(){
    if(!profile||active.current||
      !name.trim()||!confirmed)return;

    const controller=new AbortController();
    active.current=controller;

    setBusy(true);
    setError('');

    try{
      const value=await request(
        path,scope,'PATCH',
        {
          name:name.trim(),
          description:description.trim(),
          expectedUpdatedAt:profile.updatedAt
        },
        controller.signal
      );

      parseOwner(value,id);

      if(!controller.signal.aborted){
        window.location.reload();
      }
    }catch(reason){
      if(!controller.signal.aborted){
        setError(getApiErrorMessage(reason));
      }
    }finally{
      if(active.current===controller){
        active.current=null;

        if(!controller.signal.aborted)setBusy(false);
      }
    }
  }

  if(!profile)return null;

  return <div className="orgv5-owner-tools">
    <button
      type="button"
      className="orgv2-primary"
      aria-expanded={open}
      disabled={busy}
      onClick={()=>setOpen(value=>!value)}>
      {open?'Đóng quản lý':'Quản lý tổ chức'}
    </button>

    {open&&<section className="orgv5-owner-panel">
      <div className="orgv5-owner-heading">
        <h2>Quản lý trang tổ chức</h2>
        <small>Dành cho chủ sở hữu</small>
      </div>

      <nav className="orgv5-owner-tabs"
        aria-label="Quản lý tổ chức">
        <button type="button"
          disabled={busy}
          aria-pressed={tab==='info'}
          onClick={()=>setTab('info')}>
          Thông tin
        </button>

        <button type="button"
          disabled={busy}
          aria-pressed={tab==='media'}
          onClick={()=>setTab('media')}>
          Hình ảnh
        </button>

        <button type="button"
          disabled={busy}
          aria-pressed={tab==='manage'}
          onClick={()=>setTab('manage')}>
          Hoạt động
        </button>
      </nav>

      {tab==='info'&&
        <form className="orgv5-owner-form"
          onSubmit={event=>{
            event.preventDefault();
            void save();
          }}>

          <label>
            Tên tổ chức
            <input
              required
              maxLength={200}
              value={name}
              disabled={busy}
              onChange={e=>setName(e.target.value)}
            />
          </label>

          <label>
            Giới thiệu công khai
            <textarea
              rows={5}
              maxLength={4000}
              value={description}
              disabled={busy}
              onChange={e=>setDescription(e.target.value)}
            />
            <small>{description.length}/4000</small>
          </label>

          <label className="orgv5-owner-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={e=>setConfirmed(e.target.checked)}
            />
            Tôi đồng ý hiển thị nội dung này công khai
            trong môi trường thử nghiệm.
          </label>

          {error&&<p role="alert">{error}</p>}

          <button
            type="submit"
            className="orgv2-primary"
            disabled={
              busy||!confirmed||!name.trim()||
              (
                name.trim()===profile.name&&
                description.trim()===(profile.description??'')
              )
            }>
            {busy?'Đang lưu...':'Lưu thay đổi'}
          </button>
        </form>}

      {tab==='media'&&
        <OrganizationBranding
          scope={scope}
          id={id}
          name={profile.name}
          updatedAt={profile.updatedAt}
          onChanged={()=>window.location.reload()}
        />}

      {tab==='manage'&&
        <div className="orgv5-owner-links">
          <a href="/campaigns">
            Quản lý chiến dịch
            <span>›</span>
          </a>

          <a href="/organization-memberships">
            Quản lý thành viên
            <span>›</span>
          </a>

          <a href="/organization-resources">
            Quản lý nguồn lực
            <span>›</span>
          </a>

          <a href="/organization-dashboard">
            Tổng quan tổ chức
            <span>›</span>
          </a>

          <a href="/campaign-progress">
            Tiến độ và báo cáo
            <span>›</span>
          </a>
        </div>}
    </section>}
  </div>;
}
