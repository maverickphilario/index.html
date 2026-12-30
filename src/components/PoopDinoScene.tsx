import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Pause, Play, RotateCcw } from 'lucide-react';
import { STORAGE_KEYS } from '../data/constants';
import {
  DINO_GROUND_Y,
  DINO_PLAYER_X,
  DINO_WORLD_HEIGHT,
  DINO_WORLD_WIDTH,
  checkDinoCollision,
  computeDinoSpeed,
  computeDinoTimePhase,
  createDinoObstacle,
  createInitialDinoPlayer,
  formatDinoScore,
  generateDinoPattern,
  getDinoLevel,
  setDinoDuck,
  startDinoJump,
  stepDinoPlayer,
  type DinoObstacle,
  type DinoTimePhase,
} from '../game/dinoLogic';
import { soundSynth } from '../game/soundSynth';
import { loadLocal, saveLocal } from '../utils/storage';
import type { GamePhase, PoopFinishId } from '../types/tracker';

interface PoopDinoSceneProps {
  finishId: PoopFinishId;
  onExitToInteract: () => void;
}

interface DinoRunRecord {
  id: string;
  score: number;
  playedAt: string;
}

interface CloudProp {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
}

interface GroundPebble {
  x: number;
  yOffset: number;
  w: number;
  h: number;
}

interface MascotPalette {
  top: string;
  mid: string;
  bottom: string;
  outline: string;
  fold: string;
  highlight: string;
  cheek: string;
}

interface SkyTheme {
  skyTop: string;
  skyBottom: string;
  horizonHill: string;
  midHill: string;
  groundFill: string;
  groundLine: string;
  pebble: string;
  cloudFill: string;
  cloudStroke: string;
  celestialFill: string;
  starColor: string;
  hudText: string;
}

const MAX_DINO_HISTORY = 20;

const MASCOT_PALETTES: Record<PoopFinishId, MascotPalette> = {
  cocoa: {
    top: '#B88459',
    mid: '#8B5E3C',
    bottom: '#694225',
    outline: '#4E2F19',
    fold: '#5A371E',
    highlight: '#DEC0A3',
    cheek: '#F2A4AE',
  },
  matcha: {
    top: '#84B087',
    mid: '#5B845E',
    bottom: '#3F6142',
    outline: '#2B442D',
    fold: '#38543B',
    highlight: '#C2DEC4',
    cheek: '#F2B1B8',
  },
  caramel: {
    top: '#E0AE79',
    mid: '#C58F5B',
    bottom: '#9A6B3C',
    outline: '#694522',
    fold: '#875A2F',
    highlight: '#F4D8B9',
    cheek: '#F29FA9',
  },
  gold: {
    top: '#F1CF7A',
    mid: '#CFA249',
    bottom: '#9A7225',
    outline: '#634712',
    fold: '#85601A',
    highlight: '#FBE8B3',
    cheek: '#F2A1AA',
  },
};

const SKY_THEMES: Record<DinoTimePhase, SkyTheme> = {
  day: {
    skyTop: '#FFFDF8',
    skyBottom: '#F3E8D5',
    horizonHill: '#E6D6BC',
    midHill: '#DAC7A7',
    groundFill: '#EADBC1',
    groundLine: '#8B5E3C',
    pebble: '#B89A74',
    cloudFill: '#FFFDF9',
    cloudStroke: '#DFCCB0',
    celestialFill: '#F0BC68',
    starColor: 'rgba(255, 250, 238, 0)',
    hudText: '#4E2F19',
  },
  dusk: {
    skyTop: '#F8DEC1',
    skyBottom: '#E9BF94',
    horizonHill: '#D8AB80',
    midHill: '#C6956A',
    groundFill: '#D4A57B',
    groundLine: '#694225',
    pebble: '#8F6340',
    cloudFill: '#FFF2E0',
    cloudStroke: '#D5A982',
    celestialFill: '#F59F52',
    starColor: 'rgba(255, 245, 224, 0.35)',
    hudText: '#4E2F19',
  },
  night: {
    skyTop: '#2E1E14',
    skyBottom: '#4A3122',
    horizonHill: '#3B261A',
    midHill: '#553827',
    groundFill: '#3D2719',
    groundLine: '#E6CEAC',
    pebble: '#8B684C',
    cloudFill: '#5F4130',
    cloudStroke: '#7A5640',
    celestialFill: '#F6E6C9',
    starColor: 'rgba(255, 245, 222, 0.85)',
    hudText: '#FAF5EC',
  },
};

