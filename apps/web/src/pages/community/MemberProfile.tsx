import { ProfileFriendControls } from '../../features/friends/FriendControls';
import { FriendDirectory } from '../../features/friends/FriendDirectory';
import { FRIENDS_ENABLED } from '../../features/friends/friend-api';
import { PROFILE_ABOUT_ENABLED, ProfileAbout, ProfileAboutIntro, useProfileAbout } from '../../features/community/ProfileAbout';
import { ProfileMediaGallery } from '../../features/community/ProfileMediaGallery';
import { useEffect, useRef, useState } from 'react';
import type { CommunityPublicProfileDto, CommunityPostDto } from '@community-connect/api-contracts';
import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { ConnectionCounts, MemberConnections, MemberRelationshipActions } from '../../features/community/ProfileConnections';
import { AccountAvatar } from '../../features/community/AccountAvatar';
import { request, workspaceApi, isId } from '../../features/community/workspace-api';
import { useProfileRevision } from '../../features/community/profile-sync';
import { Button } from '../../components/ui';
import { Loading, EmptyState, ErrorState } from '../../components/feedback';
import { createInvalidResponseError, getApiErrorMessage, isApiError } from '../../services/api-error';
import { PostCard } from './CommunityFeedWorkspace';
import { navigate, useLocation } from '../../routes/use-location';
import type { RouteMatch } from '../../routes/match-route';
import type { AuthState } from '../../routes/auth-state';
import './personal-profile.css';

