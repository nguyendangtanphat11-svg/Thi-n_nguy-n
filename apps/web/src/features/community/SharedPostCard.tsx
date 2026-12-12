import type {CommunitySharedPostDto} from '@community-connect/api-contracts';
import type {SessionScope} from './workspace-api';
import {ProfileLink} from './ProfileLink';
import {AccountAvatar} from './AccountAvatar';
import {FeedIcon} from './FeedIcon';
import {CollapsiblePostText} from './CollapsiblePostText';
import {PostVideo} from './PostVideo';
import {PublicImage} from './PublicPostImage';
import './post-sharing.css';

/** Only render the server-authorized projection. Media requests use the ORIGINAL post ID. */
export function SharedPostCard({scope,shared,preview=false,collapseContent=false}:{scope:SessionScope;shared:CommunitySharedPostDto;preview?:boolean;collapseContent?:boolean}) {
  if(shared.state==='UNAVAILABLE')return <div className="cc-share-unavailable"><strong>Nội dung này hiện không khả dụng</strong><p>Bài viết có thể đã bị xóa hoặc bạn không có quyền xem.</p></div>;
  const post=shared.post;
  const author=post.author?.displayName?.trim()||'Thành viên cộng đồng';
  const time=new Date(post.createdAt);
  return <section className="cc-shared-original" aria-label="Bài viết gốc">
    <header className="cc-shared-header">
      <ProfileLink userId={post.author?.userId}><AccountAvatar userId={post.author?.userId} name={author} size="sm"/></ProfileLink>
      <div className="cc-shared-author"><strong><ProfileLink userId={post.author?.userId}>{author}</ProfileLink></strong><small>{Number.isFinite(time.getTime())?time.toLocaleString('vi-VN',{dateStyle:'medium',timeStyle:'short'}):'Không rõ thời gian'} · <FeedIcon name="globe"/></small></div>
    </header>
    <div className="cc-shared-text">
      <h4><a href={`/posts/${post.id}`}>{post.title}</a></h4>
      {post.content.trim()&&<CollapsiblePostText text={post.content} video={!preview} enabled={collapseContent&&!preview}/>}
    </div>
    {!!post.media.length&&<div className="cc-shared-media ccw-post-images">{post.media.map(m=>m.media.mimeType==='video/mp4'?<PostVideo key={m.media.id} scope={scope} postId={post.id} mediaId={m.media.id} autoplay={!preview}/>:<PublicImage key={m.media.id} scope={scope} postId={post.id} mediaId={m.media.id}/>)}</div>}
    <a className="cc-shared-source" href={`/posts/${post.id}`}>Xem bài viết gốc <FeedIcon name="arrow"/></a>
  </section>;
}
