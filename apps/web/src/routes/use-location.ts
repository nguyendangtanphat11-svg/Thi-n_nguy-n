import { useEffect, useSyncExternalStore } from 'react';

const change = 'community:navigate';
function subscribe(callback: () => void) {
  window.addEventListener(change, callback);
  window.addEventListener('popstate', callback);
  return () => { window.removeEventListener(change, callback); window.removeEventListener('popstate', callback); };
}
export function navigate(path: string, replace = false, state: unknown = null) {
  const url = new URL(path, location.origin);
  if (url.origin !== location.origin || !path.startsWith('/') || path.startsWith('//')) return;
  if (replace) history.replaceState(state, '', url);
  else history.pushState(state, '', url);
  window.dispatchEvent(new Event(change));
}
export function useLocation() {
  const url = useSyncExternalStore(subscribe, () => location.pathname + location.search);
  useEffect(() => {
    function follow(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const dest = new URL(link.href);
      if (dest.origin !== location.origin || !/^https?:$/.test(dest.protocol) || dest.hash || link.getAttribute('href')?.startsWith('#')) return;
      event.preventDefault();
      navigate(dest.pathname + dest.search);
    }
    document.addEventListener('click', follow);
    return () => document.removeEventListener('click', follow);
  }, []);
  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    let completed = false;
    const focusContent = () => {
      if (completed) return;
      const content = root.querySelector<HTMLElement>('main h1') ?? root.querySelector<HTMLElement>('main');
      if (!content) return;
      completed = true;
      if (!content.hasAttribute('tabindex')) content.tabIndex = -1;
      content.focus({ preventScroll: true });
    };
    const observer = new MutationObserver(focusContent);
    observer.observe(root, { childList: true, subtree: true });
    focusContent();
    return () => observer.disconnect();
  }, [url]);
  return url;
}
