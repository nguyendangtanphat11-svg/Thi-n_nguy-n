import {useEffect,useRef,useState} from 'react';
import {request} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';

type FollowState={
  organizationId:string;
  following:boolean;
  followerCount:number|null;
};

function parseFollow(
  value:unknown,
  id:string
):FollowState{
  if(!value||typeof value!=='object'){
    throw new Error('Invalid follow response');
  }

  const v=value as Record<string,unknown>;

  if(
    v.organizationId!==id||
    typeof v.following!=='boolean'||
    (
      v.followerCount!==null&&
      (
        typeof v.followerCount!=='number'||
        !Number.isSafeInteger(v.followerCount)||
        v.followerCount<0
      )
    )
  ){
    throw new Error('Invalid follow response');
  }

  return v as FollowState;
}

export default function OrganizationFollow({
  id,scope
}:{
  id:string;
  scope:string;
}){
  const [state,setState]=useState<FollowState>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [revision,reload]=useState(0);

  const active=useRef<AbortController|null>(null);
  const path='/organizations/'+id+'/follow';

  useEffect(()=>{
    const controller=new AbortController();

    setState(undefined);
    setError('');

    void request(
      path+'-status',
      scope,'GET',undefined,controller.signal
    ).then(value=>{
      const parsed=parseFollow(value,id);

      if(!controller.signal.aborted){
        setState(parsed);
      }
    }).catch(reason=>{
      if(!controller.signal.aborted){
        setError(getApiErrorMessage(reason));
      }
    });

    return()=>controller.abort();
  },[id,path,scope,revision]);

  useEffect(()=>()=>active.current?.abort(),[]);

  async function toggle(){
    if(!state||active.current)return;

    const controller=new AbortController();
    active.current=controller;

    setBusy(true);
    setError('');

    try{
      const result=await request(
        path,
        scope,
        state.following?'DELETE':'PUT',
        undefined,
        controller.signal
      );

      const parsed=parseFollow(result,id);

      if(!controller.signal.aborted){
        setState(parsed);
      }
    }catch(reason){
      if(!controller.signal.aborted){
        setState(undefined);
        setError(getApiErrorMessage(reason));
      }
    }finally{
      if(active.current===controller){
        active.current=null;

        if(!controller.signal.aborted){
          setBusy(false);
        }
      }
    }
  }

  if(error)return <div className="org-follow-error">
    <small role="alert">{error}</small>

    <button type="button"
      className="orgv5-share"
      disabled={busy}
      onClick={()=>reload(n=>n+1)}>
      Thử lại
    </button>
  </div>;

  if(!state)return <button
    type="button"
    className="orgv5-share"
    disabled>
    Đang tải...
  </button>;

  return <div className="org-follow">
    <button
      type="button"
      className={
        'org-follow-button'+
        (state.following?' is-following':'')
      }
      aria-pressed={state.following}
      disabled={busy||state.followerCount===null}
      onClick={()=>void toggle()}>

      {busy?'Đang xử lý...':
        state.following?'✓ Đang theo dõi':'+ Theo dõi'}
    </button>

    {state.followerCount!==null&&
      <span className="org-follow-count" aria-live="polite">
        {state.followerCount.toLocaleString('vi-VN')} người theo dõi
      </span>}
  </div>;
}