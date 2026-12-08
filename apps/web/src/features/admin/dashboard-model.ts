export type DashboardDay = { day: string; posts: number; comments: number; users: number | null };
export type DashboardStatistics = { generatedAt: string; timezone: 'UTC'; totals: { posts: number; comments: number; pendingPosts: number; pendingComments: number; pendingReports: number; users: number | null; activeUsers: number | null }; days: DashboardDay[] };
function record(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null && !Array.isArray(v); }
function count(v: unknown): v is number { return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0; }
function optionalCount(v: unknown): v is number | null { return v === null || count(v); }
export function parseDashboard(v: unknown): DashboardStatistics | null {
  if (!record(v) || v.timezone !== 'UTC' || typeof v.generatedAt !== 'string' || !Number.isFinite(Date.parse(v.generatedAt)) || !record(v.totals) || !Array.isArray(v.days) || v.days.length !== 7) return null;
  const t = v.totals;
  if (!count(t.posts) || !count(t.comments) || !count(t.pendingPosts) || !count(t.pendingComments) || !count(t.pendingReports) || !optionalCount(t.users) || !optionalCount(t.activeUsers)) return null;
  if (t.pendingPosts > t.posts || t.pendingComments > t.comments || (t.users === null) !== (t.activeUsers === null) || (t.users !== null && t.activeUsers !== null && t.activeUsers > t.users)) return null;
  const today = new Date(v.generatedAt); today.setUTCHours(0,0,0,0);
  const days: DashboardDay[] = [];
  for (let i=0; i<7; i++) {
    const d: unknown = v.days[i]; const expected = new Date(today); expected.setUTCDate(expected.getUTCDate()-6+i);
    if (!record(d) || d.day !== expected.toISOString().slice(0,10) || !count(d.posts) || !count(d.comments) || !optionalCount(d.users) || (d.users === null) !== (t.users === null)) return null;
    days.push({ day: d.day, posts: d.posts, comments: d.comments, users: d.users });
  }
  return { generatedAt: v.generatedAt, timezone:'UTC', totals: { posts:t.posts,comments:t.comments,pendingPosts:t.pendingPosts,pendingComments:t.pendingComments,pendingReports:t.pendingReports,users:t.users,activeUsers:t.activeUsers },days };
}
