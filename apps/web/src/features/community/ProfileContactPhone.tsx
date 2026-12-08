// QA-PROFILE-004-FIX.02

import {
  useEffect,
  useState,
  useRef
} from 'react';

import {request} from './workspace-api';

import {getApiErrorMessage}
  from '../../services/api-error';

function parsePhone(value:unknown):string{

  if(!value||typeof value!=='object'){
    throw new Error('Dữ liệu không hợp lệ.');
  }

  const phone=(value as {
    phone?:unknown
  }).phone;

  if(phone===null)return '';

  if(
    typeof phone==='string'&&
    /^\+?[0-9]{8,15}$/.test(phone)
  ){
    return phone;
  }

  throw new Error('Dữ liệu không hợp lệ.');

}

export default function ProfileContactPhone({
  scope
}:{
  scope:string;
}){

  const [phone,setPhone]=useState('');
  const [saved,setSaved]=useState('');
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [revision,reload]=useState(0);

  const lock=useRef<AbortController|null>(null);

  useEffect(()=>{

    const controller=new AbortController();

    setReady(false);
    setError('');

    void request(
      '/me/profile/contact-phone',
      scope,
      'GET',
      undefined,
      controller.signal
    ).then(value=>{

      if(controller.signal.aborted)return;

      const current=parsePhone(value);

      setPhone(current);
      setSaved(current);
      setReady(true);

    }).catch(error=>{

      if(!controller.signal.aborted){
        setError(getApiErrorMessage(error));
      }

    });

    return ()=>{
      controller.abort();
      lock.current?.abort();
      lock.current=null;
    };

  },[scope,revision]);

  async function save(){

    if(!ready||lock.current)return;

    const normalized=phone.trim()
      .replace(/[\s().-]/g,'');

    if(
      normalized&&
      !/^\+?[0-9]{8,15}$/.test(normalized)
    ){
      setError('Số điện thoại không hợp lệ.');
      return;
    }

    const controller=new AbortController();

    lock.current=controller;

    setBusy(true);
    setError('');
    setNotice('');

    try{

      const result=await request(
        '/me/profile/contact-phone',
        scope,
        'PATCH',
        {phone:normalized||null},
        controller.signal
      );

      if(controller.signal.aborted)return;

      const current=parsePhone(result);

      setPhone(current);
      setSaved(current);
      setNotice('Đã cập nhật số điện thoại.');
      window.dispatchEvent(new Event('cc:profile-contact-phone-changed'));

    }catch(error){

      if(!controller.signal.aborted){
        setError(getApiErrorMessage(error));
      }

    }finally{

      if(lock.current===controller){
        lock.current=null;
        setBusy(false);
      }

    }

  }

  return <div style={{
    display:'grid',
    gap:8,
    minWidth:0
  }}>

    <label>
      Số điện thoại liên hệ

      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={20}
        value={phone}
        disabled={!ready||busy}
        placeholder="Nhập số điện thoại"
        onChange={e=>{
          setPhone(e.target.value);
          setNotice('');
          setError('');
        }}
        onKeyDown={e=>{
          if(e.key==='Enter'){
            e.preventDefault();
            void save();
          }
        }}
        style={{
          width:'100%',
          background:'#fff',
          font:'inherit'
        }}
      />

    </label>

    <small className="ccp-hint">
      Số liên hệ chỉ hiển thị với bạn.
      Không dùng để đăng nhập.
    </small>

    {!ready&&!error&&
      <small role="status">
        Đang tải thông tin liên hệ...
      </small>
    }

    {error&&
      <small role="alert" style={{
        color:'#b42318'
      }}>
        {error}
      </small>
    }

    {notice&&
      <small role="status" style={{
        color:'#16654c'
      }}>
        {notice}
      </small>
    }

    {!ready&&error&&
      <button
        type="button"
        onClick={()=>reload(n=>n+1)}
      >
        Tải lại
      </button>
    }

    <button
      type="button"
      className="ccw-button ccw-primary"
      disabled={!ready||busy||phone===saved}
      onClick={()=>void save()}
      style={{
        width:'100%',
        borderRadius:8,
        minHeight:40,
        background:'#16654c',
        color:'#fff'
      }}
    >
      {busy?'Đang lưu…':'Lưu số điện thoại'}
    </button>

  </div>;

}
// QA-PROFILE-004-FIX.04

import {useSyncExternalStore} from 'react';

import {sessionManager}
  from '../auth/session-manager';

function ContactPhoneValue({
  scope
}:{
  scope:string;
}){

  const [phone,setPhone]=
    useState<string|null>(null);

  const [loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(false);
  const [revision,refresh]=useState(0);

  useEffect(()=>{

    function changed(){
      refresh(n=>n+1);
    }

    window.addEventListener(
      'cc:profile-contact-phone-changed',
      changed
    );

    return ()=>{
      window.removeEventListener(
        'cc:profile-contact-phone-changed',
        changed
      );
    };

  },[]);

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setFailed(false);
    setPhone(null);

    void request(
      '/me/profile/contact-phone',
      scope,
      'GET',
      undefined,
      controller.signal
    ).then(value=>{

      if(controller.signal.aborted)return;

      if(!value||typeof value!=='object'){
        throw new Error('Invalid phone response');
      }

      const number=(value as {
        phone?:unknown
      }).phone;

      if(
        number!==null&&
        (
          typeof number!=='string'||
          !/^\+?[0-9]{8,15}$/.test(number)
        )
      ){
        throw new Error('Invalid phone response');
      }

      setPhone(number);

    }).catch(()=>{

      if(!controller.signal.aborted){
        setFailed(true);
      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return ()=>controller.abort();

  },[scope,revision]);

  if(loading){
    return <span role="status">
      Đang tải...
    </span>;
  }

  if(failed){
    return <span>
      Không thể tải số điện thoại.
      {' '}
      <button
        type="button"
        onClick={()=>refresh(n=>n+1)}
      >
        Thử lại
      </button>
    </span>;
  }

  return <span>
    {phone||'Chưa cập nhật'}
  </span>;

}

export function ProfileContactPhoneValue({
  userId
}:{
  userId:string;
}){

  const auth=useSyncExternalStore(
    sessionManager.subscribe,
    sessionManager.getSnapshot
  ).auth;

  if(
    auth.status!=='authenticated'||
    auth.userId!==userId
  ){
    return null;
  }

  return <ContactPhoneValue
    key={auth.sessionId+':'+userId}
    scope={auth.sessionId}
  />;

}