const STARS = [
  { x: 110, y: 42, r: 1.8 },
  { x: 205, y: 74, r: 1.3 },
  { x: 315, y: 36, r: 2.0 },
  { x: 430, y: 66, r: 1.4 },
  { x: 545, y: 34, r: 1.7 },
  { x: 650, y: 78, r: 1.3 },
  { x: 765, y: 44, r: 2.1 },
  { x: 842, y: 68, r: 1.4 },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Draws the cute cartoon poop mascot matching /public/icon.svg
 * with animated stride legs, squash/stretch, ducking & startled faces.
 */
function drawPoopMascot(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundCanvasY: number,
  jumpHeight: number,
  isDucking: boolean,
  isJumping: boolean,
  isDead: boolean,
  legPhase: number,
  palette: MascotPalette
) {
  const footY = groundCanvasY - jumpHeight;

  // Ground shadow shrinks as player jumps higher
  const shadowScale = Math.max(0.35, 1 - jumpHeight / 150);
  ctx.save();
  ctx.fillStyle = 'rgba(74, 46, 26, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x, groundCanvasY + 3, (isDucking ? 29 : 23) * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, footY);

  // Cute running little cocoa legs (Chrome Dino vibe!)
  const strideA = isJumping ? 0.55 : Math.sin(legPhase);
  const strideB = isJumping ? -0.55 : -Math.sin(legPhase);
  const legLiftA = isJumping ? 3 : Math.max(0, strideA * 5.5);
  const legLiftB = isJumping ? 3 : Math.max(0, strideB * 5.5);

  ctx.fillStyle = palette.outline;
  drawRoundedRect(ctx, -11 + strideA * 4, -8 - legLiftA, 7, 10, 3.5);
  ctx.fill();
  drawRoundedRect(ctx, 4 + strideB * 4, -8 - legLiftB, 7, 10, 3.5);
  ctx.fill();

  // Body bounce & squash/stretch
  const bounce = isJumping || isDucking || isDead ? 0 : Math.abs(Math.sin(legPhase)) * 2.5;
  ctx.translate(0, -6 - bounce);
  if (isDucking && !isJumping) {
    ctx.scale(1.22, 0.64);
  } else if (isJumping) {
    ctx.scale(0.95, 1.06);
  }

  // Main cartoon poop silhouette (scaled cleanly from icon.svg paths around bottom-center)
  ctx.save();
  ctx.translate(0, 0);
  const s = 0.14;
  ctx.scale(s, s);
  ctx.translate(-256, -432);

  const grad = ctx.createLinearGradient(140, 90, 370, 440);
  grad.addColorStop(0, palette.top);
  grad.addColorStop(0.5, palette.mid);
  grad.addColorStop(1, palette.bottom);

  ctx.beginPath();
  ctx.moveTo(256, 76);
  ctx.bezierCurveTo(244, 118, 190, 128, 188, 178);
  ctx.bezierCurveTo(188, 190, 193, 200, 200, 207);
  ctx.bezierCurveTo(142, 216, 114, 252, 114, 294);
  ctx.bezierCurveTo(114, 307, 118, 318, 124, 328);
  ctx.bezierCurveTo(92, 341, 76, 365, 76, 392);
  ctx.bezierCurveTo(76, 426, 122, 440, 256, 440);
  ctx.bezierCurveTo(390, 440, 436, 426, 436, 392);
  ctx.bezierCurveTo(436, 365, 420, 341, 388, 328);
  ctx.bezierCurveTo(394, 318, 398, 307, 398, 294);
  ctx.bezierCurveTo(398, 252, 370, 216, 312, 207);
  ctx.bezierCurveTo(319, 200, 324, 190, 324, 178);
  ctx.bezierCurveTo(324, 134, 286, 116, 256, 76);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 20;
  ctx.strokeStyle = palette.outline;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Swirl contour folds
  ctx.strokeStyle = palette.fold;
  ctx.globalAlpha = 0.56;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(196, 208);
  ctx.bezierCurveTo(222, 224, 290, 224, 316, 208);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(126, 326);
  ctx.bezierCurveTo(172, 346, 340, 346, 386, 326);
  ctx.stroke();

  // Warm glossy highlights
  ctx.globalAlpha = 0.62;
  ctx.strokeStyle = palette.highlight;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(148, 278);
  ctx.bezierCurveTo(154, 248, 186, 228, 224, 226);
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(236, 126);
  ctx.bezierCurveTo(214, 142, 204, 162, 208, 180);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Rosy cheeks
  ctx.fillStyle = palette.cheek;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.ellipse(166, 338, 26, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(362, 338, 26, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Face expressions shifted slightly right to look forward down the track!
  const eyeShiftX = 18;
  if (isDead) {
    // Surprised X eyes on crash
    ctx.strokeStyle = '#2D1B0E';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    [204 + eyeShiftX, 308 + eyeShiftX].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex - 20, 280);
      ctx.lineTo(ex + 20, 320);
      ctx.moveTo(ex + 20, 280);
      ctx.lineTo(ex - 20, 320);
      ctx.stroke();
    });
    // Little 'o' shocked mouth
    ctx.fillStyle = '#4D2618';
    ctx.beginPath();
    ctx.ellipse(256 + eyeShiftX, 358, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.stroke();
  } else if (isDucking && !isJumping) {
    // Focused determined squinting eyes while ducking
    ctx.strokeStyle = '#2D1B0E';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(182 + eyeShiftX, 294);
    ctx.lineTo(222 + eyeShiftX, 306);
    ctx.lineTo(182 + eyeShiftX, 316);
    ctx.moveTo(328 + eyeShiftX, 294);
    ctx.lineTo(288 + eyeShiftX, 306);
    ctx.lineTo(328 + eyeShiftX, 316);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(230 + eyeShiftX, 354);
    ctx.bezierCurveTo(246 + eyeShiftX, 368, 270 + eyeShiftX, 368, 286 + eyeShiftX, 354);
    ctx.stroke();
  } else {
    // Expressive glossy eyes with double catchlights
    [204 + eyeShiftX, 308 + eyeShiftX].forEach((ex) => {
      ctx.fillStyle = '#2D1B0E';
      ctx.beginPath();
      ctx.arc(ex, 300, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 7, 288, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(ex + 11, 311, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    // Happy smile
    ctx.fillStyle = '#4D2618';
    ctx.strokeStyle = '#2D1B0E';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(224 + eyeShiftX, 342);
    ctx.bezierCurveTo(236 + eyeShiftX, 376, 276 + eyeShiftX, 376, 288 + eyeShiftX, 342);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#F294A2';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(238 + eyeShiftX, 358);
    ctx.bezierCurveTo(248 + eyeShiftX, 368, 264 + eyeShiftX, 368, 274 + eyeShiftX, 358);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  ob: DinoObstacle,
  time: number,
  isNight: boolean
) {
  const bottomY = DINO_GROUND_Y - ob.clearance;
  ctx.save();

  if (ob.kind === 'sprout_single') {
    // Cozy sage cactus/sprout silhouette
    const cx = ob.x + ob.width / 2;
    const stroke = isNight ? '#EADBC1' : '#334E36';
    ctx.fillStyle = '#5B845E';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, cx - 7, bottomY - ob.height, 14, ob.height, 7);
    ctx.fill();
    ctx.stroke();
    // Side arms
    drawRoundedRect(ctx, cx - 15, bottomY - 32, 9, 16, 4.5);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, cx + 6, bottomY - 26, 9, 14, 4.5);
    ctx.fill();
    ctx.stroke();
    // Tiny cute blossom on top
    ctx.fillStyle = '#F2A4AE';
    ctx.beginPath();
    ctx.arc(cx, bottomY - ob.height - 1, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (ob.kind === 'sprout_double') {
    const stroke = isNight ? '#EADBC1' : '#334E36';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.4;
    [
      { dx: 12, h: ob.height },
      { dx: 34, h: ob.height - 8 },
    ].forEach(({ dx, h }) => {
      const cx = ob.x + dx;
      ctx.fillStyle = '#4F7752';
      drawRoundedRect(ctx, cx - 6.5, bottomY - h, 13, h, 6.5);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, cx - 13, bottomY - h + 14, 7, 13, 3.5);
      ctx.fill();
      ctx.stroke();
    });
    // Small blossom
    ctx.fillStyle = '#F3C969';
    ctx.beginPath();
    ctx.arc(ob.x + 12, bottomY - ob.height - 1, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (ob.kind === 'sprout_tall') {
    const stroke = isNight ? '#EADBC1' : '#2C4630';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    [
      { dx: 11, h: ob.height - 14 },
      { dx: 28, h: ob.height },
      { dx: 45, h: ob.height - 18 },
    ].forEach(({ dx, h }, idx) => {
      const cx = ob.x + dx;
      ctx.fillStyle = idx === 1 ? '#3F6A44' : '#527E56';
      drawRoundedRect(ctx, cx - 7, bottomY - h, 14, h, 7);
      ctx.fill();
      ctx.stroke();
      if (idx === 1) {
        drawRoundedRect(ctx, cx - 15, bottomY - h + 18, 8, 16, 4);
        ctx.fill();
        ctx.stroke();
        drawRoundedRect(ctx, cx + 7, bottomY - h + 24, 8, 14, 4);
        ctx.fill();
        ctx.stroke();
      }
    });
    // Distinct summit blossom signaling a taller jump!
    ctx.fillStyle = '#E8735A';
    ctx.beginPath();
    ctx.arc(ob.x + 28, bottomY - ob.height - 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF5DC';
    ctx.beginPath();
    ctx.arc(ob.x + 28, bottomY - ob.height - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (ob.kind === 'chili') {
    // Spicy terracotta chili pepper duo
    const stroke = isNight ? '#F8DEC1' : '#5E2417';
    [ob.x + 12, ob.x + 28].forEach((cx, idx) => {
      ctx.save();
      ctx.translate(cx, bottomY);
      ctx.rotate(idx === 0 ? -0.18 : 0.22);
      ctx.fillStyle = idx === 0 ? '#C8523B' : '#D9644A';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.bezierCurveTo(11, -28, 12, -10, 1, -2);
      ctx.bezierCurveTo(-10, -10, -11, -28, 0, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Green stem
      ctx.strokeStyle = '#5B845E';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -31);
      ctx.quadraticCurveTo(3, -37, 7, -36);
      ctx.stroke();
      ctx.restore();
    });
  } else {
    // Flying toilet-paper roll with flapping paper wings!
    const cx = ob.x + ob.width / 2;
    const cy = bottomY - ob.height / 2 + Math.sin(time * 9 + ob.id) * 3;
    const flap = Math.sin(time * 16 + ob.id) * 10;

    // Flapping cream paper wings
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = '#694225';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.quadraticCurveTo(cx - 28, cy - 16 + flap, cx - 26, cy + 2 + flap * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 10, cy);
    ctx.quadraticCurveTo(cx + 28, cy - 16 - flap, cx + 26, cy + 2 - flap * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tissue roll cylinder
    drawRoundedRect(ctx, cx - 14, cy - 11, 28, 22, 6);
    ctx.fillStyle = '#FFFDF9';
    ctx.fill();
    ctx.stroke();
    // Cardboard inner hole
    ctx.fillStyle = '#B07D54';
    ctx.beginPath();
    ctx.ellipse(cx + 8, cy, 4.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#694225';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

export const PoopDinoScene: React.FC<PoopDinoSceneProps> = ({ finishId, onExitToInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishIdRef = useRef<PoopFinishId>(finishId);
  finishIdRef.current = finishId;

  const [phase, setPhase] = useState<GamePhase>('title');
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(() => loadLocal<number>(STORAGE_KEYS.dinoBest, 0));
  const [runHistory, setRunHistory] = useState<DinoRunRecord[]>(() => {
    const saved = loadLocal<DinoRunRecord[]>(STORAGE_KEYS.dinoHistory, []);
    return Array.isArray(saved)
      ? saved.filter(
          (r) => r && typeof r.id === 'string' && typeof r.score === 'number'
        )
      : [];
  });
  const [timePhaseLabel, setTimePhaseLabel] = useState<'Siang' | 'Senja' | 'Malam'>('Siang');
  const [dinoLevel, setDinoLevel] = useState<number>(1);

  const phaseRef = useRef<GamePhase>(phase);
  const bestScoreRef = useRef<number>(bestScore);
  const runHistoryRef = useRef<DinoRunRecord[]>(runHistory);
  phaseRef.current = phase;
  bestScoreRef.current = bestScore;
  runHistoryRef.current = runHistory;

  const controlsRef = useRef<{
    start: () => void;
    pause: () => void;
    resume: () => void;
    jump: () => void;
    duck: (active: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewWidth = DINO_WORLD_WIDTH;
    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const aspect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : 3;
      // Keep vertical framing identical (300 logical units), adapt horizontal world width cleanly (500..900)
      viewWidth = Math.max(500, Math.min(DINO_WORLD_WIDTH, Math.round(DINO_WORLD_HEIGHT * aspect)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(viewWidth * dpr);
      canvas.height = Math.round(DINO_WORLD_HEIGHT * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();
    const resizeObs = new ResizeObserver(resizeCanvas);
    resizeObs.observe(canvas);

    const player = createInitialDinoPlayer();
    let obstacles: DinoObstacle[] = [];
    let nextObstacleId = 1;
    let nextSpawnDist = 360;
    let scoreFloat = 0;
    let lastMilestone = 0;
    let milestoneFlash = 0;
    let worldScroll = 0;
    let time = 0;
    let lastUiSync = 0;
    let lastPhaseTag: DinoTimePhase = 'day';
    let lastLevel = 1;

    const clouds: CloudProp[] = [
      { x: 140, y: 62, scale: 0.9, speed: 20 },
      { x: 430, y: 46, scale: 1.15, speed: 15 },
      { x: 740, y: 74, scale: 0.85, speed: 24 },
    ];

    const pebbles: GroundPebble[] = Array.from({ length: 24 }, (_, idx) => ({
      x: idx * 42 + (idx % 3) * 11,
      yOffset: 10 + (idx % 4) * 9,
      w: 5 + (idx % 3) * 5,
      h: 2 + (idx % 2),
    }));

    const dust: DustParticle[] = [];

    const spawnDust = (x: number, count: number) => {
      for (let i = 0; i < count; i++) {
        dust.push({
          x: x + (Math.random() - 0.5) * 18,
          y: DINO_GROUND_Y - 2,
          vx: -40 - Math.random() * 80,
          vy: -25 - Math.random() * 65,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.2,
          radius: 3 + Math.random() * 3,
        });
      }
    };

    const syncHud = (force = false) => {
      const now = performance.now();
      if (!force && now - lastUiSync < 75) return;
      lastUiSync = now;
      setScore(Math.floor(scoreFloat));
    };

    const resetAndStart = () => {
      player.x = DINO_PLAYER_X;
      player.y = 0;
      player.vy = 0;
      player.isJumping = false;
      player.isDucking = false;
      player.legPhase = 0;

      obstacles = [];
      dust.length = 0;
      scoreFloat = 0;
      lastMilestone = 0;
      milestoneFlash = 0;
      nextSpawnDist = 420;
      lastPhaseTag = 'day';
      lastLevel = 1;
      setTimePhaseLabel('Siang');
      setDinoLevel(1);
      phaseRef.current = 'playing';
      setPhase('playing');
      syncHud(true);
    };

    const pauseGame = () => {
      if (phaseRef.current !== 'playing') return;
      phaseRef.current = 'paused';
      setPhase('paused');
    };

    const resumeGame = () => {
      if (phaseRef.current !== 'paused') return;
      phaseRef.current = 'playing';
      setPhase('playing');
    };

    const doJump = () => {
      if (phaseRef.current === 'title' || phaseRef.current === 'gameover') {
        resetAndStart();
        return;
      }
      if (phaseRef.current !== 'playing') return;
      if (startDinoJump(player)) {
        soundSynth.jump();
        spawnDust(player.x, 5);
      }
    };

    const doDuck = (active: boolean) => {
      if (phaseRef.current !== 'playing') {
        setDinoDuck(player, false);
        return;
      }
      if (active && !player.isDucking) {
        soundSynth.slide();
      }
      setDinoDuck(player, active);
    };

    controlsRef.current = {
      start: resetAndStart,
      pause: pauseGame,
      resume: resumeGame,
      jump: doJump,
      duck: doDuck,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        doJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        doDuck(true);
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
          pauseGame();
        } else if (phaseRef.current === 'paused') {
          e.preventDefault();
          resumeGame();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        doDuck(false);
      }
    };

    // Zero-delay touch/pointer controls directly on canvas:
    // Tap fires jump immediately on pointerdown; dragging down >18px triggers duck/fast-fall.
    let activePointerId: number | null = null;
    let startY = 0;
    let swipedDown = false;
    const onPointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return;
      e.preventDefault();
      activePointerId = e.pointerId;
      startY = e.clientY;
      swipedDown = false;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      doJump();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== activePointerId || phaseRef.current !== 'playing' || swipedDown) return;
      if (e.clientY - startY > 18) {
        e.preventDefault();
        swipedDown = true;
        doDuck(true);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== activePointerId) return;
      if (swipedDown) {
        doDuck(false);
      }
      activePointerId = null;
      swipedDown = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    let rafId = 0;
    let lastTs = performance.now();
    let disposed = false;

    const renderFrame = () => {
      const curScore = Math.floor(scoreFloat);
      const tPhase = computeDinoTimePhase(curScore);
      const theme = SKY_THEMES[tPhase];
      const palette = MASCOT_PALETTES[finishIdRef.current] || MASCOT_PALETTES.cocoa;
      const isNight = tPhase === 'night';

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, DINO_GROUND_Y);
      skyGrad.addColorStop(0, theme.skyTop);
      skyGrad.addColorStop(1, theme.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, DINO_WORLD_WIDTH, DINO_WORLD_HEIGHT);

      // Stars (dusk/night)
      if (tPhase !== 'day') {
        ctx.fillStyle = theme.starColor;
        STARS.forEach((st, idx) => {
          const twinkle = 0.65 + 0.35 * Math.sin(time * 3 + idx * 1.9);
          ctx.globalAlpha = twinkle;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      }

      // Warm sun / crescent moon (anchored relative to visible right edge)
      const celestialX = Math.max(260, viewWidth - 115);
      ctx.save();
      ctx.fillStyle = theme.celestialFill;
      ctx.beginPath();
      ctx.arc(celestialX, 62, isNight ? 20 : 24, 0, Math.PI * 2);
      ctx.fill();
      if (isNight) {
        ctx.fillStyle = theme.skyTop;
        ctx.beginPath();
        ctx.arc(celestialX + 8, 56, 17, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Parallax drifting minimalist clouds
      clouds.forEach((cl) => {
        ctx.save();
        ctx.translate(cl.x, cl.y);
        ctx.scale(cl.scale, cl.scale);
        ctx.fillStyle = theme.cloudFill;
        ctx.strokeStyle = theme.cloudStroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-34, -8, 68, 22, 11);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-10, -10, 14, Math.PI, 0);
        ctx.arc(10, -13, 17, Math.PI, 0);
        ctx.fill();
        ctx.restore();
      });

      // Soft rolling warm dunes/hills in parallax
      const farOffset = (worldScroll * 0.14) % 300;
      ctx.fillStyle = theme.horizonHill;
      ctx.beginPath();
      ctx.moveTo(0, DINO_GROUND_Y);
      for (let x = -300; x <= DINO_WORLD_WIDTH + 300; x += 150) {
        ctx.quadraticCurveTo(x - farOffset + 75, DINO_GROUND_Y - 56, x - farOffset + 150, DINO_GROUND_Y - 6);
      }
      ctx.lineTo(DINO_WORLD_WIDTH, DINO_GROUND_Y);
      ctx.closePath();
      ctx.fill();

      const midOffset = (worldScroll * 0.3) % 240;
      ctx.fillStyle = theme.midHill;
      ctx.beginPath();
      ctx.moveTo(0, DINO_GROUND_Y);
      for (let x = -240; x <= DINO_WORLD_WIDTH + 240; x += 120) {
        ctx.quadraticCurveTo(x - midOffset + 60, DINO_GROUND_Y - 28, x - midOffset + 120, DINO_GROUND_Y);
      }
      ctx.lineTo(DINO_WORLD_WIDTH, DINO_GROUND_Y);
      ctx.closePath();
      ctx.fill();

      // Ground earth strip & crisp horizon line
      ctx.fillStyle = theme.groundFill;
      ctx.fillRect(0, DINO_GROUND_Y, DINO_WORLD_WIDTH, DINO_WORLD_HEIGHT - DINO_GROUND_Y);

      ctx.strokeStyle = theme.groundLine;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, DINO_GROUND_Y);
      ctx.lineTo(DINO_WORLD_WIDTH, DINO_GROUND_Y);
      ctx.stroke();

      // Scrolling warm ground pebbles
      ctx.fillStyle = theme.pebble;
      pebbles.forEach((p) => {
        ctx.fillRect(p.x, DINO_GROUND_Y + p.yOffset, p.w, p.h);
      });

      // Obstacles
      obstacles.forEach((ob) => drawObstacle(ctx, ob, time, isNight));

      // Jump / landing dust puffs
      dust.forEach((d) => {
        const alpha = Math.max(0, 1 - d.life / d.maxLife);
        ctx.fillStyle = isNight ? `rgba(230, 206, 172, ${alpha * 0.7})` : `rgba(139, 94, 60, ${alpha * 0.45})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius * (0.6 + d.life * 2), 0, Math.PI * 2);
        ctx.fill();
      });

      // Cute Cartoon Poop Mascot!
      drawPoopMascot(
        ctx,
        player.x,
        DINO_GROUND_Y,
        player.y,
        player.isDucking,
        player.isJumping,
        phaseRef.current === 'gameover',
        player.legPhase,
        palette
      );

      // In-canvas crisp Chrome Dino monospace score counter (blinks on 100pt milestones!)
      const showScore = milestoneFlash <= 0 || Math.floor(milestoneFlash * 10) % 2 === 0;
      if (showScore) {
        ctx.save();
        ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = theme.hudText;
        ctx.globalAlpha = 0.65;
        ctx.fillText(`HI ${formatDinoScore(bestScoreRef.current)}`, viewWidth - 106, 34);
        ctx.globalAlpha = 1;
        ctx.fillText(formatDinoScore(curScore), viewWidth - 20, 34);
        ctx.restore();
      }
    };

    const tick = (ts: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      time += dt;

      const curPhase = phaseRef.current;

      if (curPhase === 'title') {
        worldScroll += 95 * dt;
        player.legPhase += dt * 7;
        clouds.forEach((cl) => {
          cl.x -= cl.speed * dt;
          if (cl.x < -70) cl.x = DINO_WORLD_WIDTH + 60;
        });
        pebbles.forEach((p) => {
          p.x -= 95 * dt;
          if (p.x < -20) p.x = DINO_WORLD_WIDTH + 10;
        });
      } else if (curPhase === 'playing') {
        const speed = computeDinoSpeed(scoreFloat);
        worldScroll += speed * dt;
        scoreFloat += dt * (speed / 36);

        const nextPhase = computeDinoTimePhase(Math.floor(scoreFloat));
        if (nextPhase !== lastPhaseTag) {
          lastPhaseTag = nextPhase;
          setTimePhaseLabel(nextPhase === 'day' ? 'Siang' : nextPhase === 'dusk' ? 'Senja' : 'Malam');
        }

        const milestone = Math.floor(scoreFloat / 100);
        if (milestone > lastMilestone) {
          lastMilestone = milestone;
          milestoneFlash = 0.7;
          soundSynth.coin();
        }
        if (milestoneFlash > 0) {
          milestoneFlash = Math.max(0, milestoneFlash - dt);
        }

        clouds.forEach((cl) => {
          cl.x -= cl.speed * dt;
          if (cl.x < -70) cl.x = DINO_WORLD_WIDTH + 60;
        });
        pebbles.forEach((p) => {
          p.x -= speed * dt;
          if (p.x < -20) p.x = DINO_WORLD_WIDTH + 10 + Math.random() * 14;
        });

        const { landed } = stepDinoPlayer(player, dt, speed);
        if (landed) {
          spawnDust(player.x, 4);
        }

        const curLevel = getDinoLevel(scoreFloat);
        if (curLevel !== lastLevel) {
          lastLevel = curLevel;
          setDinoLevel(curLevel);
        }

        nextSpawnDist -= speed * dt;
        if (nextSpawnDist <= 0) {
          const pat = generateDinoPattern(scoreFloat);
          let maxOffset = 0;
          pat.items.forEach((entry) => {
            obstacles.push(createDinoObstacle(nextObstacleId++, entry.kind, viewWidth + 24 + entry.offsetX));
            if (entry.offsetX > maxOffset) maxOffset = entry.offsetX;
          });
          nextSpawnDist = maxOffset + pat.gap;
        }

        for (let i = obstacles.length - 1; i >= 0; i--) {
          const ob = obstacles[i];
          ob.x -= speed * dt;

          if (checkDinoCollision(player, ob)) {
            const finalScore = Math.floor(scoreFloat);
            if (finalScore > bestScoreRef.current) {
              bestScoreRef.current = finalScore;
              setBestScore(finalScore);
              saveLocal(STORAGE_KEYS.dinoBest, finalScore);
            }
            const entry: DinoRunRecord = {
              id: `dino_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              score: finalScore,
              playedAt: new Date().toISOString(),
            };
            const nextHistory = [entry, ...runHistoryRef.current].slice(0, MAX_DINO_HISTORY);
            runHistoryRef.current = nextHistory;
            setRunHistory(nextHistory);
            saveLocal(STORAGE_KEYS.dinoHistory, nextHistory);
            soundSynth.hazardHit();
            soundSynth.gameOver();
            phaseRef.current = 'gameover';
            setPhase('gameover');
            syncHud(true);
            break;
          }

          if (ob.x + ob.width < -20) {
            obstacles.splice(i, 1);
          }
        }

        syncHud(false);
      }

      // Update dust particles regardless of pause/gameover so landing puffs settle cleanly
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.life += dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 190 * dt;
        if (d.life >= d.maxLife) dust.splice(i, 1);
      }

      renderFrame();
      rafId = requestAnimationFrame(tick);
    };

    renderFrame();
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  return (
    <div className="space-y-3 select-none">
      <div className="relative w-full rounded-3xl overflow-hidden border border-[#DEC7A3] bg-[#F6EFE1] shadow-sm">
        <canvas
          ref={canvasRef}
          data-testid="poop-dino-canvas"
          className="block w-full aspect-[16/9] sm:aspect-[5/2] lg:aspect-[3/1] cursor-pointer touch-none"
        />

        {/* Minimal left status chip */}
        <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-xl bg-[#FFFDF9]/92 border border-[#DEC7A3] text-[11px] font-bold text-cocoa-800 shadow-sm">
            {timePhaseLabel} · Lv.{dinoLevel}
          </span>
          {(phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={() => (phase === 'playing' ? controlsRef.current?.pause() : controlsRef.current?.resume())}
              aria-label={phase === 'playing' ? 'Jeda Lompat Poop' : 'Lanjutkan Lompat Poop'}
              className="pointer-events-auto w-8 h-8 rounded-xl bg-[#FFFDF9]/92 hover:bg-cream-100 border border-[#DEC7A3] text-cocoa-800 flex items-center justify-center shadow-sm cursor-pointer"
            >
              {phase === 'playing' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {/* Title overlay (hidden on mobile? no, compact centered card fits cleanly inside 16:9!) */}
        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-3">
            <div className="w-full max-w-[300px] rounded-2xl sm:rounded-3xl bg-[#FFFDF9]/95 border border-[#DEC7A3] shadow-lg p-3.5 sm:p-4 text-center space-y-2">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-cocoa-900">Lompat Poop</h3>
                <p className="text-[11px] sm:text-xs text-cocoa-600 mt-0.5 whitespace-nowrap">
                  Spasi / ↑ / Ketuk · ↓ merunduk
                </p>
              </div>
              <button
                type="button"
                data-dino-start="true"
                onClick={() => controlsRef.current?.start()}
                className="w-full py-2 sm:py-2.5 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Mulai Lompat
              </button>
            </div>
          </div>
        )}

        {/* Pause overlay */}
        {phase === 'paused' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2E1E14]/35 p-3">
            <div className="w-full max-w-xs rounded-2xl sm:rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] shadow-xl p-4 sm:p-5 text-center space-y-2.5">
              <h3 className="text-base sm:text-lg font-extrabold text-cocoa-900">Permainan Dijeda</h3>
              <p className="text-xs text-cocoa-600 font-mono tabular-nums">
                Skor {formatDinoScore(score)} · Rekor {formatDinoScore(bestScore)}
              </p>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => controlsRef.current?.resume()}
                  className="w-full py-2 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Lanjutkan
                </button>
                <button
                  type="button"
                  onClick={() => controlsRef.current?.start()}
                  className="w-full py-2 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-800 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Ulangi
                </button>
                <button
                  type="button"
                  onClick={onExitToInteract}
                  className="w-full py-1.5 rounded-xl text-cocoa-600 hover:bg-cream-100 text-xs font-semibold cursor-pointer"
                >
                  Kembali ke Interaksi
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over overlay with localStorage run history (kept compact so it fits both desktop & mobile cleanly) */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2E1E14]/40 p-2.5">
            <div className="w-full max-w-xs rounded-2xl sm:rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] shadow-xl p-3.5 sm:p-4 text-center space-y-2">
              <h3 className="text-base sm:text-lg font-extrabold text-cocoa-900">Yah, Nabrak!</h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-cream-100 p-2">
                  <p className="text-[10px] font-semibold text-cocoa-500">Skor</p>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-cocoa-900 leading-tight">
                    {formatDinoScore(score)}
                  </p>
                </div>
                <div className="rounded-xl bg-sage-100 p-2">
                  <p className="text-[10px] font-semibold text-sage-700">Rekor</p>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-sage-700 leading-tight">
                    {formatDinoScore(bestScore)}
                  </p>
                </div>
              </div>
              {runHistory.length > 0 && (
                <div className="hidden sm:block rounded-xl bg-cream-50 border border-cream-200 px-3 py-1.5 text-left">
                  <p className="text-[10px] font-bold text-cocoa-600 mb-0.5">Riwayat Terakhir</p>
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono tabular-nums text-cocoa-800">
                    {runHistory.slice(0, 3).map((item, idx) => (
                      <span key={item.id} className="font-bold">
                        #{idx + 1} {formatDinoScore(item.score)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                data-dino-start="true"
                onClick={() => controlsRef.current?.start()}
                className="w-full py-2 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Main Lagi
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Crisp touch controls for mobile & helpful legend on desktop */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FFFDF9] border border-[#DEC7A3] px-3.5 py-2.5">
        <p className="text-xs text-cocoa-600">
          Rekor <span className="font-mono tabular-nums font-bold text-cocoa-900">{formatDinoScore(bestScore)}</span>
          {runHistory.length > 0 && (
            <>
              {' '}· {runHistory.length} permainan tersimpan
            </>
          )}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              controlsRef.current?.duck(true);
            }}
            onPointerUp={() => controlsRef.current?.duck(false)}
            onPointerCancel={() => controlsRef.current?.duck(false)}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Merunduk"
            className="px-4 py-2.5 rounded-xl bg-cream-100 hover:bg-cream-200 border border-cream-300 text-cocoa-900 text-xs font-bold flex items-center gap-1.5 active:scale-95 cursor-pointer touch-none select-none"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            Merunduk
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              controlsRef.current?.jump();
            }}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Lompat"
            className="px-4 py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs font-bold flex items-center gap-1.5 active:scale-95 cursor-pointer touch-none select-none"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Lompat
          </button>
        </div>
      </div>
    </div>
  );
};
