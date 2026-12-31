import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { DEFAULT_PROFILE, STORAGE_KEYS } from '../data/constants';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  BabRecord,
  DiscomfortType,
  ExerciseLevel,
  LifestyleCheckin,
  UserProfile,
} from '../types/tracker';
import { loadLocal, saveLocal } from './storage';

// Blueprint-synchronized validation constants
export const SYNC_KEY_REGEX = /^CB-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const DATE_TIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const TIME_REGEX = /^(\d{2}:\d{2})?$/;

const SYNC_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_NAME_LEN = 100;
const MAX_COLOR_LEN = 40;
const MAX_NOTE_LEN = 1000;
const MAX_RECORDED_AT_LEN = 40;
const MAX_FOODS = 20;
const MAX_FOOD_LEN = 80;
const MAX_WATER_DISPLAY_LEN = 40;
const MAX_LABEL_LEN = 80;
const MAX_SUMMARY_LEN = 600;
const MAX_ACTIONS = 10;
const MAX_ACTION_LEN = 300;
const VALID_GENDERS = new Set(['', 'Laki-laki', 'Perempuan']);
const VALID_EXERCISES = new Set<ExerciseLevel>(['Ya', 'Sedikit', 'Belum']);
const VALID_DISCOMFORTS = new Set<DiscomfortType>([
  'Tidak ada',
  'Kembung',
  'Mulas',
  'Keras saat mengejan',
]);

