import { useSyncExternalStore } from 'react';

export const ROUTES = ['create', 'explore', 'library', 'generations'] as const;

export type Route = (typeof ROUTES)[number];

const DEFAULT_ROUTE: Route = 'create';

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return (ROUTES as readonly string[]).includes(hash)
    ? (hash as Route)
    : DEFAULT_ROUTE;
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function navigate(route: Route) {
  window.location.hash = `/${route}`;
}

/** Tiny hash router: `#/library` → `'library'`. No dependency needed for four pages. */
export function useRoute(): Route {
  return useSyncExternalStore(subscribe, readRoute, () => DEFAULT_ROUTE);
}