function publicProfile(value: unknown, id: string): CommunityPublicProfileDto {
  if (!value || typeof value !== 'object') throw createInvalidResponseError();
  const p = value as Record<string, unknown>;
  if (p.userId!==id || !(p.displayName===null||typeof p.displayName==='string') ||
      !(p.bio===null||typeof p.bio==='string') || !(p.avatarMediaId===null||isId(p.avatarMediaId)) ||
      !(p.coverMediaId===null||isId(p.coverMediaId))) throw createInvalidResponseError();
  return {userId:id,displayName:p.displayName,bio:p.bio,avatarMediaId:p.avatarMediaId,coverMediaId:p.coverMediaId};
}
function Cover({scope,id,revision}:{scope:string;id:string;revision:number}) {
  const [image,setImage]=useState<{revision:number;src:string}|null>(null);
  useEffect(()=>{
    const a=new AbortController();
    void request(`/users/${id}/profile/images/cover`,scope,'GET',undefined,a.signal).then(v=>{
      if (a.signal.aborted || !v || typeof v!=='object') return;
      const p=v as Record<string,unknown>;
      if ((p.mimeType==='image/jpeg'||p.mimeType==='image/png') && typeof p.imageBase64==='string' &&
          p.imageBase64.length<=7_000_000 && /^[A-Za-z0-9+/]+={0,2}$/.test(p.imageBase64)) {
        setImage({revision,src:`data:${p.mimeType};base64,${p.imageBase64}`});
      }
    }).catch(()=>{});
    return ()=>a.abort();
  },[scope,id,revision]);
  return image?.revision===revision ? <img src={image.src} alt="Ảnh bìa thành viên"/> : <span aria-label="Chưa có ảnh bìa"/>;
}
function MemberBody({scope,id}:{scope:string;id:string}) {
  const url=useLocation();
  const selectedTab=new URLSearchParams(url.split('?')[1]??'').get('tab');
  const tab=selectedTab==='about'||selectedTab==='followers'||selectedTab==='following'||selectedTab==='photos'||selectedTab==='videos'||(FRIENDS_ENABLED&&selectedTab==='mutual')?selectedTab:'posts';
  const revision=useProfileRevision();
  const [refresh,setRefresh]=useState(0);
  const [relationshipRefresh,setRelationshipRefresh]=useState(0);
  const about=useProfileAbout(scope,id,false,refresh+relationshipRefresh);
  const [profile,setProfile]=useState<CommunityPublicProfileDto|null>(null);
  const [posts,setPosts]=useState<CommunityPostDto[]>([]);
  const [cursor,setCursor]=useState<string|null>(null);
  const [error,setError]=useState('');
  const [postError,setPostError]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const flight=useRef<AbortController|null>(null);
  const denied=(e:unknown)=>isApiError(e)&&[401,403,404].includes(e.status??0);
  useEffect(()=>{
    const check=()=>{if(document.visibilityState==='visible')setRefresh(v=>v+1);};
    const timer=window.setInterval(check,60_000);
    window.addEventListener('focus',check);
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',check);};
  },[]);
  useEffect(()=>{
    const a=new AbortController();flight.current?.abort();flight.current=a;
    setLoading(true);setBusy(false);setError('');setPostError('');setProfile(null);setPosts([]);setCursor(null);
    void (async()=>{
      try {
        const p=publicProfile(await request(`/users/${id}`,scope,'GET',undefined,a.signal),id);
        if(a.signal.aborted)return;
        setProfile(p);
        if(tab==='posts'){
          try {
            const r=await workspaceApi.memberPosts(scope,id,null,a.signal);
            if(!a.signal.aborted){setPosts(r.items);setCursor(r.nextCursor);}
          } catch(e) {
            if(!a.signal.aborted){if(denied(e))throw e;setPostError(getApiErrorMessage(e));}
          }
        }
      } catch(e){if(!a.signal.aborted){setProfile(null);setPosts([]);setCursor(null);setError(denied(e)?'Hồ sơ không khả dụng hoặc bạn không có quyền xem.':getApiErrorMessage(e));}}
      finally{if(!a.signal.aborted)setLoading(false);}
    })();
    return()=>{a.abort();flight.current?.abort();};
  },[scope,id,revision,refresh,tab]);
  async function more(){
    if(!cursor||busy||loading||flight.current===null)return;
    const a=new AbortController();flight.current=a;setBusy(true);setPostError('');
    try {
      const r=await workspaceApi.memberPosts(scope,id,cursor,a.signal);
      if(!a.signal.aborted){setPosts(old=>[...old,...r.items.filter(p=>!old.some(x=>x.id===p.id))]);setCursor(r.nextCursor);}
    } catch(e){if(!a.signal.aborted){if(denied(e)){setProfile(null);setPosts([]);setCursor(null);setError('Hồ sơ không còn khả dụng.');}else setPostError(getApiErrorMessage(e));}}
    finally{if(!a.signal.aborted)setBusy(false);}
  }
  if(!profile)return error?<ErrorState description={error} onRetry={()=>setRefresh(v=>v+1)}/>:<Loading label="Đang tải hồ sơ thành viên…"/>;
  const deny=()=>{flight.current?.abort();setLoading(false);setProfile(null);setPosts([]);setCursor(null);setError('Hồ sơ không còn khả dụng hoặc bạn không có quyền xem.');};
  const name=profile.displayName?.trim()||'Thành viên cộng đồng';
  return <div className="ccp-profile">
    <a className="ccw-button ccw-outline" href="/feed">← Bảng tin</a>
    <section className="ccp-header" style={{marginTop:12}}>
      <div className="ccp-cover"><Cover scope={scope} id={id} revision={refresh}/></div>
      <div className="ccp-identity"><div className="ccp-avatar"><AccountAvatar userId={id} name={name} size="xxl"/></div><div><h1>{name}</h1><p>{profile.bio}</p><ConnectionCounts scope={scope} id={id} refresh={refresh+relationshipRefresh}/></div><div className="ccfr-profile-stack">{FRIENDS_ENABLED&&<ProfileFriendControls key={scope+':'+id} scope={scope} userId={id} onChanged={()=>setRelationshipRefresh(v=>v+1)}/>}<MemberRelationshipActions scope={scope} id={id} onChanged={()=>setRelationshipRefresh(v=>v+1)} onDenied={deny}/></div></div>
      <nav className="ccp-tabs" aria-label="Nội dung hồ sơ">
        <button type="button" aria-current={tab==='posts'?'page':undefined} onClick={()=>navigate(`/profile/${id}`)}>Bài viết</button>
        <button type="button" aria-current={tab==='about'?'page':undefined} onClick={()=>navigate(`/profile/${id}?tab=about`)}>Giới thiệu</button>
        <button type="button" aria-current={tab==='photos'?'page':undefined} onClick={()=>navigate(`/profile/${id}?tab=photos`)}>Hình ảnh</button>
        <button type="button" aria-current={tab==='videos'?'page':undefined} onClick={()=>navigate(`/profile/${id}?tab=videos`)}>Video</button>
        {FRIENDS_ENABLED&&<button type="button" aria-current={tab==='mutual'?'page':undefined} onClick={()=>navigate(`/profile/${id}?tab=mutual`)}>Bạn chung</button>}
        <button type="button" aria-current={tab==='followers'?'page':undefined} onClick={()=>navigate(`/profile/${id}?tab=followers`)}>Người theo dõi</button>
        <button type="button" aria-current={tab==='following'?'page':undefined} onClick={()=>navigate(`/profile/${id}?tab=following`)}>Đang theo dõi</button>
      </nav>
    </section>
    <div className={`ccp-columns${PROFILE_ABOUT_ENABLED&&tab==='about'?' ccpa-full':''}`}><aside><section className="ccw-panel ccp-intro"><h2>Giới thiệu</h2><p className="ccp-bio">{profile.bio||'Chưa cập nhật tiểu sử.'}</p><p className="ccp-hint">Hồ sơ công khai</p>{PROFILE_ABOUT_ENABLED&&<ProfileAboutIntro state={about} onAbout={()=>navigate(`/profile/${id}?tab=about`)}/>}</section></aside>
      <section className="ccp-timeline">{tab==='mutual'?<section className="ccw-panel"><h2>Bạn chung</h2><p>Chỉ hiển thị bạn chung khi hai người đã kết bạn và hồ sơ cho phép.</p><FriendDirectory key={`${scope}:${id}:${relationshipRefresh}`} scope={scope} kind="mutual" target={id}/></section>:tab==='photos'||tab==='videos'?<ProfileMediaGallery key={tab} scope={scope} memberId={id} kind={tab}/>:tab==='followers'||tab==='following'?<MemberConnections key={tab} scope={scope} id={id} kind={tab} refresh={relationshipRefresh+refresh} onDenied={deny}/>:tab==='about'?(PROFILE_ABOUT_ENABLED?<ProfileAbout state={about} basic={<dl className="ccp-facts"><div><dt>Tên hiển thị</dt><dd>{name}</dd></div>{profile.bio&&<div><dt>Tiểu sử</dt><dd>{profile.bio}</dd></div>}</dl>}/>:<section className="ccw-panel"><h2>Thông tin công khai</h2><dl className="ccp-facts"><div><dt>Tên hiển thị</dt><dd>{name}</dd></div><div><dt>Tiểu sử</dt><dd>{profile.bio||'Chưa cập nhật'}</dd></div></dl></section>):<>
        <h2>Bài viết</h2>{postError&&<ErrorState description={postError} onRetry={()=>setRefresh(v=>v+1)}/>}
        {loading&&<Loading/>}{posts.map(p=><PostCard key={p.id} scope={scope} post={p} busy={false} inlineActions/>)}
        {!loading&&!postError&&!posts.length&&<EmptyState title="Chưa có bài viết công khai"/>}
        {cursor&&<Button variant="outline" loading={busy} onClick={()=>void more()}>Xem thêm</Button>}
      </>}</section>
    </div>
  </div>;
}
export default function MemberProfile({match,auth}:{match:RouteMatch;auth:AuthState}) {
  const id=match.params.userId;
  const own=auth.status==='authenticated'&&auth.userId===id;
  useEffect(()=>{if(own)navigate('/profile',true);},[own]);
  return <WorkspaceFrame match={match} auth={auth}>{auth.status==='authenticated'&&isId(id)&&!own?<MemberBody key={`${auth.sessionId}:${id}`} scope={auth.sessionId} id={id}/>:<Loading label="Đang mở hồ sơ…"/>}</WorkspaceFrame>;
}
