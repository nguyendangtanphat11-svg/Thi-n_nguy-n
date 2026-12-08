import { useEffect, useId, useRef, useState, type KeyboardEvent, type FormEvent } from 'react';
import type { AuthState } from '../../routes/auth-state';
import { navigate } from '../../routes/use-location';
import { pathFor } from '../../routes/paths';
import { sessionManager } from '../auth/session-manager';
import { Icon } from '../../components/ui';
import { AccountAvatar } from './AccountAvatar';
import { workspaceApi, isId } from './workspace-api';
import { readSearch, searchPath } from './search-state';
import { useProfileRevision } from './profile-sync';
import { addSearchHistory, moveSelection, recentSuggestions, suggestionQuery, uniqueSuggestions, SUGGESTION_LIMIT, type Suggestion } from './search-suggestions';
import './header-search.css';

// History is presentation-only, never persisted or shared across login sessions.
let historyScope = '';
let history: string[] = [];
function currentScope() {
  const auth = sessionManager.getSnapshot().auth;
  return auth.status === 'authenticated' ? `${auth.userId}:${auth.sessionId}` : '';
}
function syncHistory() {
  const next = currentScope();
  if (next !== historyScope) { historyScope = next; history = []; }
}
sessionManager.subscribe(syncHistory);
function readHistory(scope: string) {
  syncHistory();
  return scope && scope === historyScope ? [...history] : [];
}
function remember(scope: string, query: string) {
  syncHistory();
  if (scope && scope === historyScope) history = addSearchHistory(history, query);
}
function clearHistory(scope: string) {
  syncHistory();
  if (scope && scope === historyScope) history = [];
}

