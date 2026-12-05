import { useState } from 'react';

const STORAGE_KEY = 'variants.onboarding.v1';

interface OnboardingState {
  dismissed: boolean;
  completed: boolean;
  /** The user opened a result in the compare viewer. */
  opened: boolean;
}

const DEFAULTS: OnboardingState = { dismissed: false, completed: false, opened: false };

function readStored(): OnboardingState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as Partial<OnboardingState>;
    return {
      dismissed: record.dismissed === true,
      completed: record.completed === true,
      opened: record.opened === true,
    };
  } catch {
    return null;
  }
}

function writeStored(state: OnboardingState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage blocked or full: the checklist still works for this visit.
  }
}

/** `?onboarding=reset` lets us replay the first-run flow without devtools. */
function resetIfRequested() {
  const url = new URL(window.location.href);
  if (url.searchParams.get('onboarding') !== 'reset') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
  url.searchParams.delete('onboarding');
  window.history.replaceState(null, '', url);
}

function loadInitial() {
  resetIfRequested();
  const stored = readStored();
  return { state: stored ?? DEFAULTS, hasRecord: stored !== null };
}

/** First-run checklist state, kept in localStorage so it survives reloads. */
export function useOnboarding() {
  const [initial] = useState(loadInitial);
  const [state, setState] = useState(initial.state);
  const [hasRecord, setHasRecord] = useState(initial.hasRecord);

  function update(patch: Partial<OnboardingState>) {
    // Updater form so two marks in the same tick don't overwrite each other.
    setState((current) => {
      const next = { ...current, ...patch };
      writeStored(next);
      return next;
    });
    setHasRecord(true);
  }

  return {
    ...state,
    /** False for a first-time visitor; lets us tell them apart from returning users. */
    hasRecord,
    dismiss: () => update({ dismissed: true }),
    // Reset `opened` too, or a finished checklist would complete again the moment it reopens.
    reopen: () => update({ dismissed: false, completed: false, opened: false }),
    markOpened: () => {
      if (!state.opened) update({ opened: true });
    },
    markCompleted: () => {
      if (!state.completed) update({ completed: true });
    },
  };
}
