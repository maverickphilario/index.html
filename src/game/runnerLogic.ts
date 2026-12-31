// Pure, deterministic rules & physics for Lari Sehat (3-lane endless runner)

export const LANE_WIDTH = 2.6;
export const LANE_POSITIONS: readonly [number, number, number] = [-LANE_WIDTH, 0, LANE_WIDTH];
export const BASE_RUN_SPEED = 14.5;
export const MAX_RUN_SPEED = 31.0;
export const TURBO_SPEED_BONUS = 10.5;
export const JUMP_VELOCITY = 14.2;
export const GRAVITY = 36.0;
export const SLIDE_DURATION = 0.62;
export const PLAYER_BASE_HEIGHT = 1.45;
export const PLAYER_SLIDE_HEIGHT = 0.68;
export const MAGNET_DURATION = 7.5;
export const TURBO_DURATION = 4.5;
export const INVULN_DURATION = 1.25;
export const RUNNER_MAX_LIVES = 3;

export const SPAWN_Z = -96;
export const DESPAWN_Z = 16;
export const CHUNK_LENGTH = 26;
export const CHUNK_COUNT = 6;

export const BIOME_CYCLE_LENGTH = 460;

export type LaneIndex = 0 | 1 | 2;
export type RunnerBiome = 'city' | 'underground' | 'sunset';
export type ObstacleKind = 'low' | 'high' | 'tall';
export type ObstacleVariant =
  | 'barrier'
  | 'cone'
  | 'turnstile'
  | 'hydrant'
  | 'awning'
  | 'pipe'
  | 'bunting'
  | 'sign'
  | 'cart'
  | 'van'
  | 'metro'
  | 'scaffold';

export type CollectibleKind = 'coin' | 'water' | 'fiber' | 'magnet' | 'shield' | 'turbo';

export const BIOME_LABELS: Record<RunnerBiome, string> = {
  city: 'Kota Cerah',
  underground: 'Bawah Tanah',
  sunset: 'Jembatan Senja',
};

export function computeBiomeAtDistance(distanceMeters: number): RunnerBiome {
  const d = Math.max(0, distanceMeters) % BIOME_CYCLE_LENGTH;
  if (d < 160) return 'city';
  if (d < 310) return 'underground';
  return 'sunset';
}

export interface ObstacleBlueprint {
  lane: LaneIndex;
  kind: ObstacleKind;
  variant?: ObstacleVariant;
  zOffset: number;
  /** Extra oncoming speed in m/s (for moving metro trains or delivery vans). */
  speedZ?: number;
}

export interface CollectibleBlueprint {
  lane: LaneIndex;
  kind: CollectibleKind;
  y: number;
  zOffset: number;
}

export interface WaveBlueprint {
  obstacles: ObstacleBlueprint[];
  collectibles: CollectibleBlueprint[];
  nextDistance: number;
  pattern: 'trail' | 'jump' | 'slide' | 'guard' | 'fever' | 'rhythm' | 'moving';
}

export interface PlayerRunnerState {
  lane: LaneIndex;
  x: number;
  y: number;
  vy: number;
  isJumping: boolean;
  slideTimer: number;
  fastFall: boolean;
}

export interface BoxBounds {
  x: number;
  y: number;
  z: number;
  halfW: number;
  height: number;
  halfD: number;
}

export function computeRunnerSpeed(distanceMeters: number): number {
  const progress = Math.min(1, Math.max(0, distanceMeters) / 950);
  const eased = 1 - Math.pow(1 - progress, 1.5);
  return BASE_RUN_SPEED + eased * (MAX_RUN_SPEED - BASE_RUN_SPEED);
}

export function laneToX(lane: LaneIndex): number {
  return LANE_POSITIONS[lane];
}

export function clampLane(lane: number): LaneIndex {
  if (lane <= 0) return 0;
  if (lane >= 2) return 2;
  return 1;
}

