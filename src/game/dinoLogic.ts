// Pure, deterministic physics, spawning, collision & theme cycle helpers for Lompat Poop (Chrome Dino style)

export type DinoTimePhase = 'day' | 'dusk' | 'night';

export interface DinoPlayerState {
  x: number;
  y: number; // height above ground (0 = grounded, positive = jumping up)
  vy: number; // upward velocity (px/s)
  isJumping: boolean;
  isDucking: boolean;
  legPhase: number;
}

export interface DinoObstacle {
  id: number;
  kind: DinoObstacleKind;
  x: number;
  width: number;
  height: number;
  clearance: number; // height above ground to bottom of obstacle (0 for ground obstacles)
}

export const DINO_WORLD_WIDTH = 900;
export const DINO_WORLD_HEIGHT = 300;
export const DINO_GROUND_Y = 248; // Canvas Y coordinate of ground line
export const DINO_PLAYER_X = 92;

export const DINO_BASE_SPEED = 360;
export const DINO_MAX_SPEED = 780;
export const DINO_GRAVITY = 2150;
export const DINO_JUMP_VELOCITY = 740;
export const DINO_FAST_FALL_VELOCITY = -920;

export const DINO_STAND_WIDTH = 52;
export const DINO_STAND_HEIGHT = 54;
export const DINO_DUCK_WIDTH = 64;
export const DINO_DUCK_HEIGHT = 32;

export function createInitialDinoPlayer(): DinoPlayerState {
  return {
    x: DINO_PLAYER_X,
    y: 0,
    vy: 0,
    isJumping: false,
    isDucking: false,
    legPhase: 0,
  };
}

export function computeDinoSpeed(score: number): number {
  const s = Math.max(0, score);
  const progress = Math.min(1, s / 1200);
  return DINO_BASE_SPEED + (DINO_MAX_SPEED - DINO_BASE_SPEED) * progress;
}

export function computeDinoTimePhase(score: number): DinoTimePhase {
  const cycle = Math.floor(Math.max(0, score) / 350) % 3;
  if (cycle === 0) return 'day';
  if (cycle === 1) return 'dusk';
  return 'night';
}

export function startDinoJump(player: DinoPlayerState): boolean {
  if (player.isJumping) return false;
  player.isJumping = true;
  player.isDucking = false;
  player.vy = DINO_JUMP_VELOCITY;
  return true;
}

export function setDinoDuck(player: DinoPlayerState, active: boolean): void {
  if (active && player.isJumping && player.vy > DINO_FAST_FALL_VELOCITY) {
    // Classic Chrome Dino crisp fast-fall slam
    player.vy = Math.min(player.vy, DINO_FAST_FALL_VELOCITY);
  }
  player.isDucking = active;
}

export function stepDinoPlayer(player: DinoPlayerState, rawDt: number, speed: number): { landed: boolean } {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  let landed = false;

  if (player.isJumping) {
    player.vy -= DINO_GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y <= 0) {
      player.y = 0;
      player.vy = 0;
      player.isJumping = false;
      landed = true;
    }
  } else {
    player.legPhase += dt * (speed / 30);
  }

  return { landed };
}

export function getDinoPlayerBox(player: DinoPlayerState): {
  left: number;
  right: number;
  bottom: number;
  top: number;
} {
  const w = !player.isJumping && player.isDucking ? DINO_DUCK_WIDTH : DINO_STAND_WIDTH;
  const h = !player.isJumping && player.isDucking ? DINO_DUCK_HEIGHT : DINO_STAND_HEIGHT;
  // Slightly forgiving arcade hitbox inset so near-misses feel fair
  const padX = 9;
  const padY = 5;
  return {
    left: player.x - w / 2 + padX,
    right: player.x + w / 2 - padX,
    bottom: player.y + padY,
    top: player.y + h - padY,
  };
}

export function checkDinoCollision(player: DinoPlayerState, obstacle: DinoObstacle): boolean {
  const pb = getDinoPlayerBox(player);
  const padX = 5;
  const padY = 4;
  const obLeft = obstacle.x + padX;
  const obRight = obstacle.x + obstacle.width - padX;
  const obBottom = obstacle.clearance + padY;
  const obTop = obstacle.clearance + obstacle.height - padY;

  return pb.right > obLeft && pb.left < obRight && pb.top > obBottom && pb.bottom < obTop;
}

export type DinoObstacleKind =
  | 'sprout_single'
  | 'sprout_double'
  | 'sprout_tall'
  | 'chili'
  | 'roll_low'
  | 'roll_high';

export function getDinoLevel(score: number): number {
  if (score < 100) return 1;
  if (score < 240) return 2;
  if (score < 420) return 3;
  if (score < 660) return 4;
  return 5;
}

export function createDinoObstacle(
  id: number,
  kind: DinoObstacleKind,
  spawnX: number
): DinoObstacle {
  switch (kind) {
    case 'sprout_single':
      return { id, kind, x: spawnX, width: 30, height: 48, clearance: 0 };
    case 'sprout_double':
      return { id, kind, x: spawnX, width: 54, height: 46, clearance: 0 };
    case 'sprout_tall':
      // Taller cactus-sprout cluster for higher levels (still cleanly cleared by jump peak ~127px!)
      return { id, kind, x: spawnX, width: 56, height: 64, clearance: 0 };
    case 'chili':
      return { id, kind, x: spawnX, width: 42, height: 34, clearance: 0 };
    case 'roll_low':
      // Flies at head height — must DUCK under (clearance 36 clears duck height 32!) or jump over
      return { id, kind, x: spawnX, width: 48, height: 28, clearance: 36 };
    case 'roll_high':
      // Flies higher — safe to run/duck under, jump into it hurts
      return { id, kind, x: spawnX, width: 48, height: 28, clearance: 72 };
  }
}

