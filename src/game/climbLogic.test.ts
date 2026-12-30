import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLIMB_BASE_JUMP_VY,
  CLIMB_PIXELS_PER_METER,
  CLIMB_SPRING_JUMP_VY,
  CLIMB_WORLD_WIDTH,
  checkPlatformBounce,
  computeClimbJumpVelocity,
  createInitialClimbPlayer,
  generateClimbPlatformStep,
  itemEnergyGain,
  stepClimbPlayerHorizontal,
  stepClimbPlayerVertical,
  wrapClimbX,
  type ClimbPlatform,
} from './climbLogic';

test('computeClimbJumpVelocity boosts on spring and softens slightly when low energy', () => {
  assert.equal(computeClimbJumpVelocity(100, true), CLIMB_SPRING_JUMP_VY);
  assert.equal(computeClimbJumpVelocity(80, false), CLIMB_BASE_JUMP_VY);
  assert.ok(computeClimbJumpVelocity(10, false) < CLIMB_BASE_JUMP_VY);
});

test('horizontal movement wraps cleanly across edges', () => {
  const player = createInitialClimbPlayer();
  player.x = 0;
  for (let i = 0; i < 8; i++) stepClimbPlayerHorizontal(player, -1, 0.04);
  assert.ok(player.x > 250);
});

test('checkPlatformBounce detects descending landings and ignores rising passes', () => {
  const player = createInitialClimbPlayer();
  const plat: ClimbPlatform = {
    id: 1,
    kind: 'normal',
    x: 160,
    y: 120,
    width: 100,
    height: 14,
    vx: 0,
    broken: false,
  };

  player.x = 210;
  player.y = 132;
  player.vy = 200; // rising through
  assert.equal(checkPlatformBounce(player, 118, plat), false);

  player.vy = -160; // falling onto top
  player.y = 132;
  assert.equal(checkPlatformBounce(player, 148, plat), true);

  plat.broken = true;
  assert.equal(checkPlatformBounce(player, 148, plat), false);
});

test('stepClimbPlayerVertical pulls player down with gravity', () => {
  const player = createInitialClimbPlayer();
  player.vy = 100;
  const { prevY } = stepClimbPlayerVertical(player, 0.05);
  assert.equal(prevY, 16);
  assert.ok(player.vy < 100);
});

test('generateClimbPlatformStep spawns wide checkpoint ledge at 50m and energy rewards', () => {
  const cpStep = generateClimbPlatformStep(
    99,
    49.5 * CLIMB_PIXELS_PER_METER,
    50,
    () => 0.8
  );
  assert.equal(cpStep.crossedCheckpoint, 50);
  assert.equal(cpStep.platform.kind, 'checkpoint');
  assert.equal(cpStep.platform.checkpointMeter, 50);
  assert.ok(cpStep.platform.width > 300);
  assert.ok(itemEnergyGain('fiber') > itemEnergyGain('water'));
});

test('wrapClimbX wraps past both horizontal edges symmetrically', () => {
  assert.equal(wrapClimbX(120), 120);
  assert.equal(wrapClimbX(-13), CLIMB_WORLD_WIDTH + 12);
  assert.equal(wrapClimbX(CLIMB_WORLD_WIDTH + 13), -12);
});

test('stepClimbPlayerHorizontal supports clamped analog input and snaps to zero when released', () => {
  const halfPlayer = createInitialClimbPlayer();
  const fullPlayer = createInitialClimbPlayer();
  const overPlayer = createInitialClimbPlayer();

  stepClimbPlayerHorizontal(halfPlayer, 0.5, 0.04);
  stepClimbPlayerHorizontal(fullPlayer, 1, 0.04);
  stepClimbPlayerHorizontal(overPlayer, 2.5, 0.04);

  assert.ok(Math.abs(halfPlayer.vx - fullPlayer.vx * 0.5) < 0.001);
  assert.equal(overPlayer.vx, fullPlayer.vx);

  for (let i = 0; i < 40; i++) {
    stepClimbPlayerHorizontal(fullPlayer, 0, 0.04);
  }
  assert.equal(fullPlayer.vx, 0);
});
