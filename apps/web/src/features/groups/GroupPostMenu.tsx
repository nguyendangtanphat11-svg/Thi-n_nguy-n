// QA-GROUP-005-FIX.02

import {
  groupAdminApi as quickAdminApi,
  findQuickGroupMember,
  restrictQuickGroupMember
} from './group-admin-api';

import type {
  ModerationDetail as QuickModerationDetail
} from './group-admin.types';

import {useEffect,useRef,useState} from 'react';
import type {GroupPost} from './group-detail.types';
import type {GroupDetail} from './group.types';
import {groupDetailApi} from './group-detail-api';
import {getApiErrorMessage} from '../../services/api-error';
import {GroupPostComposer} from './GroupPostComposer';
import {GroupFeedIcon} from './GroupFeedIcon';
import './group-post-controls.css';
import './group-post-menu.css';

type Props={scope:string;group:GroupDetail;post:GroupPost;viewer:string;onChanged:()=>void};
type ControlKey='pinned'|'featured'|'commentsLocked';
export function GroupPostMenu({scope,group,post,viewer,onChanged}:Props){
 const [open,setOpen]=useState(false),[mode,setMode]=useState<'edit'|'delete'|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),lock=useRef(false),live=useRef(false);
 const c=post.controls;
 const active=group.membership?.status==='ACTIVE'&&group.id===post.groupId;
 const own=active&&post.authorId===viewer;
 const canEdit=own&&post.canEdit&&group.activityCapabilities?.post!==false;
 const canDelete=own&&post.canDelete;
 const controls=active&&post.status==='APPROVED'&&c?[
  {key:'pinned' as const,allowed:c.canPin,label:c.pinned?'Bỏ ghim bài viết':'Ghim bài viết'},
  {key:'featured' as const,allowed:c.canFeature,label:c.featured?'Bỏ khỏi mục nổi bật':'Đưa vào mục nổi bật'},
  {key:'commentsLocked' as const,allowed:c.canLock,label:c.commentsLocked?'Mở lại bình luận':'Tắt bình luận'},
 ].filter(a=>a.allowed):[];
 const quick=quickGroupPermissions(group,post,viewer);

 const visible=
   canEdit||
   canDelete||
   controls.length>0||
   quick.posts||
   quick.remove||
   quick.ban||
   quick.restrict;
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{if(!open)return;const close=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target)&&!lock.current){setOpen(false);setMode(null);}};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[open]);
 function close(){setOpen(false);setMode(null);trigger.current?.focus();}
 async function run(action:()=>Promise<unknown>){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await action();if(live.current){close();onChanged();}}catch(e){if(live.current){setError(getApiErrorMessage(e));setOpen(true);}}finally{lock.current=false;if(live.current)setBusy(false);}}
 function change(key:ControlKey){if(!c||!controls.some(a=>a.key===key))return;void run(()=>groupDetailApi.setControl(scope,post.groupId,post.id,key,!c[key],c[key]));}
 if(!visible)return null;
 return <div className="ccgpm" ref={root} onKeyDown={e=>{if(e.key==='Escape'&&mode!=='edit'&&!busy){e.preventDefault();close();}}}>
  <button ref={trigger} type="button" className="ccgpm-trigger" aria-label="Tùy chọn bài viết" title="Tùy chọn bài viết" aria-expanded={open} disabled={busy} onClick={()=>{setOpen(v=>!v);setMode(null);setError('');}}><GroupFeedIcon name="more"/></button>
  {open&&<div className="ccgpm-popover" aria-label="Thao tác bài viết" aria-busy={busy}>
   {error&&<p className="ccw-error" role="alert">{error}</p>}
   {mode==='delete'&&canDelete?<div className="ccgpm-confirm"><p>Xác nhận xóa bài viết này khỏi nhóm?</p><div><button type="button" disabled={busy} onClick={()=>setMode(null)}>Hủy</button><button type="button" className="ccgpm-danger" disabled={busy} onClick={()=>void run(()=>groupDetailApi.deletePost(scope,group.id,post.id))}>{busy?'Đang xóa…':'Xác nhận xóa'}</button></div></div>:<>
    {canEdit&&<button type="button" disabled={busy} onClick={()=>{setOpen(false);setMode('edit');}}><GroupFeedIcon name="edit"/> Chỉnh sửa bài viết</button>}
    {canDelete&&<button type="button" className="ccgpm-danger" disabled={busy} onClick={()=>setMode('delete')}><GroupFeedIcon name="trash"/> Xóa bài viết</button>}
    {(canEdit||canDelete)&&controls.length>0&&<hr/>}
    {controls.map(a=><button key={a.key} type="button" disabled={busy} onClick={()=>change(a.key)}><GroupFeedIcon name={a.key==='pinned'?'pin':a.key==='featured'?'star':'comment'}/>{a.label}</button>)}

    <GroupQuickModeration
      key={`${scope}:${group.id}:${post.id}`}
      scope={scope}
      group={group}
      post={post}
      viewer={viewer}
      busy={busy}
      run={run}
    />

   </>}
  </div>}
  {mode==='edit'&&canEdit&&<GroupPostComposer scope={scope} group={group} post={post} onCancel={close} onSaved={()=>{close();onChanged();}}/>}
 </div>;
}