export function generateSyncKey(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let raw = '';
  for (let i = 0; i < 16; i++) {
    raw += SYNC_ALPHABET[bytes[i] % SYNC_ALPHABET.length];
  }
  return `CB-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function normalizeSyncKey(input: string): string | null {
  const cleaned = input.trim().toUpperCase().replace(/\s+/g, '');
  if (SYNC_KEY_REGEX.test(cleaned)) return cleaned;
  const alnum = cleaned.replace(/^CB-?/, '').replace(/[^A-Z0-9]/g, '');
  if (alnum.length === 16) {
    const formatted = `CB-${alnum.slice(0, 4)}-${alnum.slice(4, 8)}-${alnum.slice(8, 12)}-${alnum.slice(12, 16)}`;
    if (SYNC_KEY_REGEX.test(formatted)) return formatted;
  }
  return null;
}

export function getOrCreateLocalSyncKey(): string {
  const existing = loadLocal<string>(STORAGE_KEYS.syncKey, '');
  const normalized = typeof existing === 'string' ? normalizeSyncKey(existing) : null;
  if (normalized) return normalized;
  const fresh = generateSyncKey();
  saveLocal(STORAGE_KEYS.syncKey, fresh);
  return fresh;
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const s = typeof value === 'string' ? value.trim() : fallback;
  return s.slice(0, maxLen);
}

function sanitizeId(rawId: string, prefix: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  if (cleaned && ID_REGEX.test(cleaned)) return cleaned;
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toSafeAge(age: string | number | undefined): number {
  const n = Math.round(Number(age));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(120, n);
}

function toSafeWaterGoal(goal: number | undefined): number {
  const n = Number(goal);
  if (!Number.isFinite(n)) return DEFAULT_PROFILE.waterGoalLiters;
  return Math.max(0.5, Math.min(5, Math.round(n * 100) / 100));
}

function toSafeDateTime(raw: string): string {
  if (DATE_TIME_REGEX.test(raw)) return raw;
  const parsed = new Date(raw);
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toSafeTime(raw: string | undefined): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return TIME_REGEX.test(s) ? s : '';
}

function toSafeIso(raw: string | undefined): string {
  const s = clampStr(raw, MAX_RECORDED_AT_LEN, '');
  if (s) return s;
  return new Date().toISOString();
}

function buildRecordPayload(syncKey: string, uid: string, rec: BabRecord) {
  const typeInt = Math.max(1, Math.min(7, Math.round(Number(rec.type) || 4)));
  return {
    syncKey,
    ownerId: uid,
    dateTime: toSafeDateTime(rec.dateTime),
    timeStart: toSafeTime(rec.timeStart),
    timeEnd: toSafeTime(rec.timeEnd),
    type: typeInt,
    color: clampStr(rec.color, MAX_COLOR_LEN, 'Cokelat Normal') || 'Cokelat Normal',
    note: clampStr(rec.note, MAX_NOTE_LEN, ''),
    recordedAt: toSafeIso(rec.createdAt),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildCheckinPayload(syncKey: string, uid: string, chk: LifestyleCheckin) {
  const foods = (Array.isArray(chk.foods) ? chk.foods : [])
    .map((f) => clampStr(f, MAX_FOOD_LEN, ''))
    .filter(Boolean)
    .slice(0, MAX_FOODS);
  const actions = (Array.isArray(chk.actions) ? chk.actions : [])
    .map((a) => clampStr(a, MAX_ACTION_LEN, ''))
    .filter(Boolean)
    .slice(0, MAX_ACTIONS);
  const waterLiters = Math.max(0, Math.min(15, Number(chk.waterLiters) || 0));
  const score = Math.max(0, Math.min(100, Number(chk.score) || 0));
  const exercise: ExerciseLevel = VALID_EXERCISES.has(chk.exercise) ? chk.exercise : 'Belum';
  const discomfort: DiscomfortType = VALID_DISCOMFORTS.has(chk.discomfort)
    ? chk.discomfort
    : 'Tidak ada';

  return {
    syncKey,
    ownerId: uid,
    foods,
    waterLiters,
    waterDisplay: clampStr(chk.waterDisplay, MAX_WATER_DISPLAY_LEN, `${waterLiters} L`),
    exercise,
    discomfort,
    score,
    label: clampStr(chk.label, MAX_LABEL_LEN, 'Tercatat') || 'Tercatat',
    summary: clampStr(chk.summary, MAX_SUMMARY_LEN, ''),
    actions,
    recordedAt: toSafeIso(chk.createdAt),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function mapCloudProfile(data: Record<string, unknown>): UserProfile {
  const ageNum = typeof data.age === 'number' ? data.age : 0;
  const genderStr =
    typeof data.gender === 'string' && VALID_GENDERS.has(data.gender)
      ? (data.gender as UserProfile['gender'])
      : '';
  const updatedAtTs = data.updatedAt as Timestamp | undefined;
  return {
    name: clampStr(data.name, MAX_NAME_LEN, ''),
    age: ageNum > 0 ? ageNum : '',
    gender: genderStr,
    waterGoalLiters: toSafeWaterGoal(data.waterGoalLiters as number),
    updatedAt:
      updatedAtTs && typeof updatedAtTs.toDate === 'function'
        ? updatedAtTs.toDate().toISOString()
        : undefined,
  };
}

function mapCloudRecord(id: string, data: Record<string, unknown>): BabRecord {
  return {
    id,
    dateTime: typeof data.dateTime === 'string' ? data.dateTime : toSafeDateTime(''),
    timeStart: typeof data.timeStart === 'string' ? data.timeStart : '',
    timeEnd: typeof data.timeEnd === 'string' ? data.timeEnd : '',
    type: typeof data.type === 'number' ? data.type : 4,
    color: typeof data.color === 'string' ? data.color : 'Cokelat Normal',
    note: typeof data.note === 'string' ? data.note : '',
    createdAt: typeof data.recordedAt === 'string' ? data.recordedAt : new Date().toISOString(),
  };
}

function mapCloudCheckin(id: string, data: Record<string, unknown>): LifestyleCheckin {
  return {
    id,
    foods: Array.isArray(data.foods) ? (data.foods as string[]) : [],
    waterLiters: typeof data.waterLiters === 'number' ? data.waterLiters : 0,
    waterDisplay: typeof data.waterDisplay === 'string' ? data.waterDisplay : '0 L',
    exercise: VALID_EXERCISES.has(data.exercise as ExerciseLevel)
      ? (data.exercise as ExerciseLevel)
      : 'Belum',
    discomfort: VALID_DISCOMFORTS.has(data.discomfort as DiscomfortType)
      ? (data.discomfort as DiscomfortType)
      : 'Tidak ada',
    score: typeof data.score === 'number' ? data.score : 0,
    label: typeof data.label === 'string' ? data.label : 'Tercatat',
    summary: typeof data.summary === 'string' ? data.summary : '',
    actions: Array.isArray(data.actions) ? (data.actions as string[]) : [],
    createdAt: typeof data.recordedAt === 'string' ? data.recordedAt : new Date().toISOString(),
  };
}

export interface CloudSyncResult {
  syncKey: string;
  foundExisting: boolean;
  profile: UserProfile;
  records: BabRecord[];
  checkins: LifestyleCheckin[];
  uploadedCount: number;
}

/**
 * Syncs local profile, BAB records, and check-ins against `/syncProfiles/{syncKey}`
 * using passwordless Anonymous Auth — zero Google account or password needed.
 */
export async function syncWithCloud(
  uid: string,
  syncKey: string,
  localRecords: BabRecord[],
  localCheckins: LifestyleCheckin[],
  localProfile: UserProfile,
  opts: { allowCreate?: boolean; mergeLocal?: boolean } = {}
): Promise<CloudSyncResult> {
  const { allowCreate = true, mergeLocal = true } = opts;
  const profilePath = `syncProfiles/${syncKey}`;
  const profileRef = doc(db, 'syncProfiles', syncKey);

  let foundExisting = false;
  let resolvedProfile: UserProfile = localProfile;

  try {
    let snap;
    try {
      snap = await getDocFromServer(profileRef);
    } catch {
      snap = await getDoc(profileRef);
    }
    if (!snap.exists()) {
      if (!allowCreate) {
        return {
          syncKey,
          foundExisting: false,
          profile: localProfile,
          records: localRecords,
          checkins: localCheckins,
          uploadedCount: 0,
        };
      }
      const initialName = clampStr(localProfile.name, MAX_NAME_LEN, '');
      const initialAge = toSafeAge(localProfile.age);
      const initialGender = VALID_GENDERS.has(localProfile.gender) ? localProfile.gender : '';
      const initialWater = toSafeWaterGoal(localProfile.waterGoalLiters);

      await setDoc(profileRef, {
        syncKey,
        ownerId: uid,
        name: initialName,
        age: initialAge,
        gender: initialGender,
        waterGoalLiters: initialWater,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      resolvedProfile = {
        name: initialName,
        age: initialAge > 0 ? initialAge : '',
        gender: initialGender,
        waterGoalLiters: initialWater,
        updatedAt: new Date().toISOString(),
      };
    } else {
      foundExisting = true;
      const cloudProfile = mapCloudProfile(snap.data() as Record<string, unknown>);
      resolvedProfile = cloudProfile.name
        ? cloudProfile
        : {
            ...cloudProfile,
            name: clampStr(localProfile.name, MAX_NAME_LEN, ''),
          };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  const recordsPath = `syncProfiles/${syncKey}/records`;
  const checkinsPath = `syncProfiles/${syncKey}/checkins`;

  let cloudRecords: BabRecord[] = [];
  let cloudCheckins: LifestyleCheckin[] = [];

  try {
    const recSnap = await getDocs(
      query(collection(db, recordsPath), where('syncKey', '==', syncKey), limit(500))
    );
    cloudRecords = recSnap.docs.map((d) => mapCloudRecord(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, recordsPath);
  }

  try {
    const chkSnap = await getDocs(
      query(collection(db, checkinsPath), where('syncKey', '==', syncKey), limit(200))
    );
    cloudCheckins = chkSnap.docs.map((d) =>
      mapCloudCheckin(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, checkinsPath);
  }

  const cloudRecIds = new Set(cloudRecords.map((r) => r.id));
  const cloudChkIds = new Set(cloudCheckins.map((c) => c.id));

  const missingRecords = mergeLocal
    ? localRecords
        .map((r) => ({ ...r, id: sanitizeId(r.id, 'bab') }))
        .filter((r) => !cloudRecIds.has(r.id))
    : [];
  const missingCheckins = mergeLocal
    ? localCheckins
        .map((c) => ({ ...c, id: sanitizeId(c.id, 'chk') }))
        .filter((c) => !cloudChkIds.has(c.id))
    : [];

  let uploadedCount = 0;
  const uploadItems: Array<
    { kind: 'record'; item: BabRecord } | { kind: 'checkin'; item: LifestyleCheckin }
  > = [
    ...missingRecords.map((item) => ({ kind: 'record' as const, item })),
    ...missingCheckins.map((item) => ({ kind: 'checkin' as const, item })),
  ];

  for (let i = 0; i < uploadItems.length; i += 350) {
    const chunk = uploadItems.slice(i, i + 350);
    const batch = writeBatch(db);
    for (const entry of chunk) {
      if (entry.kind === 'record') {
        batch.set(
          doc(db, recordsPath, entry.item.id),
          buildRecordPayload(syncKey, uid, entry.item)
        );
      } else {
        batch.set(
          doc(db, checkinsPath, entry.item.id),
          buildCheckinPayload(syncKey, uid, entry.item)
        );
      }
    }
    try {
      await batch.commit();
      uploadedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    }
  }

  const mergedRecords = [...missingRecords, ...cloudRecords].sort((a, b) =>
    b.dateTime.localeCompare(a.dateTime)
  );
  const mergedCheckins = [...missingCheckins, ...cloudCheckins].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  saveLocal(STORAGE_KEYS.syncKey, syncKey);

  return {
    syncKey,
    foundExisting,
    profile: resolvedProfile,
    records: mergedRecords,
    checkins: mergedCheckins,
    uploadedCount,
  };
}

export async function saveCloudProfile(syncKey: string, profile: UserProfile): Promise<void> {
  const path = `syncProfiles/${syncKey}`;
  try {
    await updateDoc(doc(db, 'syncProfiles', syncKey), {
      name: clampStr(profile.name, MAX_NAME_LEN, ''),
      age: toSafeAge(profile.age),
      gender: VALID_GENDERS.has(profile.gender) ? profile.gender : '',
      waterGoalLiters: toSafeWaterGoal(profile.waterGoalLiters),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudRecord(
  syncKey: string,
  uid: string,
  record: BabRecord
): Promise<void> {
  const safeId = sanitizeId(record.id, 'bab');
  const path = `syncProfiles/${syncKey}/records/${safeId}`;
  try {
    await setDoc(doc(db, 'syncProfiles', syncKey, 'records', safeId), buildRecordPayload(syncKey, uid, record));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudRecord(
  syncKey: string,
  recordId: string,
  payload: Omit<BabRecord, 'id' | 'createdAt'>
): Promise<void> {
  const safeId = sanitizeId(recordId, 'bab');
  const path = `syncProfiles/${syncKey}/records/${safeId}`;
  const typeInt = Math.max(1, Math.min(7, Math.round(Number(payload.type) || 4)));
  try {
    await updateDoc(doc(db, 'syncProfiles', syncKey, 'records', safeId), {
      dateTime: toSafeDateTime(payload.dateTime),
      timeStart: toSafeTime(payload.timeStart),
      timeEnd: toSafeTime(payload.timeEnd),
      type: typeInt,
      color: clampStr(payload.color, MAX_COLOR_LEN, 'Cokelat Normal') || 'Cokelat Normal',
      note: clampStr(payload.note, MAX_NOTE_LEN, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudRecord(syncKey: string, recordId: string): Promise<void> {
  const safeId = sanitizeId(recordId, 'bab');
  const path = `syncProfiles/${syncKey}/records/${safeId}`;
  try {
    await deleteDoc(doc(db, 'syncProfiles', syncKey, 'records', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudCheckin(
  syncKey: string,
  uid: string,
  checkin: LifestyleCheckin
): Promise<void> {
  const safeId = sanitizeId(checkin.id, 'chk');
  const path = `syncProfiles/${syncKey}/checkins/${safeId}`;
  try {
    await setDoc(
      doc(db, 'syncProfiles', syncKey, 'checkins', safeId),
      buildCheckinPayload(syncKey, uid, checkin)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
