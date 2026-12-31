import { DEFAULT_PROFILE, STORAGE_KEYS } from '../data/constants';
import type { BabRecord, LifestyleCheckin, UserProfile } from '../types/tracker';

const memoryFallback = new Map<string, string>();

const LEGACY_KEYS = {
  records: 'catatan_bab_records_v1',
  checkins: 'catatan_bab_checkins_v1',
  profile: 'catatan_bab_profile_v1',
} as const;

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

function mergeById<T extends { id: string }>(primary: T[], legacy: T[]): T[] {
  const seen = new Set(primary.map((item) => item.id));
  const merged = [...primary];
  for (const item of legacy) {
    if (item && typeof item.id === 'string' && !seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function hydrateInitialData(): {
  records: BabRecord[];
  checkins: LifestyleCheckin[];
  profile: UserProfile;
} {
  const rawProfileV2 = loadLocal<Partial<UserProfile>>(STORAGE_KEYS.profile, {});
  const rawProfileV1 = loadLocal<Partial<UserProfile>>(LEGACY_KEYS.profile, {});
  const existingProfile: UserProfile = {
    ...DEFAULT_PROFILE,
    ...rawProfileV1,
    ...rawProfileV2,
    name: rawProfileV2.name?.trim() || rawProfileV1.name?.trim() || '',
    age: rawProfileV2.age !== '' && rawProfileV2.age !== undefined ? rawProfileV2.age : rawProfileV1.age ?? '',
    gender: rawProfileV2.gender || rawProfileV1.gender || '',
    waterGoalLiters:
      typeof rawProfileV2.waterGoalLiters === 'number'
        ? rawProfileV2.waterGoalLiters
        : typeof rawProfileV1.waterGoalLiters === 'number'
          ? rawProfileV1.waterGoalLiters
          : DEFAULT_PROFILE.waterGoalLiters,
  };

  const rawRecordsV2 = loadLocal<BabRecord[]>(STORAGE_KEYS.records, []);
  const rawRecordsV1 = loadLocal<BabRecord[]>(LEGACY_KEYS.records, []);
  const rawCheckinsV2 = loadLocal<LifestyleCheckin[]>(STORAGE_KEYS.checkins, []);
  const rawCheckinsV1 = loadLocal<LifestyleCheckin[]>(LEGACY_KEYS.checkins, []);

  const safeV2Records = Array.isArray(rawRecordsV2) ? rawRecordsV2 : [];
  const safeV1Records = Array.isArray(rawRecordsV1) ? rawRecordsV1 : [];
  const safeV2Checkins = Array.isArray(rawCheckinsV2) ? rawCheckinsV2 : [];
  const safeV1Checkins = Array.isArray(rawCheckinsV1) ? rawCheckinsV1 : [];

  const records = mergeById(safeV2Records, safeV1Records);
  const checkins = mergeById(safeV2Checkins, safeV1Checkins);

  // Persist merged migration safely without ever clearing existing records
  if (records.length > safeV2Records.length) {
    saveLocal(STORAGE_KEYS.records, records);
  }
  if (checkins.length > safeV2Checkins.length) {
    saveLocal(STORAGE_KEYS.checkins, checkins);
  }
  const cleared = loadLocal<boolean>(STORAGE_KEYS.clearedV3, false);
  if (!cleared) {
    saveLocal(STORAGE_KEYS.records, records);
    saveLocal(STORAGE_KEYS.checkins, checkins);
    saveLocal(STORAGE_KEYS.profile, existingProfile);
    saveLocal(STORAGE_KEYS.seeded, true);
    saveLocal(STORAGE_KEYS.clearedV3, true);
  }

  return {
    records,
    checkins,
    profile: existingProfile,
  };
}

export { mergeById };
