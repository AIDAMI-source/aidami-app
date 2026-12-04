/**
 * Active care recipient for the current app session.
 * Persists across reloads via expo-sqlite/localStorage (same as Auth).
 */
import 'expo-sqlite/localStorage/install';

const ACTIVE_KEY = 'aidami.activeCareRecipientId';
const RECENTS_KEY = 'aidami.recentCareRecipientIds';
const MAX_RECENTS = 5;

let activeCareRecipientId: string | null = null;

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value == null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Storage unavailable (tests / constrained env) — memory still works.
  }
}

function pushRecentId(id: string): void {
  const raw = readStorage(RECENTS_KEY);
  let ids: string[] = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        ids = parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      ids = [];
    }
  }
  const next = [id, ...ids.filter((row) => row !== id)].slice(0, MAX_RECENTS);
  writeStorage(RECENTS_KEY, JSON.stringify(next));
}

export function getActiveCareRecipientId(): string | null {
  if (activeCareRecipientId) return activeCareRecipientId;
  const stored = readStorage(ACTIVE_KEY);
  activeCareRecipientId = stored;
  return stored;
}

export function setActiveCareRecipientId(id: string | null): void {
  activeCareRecipientId = id;
  writeStorage(ACTIVE_KEY, id);
  if (id) {
    pushRecentId(id);
  }
}

export function clearActiveCareRecipientId(): void {
  activeCareRecipientId = null;
  writeStorage(ACTIVE_KEY, null);
}

/** Recently selected proches (most recent first), for selector UX. */
export function getRecentCareRecipientIds(): string[] {
  const raw = readStorage(RECENTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}
