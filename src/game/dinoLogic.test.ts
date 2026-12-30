import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DINO_BASE_SPEED,
  DINO_DUCK_HEIGHT,
  DINO_MAX_SPEED,
  DINO_PLAYER_X,
  DINO_STAND_HEIGHT,
  checkDinoCollision,
  computeDinoSpeed,
  computeDinoTimePhase,
  createDinoObstacle,
  createInitialDinoPlayer,
  formatDinoScore,
  generateDinoPattern,
  getDinoLevel,
  pickNextDinoObstacle,
  setDinoDuck,
  startDinoJump,
  stepDinoPlayer,
} from './dinoLogic';

test('computeDinoSpeed ramps smoothly and respects cap', () => {
  assert.equal(computeDinoSpeed(0), DINO_BASE_SPEED);
  assert.ok(computeDinoSpeed(600) > DINO_BASE_SPEED);
  assert.equal(computeDinoSpeed(5000), DINO_MAX_SPEED);
});

test('computeDinoTimePhase cycles day -> dusk -> night', () => {
  assert.equal(computeDinoTimePhase(0), 'day');
  assert.equal(computeDinoTimePhase(360), 'dusk');
  assert.equal(computeDinoTimePhase(720), 'night');
  assert.equal(computeDinoTimePhase(1080), 'day');
});

test('jump, fast-fall duck, and landing work deterministically', () => {
  const player = createInitialDinoPlayer();
  assert.equal(startDinoJump(player), true);
  assert.equal(startDinoJump(player), false); // no double jump

  stepDinoPlayer(player, 0.05, DINO_BASE_SPEED);
  assert.ok(player.y > 0);
  assert.equal(player.isJumping, true);

  setDinoDuck(player, true);
  assert.ok(player.vy < 0);

  let landed = false;
  for (let i = 0; i < 40; i++) {
    if (stepDinoPlayer(player, 0.04, DINO_BASE_SPEED).landed) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.equal(player.y, 0);
  assert.equal(player.isJumping, false);
});

test('collisions respect standing vs ducking under low flying tissue roll', () => {
  const player = createInitialDinoPlayer();
  const lowRoll = createDinoObstacle(1, 'roll_low', DINO_PLAYER_X - 24);
  // Standing collides with low flying tissue roll
  assert.equal(checkDinoCollision(player, lowRoll), true);

  // Ducking passes cleanly underneath (clearance 36 > duck top 32 - pad)
  setDinoDuck(player, true);
  assert.ok(DINO_DUCK_HEIGHT < lowRoll.clearance);
  assert.equal(checkDinoCollision(player, lowRoll), false);

  // High roll clears standing player
  setDinoDuck(player, false);
  const highRoll = createDinoObstacle(2, 'roll_high', DINO_PLAYER_X - 24);
  assert.ok(DINO_STAND_HEIGHT < highRoll.clearance);
  assert.equal(checkDinoCollision(player, highRoll), false);

  // Jumping over single sprout avoids collision
  const sprout = createDinoObstacle(3, 'sprout_single', DINO_PLAYER_X - 15);
  assert.equal(checkDinoCollision(player, sprout), true);
  player.y = 75;
  assert.equal(checkDinoCollision(player, sprout), false);
});

test('pickNextDinoObstacle always provides safe jump landing clearance', () => {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 100; i++) {
    const { gap } = pickNextDinoObstacle(i * 15, rand);
    assert.ok(gap >= 245);
  }
  assert.equal(getDinoLevel(0), 1);
  assert.equal(getDinoLevel(120), 2);
  assert.equal(getDinoLevel(300), 3);
  assert.equal(getDinoLevel(500), 4);
  assert.equal(getDinoLevel(800), 5);
  assert.equal(generateDinoPattern(0, () => 0.2).items.length, 1);
  assert.ok(generateDinoPattern(720, () => 0.2).items.length >= 2);
  assert.equal(formatDinoScore(42), '00042');
});
