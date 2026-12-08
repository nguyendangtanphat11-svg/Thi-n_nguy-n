import {groupFeedTime} from './GroupFeedIcon';
import { GroupMemberIdentity } from './GroupMemberIdentity';
import {useEffect,useState,type ReactNode} from 'react';
import {groupDetailApi} from './group-detail-api';
import type {GroupPost} from './group-detail.types';
import {GroupPostMedia} from './GroupPostMedia';
import {getApiErrorMessage} from '../../services/api-error';
const labels={APPROVED:'Đã duyệt',PENDING:'Chờ duyệt',REJECTED:'Từ chối',HIDDEN:'Đã ẩn'};
export function GroupPostCard({scope,post,mine=false,actions,menu}:{scope:string;post:GroupPost;mine?:boolean;actions?:(post:GroupPost)=>ReactNode;menu?:(post:GroupPost)=>ReactNode}){
 const [detail,setDetail]=useState<GroupPost|null>(null),[error,setError]=useState('');
 useEffect(()=>{const a=new AbortController();setDetail(null);setError('');void groupDetailApi.postDetail(scope,post.groupId,post.id,a.signal).then(p=>{if(!a.signal.aborted){if((!mine&&p.status!=='APPROVED')||p.authorId!==post.authorId){setError('Bài viết không còn khả dụng.');return;}setDetail(p);}}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));});return()=>a.abort();},[scope,post.groupId,post.id,post.authorId,post.updatedAt,mine]);
 if(error)return <article className="ccw-panel"><p role="alert" className="ccw-error">{error}</p></article>;
 if(!detail)return <article className="ccw-panel" aria-busy="true"><p role="status">Đang xác minh bài viết…</p></article>;
 return <article className="ccw-panel ccgf-post">{detail.controls&&(detail.controls.pinned||detail.controls.featured)&&<div className="ccgpc-labels">{detail.controls.pinned&&<span>Đã ghim</span>}{detail.controls.featured&&<span>Nổi bật</span>}</div>}<header className="ccgf-post-head"><GroupMemberIdentity scope={scope} userId={detail.authorId} identity={detail.authorIdentity}><small className="ccw-muted" title={new Date(detail.createdAt).toLocaleString('vi-VN')}>{groupFeedTime(detail.createdAt)}</small></GroupMemberIdentity>{(mine||detail.status!=='APPROVED')&&<span className="ccgf-status" data-state={detail.status}>{labels[detail.status]}</span>}{menu?.(detail)}</header><h2 className="ccgf-title">{detail.title}</h2><p className="ccgf-content">{detail.content}</p>{detail.status==='APPROVED'&&detail.media.length>0&&<GroupPostMedia scope={scope} gid={detail.groupId} pid={detail.id} items={detail.media} autoplay={!mine}/>} {actions?.(detail)}</article>;
}
