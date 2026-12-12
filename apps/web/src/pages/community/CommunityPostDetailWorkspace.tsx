import {useEffect,useState} from 'react';
import type {CommunityPostDto} from '@community-connect/api-contracts';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {workspaceApi,isId,type SessionScope} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import {PostCard} from './CommunityFeedWorkspace';
import {LivePostActions} from '../../features/community/LivePostActions';
function Detail({scope,id}:{scope:SessionScope;id:string}){
  const [post,setPost]=useState<CommunityPostDto|null>(null);const [error,setError]=useState('');
  useEffect(()=>{const a=new AbortController();setPost(null);setError('');void workspaceApi.detail(scope,id,a.signal).then(v=>{if(!a.signal.aborted)setPost(v);}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));});return()=>a.abort();},[scope,id]);
  return <div className="ccw-stack"><a className="ccw-button ccw-outline" href="/feed">← Quay về bảng tin</a><h1>Chi tiết bài viết</h1>{error?<p className="ccw-error" role="alert">{error}</p>:post?<><PostCard scope={scope} post={post} busy={false} collapseContent={false}/><LivePostActions key={`${scope??'guest'}:${id}`} scope={scope} postId={id} canShare={post.sharedPost?.state!=='UNAVAILABLE'}/></>:<div className="ccw-panel" role="status">Đang tải bài viết…</div>}</div>;
}
export default function CommunityPostDetailWorkspace({match,auth}:{match:RouteMatch;auth:AuthState}){
  const id=match.params.postId;const scope=auth.status==='authenticated'?auth.sessionId:null;
  return <WorkspaceFrame match={match} auth={auth}>{(auth.status==='authenticated'||auth.status==='guest')&&isId(id)?<Detail key={`${scope??'guest'}:${id}`} scope={scope} id={id}/>:<div className="ccw-panel">Đang xác định phiên hoặc bài viết không hợp lệ.</div>}</WorkspaceFrame>;
}
