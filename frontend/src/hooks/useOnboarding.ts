import { useCallback, useState } from 'react';

// New key: people who only saw the old checklist still get the tour once.
const STORAGE_KEY = 'variants.tour.v1';

const readSeen = (): boolean | null => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === null ? null : raw === 'seen';
  } catch {
    return null;
  }
};

const writeSeen = () => {
  try {
    window.localStorage.setItem(STORAGE_KEY, 'seen');
  } catch {
    // Storage blocked: the tour just shows again next visit.
  }
};

/** `?onboarding=reset` replays the first-run tour without devtools. */
const resetIfRequested = () => {
  const url = new URL(window.location.href);
  if (url.searchParams.get('onboarding') !== 'reset') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
  url.searchParams.delete('onboarding');
  window.history.replaceState(null, '', url);
};

const loadInitial = () => {
  resetIfRequested();
  return readSeen();
};

const useOnboarding = () => {
  const [stored] = useState(loadInitial);
  const [seen, setSeen] = useState(stored === true);
  const [replaying, setReplaying] = useState(false);

  const finish = useCallback(() => {
    writeSeen();
    setSeen(true);
    setReplaying(false);
  }, []);
  const replay = useCallback(() => setReplaying(true), []);

  return {
    seen,
    /** False for a first-time visitor; lets us tell them apart from returning users. */
    hasRecord: stored !== null,
    replaying,
    finish,
    replay,
  };
};

export default useOnboarding;
