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

  if (!cleared) {
    saveLocal(STORAGE_KEYS.records, []);
    saveLocal(STORAGE_KEYS.checkins, []);
    saveLocal(STORAGE_KEYS.profile, existingProfile);
    saveLocal(STORAGE_KEYS.seeded, true);
    saveLocal(STORAGE_KEYS.clearedV3, true);
    return { records: [], checkins: [], profile: existingProfile };
  }

  return {
    records: loadLocal<BabRecord[]>(STORAGE_KEYS.records, []),
    checkins: loadLocal<LifestyleCheckin[]>(STORAGE_KEYS.checkins, []),
    profile: existingProfile,
  };
}

export function exportBackupJSON(
  records: BabRecord[],
  checkins: LifestyleCheckin[],
  profile: UserProfile
): string {
  return JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      profile,
      records,
      checkins,
    },
    null,
    2
  );
}

export function parseBackupJSON(raw: string): {
  records: BabRecord[];
  checkins: LifestyleCheckin[];
  profile: UserProfile;
} | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const records = Array.isArray(parsed.records) ? (parsed.records as BabRecord[]) : [];
    const checkins = Array.isArray(parsed.checkins) ? (parsed.checkins as LifestyleCheckin[]) : [];
    const profile = {
      ...DEFAULT_PROFILE,
      ...(parsed.profile && typeof parsed.profile === 'object' ? parsed.profile : {}),
    } as UserProfile;
    return { records, checkins, profile };
  } catch {
    return null;
  }
}
