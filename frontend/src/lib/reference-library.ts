import type { SavedReference } from '@/lib/types';
const STORAGE_KEY = 'variants.reference-library.v1';
export const MAX_LIBRARY_ITEMS = 50;
const KINDS: readonly string[] = ['character', 'product', 'clothing'];

const isSavedReference = (value: unknown): value is SavedReference => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.referenceId === 'string' &&
    typeof item.url === 'string' &&
    typeof item.name === 'string' &&
    typeof item.kind === 'string' &&
    KINDS.includes(item.kind) &&
    typeof item.savedAt === 'string'
  );
};

/** Whatever was saved before; a damaged or foreign value reads as an empty library. */
export const loadLibrary = (): SavedReference[] => {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isSavedReference).slice(0, MAX_LIBRARY_ITEMS) : [];
  } catch {
    return [];
  }
};

export const storeLibrary = (items: SavedReference[]): boolean => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_LIBRARY_ITEMS)));
    return true;
  } catch {
    return false;
  }
};
