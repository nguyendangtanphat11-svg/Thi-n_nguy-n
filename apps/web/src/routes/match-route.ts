import { paths, validId, type RouteId } from './paths';

export interface RouteMatch { id: RouteId; params: Readonly<Record<string, string>>; pathname: string }
const patterns = (Object.keys(paths) as RouteId[]).map(id => ({ id, segments: paths[id].split('/') }))
  .sort((a, b) => Number(paths[a.id].includes(':')) - Number(paths[b.id].includes(':')));

export function matchRoute(pathname: string): RouteMatch | null {
  if (!pathname.startsWith('/') || /[?#%\\\s]/.test(pathname) || pathname.includes('//')) return null;
  const segments = pathname.split('/');
  for (const pattern of patterns) {
    if (pattern.segments.length !== segments.length) continue;
    const params: Record<string, string> = {};
    if (pattern.segments.every((part, i) => {
      const value = segments[i]!;
      if (!part.startsWith(':')) return part === value;
      if (!validId(value)) return false;
      params[part.slice(1)] = value;
      return true;
    })) return { id: pattern.id, params, pathname };
  }
  return null;
}
