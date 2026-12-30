import { DEFAULT_PROFILE, STORAGE_KEYS } from '../data/constants';
import type { BabRecord, LifestyleCheckin, UserProfile } from '../types/tracker';

const memoryFallback = new Map<string, string>();

export function saveLocal<T>(key: string, value: T): void {
  const serialized = JSON.stringify(value);
  memoryFallback.set(key, serialized);
  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    // Fallback cleanly in memory-only contexts
  }
}

export function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // Ignore storage read errors
  }
  const mem = memoryFallback.get(key);
  if (mem !== undefined) {
    try {
      return JSON.parse(mem) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function removeLocal(key: string): void {
  memoryFallback.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage remove errors
  }
}

export function generateId(prefix = 'bab'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function hydrateInitialData(): {
  records: BabRecord[];
  checkins: LifestyleCheckin[];
  profile: UserProfile;
} {
  const cleared = loadLocal<boolean>(STORAGE_KEYS.clearedV3, false);
  const existingProfile = {
    ...DEFAULT_PROFILE,
    ...loadLocal<Partial<UserProfile>>(STORAGE_KEYS.profile, {}),
  };
  const rawRecords = loadLocal<BabRecord[]>(STORAGE_KEYS.records, []);
  const rawCheckins = loadLocal<LifestyleCheckin[]>(STORAGE_KEYS.checkins, []);
  const records = Array.isArray(rawRecords) ? rawRecords : [];
  const checkins = Array.isArray(rawCheckins) ? rawCheckins : [];

  if (!cleared) {
    saveLocal(STORAGE_KEYS.records, records);
    saveLocal(STORAGE_KEYS.checkins, checkins);
    saveLocal(STORAGE_KEYS.profile, existingProfile);
    saveLocal(STORAGE_KEYS.seeded, true);
    saveLocal(STORAGE_KEYS.clearedV3, true);
    return { records, checkins, profile: existingProfile };
  }

  return {
    records,
    checkins,
    profile: existingProfile,
  };
}
