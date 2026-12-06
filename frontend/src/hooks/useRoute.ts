import { useSyncExternalStore } from 'react';

export const ROUTES = ['create', 'explore', 'library', 'generations'] as const;

export type Route = (typeof ROUTES)[number];

const DEFAULT_ROUTE: Route = 'create';

const readRoute = (): Route => {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return (ROUTES as readonly string[]).includes(hash)
    ? (hash as Route)
    : DEFAULT_ROUTE;
};

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

export const navigate = (route: Route) => {
  window.location.hash = `/${route}`;
};

const useRoute = (): Route => {
  return useSyncExternalStore(subscribe, readRoute, () => DEFAULT_ROUTE);
};

export default useRoute;
