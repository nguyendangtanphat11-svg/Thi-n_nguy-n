const pages = [
  { href: '/dev/design-system', label: 'Hệ thống thiết kế' },
  { href: '/dev/components', label: 'Thành phần' },
  { href: '/dev/layouts', label: 'Bố cục' },
];

export function DevNavigation() {
  return <nav aria-label="Tài liệu phát triển" className="ms-auto flex flex-wrap items-center gap-x-4 text-label text-primary-dark">
    {pages.map(page => <a key={page.href} href={page.href} aria-current={location.pathname === page.href ? 'page' : undefined}
      className="inline-flex min-h-11 items-center hover:underline aria-[current=page]:underline">{page.label}</a>)}
  </nav>;
}
