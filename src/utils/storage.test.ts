import assert from 'node:assert/strict';
import test from 'node:test';
import { hydrateInitialData, mergeById } from './storage';
import { STORAGE_KEYS } from '../data/constants';

test('mergeById combines legacy and current items without duplicates', () => {
  const merged = mergeById(
    [{ id: 'b2', val: 'new' }],
    [
      { id: 'b2', val: 'old' },
      { id: 'b1', val: 'legacy' },
    ]
  );
  assert.equal(merged.length, 2);
  assert.equal(merged[0].val, 'new');
  assert.equal(merged[1].id, 'b1');
});

test('hydrateInitialData migrates legacy v1 localStorage records into v2 safely', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  };
  try {
    store.set(
      'catatan_bab_records_v1',
      JSON.stringify([
        {
          id: 'legacy_1',
          dateTime: '2026-12-01T07:00',
          timeStart: '07:00',
          timeEnd: '07:05',
          type: 3,
          color: 'Cokelat Normal',
          note: 'Dari versi lama',
          createdAt: '2026-12-01T07:05:00.000Z',
        },
      ])
    );
    store.set('catatan_bab_profile_v1', JSON.stringify({ name: 'Budi', age: 30 }));

    const hydrated = hydrateInitialData();
    assert.equal(hydrated.records.length, 1);
    assert.equal(hydrated.records[0].id, 'legacy_1');
    assert.equal(hydrated.profile.name, 'Budi');
    assert.ok(store.get(STORAGE_KEYS.records)?.includes('legacy_1'));
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
});