export interface DinoPatternSpawn {
  items: Array<{ kind: DinoObstacleKind; offsetX: number }>;
  gap: number;
  level: number;
}

/**
 * Escalating Chrome Dino-style pattern generator:
 * Lv.1 (0-99): gentle singles
 * Lv.2 (100-239): doubles, tall sprouts, first flying tissue roll
 * Lv.3 (240-419): 2-piece jump/duck rhythm combos
 * Lv.4 (420-659): rapid jump-duck-jump patterns & tall clusters
 * Lv.5 (660+): 3-piece summit combos with faster cadence
 */
export function generateDinoPattern(
  score: number,
  rand: () => number = Math.random
): DinoPatternSpawn {
  const level = getDinoLevel(score);
  const speed = computeDinoSpeed(score);
  const r = rand();

  // Base safe spacing scaled to speed so every jump can land & react
  const stepJump = Math.round(Math.max(255, speed * 0.56));
  const stepQuick = Math.round(Math.max(210, speed * 0.45));
  const tailGap = Math.round(Math.max(260, speed * 0.54) + rand() * (level >= 4 ? 130 : 190));

  if (level === 1) {
    const kind: DinoObstacleKind = r < 0.62 ? 'sprout_single' : 'chili';
    return { items: [{ kind, offsetX: 0 }], gap: tailGap + 40, level };
  }

  if (level === 2) {
    if (r < 0.3) return { items: [{ kind: 'sprout_double', offsetX: 0 }], gap: tailGap, level };
    if (r < 0.55) return { items: [{ kind: 'sprout_tall', offsetX: 0 }], gap: tailGap, level };
    if (r < 0.78) return { items: [{ kind: 'roll_low', offsetX: 0 }], gap: tailGap, level };
    return { items: [{ kind: 'chili', offsetX: 0 }], gap: tailGap, level };
  }

  if (level === 3) {
    if (r < 0.28) {
      return {
        items: [
          { kind: 'sprout_single', offsetX: 0 },
          { kind: 'roll_low', offsetX: stepJump },
        ],
        gap: tailGap,
        level,
      };
    }
    if (r < 0.54) {
      return {
        items: [
          { kind: 'chili', offsetX: 0 },
          { kind: 'sprout_double', offsetX: stepJump },
        ],
        gap: tailGap,
        level,
      };
    }
    if (r < 0.78) {
      return {
        items: [
          { kind: 'sprout_tall', offsetX: 0 },
          { kind: 'roll_high', offsetX: stepQuick },
        ],
        gap: tailGap,
        level,
      };
    }
    return { items: [{ kind: 'roll_low', offsetX: 0 }], gap: tailGap - 20, level };
  }

  if (level === 4) {
    if (r < 0.32) {
      // Classic Jump -> Duck -> Jump triad!
      return {
        items: [
          { kind: 'sprout_double', offsetX: 0 },
          { kind: 'roll_low', offsetX: stepJump },
          { kind: 'chili', offsetX: stepJump + stepQuick },
        ],
        gap: tailGap - 10,
        level,
      };
    }
    if (r < 0.62) {
      return {
        items: [
          { kind: 'sprout_tall', offsetX: 0 },
          { kind: 'sprout_tall', offsetX: stepJump + 15 },
        ],
        gap: tailGap - 10,
        level,
      };
    }
    if (r < 0.84) {
      return {
        items: [
          { kind: 'roll_low', offsetX: 0 },
          { kind: 'sprout_tall', offsetX: stepQuick + 20 },
        ],
        gap: tailGap - 20,
        level,
      };
    }
    return {
      items: [
        { kind: 'chili', offsetX: 0 },
        { kind: 'roll_high', offsetX: stepQuick },
        { kind: 'roll_low', offsetX: stepQuick + stepQuick },
      ],
      gap: tailGap - 15,
      level,
    };
  }

  // Level 5 (Summit Pace — dynamic 3-piece patterns with tall clusters & duck checks)
  if (r < 0.34) {
    return {
      items: [
        { kind: 'sprout_tall', offsetX: 0 },
        { kind: 'roll_low', offsetX: stepJump - 10 },
        { kind: 'sprout_tall', offsetX: stepJump + stepQuick - 10 },
      ],
      gap: Math.max(245, tailGap - 25),
      level,
    };
  }
  if (r < 0.66) {
    return {
      items: [
        { kind: 'roll_low', offsetX: 0 },
        { kind: 'sprout_double', offsetX: stepQuick },
        { kind: 'roll_low', offsetX: stepQuick + stepJump - 15 },
      ],
      gap: Math.max(245, tailGap - 25),
      level,
    };
  }
  return {
    items: [
      { kind: 'chili', offsetX: 0 },
      { kind: 'sprout_tall', offsetX: stepJump - 15 },
      { kind: 'roll_high', offsetX: stepJump + stepQuick - 15 },
    ],
    gap: Math.max(245, tailGap - 20),
    level,
  };
}

export function pickNextDinoObstacle(
  score: number,
  rand: () => number = Math.random
): { kind: DinoObstacleKind; gap: number } {
  const pat = generateDinoPattern(score, rand);
  return { kind: pat.items[0].kind, gap: pat.gap };
}

export function formatDinoScore(score: number): string {
  return String(Math.max(0, Math.floor(score))).padStart(5, '0');
}
