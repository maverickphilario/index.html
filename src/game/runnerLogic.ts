// Pure, deterministic rules & physics for Lari Sehat (3-lane endless runner)

export const LANE_WIDTH = 2.6;
export const LANE_POSITIONS: readonly [number, number, number] = [-LANE_WIDTH, 0, LANE_WIDTH];
export const BASE_RUN_SPEED = 14.5;
export const MAX_RUN_SPEED = 31.0;
export const JUMP_VELOCITY = 14.2;
export const GRAVITY = 36.0;
export const SLIDE_DURATION = 0.62;
export const PLAYER_BASE_HEIGHT = 1.45;
export const PLAYER_SLIDE_HEIGHT = 0.68;
export const MAGNET_DURATION = 7.5;
export const INVULN_DURATION = 1.25;
export const RUNNER_MAX_LIVES = 3;

export const SPAWN_Z = -92;
export const DESPAWN_Z = 14;
export const CHUNK_LENGTH = 26;
export const CHUNK_COUNT = 6;

export type LaneIndex = 0 | 1 | 2;
export type ObstacleKind = 'low' | 'high' | 'tall';
export type CollectibleKind = 'coin' | 'water' | 'fiber' | 'magnet' | 'shield';

export interface ObstacleBlueprint {
  lane: LaneIndex;
  kind: ObstacleKind;
  zOffset: number;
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
  // Smooth ease-out acceleration so opening 100m feels brisk and fair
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
    // Fast-fall slam straight into a slide like Talking Tom Gold Run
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
  obstacleZ: number
): boolean {
  const dz = Math.abs(obstacleZ);
  if (dz > 0.72) return false;

  const dx = Math.abs(player.x - obstacleX);
  if (dx > 0.92) return false;

  const pBottom = player.y;
  const pTop = player.y + getPlayerHeight(player);

  if (obstacleKind === 'low') {
    // Low road barrier: jump cleanly over (y >= 0.85 clears it)
    return pBottom < 0.88;
  }
  if (obstacleKind === 'high') {
    // Overhead signboard: slide cleanly under (gap height is 0.98)
    return pTop > 0.96 && pBottom < 2.65;
  }
  // Tall crate / cart: must switch lane
  return pBottom < 2.45;
}

export function checkCollectiblePickup(
  player: PlayerRunnerState,
  itemX: number,
  itemY: number,
  itemZ: number
): boolean {
  if (Math.abs(itemZ) > 1.15) return false;
  const dx = player.x - itemX;
  const pCenterY = player.y + getPlayerHeight(player) * 0.5;
  const dy = pCenterY - itemY;
  return dx * dx + dy * dy <= 1.18 * 1.18;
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
  }
}

/**
 * Generates fair, readable obstacle waves inspired by Talking Tom Gold Run:
 * ALWAYS guarantees at least one safe/passable lane on every wave.
 */
export function generateWave(
  distanceMeters: number,
  rng: () => number = Math.random
): WaveBlueprint {
  const obstacles: ObstacleBlueprint[] = [];
  const collectibles: CollectibleBlueprint[] = [];
  const pickLane = (): LaneIndex => clampLane(Math.floor(rng() * 3));

  const difficulty = Math.min(1, distanceMeters / 700);
  const roll = rng();

  const maybePowerup = (lane: LaneIndex, zOffset: number) => {
    const p = rng();
    if (p < 0.065) {
      collectibles.push({ lane, kind: 'magnet', y: 1.05, zOffset });
    } else if (p < 0.125) {
      collectibles.push({ lane, kind: 'shield', y: 1.05, zOffset });
    }
  };

  if (roll < 0.24) {
    // Pattern A: Free coin trail curving or straight + 1 tall cart obstacle
    const blocked = pickLane();
    const openLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== blocked);
    const rewardLane = openLanes[Math.floor(rng() * openLanes.length)];
    obstacles.push({ lane: blocked, kind: 'tall', zOffset: 0 });
    for (let i = 0; i < 4; i++) {
      collectibles.push({
        lane: rewardLane,
        kind: i === 3 && rng() < 0.35 ? 'fiber' : 'coin',
        y: 0.95,
        zOffset: -i * 2.8 + 4,
      });
    }
    maybePowerup(rewardLane, -7.8);
  } else if (roll < 0.48) {
    // Pattern B: Low jump barrier with arcing coins overhead
    const lane = pickLane();
    obstacles.push({ lane, kind: 'low', zOffset: 0 });
    const arcY = [1.0, 2.05, 2.25, 2.05, 1.0];
    arcY.forEach((y, i) => {
      collectibles.push({
        lane,
        kind: i === 2 ? 'water' : 'coin',
        y,
        zOffset: (i - 2) * 2.2,
      });
    });
    if (difficulty > 0.25) {
      const otherLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== lane);
      obstacles.push({
        lane: otherLanes[Math.floor(rng() * otherLanes.length)],
        kind: rng() < 0.55 ? 'tall' : 'high',
        zOffset: 0,
      });
    }
  } else if (roll < 0.72) {
    // Pattern C: Overhead banner slide gate with low coin trail beneath
    const lane = pickLane();
    obstacles.push({ lane, kind: 'high', zOffset: 0 });
    for (let i = -1; i <= 1; i++) {
      collectibles.push({
        lane,
        kind: i === 0 ? 'fiber' : 'coin',
        y: 0.48,
        zOffset: i * 2.3,
      });
    }
    if (difficulty > 0.35) {
      const otherLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== lane);
      obstacles.push({
        lane: otherLanes[Math.floor(rng() * otherLanes.length)],
        kind: 'tall',
        zOffset: 0,
      });
    }
  } else {
    // Pattern D: 2 tall carts or mixed — ALWAYS leaves 1 open lane with reward trail!
    const safeLane = pickLane();
    const blockedLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== safeLane);
    blockedLanes.forEach((bl, idx) => {
      const kind: ObstacleKind =
        distanceMeters < 80
          ? idx === 0
            ? 'tall'
            : 'low'
          : rng() < 0.62
            ? 'tall'
            : rng() < 0.5
              ? 'low'
              : 'high';
      obstacles.push({ lane: bl, kind, zOffset: idx === 1 ? -1.2 : 0 });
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
  const maxGap = 23.5;
  const nextDistance = maxGap - difficulty * (maxGap - minGap) + rng() * 3.5;
  return { obstacles, collectibles, nextDistance };
}
