export type FeedTab = 'feed' | 'following' | 'own' | 'saved';
export function resolveFeedTab(view: string | null, canUsePersonalFeed: boolean): FeedTab {
  if (!canUsePersonalFeed) return 'feed';
  return view === 'following' || view === 'own' || view === 'saved' ? view : 'feed';
}
export function feedViewHref(tab: FeedTab): string {
  return tab === 'feed' ? '/feed' : '/feed?view=' + tab;
}
