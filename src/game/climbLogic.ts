// Pure, unit-testable physics, platform generation, energy & checkpoint logic for Panjat Puncak (2D vertical platformer)

export type ClimbPlatformKind = 'normal' | 'moving' | 'spring' | 'crumbly' | 'checkpoint';

export type ClimbItemKind = 'coin' | 'water' | 'fiber';

export interface ClimbPlatform {
  id: number;
  kind: ClimbPlatformKind;
  x: number; // left edge in logical world coordinates
  y: number; // world elevation in px (0 = base floor, positive = UP)
  width: number;
  height: number;
  vx: number; // horizontal velocity for 'moving' platforms
  broken: boolean; // true after 'crumbly' platform is used
  checkpointMeter?: number; // e.g., 50, 100, 150...
  reached?: boolean;
}

export interface ClimbItem {
  id: number;
  kind: ClimbItemKind;
  x: number;
  y: number; // world elevation
  collected: boolean;
  phase: number;
}

export interface ClimbPlayerState {
  x: number; // center X
  y: number; // feet elevation (0 = base floor, positive = UP)
  vx: number;
  vy: number; // upward velocity (positive = going UP)
  facing: -1 | 1;
  energy: number; // 0..100
  squash: number; // 0..1 visual bounce timer
}

export const CLIMB_WORLD_WIDTH = 420;
export const CLIMB_WORLD_HEIGHT = 600;
export const CLIMB_GRAVITY = 1280;
export const CLIMB_MOVE_SPEED = 235;
export const CLIMB_BASE_JUMP_VY = 640;
export const CLIMB_SPRING_JUMP_VY = 940;
export const CLIMB_PLAYER_RADIUS_X = 20;
export const CLIMB_ENERGY_MAX = 100;
export const CLIMB_PIXELS_PER_METER = 24;
export const CLIMB_CHECKPOINT_INTERVAL_M = 50;

export function createInitialClimbPlayer(): ClimbPlayerState {
  return {
    x: CLIMB_WORLD_WIDTH / 2,
    y: 16,
    vx: 0,
    vy: CLIMB_BASE_JUMP_VY * 0.92,
    facing: 1,
    energy: CLIMB_ENERGY_MAX,
    squash: 0,
  };
}

/**
 * Jump power scales gracefully with remaining energy so collecting water/fiber/coins
 * feels meaningfully rewarding while never locking the player out completely.
 */
export function computeClimbJumpVelocity(energy: number, isSpring = false): number {
  if (isSpring) return CLIMB_SPRING_JUMP_VY;
  const clamped = Math.max(0, Math.min(CLIMB_ENERGY_MAX, energy));
  const multiplier = clamped < 15 ? 0.78 : clamped < 35 ? 0.88 : 1.0;
  return CLIMB_BASE_JUMP_VY * multiplier;
}

export function wrapClimbX(x: number): number {
  if (x < -12) return CLIMB_WORLD_WIDTH + 12;
  if (x > CLIMB_WORLD_WIDTH + 12) return -12;
  return x;
}

export function stepClimbPlayerHorizontal(
  player: ClimbPlayerState,
  inputDir: number, // analog -1..1
  rawDt: number
): void {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  const clampedInput = Math.max(-1, Math.min(1, inputDir));
  const targetVx = clampedInput * CLIMB_MOVE_SPEED;
  const accel = Math.abs(clampedInput) > 0.01 ? 11.5 : 14;
  player.vx += (targetVx - player.vx) * Math.min(1, dt * accel);
  if (Math.abs(clampedInput) <= 0.01 && Math.abs(player.vx) < 4) {
    player.vx = 0;
  }
  player.x = wrapClimbX(player.x + player.vx * dt);

  if (clampedInput < -0.05) player.facing = -1;
  else if (clampedInput > 0.05) player.facing = 1;
}