export function triggerJump(player: PlayerRunnerState): boolean {
  if (player.isJumping && player.y > 0.15) return false;
  player.vy = JUMP_VELOCITY;
  player.isJumping = true;
  player.slideTimer = 0;
  player.fastFall = false;
  return true;
}

export function triggerSlide(player: PlayerRunnerState): boolean {
  if (player.isJumping) {
    player.fastFall = true;
    player.vy = Math.min(player.vy, -24);
    player.slideTimer = SLIDE_DURATION;
    return true;
  }
  player.slideTimer = SLIDE_DURATION;
  return true;
}

export function stepPlayerRunner(player: PlayerRunnerState, rawDt: number): void {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  const targetX = laneToX(player.lane);
  const lerpAlpha = 1 - Math.exp(-16 * dt);
  player.x += (targetX - player.x) * lerpAlpha;
  if (Math.abs(targetX - player.x) < 0.008) player.x = targetX;

  if (player.isJumping) {
    player.vy -= GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y <= 0) {
      player.y = 0;
      player.vy = 0;
      player.isJumping = false;
      player.fastFall = false;
    }
  } else if (player.slideTimer > 0) {
    player.slideTimer = Math.max(0, player.slideTimer - dt);
  }
}

export function getPlayerHeight(player: PlayerRunnerState): number {
  return player.slideTimer > 0 && !player.isJumping ? PLAYER_SLIDE_HEIGHT : PLAYER_BASE_HEIGHT;
}

export function checkObstacleCollision(
  player: PlayerRunnerState,
  obstacleKind: ObstacleKind,
  obstacleX: number,
  obstacleZ: number,
  halfDepth = 0.72
): boolean {
  const dz = Math.abs(obstacleZ);
  if (dz > halfDepth) return false;

  const dx = Math.abs(player.x - obstacleX);
  if (dx > 0.92) return false;

  const pBottom = player.y;
  const pTop = player.y + getPlayerHeight(player);

  if (obstacleKind === 'low') {
    return pBottom < 0.88;
  }
  if (obstacleKind === 'high') {
    return pTop > 0.96 && pBottom < 2.65;
  }
  return pBottom < 2.45;
}

export function checkCollectiblePickup(
  player: PlayerRunnerState,
  itemX: number,
  itemY: number,
  itemZ: number
): boolean {
  if (Math.abs(itemZ) > 1.18) return false;
  const dx = player.x - itemX;
  const pCenterY = player.y + getPlayerHeight(player) * 0.5;
  const dy = pCenterY - itemY;
  return dx * dx + dy * dy <= 1.2 * 1.2;
}

export function collectiblePoints(kind: CollectibleKind): number {
  switch (kind) {
    case 'fiber':
      return 20;
    case 'coin':
      return 15;
    case 'water':
      return 10;
    case 'magnet':
    case 'shield':
      return 25;
    case 'turbo':
      return 40;
  }
}

function pickVariant(kind: ObstacleKind, biome: RunnerBiome, rng: () => number): ObstacleVariant {
  const r = rng();
  if (kind === 'low') {
    if (biome === 'underground') return r < 0.55 ? 'turnstile' : 'barrier';
    if (biome === 'sunset') return r < 0.5 ? 'cone' : 'barrier';
    return r < 0.36 ? 'cone' : r < 0.7 ? 'barrier' : 'hydrant';
  }
  if (kind === 'high') {
    if (biome === 'underground') return r < 0.65 ? 'pipe' : 'sign';
    if (biome === 'sunset') return r < 0.6 ? 'bunting' : 'awning';
    return r < 0.55 ? 'awning' : 'sign';
  }
  // tall
  if (biome === 'underground') return r < 0.65 ? 'metro' : 'scaffold';
  if (biome === 'sunset') return r < 0.5 ? 'van' : r < 0.8 ? 'cart' : 'scaffold';
  return r < 0.42 ? 'van' : r < 0.76 ? 'cart' : 'scaffold';
}

/**
 * Generates fair, creative, biome-aware obstacle waves.
 * ALWAYS guarantees at least one safe/passable lane on every wave.
 */
