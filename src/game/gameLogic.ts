export const ARENA_RADIUS = 2.65;
export const PLAYER_COLLISION_RADIUS = 0.62;
export const ITEM_SPAWN_Y = 5.6;
export const CATCH_HEIGHT_MIN = -0.15;
export const CATCH_HEIGHT_MAX = 1.45;
export const MAX_VITALITY = 3;

export type FallingItemKind = 'water' | 'fiber' | 'hazard';

export interface FallingItemState {
  id: number;
  kind: FallingItemKind;
  x: number;
  y: number;
  z: number;
  vy: number;
  rotSpeed: number;
  radius: number;
  caught: boolean;
}

export interface DifficultyParams {
  spawnInterval: number;
  fallSpeed: number;
  hazardChance: number;
  extraChiliChance: number;
  extraChiliMax: number;
}

export interface CatchResolution {
  scoreDelta: number;
  combo: number;
  vitalityDelta: number;
  eventType: 'catch_water' | 'catch_fiber' | 'hit_hazard';
}

export function clampToArena(x: number, z: number, maxRadius: number = ARENA_RADIUS): { x: number; z: number } {
  const distSq = x * x + z * z;
  if (distSq <= maxRadius * maxRadius) {
    return { x, z };
  }
  const dist = Math.sqrt(distSq);
  return {
    x: (x / dist) * maxRadius,
    z: (z / dist) * maxRadius,
  };
}

/**
 * Escalating difficulty ramp: opening ~8s stays welcoming, then chilies (hazards)
 * become steadily more frequent and begin dropping in bonus extra pairs/trios.
 */
export function computeDifficulty(elapsedSeconds: number): DifficultyParams {
  const t = Math.max(0, elapsedSeconds);
  const ramp = Math.min(1, t / 75);
  const lateRamp = Math.min(1, Math.max(0, (t - 18) / 85));

  let hazardChance = 0.14;
  if (t >= 6) {
    hazardChance = Math.min(0.68, 0.2 + ramp * 0.34 + lateRamp * 0.14);
  }

  let extraChiliMax = 0;
  let extraChiliChance = 0;
  if (t >= 18) {
    extraChiliMax = t >= 65 ? 3 : t >= 38 ? 2 : 1;
    extraChiliChance = Math.min(0.88, 0.28 + lateRamp * 0.6);
  }

  return {
    spawnInterval: Math.max(0.44, 1.22 - ramp * 0.66 - lateRamp * 0.12), // 1.22s -> 0.44s
    fallSpeed: 2.35 + ramp * 2.15 + lateRamp * 0.6, // 2.35 -> 5.1 u/s
    hazardChance,
    extraChiliChance,
    extraChiliMax,
  };
}

export function chooseItemKind(randomVal: number, hazardChance: number): FallingItemKind {
  if (randomVal < hazardChance) return 'hazard';
  const remaining = 1 - hazardChance;
  const waterThreshold = hazardChance + remaining * 0.56;
  return randomVal < waterThreshold ? 'water' : 'fiber';
}

export function checkItemCatch(
  item: Pick<FallingItemState, 'x' | 'y' | 'z' | 'radius'>,
  playerX: number,
  playerY: number,
  playerZ: number
): boolean {
  const relY = item.y - playerY;
  if (relY < CATCH_HEIGHT_MIN || relY > CATCH_HEIGHT_MAX) return false;
  const dx = item.x - playerX;
  const dz = item.z - playerZ;
  const hitDist = PLAYER_COLLISION_RADIUS + item.radius;
  return dx * dx + dz * dz <= hitDist * hitDist;
}

export function resolveCatch(kind: FallingItemKind, currentCombo: number): CatchResolution {
  if (kind === 'hazard') {
    return {
      scoreDelta: 0,
      combo: 0,
      vitalityDelta: -1,
      eventType: 'hit_hazard',
    };
  }
  const nextCombo = currentCombo + 1;
  const multiplier = Math.min(4, 1 + Math.floor(nextCombo / 4));
  const base = kind === 'fiber' ? 15 : 10;
  return {
    scoreDelta: base * multiplier,
    combo: nextCombo,
    vitalityDelta: 0,
    eventType: kind === 'fiber' ? 'catch_fiber' : 'catch_water',
  };
}

export function isGameOver(vitality: number): boolean {
  return vitality <= 0;
}

export function stepPlayerPosition(
  x: number,
  z: number,
  vx: number,
  vz: number,
  dt: number
): { x: number; z: number } {
  const clampedDt = Math.min(0.05, Math.max(0, dt));
  return clampToArena(x + vx * clampedDt, z + vz * clampedDt, ARENA_RADIUS);
}