export function stepClimbPlayerVertical(
  player: ClimbPlayerState,
  rawDt: number
): { prevY: number } {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  const prevY = player.y;
  player.vy -= CLIMB_GRAVITY * dt;
  player.y += player.vy * dt;
  if (player.squash > 0) player.squash = Math.max(0, player.squash - dt * 5);
  return { prevY };
}

export function checkPlatformBounce(
  player: ClimbPlayerState,
  prevY: number,
  platform: ClimbPlatform
): boolean {
  if (platform.broken) return false;
  if (player.vy > 0) return false; // only bounce while descending!

  const halfW = CLIMB_PLAYER_RADIUS_X - 4;
  const withinX = player.x + halfW > platform.x && player.x - halfW < platform.x + platform.width;
  const platTop = platform.y + platform.height;
  // Crossed top edge during this frame
  const crossedTop = prevY >= platTop - 10 && player.y <= platTop + 4;

  return withinX && crossedTop;
}

export function itemEnergyGain(kind: ClimbItemKind): number {
  if (kind === 'fiber') return 26;
  if (kind === 'water') return 18;
  return 10; // coin
}

export function itemScoreGain(kind: ClimbItemKind): number {
  if (kind === 'fiber') return 35;
  if (kind === 'water') return 20;
  return 15;
}

export function generateClimbPlatformStep(
  id: number,
  prevY: number,
  nextCheckpointMeter: number,
  rand: () => number = Math.random
): { platform: ClimbPlatform; item: ClimbItem | null; crossedCheckpoint: number | null } {
  const elevMeters = Math.floor(prevY / CLIMB_PIXELS_PER_METER);
  const diff = Math.min(1, elevMeters / 220);

  // Guaranteed safe vertical jump gap (max apex ~160px at normal energy)
  const minGap = 66 + diff * 20;
  const maxGap = 96 + diff * 28;
  const y = Math.round(prevY + minGap + rand() * (maxGap - minGap));
  const newMeters = Math.floor(y / CLIMB_PIXELS_PER_METER);

  // Spawn wide travertine checkpoint flag ledge every 50 meters!
  if (newMeters >= nextCheckpointMeter) {
    const cpY = nextCheckpointMeter * CLIMB_PIXELS_PER_METER;
    return {
      platform: {
        id,
        kind: 'checkpoint',
        x: 34,
        y: cpY,
        width: CLIMB_WORLD_WIDTH - 68,
        height: 18,
        vx: 0,
        broken: false,
        checkpointMeter: nextCheckpointMeter,
        reached: false,
      },
      item: null,
      crossedCheckpoint: nextCheckpointMeter,
    };
  }

  const r = rand();
  let kind: ClimbPlatformKind = 'normal';
  if (elevMeters >= 15 && r < 0.14 + diff * 0.16) kind = 'moving';
  else if (elevMeters >= 25 && r < 0.28 + diff * 0.14) kind = 'crumbly';
  else if (r > 0.86) kind = 'spring';

  const width = kind === 'normal' ? 84 - diff * 14 : kind === 'spring' ? 76 : 74;
  const x = Math.round(18 + rand() * (CLIMB_WORLD_WIDTH - width - 36));
  const vx = kind === 'moving' ? (rand() < 0.5 ? -1 : 1) * (58 + diff * 54) : 0;

  // Spawn collectible points / energy pickups frequently so climbing feels brisk & rewarding
  let item: ClimbItem | null = null;
  const ir = rand();
  if (ir < 0.56) {
    const iKind: ClimbItemKind = ir < 0.16 ? 'fiber' : ir < 0.34 ? 'water' : 'coin';
    item = {
      id: id * 10 + 1,
      kind: iKind,
      x: x + width / 2,
      y: y + 40 + rand() * 18,
      collected: false,
      phase: rand() * Math.PI * 2,
    };
  }

  return {
    platform: { id, kind, x, y, width: Math.round(width), height: 14, vx, broken: false },
    item,
    crossedCheckpoint: null,
  };
}