type QuickGroupPermissions={
  posts:boolean;
  remove:boolean;
  ban:boolean;
  restrict:boolean;
};

function quickGroupPermissions(
  group:GroupDetail,
  post:GroupPost,
  viewer:string
):QuickGroupPermissions{

  const denied={
    posts:false,
    remove:false,
    ban:false,
    restrict:false
  };

  if(
    group.id!==post.groupId||
    group.membership?.status!=='ACTIVE'||
    post.authorId===viewer||
    post.status!=='APPROVED'
  ){
    return denied;
  }

  // Detect existing server-issued capability object.
  // Never grant permissions using role names alone.

  const keys=[
    'overview',
    'settings',
    'roles',
    'rules',
    'invite',
    'review',
    'remove',
    'ban',
    'restrict',
    'posts',
    'comments',
    'history'
  ];

  const matches=Object.values(group).filter(
    (value:unknown)=>{

      if(
        !value||
        typeof value!=='object'||
        Array.isArray(value)
      ){
        return false;
      }

      const row=value as Record<string,unknown>;

      return keys.every(
        k=>typeof row[k]==='boolean'
      );

    }
  );

  if(matches.length!==1)return denied;

  const caps=matches[0] as Record<string,unknown>;

  return {
    posts:caps.posts===true,
    remove:caps.remove===true,
    ban:caps.ban===true,
    restrict:caps.restrict===true
  };

}

type QuickGroupMode=
  'hide'|'remove'|'ban'|'restrict';

type QuickGroupProps={
  scope:string;
  group:GroupDetail;
  post:GroupPost;
  viewer:string;
  busy:boolean;
  run:(action:()=>Promise<unknown>)=>Promise<void>;
};

