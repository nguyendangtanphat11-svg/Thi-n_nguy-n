import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CommunityPostDto } from '@community-connect/api-contracts';
import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { ProfileLink } from '../../features/community/ProfileLink';
import { AccountAvatar } from '../../features/community/AccountAvatar';
import { workspaceApi, type SessionScope } from '../../features/community/workspace-api';
import { useProfileRevision } from '../../features/community/profile-sync';
import { readSearch, searchPath, mergeSearchPage, validSearchCursor, type SearchKind } from '../../features/community/search-state';
import { PostCard } from './CommunityFeedWorkspace';
import { getApiErrorMessage, isApiError, createInvalidResponseError } from '../../services/api-error';
import { Button, Icon } from '../../components/ui';
import { EmptyState, ErrorState, Skeleton } from '../../components/feedback';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
import { navigate, useLocation } from '../../routes/use-location';
import { SearchFollowAction } from '../../features/community/SearchFollowAction';
import { canManageSearchFollow } from '../../features/community/search-follow-state';
import './community-search.css';

type Member = { userId: string; displayName: string | null };
type Result = { kind: 'POST'; post: CommunityPostDto } | { kind: 'USER'; member: Member };
const resultKey = (item: Result) => item.kind === 'POST' ? `post:${item.post.id}` : `user:${item.member.userId}`;

