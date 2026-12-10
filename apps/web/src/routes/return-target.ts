import { matchRoute } from './match-route';
import { paths } from './paths';
import { registry } from './route-config';

// Allow only canonical registered paths. No query or fragment is needed by these routes.
export function safeReturnTarget(candidate: unknown): string {
  if (typeof candidate !== 'string') return paths.home;
  const route = matchRoute(candidate);
  if (!route || registry[route.id].layout === 'auth' && route.id !== 'onboarding'
    || route.id === 'forbidden' || route.id === 'notFound') return paths.home;
  return route.pathname;
}

export function postLoginTarget(candidate: unknown, admin: boolean): string {
  const target = safeReturnTarget(candidate);
  const route = matchRoute(target);
  const adminRoute = route !== null && registry[route.id].policy === 'admin';
  if (admin) return adminRoute ? target : paths.admin;
  return adminRoute ? paths.home : target;
}