function GroupQuickModeration({
  scope,
  group,
  post,
  viewer,
  busy,
  run
}:QuickGroupProps){

  const caps=quickGroupPermissions(
    group,post,viewer
  );

  const [mode,setMode]=
    useState<QuickGroupMode|null>(null);

  const [reason,setReason]=useState('');
  const [hours,setHours]=useState(24);

  const [detail,setDetail]=
    useState<QuickModerationDetail|null>(null);

  const [target,setTarget]=useState<
    Awaited<ReturnType<typeof findQuickGroupMember>>
  >(null);

  const [checking,setChecking]=useState(false);
  const [localError,setLocalError]=useState('');

  const gid=group.id;
  const pid=post.id;
  const author=post.authorId;

  const needsMember=
    caps.remove||caps.ban||caps.restrict;

  // Component is mounted only while the menu is open.

  useEffect(()=>{

    setTarget(null);

    if(!needsMember)return;

    const controller=new AbortController();

    void findQuickGroupMember(
      scope,gid,author,controller.signal
    ).then(result=>{

      if(controller.signal.aborted)return;

      if(
        result?.role==='MEMBER'&&
        result.status==='ACTIVE'&&
        result.userId===author
      ){
        setTarget(result);
      }

    }).catch(e=>{

      if(!controller.signal.aborted){
        setLocalError(getApiErrorMessage(e));
      }

    });

    return ()=>controller.abort();

  },[scope,gid,author,needsMember]);

  // Load the latest decision fingerprint before hiding.

  useEffect(()=>{

    setDetail(null);
    setChecking(false);

    if(mode!=='hide'||!caps.posts)return;

    const controller=new AbortController();

    setChecking(true);

    void quickAdminApi.postDetail(
      scope,gid,pid,controller.signal
    ).then(result=>{

      if(controller.signal.aborted)return;

      if(
        !result.canHide||
        result.authorId!==author||
        result.status!=='APPROVED'
      ){
        throw new Error(
          'Bài viết không còn đủ điều kiện kiểm duyệt.'
        );
      }

      setDetail(result);

    }).catch(e=>{

      if(!controller.signal.aborted){
        setLocalError(getApiErrorMessage(e));
      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setChecking(false);
      }

    });

    return ()=>controller.abort();

  },[scope,gid,pid,author,mode,caps.posts]);

  const available={
    hide:caps.posts,
    remove:caps.remove&&!!target,
    ban:caps.ban&&!!target,
    restrict:caps.restrict&&!!target
  };

  const labels:Record<QuickGroupMode,string>={
    hide:'Gỡ bài viết vi phạm',
    remove:'Xóa thành viên khỏi nhóm',
    ban:'Cấm thành viên khỏi nhóm',
    restrict:'Tạm đình chỉ đăng bài'
  };

  function select(next:QuickGroupMode){

    if(busy||!available[next])return;

    setMode(next);
    setReason('');
    setHours(24);
    setDetail(null);
    setLocalError('');

  }

  function cancel(){

    if(busy)return;

    setMode(null);
    setReason('');
    setDetail(null);
    setLocalError('');

  }

  const requiresReason=
    mode==='hide'||mode==='restrict';

  const validReason=
    reason.trim().length>0&&
    reason.trim().length<=1000&&
    !reason.includes('\0');

  function submit(){

    if(
      !mode||
      busy||
      checking||
      !available[mode]||
      (requiresReason&&!validReason)
    ){
      return;
    }

    if(mode==='hide'){

      if(
        !detail?.canHide||
        detail.id!==pid||
        detail.groupId!==gid||
        detail.authorId!==author
      ){
        return;
      }

      const fingerprint=detail.decisionFingerprint;

      void run(()=>quickAdminApi.decidePost(
        scope,
        gid,
        pid,
        'HIDE',
        {
          decisionFingerprint:fingerprint,
          reason:reason.trim(),
          confirm:true
        }
      ));

      return;

    }

    if(
      !target||
      target.userId!==author||
      target.role!=='MEMBER'||
      target.status!=='ACTIVE'
    ){
      return;
    }

    const mid=target.id;

    if(mode==='restrict'){

      void run(()=>restrictQuickGroupMember(
        scope,
        gid,
        mid,
        hours,
        reason
      ));

      return;

    }

    const action=mode==='ban'
      ?'BAN'
      :'REMOVE';

    void run(()=>quickAdminApi.decideMember(
      scope,gid,mid,action
    ));

  }

  if(!caps.posts&&!needsMember){
    return null;
  }

  return <div className="ccgpm-quick">

    <hr/>

    <small className="ccgpm-quick-label">
      Công cụ kiểm duyệt
    </small>

    {!mode?

      <>

        {available.hide&&
          <button
            type="button"
            className="ccgpm-danger"
            disabled={busy}
            onClick={()=>select('hide')}
          >
            <GroupFeedIcon name="trash"/>
            Gỡ bài viết vi phạm
          </button>
        }

        {available.restrict&&
          <button
            type="button"
            disabled={busy}
            onClick={()=>select('restrict')}
          >
            <span
              className="ccgpm-action-icon"
              aria-hidden="true"
            >◷</span>

            Tạm đình chỉ đăng bài
          </button>
        }

        {available.remove&&
          <button
            type="button"
            disabled={busy}
            onClick={()=>select('remove')}
          >
            <span
              className="ccgpm-action-icon"
              aria-hidden="true"
            >−</span>

            Xóa thành viên khỏi nhóm
          </button>
        }

        {available.ban&&
          <button
            type="button"
            className="ccgpm-danger"
            disabled={busy}
            onClick={()=>select('ban')}
          >
            <span
              className="ccgpm-action-icon"
              aria-hidden="true"
            >⊘</span>

            Cấm thành viên khỏi nhóm
          </button>
        }

      </>

    :

      <section
        className="ccgpm-quick-confirm"
        aria-label={labels[mode]}
      >

        <strong>{labels[mode]}</strong>

        {mode==='hide'&&
          <p>
            Bài viết sẽ bị gỡ khỏi bảng tin nhóm.
            Lịch sử kiểm duyệt vẫn được lưu.
          </p>
        }

        {mode==='ban'&&
          <p>
            Thành viên không thể tham gia lại nhóm
            cho đến khi được bỏ cấm.
          </p>
        }

        {mode==='remove'&&
          <p>
            Thành viên sẽ bị loại khỏi nhóm.
            Tài khoản cá nhân không bị khóa.
          </p>
        }

        {mode==='restrict'&&
          <label>

            Thời gian đình chỉ đăng bài

            <select
              value={hours}
              disabled={busy}
              onChange={e=>
                setHours(Number(e.target.value))
              }
            >
              <option value={1}>1 giờ</option>
              <option value={12}>12 giờ</option>
              <option value={24}>24 giờ</option>
              <option value={72}>3 ngày</option>
              <option value={168}>7 ngày</option>
              <option value={720}>30 ngày</option>
            </select>

          </label>
        }

        {requiresReason&&
          <label>

            Lý do xử lý

            <textarea
              rows={3}
              maxLength={1000}
              value={reason}
              disabled={busy}
              placeholder="Nhập lý do vi phạm..."
              onChange={e=>setReason(e.target.value)}
            />

          </label>
        }

        {checking&&
          <small role="status">
            Đang kiểm tra bài viết...
          </small>
        }

        <div className="ccgpm-quick-buttons">

          <button
            type="button"
            disabled={busy}
            onClick={cancel}
          >
            Hủy
          </button>

          <button
            type="button"
            className="ccgpm-quick-submit"
            disabled={
              busy||
              checking||
              !available[mode]||
              (requiresReason&&!validReason)||
              (mode==='hide'&&!detail?.canHide)
            }
            onClick={submit}
          >
            {busy?'Đang xử lý…':'Xác nhận'}
          </button>

        </div>

      </section>

    }

    {localError&&
      <small
        className="ccw-error"
        role="alert"
      >
        {localError}
      </small>
    }

  </div>;

}
