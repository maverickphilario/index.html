import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_RUN_SPEED,
  BIOME_CYCLE_LENGTH,
  MAX_RUN_SPEED,
  checkCollectiblePickup,
  checkObstacleCollision,
  clampLane,
  collectiblePoints,
  computeBiomeAtDistance,
  computeRunnerSpeed,
  generateWave,
  laneToX,
  stepPlayerRunner,
  triggerJump,
  triggerSlide,
  type PlayerRunnerState,
  type RunnerBiome,
} from './runnerLogic';

function makePlayer(): PlayerRunnerState {
  return {
    lane: 1,
    x: 0,
    y: 0,
    vy: 0,
    isJumping: false,
    slideTimer: 0,
    fastFall: false,
  };
}

test('computeRunnerSpeed ramps smoothly from base to max without exceeding cap', () => {
  assert.equal(computeRunnerSpeed(0), BASE_RUN_SPEED);
  assert.ok(computeRunnerSpeed(300) > BASE_RUN_SPEED);
  assert.ok(computeRunnerSpeed(300) < MAX_RUN_SPEED);
  assert.equal(computeRunnerSpeed(2000), MAX_RUN_SPEED);
});

test('jump, fast-fall slide, and lane switching physics work deterministically', () => {
  const p = makePlayer();
  assert.equal(triggerJump(p), true);
  assert.equal(p.isJumping, true);

  for (let i = 0; i < 12; i++) stepPlayerRunner(p, 0.03);
  assert.ok(p.y > 1.2, 'Player should reach jump apex above low barrier');

  // Fast-fall slam straight into slide
  triggerSlide(p);
  assert.equal(p.fastFall, true);
  for (let i = 0; i < 30; i++) stepPlayerRunner(p, 0.03);
  assert.equal(p.y, 0);
  assert.equal(p.isJumping, false);

  p.lane = clampLane(5);
  assert.equal(p.lane, 2);
  for (let i = 0; i < 40; i++) stepPlayerRunner(p, 0.03);
  assert.equal(p.x, laneToX(2));
});

test('obstacle collisions respect jump over low, slide under high, and dodge tall', () => {
  const p = makePlayer();
  assert.equal(checkObstacleCollision(p, 'low', 0, 0), true);
  assert.equal(checkObstacleCollision(p, 'high', 0, 0), true);
  assert.equal(checkObstacleCollision(p, 'tall', 0, 0), true);

  // Jump clears low barrier
  p.y = 1.15;
  p.isJumping = true;
  assert.equal(checkObstacleCollision(p, 'low', 0, 0), false);
  assert.equal(checkObstacleCollision(p, 'tall', 0, 0), true);

  // Slide clears overhead banner gate
  p.y = 0;
  p.isJumping = false;
  p.slideTimer = 0.5;
  assert.equal(checkObstacleCollision(p, 'high', 0, 0), false);
  assert.equal(checkObstacleCollision(p, 'low', 0, 0), true);

  // Adjacent lane avoids tall obstacle
  p.slideTimer = 0;
  p.x = laneToX(2);
  assert.equal(checkObstacleCollision(p, 'tall', laneToX(1), 0), false);
});

test('collectible pickup and scoring behave accurately', () => {
  const p = makePlayer();
  assert.equal(checkCollectiblePickup(p, 0, 0.9, 0.2), true);
  assert.equal(checkCollectiblePickup(p, laneToX(2), 0.9, 0.2), false);
  assert.equal(collectiblePoints('coin'), 15);
  assert.equal(collectiblePoints('water'), 10);
  assert.equal(collectiblePoints('fiber'), 20);
  assert.equal(collectiblePoints('magnet'), 25);
  assert.equal(collectiblePoints('shield'), 25);
  assert.equal(collectiblePoints('turbo'), 40);
});

test('computeBiomeAtDistance cycles through city, underground, and sunset', () => {
  assert.equal(computeBiomeAtDistance(0), 'city');
  assert.equal(computeBiomeAtDistance(120), 'city');
  assert.equal(computeBiomeAtDistance(170), 'underground');
  assert.equal(computeBiomeAtDistance(300), 'underground');
  assert.equal(computeBiomeAtDistance(320), 'sunset');
  assert.equal(computeBiomeAtDistance(BIOME_CYCLE_LENGTH + 10), 'city');
});

test('generateWave always leaves at least one open passable lane across 300 seeds and all biomes', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const biomes: RunnerBiome[] = ['city', 'underground', 'sunset'];
  let sawMetro = false;
  let sawFever = false;
  let sawMoving = false;
  for (let i = 0; i < 300; i++) {
    const b = biomes[i % biomes.length];
    const wave = generateWave(i * 4, rng, b);
    const blockedLanes = new Set(wave.obstacles.filter((o) => o.kind === 'tall').map((o) => o.lane));
    assert.ok(blockedLanes.size < 3, `Wave ${i} (${b}) must never block all 3 lanes with tall obstacles`);
    assert.ok(wave.nextDistance >= 15, 'Waves must maintain fair reaction gap');
    if (wave.obstacles.some((o) => o.variant === 'metro')) sawMetro = true;
    if (wave.pattern === 'fever') sawFever = true;
    if (wave.pattern === 'moving') sawMoving = true;
  }
  assert.ok(sawMetro, 'Underground biome should generate metro train obstacles');
  assert.ok(sawFever, 'Creative wave pool should include triple-lane coin fever wave');
  assert.ok(sawMoving, 'Creative wave pool should include moving vehicle hazard');
});