export function generateWave(
  distanceMeters: number,
  rng: () => number = Math.random,
  biome: RunnerBiome = computeBiomeAtDistance(distanceMeters)
): WaveBlueprint {
  const obstacles: ObstacleBlueprint[] = [];
  const collectibles: CollectibleBlueprint[] = [];
  const pickLane = (): LaneIndex => clampLane(Math.floor(rng() * 3));

  const difficulty = Math.min(1, distanceMeters / 750);
  const roll = rng();

  const maybePowerup = (lane: LaneIndex, zOffset: number) => {
    const p = rng();
    if (p < 0.055) {
      collectibles.push({ lane, kind: 'magnet', y: 1.05, zOffset });
    } else if (p < 0.105) {
      collectibles.push({ lane, kind: 'shield', y: 1.05, zOffset });
    } else if (p < 0.15) {
      collectibles.push({ lane, kind: 'turbo', y: 1.15, zOffset });
    }
  };

  let pattern: WaveBlueprint['pattern'] = 'trail';
  let nextGapBonus = 0;

  if (roll < 0.12) {
    // Pattern E: Triple-lane Coin Fever / Celebration wave!
    pattern = 'fever';
    const powerLane = pickLane();
    for (let l = 0 as LaneIndex; l <= 2; l = (l + 1) as LaneIndex) {
      for (let i = 0; i < 5; i++) {
        collectibles.push({
          lane: l,
          kind: i === 2 && l === powerLane ? 'turbo' : i === 4 ? 'fiber' : 'coin',
          y: 0.95 + (i === 2 ? 0.55 : i === 1 || i === 3 ? 0.3 : 0),
          zOffset: -i * 2.5 + 3,
        });
      }
    }
    nextGapBonus = 2.0;
  } else if (roll < 0.30) {
    // Pattern A: Free coin trail + 1 tall themed obstacle
    pattern = 'trail';
    const blocked = pickLane();
    const openLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== blocked);
    const rewardLane = openLanes[Math.floor(rng() * openLanes.length)];
    obstacles.push({
      lane: blocked,
      kind: 'tall',
      variant: pickVariant('tall', biome, rng),
      zOffset: 0,
    });
    for (let i = 0; i < 4; i++) {
      collectibles.push({
        lane: rewardLane,
        kind: i === 3 && rng() < 0.4 ? 'fiber' : 'coin',
        y: 0.95,
        zOffset: -i * 2.7 + 4,
      });
    }
    maybePowerup(rewardLane, -7.8);
  } else if (roll < 0.47) {
    // Pattern B: Low jump barrier with arcing coins overhead
    pattern = 'jump';
    const lane = pickLane();
    obstacles.push({
      lane,
      kind: 'low',
      variant: pickVariant('low', biome, rng),
      zOffset: 0,
    });
    const arcY = [1.0, 2.05, 2.3, 2.05, 1.0];
    arcY.forEach((y, i) => {
      collectibles.push({
        lane,
        kind: i === 2 ? 'water' : 'coin',
        y,
        zOffset: (i - 2) * 2.2,
      });
    });
    if (difficulty > 0.22) {
      const otherLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== lane);
      const sideKind: ObstacleKind = rng() < 0.55 ? 'tall' : 'high';
      obstacles.push({
        lane: otherLanes[Math.floor(rng() * otherLanes.length)],
        kind: sideKind,
        variant: pickVariant(sideKind, biome, rng),
        zOffset: 0,
      });
    }
  } else if (roll < 0.63) {
    // Pattern C: Overhead slide gate with low coin trail beneath
    pattern = 'slide';
    const lane = pickLane();
    obstacles.push({
      lane,
      kind: 'high',
      variant: pickVariant('high', biome, rng),
      zOffset: 0,
    });
    for (let i = -1; i <= 1; i++) {
      collectibles.push({
        lane,
        kind: i === 0 ? 'fiber' : 'coin',
        y: 0.48,
        zOffset: i * 2.3,
      });
    }
    if (difficulty > 0.3) {
      const otherLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== lane);
      obstacles.push({
        lane: otherLanes[Math.floor(rng() * otherLanes.length)],
        kind: 'tall',
        variant: pickVariant('tall', biome, rng),
        zOffset: 0,
      });
    }
  } else if (roll < 0.77) {
    // Pattern F: Exciting Rhythm Combo (Jump -> Slide or Slide -> Jump) + side escape lane!
    pattern = 'rhythm';
    const actionLane = pickLane();
    const otherLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== actionLane);
    const guardLane = otherLanes[Math.floor(rng() * otherLanes.length)];
    const firstLow = rng() < 0.5;
    obstacles.push({
      lane: actionLane,
      kind: firstLow ? 'low' : 'high',
      variant: pickVariant(firstLow ? 'low' : 'high', biome, rng),
      zOffset: 2.5,
    });
    obstacles.push({
      lane: actionLane,
      kind: firstLow ? 'high' : 'low',
      variant: pickVariant(firstLow ? 'high' : 'low', biome, rng),
      zOffset: -7.0,
    });
    if (difficulty > 0.25) {
      obstacles.push({
        lane: guardLane,
        kind: 'tall',
        variant: pickVariant('tall', biome, rng),
        zOffset: -2.0,
      });
    }
    collectibles.push({ lane: actionLane, kind: 'coin', y: firstLow ? 2.15 : 0.48, zOffset: 2.5 });
    collectibles.push({ lane: actionLane, kind: 'water', y: 1.0, zOffset: -2.2 });
    collectibles.push({ lane: actionLane, kind: 'fiber', y: firstLow ? 0.48 : 2.15, zOffset: -7.0 });
    nextGapBonus = 3.5;
  } else if (roll < 0.89 && distanceMeters >= 45) {
    // Pattern G: Moving Metro Train / Pastel Delivery Van (always leaves >= 1 safe lane!)
    pattern = 'moving';
    const vehicleLane = pickLane();
    const vehicleVariant: ObstacleVariant = biome === 'underground' ? 'metro' : 'van';
    obstacles.push({
      lane: vehicleLane,
      kind: 'tall',
      variant: vehicleVariant,
      zOffset: -4.0,
      speedZ: biome === 'underground' ? 6.5 : 4.2,
    });
    const openLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== vehicleLane);
    const rewardLane = openLanes[Math.floor(rng() * openLanes.length)];
    for (let i = 0; i < 4; i++) {
      collectibles.push({
        lane: rewardLane,
        kind: i === 2 ? 'coin' : i === 3 ? 'water' : 'coin',
        y: 0.95,
        zOffset: -i * 2.6 + 3.0,
      });
    }
    maybePowerup(rewardLane, -8.2);
    nextGapBonus = 2.8;
  } else {
    // Pattern D: 2 blocked lanes — ALWAYS leaves 1 completely open lane with reward trail!
    pattern = 'guard';
    const safeLane = pickLane();
    const blockedLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== safeLane);
    blockedLanes.forEach((bl, idx) => {
      const kind: ObstacleKind =
        distanceMeters < 80
          ? idx === 0
            ? 'tall'
            : 'low'
          : rng() < 0.6
            ? 'tall'
            : rng() < 0.5
              ? 'low'
              : 'high';
      obstacles.push({
        lane: bl,
        kind,
        variant: pickVariant(kind, biome, rng),
        zOffset: idx === 1 ? -1.4 : 0,
      });
    });
    for (let i = 0; i < 4; i++) {
      collectibles.push({
        lane: safeLane,
        kind: i === 2 ? 'water' : i === 3 ? 'fiber' : 'coin',
        y: 0.95,
        zOffset: -i * 2.7 + 4.0,
      });
    }
    maybePowerup(safeLane, -8.5);
  }

  const minGap = 15.5;
  const maxGap = 23.0;
  const nextDistance = maxGap - difficulty * (maxGap - minGap) + rng() * 3.5 + nextGapBonus;
  return { obstacles, collectibles, nextDistance, pattern };
}
