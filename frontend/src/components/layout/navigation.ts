import { type AppIcon, Compass, History, Library, Plus } from '@/components/icons';
import type { Route } from '@/hooks/useRoute';

export interface NavItem {
  route: Route;
  label: string;
  shortLabel: string;
  icon: AppIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { route: 'create', label: 'Create', shortLabel: 'Create', icon: Plus },
  { route: 'explore', label: 'Explore', shortLabel: 'Explore', icon: Compass },
  { route: 'library', label: 'Library', shortLabel: 'Library', icon: Library },
  { route: 'generations', label: 'All generations', shortLabel: 'All', icon: History },
];
