import { useEffect, useState, type ReactNode } from 'react';
import type { CommunityPostDto, CommunityPostListResponseDto, CommunityOwnProfileDto, CommunitySearchResponseDto } from '@community-connect/api-contracts';
import type { AuthState } from '../../routes/auth-state';
import { getAccessToken } from '../../features/auth/session-manager';
import { EmptyState, ErrorState, Loading } from '../../components/feedback';
import { Button, Card } from '../../components/ui';
import { pathFor } from '../../routes/paths';
import type { RouteMatch } from '../../routes/match-route';

class CommunityHttpError extends Error {
  constructor(readonly status: number) { super('Community request failed'); }
}

function Read<T>({ path, auth, render }: { path: string; auth: AuthState; render: (data: T) => ReactNode }) {
  const [state, setState] = useState<{ loading: true } | { data: T } | { error: number }>({ loading: true });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        setState({ loading: true });
        if (auth.status === 'loading') return;
        if (auth.status !== 'guest' && auth.status !== 'authenticated') throw new CommunityHttpError(401);
        const headers = auth.status === 'authenticated' ? { Authorization: 'Bearer ' + await getAccessToken() } : undefined;
        const response = await fetch('/api/v1' + path, {
          signal: controller.signal, ...(headers && { headers }), credentials: 'same-origin', cache: 'no-store', redirect: 'error',
        });
        if (!response.ok) throw new CommunityHttpError(response.status);
        const data: T = await response.json();
        if (!controller.signal.aborted) setState({ data });
      } catch (error) {
        if (!controller.signal.aborted) setState({ error: error instanceof CommunityHttpError ? error.status : 0 });
      }
    }
    void load();
    return () => controller.abort();
  }, [path, auth, attempt]);
  if ('loading' in state) return <Loading />;
  if ('error' in state) {
    if (state.error === 404) return <EmptyState title="Nội dung không khả dụng" />;
    return <ErrorState title={state.error === 401 ? 'Vui lòng kiểm tra phiên đăng nhập' : 'Không thể tải nội dung'} onRetry={() => retry(attempt + 1)} />;
  }
  return <>{render(state.data)}</>;
}

function PostCard({ post }: { post: CommunityPostDto }) {
  return <article className="min-w-0 space-y-2 break-words"><p>{post.category.name}</p>
    <h2 className="text-h3"><a href={pathFor('post', { postId: post.id })}>{post.title}</a></h2>
    <p className="whitespace-pre-wrap">{post.content}</p></article>;
}

export default function CommunityReadPage({ match, auth }: { match: RouteMatch; auth: AuthState }) {
  const [term, setTerm] = useState('');
  const [kind, setKind] = useState<'USER' | 'POST'>('USER');
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState('');
  const next = (value: string | null) => value && <Button variant="outline" onClick={() => setCursor(value)}>Trang tiếp</Button>;
  const page = new URLSearchParams(query);
  if (cursor) page.set('cursor', cursor);
  const searchPath = '/search?' + page.toString();
  const heading = { feed: 'Bảng tin cộng đồng', search: 'Tìm kiếm cộng đồng', profile: 'Hồ sơ của tôi', post: 'Chi tiết bài viết' };
  return <Card><div className="min-w-0 space-y-4 break-words"><h1 className="text-h3">{heading[match.id as keyof typeof heading]}</h1>
    {match.id === 'feed' && <Read<CommunityPostListResponseDto> key={cursor} auth={auth} path={'/posts?' + page.toString()} render={data =>
      <>{data.items.length ? data.items.map(post => <PostCard key={post.id} post={post} />) : <EmptyState title="Chưa có bài viết công khai" />}{next(data.nextCursor)}</>} />}
    {match.id === 'post' && <Read<CommunityPostDto> auth={auth} path={'/posts/' + match.params.postId} render={post => <PostCard post={post} />} />}
    {match.id === 'profile' && <Read<CommunityOwnProfileDto> auth={auth} path="/me/profile" render={profile =>
      <><h2>{profile.displayName ?? profile.fullName}</h2>{profile.bio && <p>{profile.bio}</p>}
        <p>{profile.profileVisibility === 'PRIVATE' ? 'Hồ sơ riêng tư' : 'Hồ sơ công khai'}</p></>} />}
    {match.id === 'search' && <><form className="flex flex-wrap gap-2" onSubmit={event => {
      event.preventDefault(); if (!term.trim()) return;
      setQuery(new URLSearchParams({ kind, q: term.trim() }).toString()); setCursor('');
    }}>
      <input aria-label="Từ khóa" className="min-w-0 rounded border p-2" required maxLength={200} value={term} onChange={event => setTerm(event.target.value)} />
      <select aria-label="Loại kết quả" value={kind} onChange={event => setKind(event.target.value === 'POST' ? 'POST' : 'USER')}>
        <option value="USER">Người dùng</option><option value="POST">Bài viết</option></select>
      <Button type="submit">Tìm kiếm</Button></form>
      {query && <Read<CommunitySearchResponseDto> key={searchPath} auth={auth} path={searchPath} render={data =>
        <>{data.items.length ? <ul>{data.items.map(item => item.kind === 'USER' ? <li key={item.user.userId}>{item.user.displayName}</li>
          : <li key={item.post.id}><PostCard post={item.post} /></li>)}</ul> : <EmptyState title="Không tìm thấy kết quả" />}{next(data.nextCursor)}</>} />}</>}
  </div></Card>;
}
