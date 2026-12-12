import { useId, useState } from 'react';
import { PostLinks } from './PostLinks';

// Keep full text in the DTO; only shorten the presentation of long cards.
export function postTextExcerpt(text: string): string | null {
  const content = text.trim();
  const lines = content.split(/\r\n|\r|\n/);
  const limited = lines.slice(0, 5).join('\n');
  const chars = Array.from(limited);
  if (lines.length <= 5 && chars.length <= 420) return null;
  let excerpt = chars.slice(0, 420).join('').trimEnd();
  if (chars.length > 420) {
    const boundary = excerpt.search(/\s+\S*$/u);
    if (boundary > excerpt.length - 60 && boundary > 0) excerpt = excerpt.slice(0, boundary).trimEnd();
  }
  return excerpt + '…';
}

export function CollapsiblePostText({text, video = false, enabled = true}: {text: string; video?: boolean; enabled?: boolean}) {
  const [expandedText, setExpandedText] = useState<string | null>(null);
  const id = useId();
  const excerpt = enabled ? postTextExcerpt(text) : null;
  if (excerpt === null) return <PostLinks text={text} video={video}/>;
  const expanded = expandedText === text;
  return <div className="cc-post-text-toggle">
    <div id={id}>{expanded ? <PostLinks text={text} video={video}/> : <p className="ccw-post-content cc-post-text-excerpt">{excerpt}</p>}</div>
    <button type="button" className="cc-post-text-more" aria-expanded={expanded} aria-controls={id} onClick={event => {
      const button = event.currentTarget;
      setExpandedText(expanded ? null : text);
      if (expanded) requestAnimationFrame(() => {
        if (!button.isConnected) return;
        const rect = button.getBoundingClientRect();
        const header = button.closest('.ccv2-shell')?.querySelector('.ccv2-header');
        const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
        if (rect.top < top || rect.bottom > window.innerHeight) button.scrollIntoView({block:'center', behavior:'auto'});
      });
    }}>{expanded ? 'Thu gọn' : 'Xem thêm'}</button>
  </div>;
}
