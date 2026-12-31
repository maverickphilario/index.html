import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RUNNER_OUTFITS,
  RUNNER_UPGRADES,
  buyOrEquipOutfit,
  buyUpgrade,
  computeEffectiveStats,
  createDefaultShopState,
  getUpgradeCost,
} from './runnerShop';

test('default shop state owns and equips default outfit with 0 coins', () => {
  const s = createDefaultShopState();
  assert.equal(s.coins, 0);
  assert.deepEqual(s.ownedOutfits, ['default']);
  assert.equal(s.equippedOutfit, 'default');
  assert.equal(s.upgrades.magnet, 0);
});

test('buying an outfit deducts coins, unlocks it, and equips it immediately', () => {
  const cap = RUNNER_OUTFITS.find((o) => o.id === 'cap')!;
  const state = { ...createDefaultShopState(), coins: cap.cost + 15 };
  const res = buyOrEquipOutfit(state, 'cap');
  assert.equal(res.status, 'bought');
  assert.equal(res.nextState.coins, 15);
  assert.ok(res.nextState.ownedOutfits.includes('cap'));
  assert.equal(res.nextState.equippedOutfit, 'cap');

  // Re-equipping default costs nothing
  const reEquip = buyOrEquipOutfit(res.nextState, 'default');
  assert.equal(reEquip.status, 'equipped');
  assert.equal(reEquip.nextState.coins, 15);
  assert.equal(reEquip.nextState.equippedOutfit, 'default');
});

test('buying an outfit with insufficient coins leaves state unchanged', () => {
  const jetpack = RUNNER_OUTFITS.find((o) => o.id === 'jetpack')!;
  const state = { ...createDefaultShopState(), coins: jetpack.cost - 1 };
  const res = buyOrEquipOutfit(state, 'jetpack');
  assert.equal(res.status, 'insufficient');
  assert.equal(res.nextState.coins, jetpack.cost - 1);
  assert.ok(!res.nextState.ownedOutfits.includes('jetpack'));
});

test('buying upgrades increments levels, scales costs, and stops at maxLevel', () => {
  const heartSpec = RUNNER_UPGRADES.find((u) => u.id === 'extraHeart')!;
  let state = { ...createDefaultShopState(), coins: 1000 };

  const c0 = getUpgradeCost(heartSpec, 0);
  const r1 = buyUpgrade(state, 'extraHeart');
  assert.equal(r1.status, 'upgraded');
  assert.equal(r1.nextState.upgrades.extraHeart, 1);
  assert.equal(r1.nextState.coins, 1000 - c0);

  const c1 = getUpgradeCost(heartSpec, 1);
  assert.ok(c1 > c0);
  const r2 = buyUpgrade(r1.nextState, 'extraHeart');
  assert.equal(r2.status, 'upgraded');
  assert.equal(r2.nextState.upgrades.extraHeart, 2);
  assert.equal(r2.nextState.coins, 1000 - c0 - c1);

  const r3 = buyUpgrade(r2.nextState, 'extraHeart');
  assert.equal(r3.status, 'maxed');
  assert.equal(r3.nextState.upgrades.extraHeart, 2);
});

test('computeEffectiveStats reflects purchased upgrades cleanly', () => {
  const base = computeEffectiveStats(createDefaultShopState().upgrades);
  assert.equal(base.maxLives, 3);
  assert.equal(base.startWithShield, false);
  assert.equal(base.bonusCoinChance, 0);

  const maxed = computeEffectiveStats({
    magnet: 5,
    shield: 3,
    coinBoost: 5,
    extraHeart: 2,
    turbo: 4,
  });
  assert.equal(maxed.maxLives, 5);
  assert.equal(maxed.startWithShield, true);
  assert.ok(maxed.magnetDuration > base.magnetDuration);
  assert.ok(maxed.magnetPullRange > base.magnetPullRange);
  assert.ok(maxed.bonusCoinChance > 0);
  assert.ok(maxed.turboDuration > base.turboDuration);
  assert.ok(maxed.invulnDuration > base.invulnDuration);
});