function SearchResults({ scope, q, kind, viewer, permissions, onSaved }: { scope: SessionScope; q: string; kind: SearchKind; viewer: string | null; permissions: readonly string[]; onSaved: (following: boolean) => void }) {
  const [rows, setRows] = useState<Result[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [failedCursor, setFailedCursor] = useState<string | null>(null);
  const flight = useRef<AbortController | null>(null);

  async function load(next: string | null) {
    if (flight.current) return;
    const controller = new AbortController();
    flight.current = controller;
    setBusy(true); setError(''); setFailedCursor(null);
    if (next === null) { setRows([]); setCursor(null); }
    try {
      let items: Result[];
      let nextCursor: string | null;
      if (kind === 'POST') {
        const page = await workspaceApi.searchPosts(scope, q, next, controller.signal);
        items = page.items.map(post => ({ kind: 'POST', post }));
        nextCursor = page.nextCursor;
      } else {
        const page = await workspaceApi.searchUsers(scope, q, next, controller.signal);
        items = page.items.map(member => ({ kind: 'USER', member }));
        nextCursor = page.nextCursor;
      }
      if (controller.signal.aborted || flight.current !== controller) return;
      if (!validSearchCursor(next, nextCursor)) throw createInvalidResponseError();
      setRows(previous => mergeSearchPage(next === null ? [] : previous, items, resultKey));
      setCursor(nextCursor);
    } catch (err: unknown) {
      if (controller.signal.aborted || flight.current !== controller) return;
      // Never retain previous results following a session or authorization failure.
      if (isApiError(err) && [401, 403, 404].includes(err.status ?? 0)) {
        setRows([]); setCursor(null); setFailedCursor(null);
      } else setFailedCursor(next);
      setError(getApiErrorMessage(err));
    } finally {
      if (flight.current === controller) { flight.current = null; if (!controller.signal.aborted) setBusy(false); }
    }
  }

  useEffect(() => {
    void load(null);
    return () => { flight.current?.abort(); flight.current = null; };
    // SearchResults is keyed by session, query, kind and profile revision.
  }, []);

  return <section className="ccw-stack ccs-results" aria-label="Kết quả tìm kiếm" aria-busy={busy}>
    <div className="ccs-result-heading"><h2>{kind === 'POST' ? 'Bài viết' : 'Thành viên'}</h2><span role="status" className="ccw-muted">{rows.length ? `${rows.length} kết quả đã tải` : busy ? 'Đang tìm kiếm…' : ''}</span></div>
    {rows.map(row => row.kind === 'POST'
      ? <PostCard key={resultKey(row)} scope={scope} post={row.post} busy={false} inlineActions/>
      : <article className="ccw-panel ccs-member" key={resultKey(row)}>
          <ProfileLink userId={row.member.userId} label="Xem hồ sơ thành viên"><AccountAvatar userId={row.member.userId} name={row.member.displayName || 'Thành viên cộng đồng'} size="lg"/></ProfileLink>
          <div className="ccs-member-name"><strong><ProfileLink userId={row.member.userId}>{row.member.displayName || 'Thành viên cộng đồng'}</ProfileLink></strong><small className="ccw-muted">Thành viên cộng đồng</small></div>
          <div className="ccs-discovery-actions">
            {scope !== null && canManageSearchFollow(viewer, row.member.userId, permissions) && <SearchFollowAction scope={scope} userId={row.member.userId} name={row.member.displayName || 'Thành viên cộng đồng'} disabled={busy} onSaved={onSaved}/>}
            <ProfileLink userId={row.member.userId} label={`Xem hồ sơ ${row.member.displayName || 'thành viên'}`}><span className="ccw-button ccw-outline">Xem hồ sơ</span></ProfileLink>
          </div>
        </article>)}
    {busy && <div className="ccw-panel"><Skeleton label="Đang tải kết quả tìm kiếm" lines={3}/></div>}
    {error && <div className="ccw-panel"><ErrorState description={error} onRetry={() => void load(failedCursor)}/></div>}
    {!busy && !error && rows.length === 0 && <div className="ccw-panel"><EmptyState title="Không tìm thấy kết quả phù hợp" description="Thử từ khóa ngắn hơn hoặc chuyển sang loại kết quả khác."/></div>}
    {!busy && !error && cursor !== null && <Button variant="outline" onClick={() => void load(cursor)}>Xem thêm kết quả</Button>}
    {!busy && !error && cursor === null && rows.length > 0 && <p className="ccw-muted ccs-end">Đã tải hết kết quả.</p>}
  </section>;
}

function SearchPanel({ auth, q, kind }: { auth: AuthState; q: string; kind: SearchKind }) {
  const [draft, setDraft] = useState(q);
  const [refresh, setRefresh] = useState(0);
  const [notice, setNotice] = useState('');
  const revision = useProfileRevision();
  const signed = auth.status === 'authenticated';
  const ready = signed || auth.status === 'guest';
  const scope = signed ? auth.sessionId : null;
  const valid = q.length > 0 && Array.from(q).length <= 200;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.trim() === q) setRefresh(v => v + 1);
    else navigate(searchPath(draft, kind));
  }
  return <div className="ccw-stack ccs-page">
    <div className="cc-feed-heading"><h1>Tìm kiếm cộng đồng</h1></div>
    <section className="ccw-panel ccs-controls">
      <form role="search" aria-label="Tìm kiếm trong cộng đồng" onSubmit={submit} className="ccs-form">
        <label className="ccs-input"><Icon name="search"/><input aria-label="Từ khóa tìm kiếm" type="search" value={draft} maxLength={200} placeholder="Nhập tên thành viên hoặc nội dung bài viết" onChange={e => setDraft(e.target.value)}/></label>
        <Button type="submit" disabled={!draft.trim()}>Tìm kiếm</Button>
      </form>
      <nav aria-label="Loại kết quả tìm kiếm" className="ccs-tabs">
        <a href={searchPath(q, 'POST')} aria-current={kind === 'POST' ? 'page' : undefined}><Icon name="campaign"/>Bài viết</a>
        <a href={searchPath(q, 'USER')} aria-current={kind === 'USER' ? 'page' : undefined}><Icon name="groups"/>Thành viên</a>
      </nav>
      {q && <div className="ccs-query"><span>Kết quả cho <strong>“{q}”</strong></span><button type="button" className="ccs-reset" onClick={() => { setDraft(''); navigate(searchPath('', kind)); }}>Xóa tìm kiếm</button></div>}
    </section>
    {notice && <p role="status" className="ccw-success">{notice}</p>}
    {!q && kind==='USER' && auth.status==='authenticated' && auth.permissions.includes('profile.read') ? <div className="ccw-panel"><EmptyState title="Khám phá thành viên trong Bạn bè" description="Tìm theo tên ở trên hoặc mở danh sách thành viên và quản lý quan hệ tại Bạn bè."/><a className="ccw-button ccw-primary" href="/friends?tab=discover">Mở Bạn bè</a></div>
      : !q && kind==='USER' && auth.status==='guest' ? <div className="ccw-panel"><EmptyState title="Đăng nhập để khám phá thành viên"/><a className="ccw-button ccw-primary" href="/login">Đăng nhập</a></div>
      : !q ? <div className="ccw-panel"><EmptyState title="Bạn muốn tìm gì?" description="Tìm bài viết hoặc tên hiển thị của thành viên cộng đồng."/>{kind==='POST'&&<a className="ccw-button ccw-outline" href={searchPath('', 'USER')}>Khám phá thành viên</a>}</div>
      : !valid ? <div className="ccw-panel"><ErrorState description="Từ khóa không được vượt quá 200 ký tự."/></div>
      : !ready ? <div className="ccw-panel">{auth.status === 'loading' ? <p role="status">Đang kiểm tra phiên đăng nhập…</p> : <ErrorState description="Phiên hiện tại không khả dụng. Vui lòng đăng nhập lại."/>}</div>
      : <SearchResults key={JSON.stringify([scope, q, kind, revision, refresh])} scope={scope} q={q} kind={kind} viewer={auth.status === 'authenticated' ? auth.userId : null} permissions={auth.status === 'authenticated' ? auth.permissions : []} onSaved={following => setNotice(following ? 'Đã theo dõi thành viên.' : 'Đã bỏ theo dõi thành viên.')}/>}
  </div>;
}

export default function CommunitySearchWorkspace({ match, auth }: { match: RouteMatch; auth: AuthState }) {
  const { q, kind } = readSearch(useLocation());
  return <WorkspaceFrame match={match} auth={auth}><SearchPanel key={JSON.stringify([q, kind, auth.status === 'authenticated' ? auth.sessionId : auth.status])} auth={auth} q={q} kind={kind}/></WorkspaceFrame>;
}