type ResponseState = { key: string; rows: Suggestion[]; status: 'loading' | 'ready' | 'partial' | 'error' };
export function HeaderSearch({ auth, address }: { auth: AuthState; address: string }) {
  const scope = auth.status === 'authenticated' ? auth.sessionId : null;
  const viewer = auth.status === 'authenticated' ? auth.userId : '';
  const identity = scope ? `${viewer}:${scope}` : '';
  const canSearchUsers = auth.status === 'authenticated' && auth.permissions.includes('profile.read');
  const revision = useProfileRevision();
  const [draft, setDraft] = useState(() => readSearch(address).q);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>(() => readHistory(identity));
  const [result, setResult] = useState<ResponseState | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const q = draft.trim();
  const term = suggestionQuery(draft);
  const key = JSON.stringify([identity, term, revision, canSearchUsers]);
  const live = result?.key === key ? result : null;
  const visible = open && scope !== null;
  const rows = !q ? recentSuggestions(identity === currentScope() ? recent : []) : term ? live?.rows ?? [] : [];
  const choices: Suggestion[] = q ? [...rows, { key: 'all-posts', label: `Tìm bài viết “${q}”`, detail: 'Xem tất cả bài viết', href: searchPath(q, 'POST') }, ...(canSearchUsers ? [{ key: 'all-users', label: `Tìm thành viên “${q}”`, detail: 'Xem tất cả thành viên', href: searchPath(q, 'USER') }] : [])] : rows;
  const selected = active >= 0 && active < choices.length ? choices[active] : undefined;

  useEffect(() => {
    setDraft(readSearch(address).q); setOpen(false); setActive(-1); setResult(null); setRecent(readHistory(identity));
  }, [address, identity]);
  useEffect(() => {
    if (!visible) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) { setOpen(false); setActive(-1); setResult(null); }
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [visible]);
  useEffect(() => {
    if (!visible || !term || !scope) return;
    const controller = new AbortController();
    setResult({ key, rows: [], status: 'loading' }); setActive(-1);
    const timer = window.setTimeout(() => {
      const users = canSearchUsers ? workspaceApi.searchUsers(scope, term, null, controller.signal) : Promise.resolve({ items: [] });
      const posts = workspaceApi.searchPosts(scope, term, null, controller.signal);
      void Promise.allSettled([users, posts] as const).then(([u, p]) => {
        if (controller.signal.aborted || currentScope() !== identity) return;
        const suggestions: Suggestion[] = [];
        if (u.status === 'fulfilled') for (const user of u.value.items.slice(0, SUGGESTION_LIMIT)) {
          if (!isId(user.userId)) continue;
          suggestions.push({ key: `user:${user.userId}`, userId: user.userId, label: user.displayName || 'Thành viên cộng đồng', detail: 'Thành viên', href: viewer === user.userId ? '/profile' : pathFor('memberProfile', { userId: user.userId }) });
        }
        if (p.status === 'fulfilled') for (const post of p.value.items.slice(0, SUGGESTION_LIMIT)) {
          if (!isId(post.id)) continue;
          suggestions.push({ key: `post:${post.id}`, label: post.title || 'Bài viết cộng đồng', detail: 'Bài viết', href: pathFor('post', { postId: post.id }) });
        }
        const failed = Number(u.status === 'rejected') + Number(p.status === 'rejected');
        setResult({ key, rows: uniqueSuggestions(suggestions), status: failed === 2 ? 'error' : failed ? 'partial' : 'ready' });
      });
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [visible, term, scope, identity, viewer, canSearchUsers, key]);

  function go(href: string, query: string) {
    remember(identity, query); setRecent(readHistory(identity)); setOpen(false); setActive(-1); setResult(null); navigate(href);
  }
  function choose(item: Suggestion) { go(item.href, item.key.startsWith('recent:') ? item.label : q); }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (visible && selected) choose(selected);
    else go(searchPath(q, 'POST'), q);
  }
  function keyboard(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') { setOpen(false); setActive(-1); setResult(null); }
    else if (scope && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault(); setOpen(true); setActive(i => moveSelection(i, event.key === 'ArrowDown' ? 1 : -1, choices.length));
    }
  }
  return <div className="ccf-search-wrap" ref={root} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setActive(-1); setResult(null); } }}>
    <form className="cc-social-search ccf-search" role="search" onSubmit={submit}>
      <button type="submit" className="ccf-search-submit" aria-label="Tìm kiếm"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg></button>
      <input ref={input} type="search" role="combobox" aria-autocomplete="list" aria-expanded={visible} aria-controls={visible ? `${id}-options` : undefined} aria-activedescendant={visible && selected ? `${id}-${active}` : undefined} enterKeyHint="search" aria-label="Tìm kiếm bài viết, thành viên" placeholder="Tìm kiếm trên Community" value={draft} maxLength={200} onFocus={() => { setRecent(readHistory(identity)); setOpen(true); }} onClick={() => { setOpen(true); }} onChange={event => { setDraft(event.target.value); setOpen(true); setActive(-1); setResult(null); }} onKeyDown={keyboard}/>
    </form>
    {visible && <div className="ccf-search-panel">
      <div className="ccf-search-heading"><strong>{q ? 'Gợi ý tìm kiếm' : 'Tìm kiếm gần đây'}</strong>{!q && recent.length > 0 && <button type="button" onClick={() => { clearHistory(identity); setRecent([]); setActive(-1); input.current?.focus(); }}>Xóa lịch sử</button>}</div>
      <div role="status" className="ccf-search-status">{!q && !recent.length ? 'Chưa có tìm kiếm trong phiên này.' : q && !term ? 'Nhập ít nhất 2 ký tự để nhận gợi ý.' : term && (!live || live.status === 'loading') ? 'Đang tìm kiếm…' : live?.status === 'error' ? 'Không tải được gợi ý. Bạn vẫn có thể tìm kiếm.' : live?.status === 'partial' ? 'Một phần gợi ý chưa khả dụng.' : term && live?.status === 'ready' && !rows.length ? 'Không có gợi ý phù hợp.' : ''}</div>
      <div id={`${id}-options`} role="listbox" aria-label="Gợi ý tìm kiếm">
        {choices.map((item, index) => <div id={`${id}-${index}`} key={item.key} role="option" aria-selected={active === index} className="ccf-search-option" onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}>
          {item.userId ? <AccountAvatar userId={item.userId} name={item.label} size="sm"/> : <Icon name={item.key.startsWith('post:') ? 'campaign' : item.key.startsWith('recent:') ? 'schedule' : 'search'}/>}
          <span><strong>{item.label}</strong><small>{item.detail}</small></span>
          <Icon name="chevron_right" size="sm"/>
        </div>)}
      </div>
    </div>}
  </div>;
}
