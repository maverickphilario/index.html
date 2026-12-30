import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_RADIUS,
  checkItemCatch,
  chooseItemKind,
  clampToArena,
  computeDifficulty,
  isGameOver,
  resolveCatch,
  stepPlayerPosition,
} from './gameLogic';

test('clampToArena keeps player inside the circular travertine stage', () => {
  const inside = clampToArena(1, 1);
  assert.equal(inside.x, 1);
  assert.equal(inside.z, 1);

  const outside = clampToArena(10, 0);
  assert.ok(Math.abs(outside.x - ARENA_RADIUS) < 1e-6);
  assert.equal(outside.z, 0);
});

test('computeDifficulty ramps spawn speed, fall speed, and chili waves over time', () => {
  const start = computeDifficulty(0);
  const mid = computeDifficulty(30);
  const late = computeDifficulty(80);
  assert.ok(mid.spawnInterval < start.spawnInterval);
  assert.ok(late.spawnInterval < mid.spawnInterval);
  assert.ok(late.fallSpeed > mid.fallSpeed);
  assert.ok(mid.hazardChance > start.hazardChance);
  assert.ok(late.hazardChance > mid.hazardChance);
  assert.ok(late.hazardChance <= 0.68);
  assert.equal(start.extraChiliMax, 0);
  assert.ok(mid.extraChiliMax >= 1);
  assert.ok(late.extraChiliMax >= 3);
  assert.ok(late.extraChiliChance > mid.extraChiliChance);
});

test('chooseItemKind respects hazard probability band', () => {
  assert.equal(chooseItemKind(0.05, 0.2), 'hazard');
  assert.equal(chooseItemKind(0.3, 0.2), 'water');
  assert.equal(chooseItemKind(0.95, 0.2), 'fiber');
});

test('checkItemCatch detects catches accurately and ignores high/distant items', () => {
  assert.equal(checkItemCatch({ x: 0.2, y: 0.5, z: 0.1, radius: 0.3 }, 0, 0, 0), true);
  assert.equal(checkItemCatch({ x: 0.2, y: 3.5, z: 0.1, radius: 0.3 }, 0, 0, 0), false);
  assert.equal(checkItemCatch({ x: 2.0, y: 0.5, z: 2.0, radius: 0.3 }, 0, 0, 0), false);
});

test('resolveCatch increments combos/multipliers and hazard drains vitality', () => {
  const w = resolveCatch('water', 0);
  assert.equal(w.scoreDelta, 10);
  assert.equal(w.combo, 1);
  assert.equal(w.vitalityDelta, 0);

  const f = resolveCatch('fiber', 7);
  assert.equal(f.combo, 8);
  assert.equal(f.scoreDelta, 45); // 15 * 3x multiplier

  const h = resolveCatch('hazard', 8);
  assert.equal(h.combo, 0);
  assert.equal(h.vitalityDelta, -1);
  assert.equal(isGameOver(0), true);
  assert.equal(isGameOver(1), false);
});

test('stepPlayerPosition clamps dt and keeps movement bounded', () => {
  const next = stepPlayerPosition(0, 0, 100, 0, 10); // dt clamped to 0.05s
  assert.ok(Math.hypot(next.x, next.z) <= ARENA_RADIUS + 1e-6);
});
