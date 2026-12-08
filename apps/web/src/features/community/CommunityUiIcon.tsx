import type { ReactNode } from 'react';

// Local SVGs: these names are independent of the subset of glyphs in the font.
const shapes: Record<string, ReactNode> = {
  home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>,
  edit: <><path d="m15 5 4 4M4 16l-1 5 5-1L20 8a2.8 2.8 0 0 0-4-4Z"/></>,
  work: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/></>,
  business: <><path d="M3 21V3h12v18M15 10h6v11M1 21h22M7 7h1m3 0h1M7 11h1m3 0h1M7 15h1m3 0h1M7 21v-3h4v3"/></>,
  badge: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9 3h6v4H9zM14 12h3m-3 4h3M7 18v-1a3 3 0 0 1 6 0v1"/><circle cx="10" cy="11" r="2"/></>,
  school: <><path d="m2 9 10-5 10 5-10 5zM6 11v6c4 3 8 3 12 0v-6M22 9v7"/></>,
  menu_book: <><path d="M12 6c-3-3-7-3-10-2v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2v15"/></>,
  location_on: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  person: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  translate: <><path d="M3 5h12M9 2v3M13 5c-1 6-5 10-10 12M5 9c2 4 5 6 8 8M14 21l4-11 4 11M15.5 17h5"/></>,
  favorite: <path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z"/>,
  volunteer_activism: <><path d="M14 11 9 6a3 3 0 0 1 5-3 3 3 0 0 1 5 3l-5 5ZM2 13h4v8H2zM6 14h6a2 2 0 0 1 0 4H9m3 0 7-4a2 2 0 0 1 2 3l-7 4H6"/></>,
  language: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a17 17 0 0 1 0 18 17 17 0 0 1 0-18"/></>,
  public: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a17 17 0 0 1 0 18 17 17 0 0 1 0-18"/></>,
  link: <><path d="m10 13 4-4M8 16l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M16 8l1-1a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(1 1) scale(.9)"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/></>,
  add_circle_outline: <><circle cx="12" cy="12" r="9"/><path d="M8 12h8m-4-4v8"/></>,
  cake: <><path d="M3 13h18v8H3zM3 16c2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0M7 13V9m5 4V9m5 4V9M7 5v1m5-3v3m5-1v1"/></>,
  visibility_off: <><path d="m3 3 18 18M10 10a3 3 0 0 0 4 4M6 6C3 8 2 12 2 12s4 7 10 7a10 10 0 0 0 5-1M10 5h2c6 0 10 7 10 7a16 16 0 0 1-3 4"/></>,
  groups: <><circle cx="12" cy="7" r="3"/><path d="M6 20v-2a6 6 0 0 1 12 0v2H6ZM4 5a3 3 0 0 0 0 6m16-6a3 3 0 0 1 0 6M4 13a5 5 0 0 0-3 5v1h3m16-6a5 5 0 0 1 3 5v1h-3"/></>,
  verified: <><path d="m12 2 3 3 4 .5.5 4 2.5 2.5-2.5 2.5-.5 4-4 .5-3 3-3-3-4-.5-.5-4L2 12l2.5-2.5.5-4 4-.5Z"/><path d="m8 12 3 3 5-6"/></>,
  map: <><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/></>,
  chat_bubble: <path d="M4 3h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8l-5 4V4a1 1 0 0 1 1-1Z"/>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.2"/></>,
};

export function CommunityUiIcon({name, className}: {name: string; className?: string}) {
  const shape = Object.prototype.hasOwnProperty.call(shapes, name) ? shapes[name] : shapes.info;
  return <svg className={className} width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{shape}</svg>;
}
