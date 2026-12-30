import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flag, Pause, Play, RotateCcw, Zap } from 'lucide-react';
import { STORAGE_KEYS } from '../data/constants';
import {
  CLIMB_CHECKPOINT_INTERVAL_M,
  CLIMB_ENERGY_MAX,
  CLIMB_PIXELS_PER_METER,
  CLIMB_WORLD_HEIGHT,
  CLIMB_WORLD_WIDTH,
  checkPlatformBounce,
  computeClimbJumpVelocity,
  createInitialClimbPlayer,
  generateClimbPlatformStep,
  itemEnergyGain,
  itemScoreGain,
  stepClimbPlayerHorizontal,
  stepClimbPlayerVertical,
  wrapClimbX,
  type ClimbItem,
  type ClimbPlatform,
} from '../game/climbLogic';
import { soundSynth } from '../game/soundSynth';
import { loadLocal, saveLocal } from '../utils/storage';
import type { GamePhase, PoopFinishId } from '../types/tracker';

interface PoopClimbSceneProps {
  finishId: PoopFinishId;
  onExitToInteract: () => void;
}

interface ClimbRunRecord {
  id: string;
  score: number;
  height: number;
  checkpoint: number;
  playedAt: string;
}

interface ClimbBest {
  score: number;
  height: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  r: number;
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

const MAX_CLIMB_HISTORY = 20;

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

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, c));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, c));
  const bl = Math.round(lerp(a & 255, b & 255, c));
  return `rgb(${r},${g},${bl})`;
}

function drawClimberMascot(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  vy: number,
  facing: -1 | 1,
  squash: number,
  energy: number,
  isDead: boolean,
  palette: MascotPalette
) {
  ctx.save();
  ctx.translate(screenX, screenY);

  // Squash & stretch matching bounce momentum
  const sy = squash > 0 ? 1 - squash * 0.24 : vy > 120 ? 1.09 : vy < -220 ? 0.94 : 1;
  const sx = 1 / sy;
  ctx.scale(facing * sx, sy);

  // Cute dangling cocoa feet
  ctx.fillStyle = palette.outline;
  ctx.beginPath();
  ctx.roundRect(-11, -7, 8, 9, 4);
  ctx.roundRect(4, -7, 8, 9, 4);
  ctx.fill();

  // Swirl silhouette scaled cleanly from /public/icon.svg
  ctx.save();
  ctx.translate(0, -4);
  ctx.scale(0.118, 0.118);
  ctx.translate(-256, -430);

  const grad = ctx.createLinearGradient(140, 80, 380, 440);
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
  ctx.lineWidth = 22;
  ctx.strokeStyle = palette.outline;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Glossy highlights
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = palette.highlight;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(148, 278);
  ctx.bezierCurveTo(154, 248, 186, 228, 224, 226);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Rosy cheeks
  ctx.fillStyle = palette.cheek;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.ellipse(162, 338, 26, 16, 0, 0, Math.PI * 2);
  ctx.ellipse(362, 338, 26, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Eyes
  const exShift = 10;
  if (isDead) {
    ctx.strokeStyle = '#2D1B0E';
    ctx.lineWidth = 18;
    [204 + exShift, 308 + exShift].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex - 20, 280);
      ctx.lineTo(ex + 20, 320);
      ctx.moveTo(ex + 20, 280);
      ctx.lineTo(ex - 20, 320);
      ctx.stroke();
    });
  } else {
    [204 + exShift, 308 + exShift].forEach((ex) => {
      ctx.fillStyle = '#2D1B0E';
      ctx.beginPath();
      ctx.arc(ex, 300, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 7, 288, 11, 0, Math.PI * 2);
      ctx.fill();
    });
    // Smile (slightly tired 'o' mouth when energy very low)
    ctx.fillStyle = '#4D2618';
    ctx.strokeStyle = '#2D1B0E';
    ctx.lineWidth = 12;
    if (energy < 20) {
      ctx.beginPath();
      ctx.ellipse(256 + exShift, 355, 18, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(224 + exShift, 342);
      ctx.bezierCurveTo(236 + exShift, 376, 276 + exShift, 376, 288 + exShift, 342);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
  ctx.restore();
}

export const PoopClimbScene: React.FC<PoopClimbSceneProps> = ({ finishId, onExitToInteract }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishIdRef = useRef<PoopFinishId>(finishId);
  finishIdRef.current = finishId;

  const [phase, setPhase] = useState<GamePhase>('title');
  const [score, setScore] = useState<number>(0);
  const [heightM, setHeightM] = useState<number>(0);
  const [energy, setEnergy] = useState<number>(CLIMB_ENERGY_MAX);
  const [checkpointM, setCheckpointM] = useState<number>(0);
  const [canRevive, setCanRevive] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [best, setBest] = useState<ClimbBest>(() => {
    const saved = loadLocal<ClimbBest>(STORAGE_KEYS.climbBest, { score: 0, height: 0 });
    return saved && typeof saved.score === 'number' && typeof saved.height === 'number'
      ? saved
      : { score: 0, height: 0 };
  });
  const [runHistory, setRunHistory] = useState<ClimbRunRecord[]>(() => {
    const saved = loadLocal<ClimbRunRecord[]>(STORAGE_KEYS.climbHistory, []);
    return Array.isArray(saved)
      ? saved.filter((r) => r && typeof r.id === 'string' && typeof r.score === 'number')
      : [];
  });

  const phaseRef = useRef<GamePhase>(phase);
  const bestRef = useRef<ClimbBest>(best);
  const historyRef = useRef<ClimbRunRecord[]>(runHistory);
  const toastTimerRef = useRef<number>(0);

  phaseRef.current = phase;
  bestRef.current = best;
  historyRef.current = runHistory;

  const controlsRef = useRef<{
    start: () => void;
    pause: () => void;
    resume: () => void;
    reviveFromCheckpoint: () => void;
    setInputLeft: (down: boolean) => void;
    setInputRight: (down: boolean) => void;
  } | null>(null);

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 1400);
  };

  useEffect(() => {
    return () => window.clearTimeout(toastTimerRef.current);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CLIMB_WORLD_WIDTH * dpr;
    canvas.height = CLIMB_WORLD_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const player = createInitialClimbPlayer();
    let platforms: ClimbPlatform[] = [];
    let items: ClimbItem[] = [];
    let particles: SparkParticle[] = [];
    let nextPlatId = 1;
    let highestPlatY = 0;
    let nextCheckpointM = CLIMB_CHECKPOINT_INTERVAL_M;
    let cameraY = 0;
    let maxHeightM = 0;
    let itemScore = 0;
    let lastCheckpointM = 0;
    let reviveAvailable = true;
    let keyLeft = false;
    let keyRight = false;
    let btnLeft = false;
    let btnRight = false;
    let activeDragPointerId: number | null = null;
    let lastDragClientX = 0;
    let pendingDragDx = 0;
    let time = 0;
    let lastUiSync = 0;

    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: 40 + (i * 83) % (CLIMB_WORLD_WIDTH - 80),
      yOffset: i * 115,
      scale: 0.72 + (i % 3) * 0.22,
    }));

    const spawnBurst = (x: number, y: number, color: string, count = 8) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 55 + Math.random() * 110;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + 45,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.2,
          color,
          r: 2.8 + Math.random() * 2.5,
        });
      }
    };

    const populateUpTo = (targetY: number) => {
      while (highestPlatY < targetY) {
        const step = generateClimbPlatformStep(nextPlatId++, highestPlatY, nextCheckpointM);
        platforms.push(step.platform);
        if (step.item) items.push(step.item);
        if (step.crossedCheckpoint !== null) {
          nextCheckpointM += CLIMB_CHECKPOINT_INTERVAL_M;
        }
        highestPlatY = step.platform.y;
      }
    };

    const seedWorld = () => {
      platforms = [
        {
          id: 0,
          kind: 'checkpoint',
          x: 24,
          y: 0,
          width: CLIMB_WORLD_WIDTH - 48,
          height: 18,
          vx: 0,
          broken: false,
          checkpointMeter: 0,
          reached: true,
        },
      ];
      items = [];
      particles = [];
      nextPlatId = 1;
      highestPlatY = 18;
      nextCheckpointM = CLIMB_CHECKPOINT_INTERVAL_M;
      populateUpTo(CLIMB_WORLD_HEIGHT + 420);
    };

    const syncHud = (force = false) => {
      const now = performance.now();
      if (!force && now - lastUiSync < 80) return;
      lastUiSync = now;
      setScore(Math.round(maxHeightM * 4 + itemScore));
      setHeightM(maxHeightM);
      setEnergy(Math.round(player.energy));
      setCheckpointM(lastCheckpointM);
      setCanRevive(reviveAvailable && lastCheckpointM > 0);
    };

    const finishRun = () => {
      const finalScore = Math.round(maxHeightM * 4 + itemScore);
      const nextBest: ClimbBest = {
        score: Math.max(bestRef.current.score, finalScore),
        height: Math.max(bestRef.current.height, maxHeightM),
      };
      if (nextBest.score > bestRef.current.score || nextBest.height > bestRef.current.height) {
        bestRef.current = nextBest;
        setBest(nextBest);
        saveLocal(STORAGE_KEYS.climbBest, nextBest);
      }
      const entry: ClimbRunRecord = {
        id: `climb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        score: finalScore,
        height: maxHeightM,
        checkpoint: lastCheckpointM,
        playedAt: new Date().toISOString(),
      };
      const nextHist = [entry, ...historyRef.current].slice(0, MAX_CLIMB_HISTORY);
      historyRef.current = nextHist;
      setRunHistory(nextHist);
      saveLocal(STORAGE_KEYS.climbHistory, nextHist);

      phaseRef.current = 'gameover';
      setPhase('gameover');
      soundSynth.gameOver();
      syncHud(true);
    };

    const resetAndStart = () => {
      seedWorld();
      const fresh = createInitialClimbPlayer();
      Object.assign(player, fresh);
      cameraY = 0;
      maxHeightM = 0;
      itemScore = 0;
      lastCheckpointM = 0;
      reviveAvailable = true;
      phaseRef.current = 'playing';
      setPhase('playing');
      syncHud(true);
    };

    const reviveAtCheckpoint = () => {
      if (!reviveAvailable || lastCheckpointM <= 0) {
        resetAndStart();
        return;
      }
      reviveAvailable = false;
      const cpY = lastCheckpointM * CLIMB_PIXELS_PER_METER;
      // Rebuild a safe solid deck right under the player at the checkpoint height
      const hasCp = platforms.some((p) => p.kind === 'checkpoint' && p.checkpointMeter === lastCheckpointM);
      if (!hasCp) {
        platforms.push({
          id: nextPlatId++,
          kind: 'checkpoint',
          x: 34,
          y: cpY,
          width: CLIMB_WORLD_WIDTH - 68,
          height: 18,
          vx: 0,
          broken: false,
          checkpointMeter: lastCheckpointM,
          reached: true,
        });
      }
      player.x = CLIMB_WORLD_WIDTH / 2;
      player.y = cpY + 26;
      player.vx = 0;
      player.vy = 660;
      player.energy = CLIMB_ENERGY_MAX;
      cameraY = Math.max(0, cpY - 180);
      populateUpTo(cameraY + CLIMB_WORLD_HEIGHT + 420);
      spawnBurst(player.x, player.y, '#7EE7B8', 14);
      soundSynth.powerup();
      flashToast(`Lanjut dari Checkpoint ${lastCheckpointM} m!`);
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

    controlsRef.current = {
      start: resetAndStart,
      pause: pauseGame,
      resume: resumeGame,
      reviveFromCheckpoint: reviveAtCheckpoint,
      setInputLeft: (d) => {
        btnLeft = d;
      },
      setInputRight: (d) => {
        btnRight = d;
      },
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        keyLeft = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        keyRight = true;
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
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keyLeft = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') keyRight = false;
    };

    // Smooth 1:1 relative horizontal drag steering (zero overshoot, zero edge-flip!)
    const onPointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (activeDragPointerId !== null) return;
      e.preventDefault();
      activeDragPointerId = e.pointerId;
      lastDragClientX = e.clientX;
      pendingDragDx = 0;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture isn't supported
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== activeDragPointerId || phaseRef.current !== 'playing') return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      const dxPx = e.clientX - lastDragClientX;
      lastDragClientX = e.clientX;
      // Convert screen drag pixels directly into logical world units with gentle 0.88 damping
      const dxWorld = (dxPx / rect.width) * CLIMB_WORLD_WIDTH * 0.88;
      pendingDragDx = Math.max(-90, Math.min(90, pendingDragDx + dxWorld));
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== activeDragPointerId) return;
      activeDragPointerId = null;
      pendingDragDx = 0;
      player.vx = 0;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    // Seed welcoming preview scene on title screen
    seedWorld();

    let rafId = 0;
    let lastTs = performance.now();
    let disposed = false;

    const toScreenY = (worldY: number) => CLIMB_WORLD_HEIGHT - (worldY - cameraY) - 42;

    const render = () => {
      const altProgress = Math.min(1, cameraY / (160 * CLIMB_PIXELS_PER_METER));
      let skyTop: string;
      let skyBot: string;
      if (altProgress < 0.5) {
        const t = altProgress / 0.5;
        skyTop = mixHex('#F6EFE1', '#F7D7B2', t);
        skyBot = mixHex('#FAF5EC', '#E7B98D', t);
      } else {
        const t = (altProgress - 0.5) / 0.5;
        skyTop = mixHex('#F7D7B2', '#2E1E14', t);
        skyBot = mixHex('#E7B98D', '#543827', t);
      }
      const isNight = altProgress > 0.72;

      const bgGrad = ctx.createLinearGradient(0, 0, 0, CLIMB_WORLD_HEIGHT);
      bgGrad.addColorStop(0, skyTop);
      bgGrad.addColorStop(1, skyBot);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CLIMB_WORLD_WIDTH, CLIMB_WORLD_HEIGHT);

      // Subtle twinkling stars at high altitude
      if (altProgress > 0.58) {
        const sa = Math.min(0.9, (altProgress - 0.58) * 2.2);
        ctx.fillStyle = `rgba(255, 248, 224, ${sa})`;
        for (let i = 0; i < 16; i++) {
          const sx = ((i * 97 + 23) % (CLIMB_WORLD_WIDTH - 20)) + 10;
          const sy = ((i * 61 + 19) % 260) + 18;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.2 + (i % 2) * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft vertical-parallax cream clouds
      clouds.forEach((cl) => {
        const cy = ((cl.yOffset - cameraY * 0.22) % (CLIMB_WORLD_HEIGHT + 120) + (CLIMB_WORLD_HEIGHT + 120)) % (CLIMB_WORLD_HEIGHT + 120) - 60;
        ctx.save();
        ctx.translate(cl.x, cy);
        ctx.scale(cl.scale, cl.scale);
        ctx.fillStyle = isNight ? 'rgba(95, 65, 48, 0.7)' : 'rgba(255, 253, 249, 0.88)';
        ctx.strokeStyle = isNight ? 'rgba(130, 92, 68, 0.6)' : '#DFCCB0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-30, -8, 60, 18, 9);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-8, -9, 12, Math.PI, 0);
        ctx.arc(9, -11, 14, Math.PI, 0);
        ctx.fill();
        ctx.restore();
      });

      // Floating platforms
      platforms.forEach((p) => {
        if (p.broken) return;
        const sy = toScreenY(p.y + p.height);
        if (sy > CLIMB_WORLD_HEIGHT + 30 || sy < -60) return;

        ctx.save();
        if (p.kind === 'checkpoint') {
          // Solid travertine checkpoint deck with checkered/sage ribbon & fluttering flag!
          ctx.fillStyle = '#FFFDF9';
          ctx.strokeStyle = '#694225';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(p.x, sy, p.width, p.height, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = p.reached ? '#5B845E' : '#C58F5B';
          ctx.fillRect(p.x + 8, sy + 5, p.width - 16, 4);

          if ((p.checkpointMeter || 0) > 0) {
            const fx = p.x + p.width - 28;
            const wave = Math.sin(time * 6) * 2.5;
            ctx.strokeStyle = '#694225';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(fx, sy);
            ctx.lineTo(fx, sy - 34);
            ctx.stroke();
            ctx.fillStyle = p.reached ? '#5B845E' : '#D98E4A';
            ctx.beginPath();
            ctx.moveTo(fx, sy - 34);
            ctx.lineTo(fx + 22, sy - 27 + wave);
            ctx.lineTo(fx, sy - 19);
            ctx.closePath();
            ctx.fill();
            ctx.font = '700 10px ui-monospace, monospace';
            ctx.fillStyle = '#4E2F19';
            ctx.textAlign = 'left';
            ctx.fillText(`CP ${p.checkpointMeter}m`, p.x + 12, sy - 6);
          }
        } else if (p.kind === 'spring') {
          ctx.fillStyle = '#E5B24E';
          ctx.strokeStyle = '#755215';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(p.x, sy, p.width, p.height, 7);
          ctx.fill();
          ctx.stroke();
          // Mini spring coils on top
          ctx.strokeStyle = '#FFFDF9';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(p.x + p.width * 0.35, sy);
          ctx.lineTo(p.x + p.width * 0.5, sy - 8);
          ctx.lineTo(p.x + p.width * 0.65, sy);
          ctx.stroke();
        } else if (p.kind === 'moving') {
          ctx.fillStyle = '#5B845E';
          ctx.strokeStyle = '#2F4D32';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(p.x, sy, p.width, p.height, 7);
          ctx.fill();
          ctx.stroke();
        } else if (p.kind === 'crumbly') {
          ctx.fillStyle = '#DFC4A3';
          ctx.strokeStyle = '#8B5E3C';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.roundRect(p.x, sy, p.width, p.height, 6);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = '#C59A70';
          ctx.strokeStyle = '#5E3B20';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(p.x, sy, p.width, p.height, 7);
          ctx.fill();
          ctx.stroke();
          // Warm cream cushion highlight
          ctx.fillStyle = 'rgba(255, 250, 240, 0.45)';
          ctx.beginPath();
          ctx.roundRect(p.x + 5, sy + 2.5, p.width - 10, 4, 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Collectible energy / point items
      items.forEach((it) => {
        if (it.collected) return;
        const bob = Math.sin(time * 4.5 + it.phase) * 4;
        const sy = toScreenY(it.y + bob);
        if (sy > CLIMB_WORLD_HEIGHT + 24 || sy < -24) return;
        ctx.save();
        ctx.translate(it.x, sy);
        if (it.kind === 'water') {
          // Crisp sky-blue hydration drop (+energy)
          ctx.fillStyle = '#4AAEE0';
          ctx.strokeStyle = '#1E5F82';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, -11);
          ctx.bezierCurveTo(9, 0, 10, 10, 0, 11);
          ctx.bezierCurveTo(-10, 10, -9, 0, 0, -11);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.arc(-3, 2, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (it.kind === 'fiber') {
          // Fresh sage leaf (+big energy & points)
          ctx.rotate(-0.35);
          ctx.fillStyle = '#5BB365';
          ctx.strokeStyle = '#2A6132';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#D9F5DC';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, 9);
          ctx.lineTo(0, -8);
          ctx.stroke();
        } else {
          // Warm golden coin (+points & small energy)
          ctx.fillStyle = '#F2C14E';
          ctx.strokeStyle = '#8F6314';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFF7DB';
          ctx.beginPath();
          ctx.arc(-2.5, -2.5, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Particles
      particles.forEach((pt) => {
        const sy = toScreenY(pt.y);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, sy, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Cute Cartoon Poop Climber!
      const palette = MASCOT_PALETTES[finishIdRef.current] || MASCOT_PALETTES.cocoa;
      drawClimberMascot(
        ctx,
        player.x,
        toScreenY(player.y),
        player.vy,
        player.facing,
        player.squash,
        player.energy,
        phaseRef.current === 'gameover',
        palette
      );
    };

    const tick = (ts: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      time += dt;

      if (phaseRef.current === 'title') {
        player.y = 22 + Math.abs(Math.sin(time * 4.5)) * 26;
        player.vy = Math.cos(time * 4.5) * 140;
      } else if (phaseRef.current === 'playing') {
        // Horizontal steering: smooth 1:1 drag (stops dead on hold/release) OR crisp analog keyboard/button input
        if (Math.abs(pendingDragDx) > 0.05) {
          const step = pendingDragDx * Math.min(1, dt * 26);
          pendingDragDx -= step;
          player.x = wrapClimbX(player.x + step);
          player.vx = 0;
          if (step < -0.4) player.facing = -1;
          else if (step > 0.4) player.facing = 1;
        } else if (activeDragPointerId !== null) {
          pendingDragDx = 0;
          player.vx = 0;
        } else {
          const dir = keyLeft || btnLeft ? -1 : keyRight || btnRight ? 1 : 0;
          stepClimbPlayerHorizontal(player, dir, dt);
        }

        // Moving platforms slide left/right
        platforms.forEach((p) => {
          if (p.kind !== 'moving' || p.broken) return;
          p.x += p.vx * dt;
          if (p.x < 12) {
            p.x = 12;
            p.vx = Math.abs(p.vx);
          } else if (p.x + p.width > CLIMB_WORLD_WIDTH - 12) {
            p.x = CLIMB_WORLD_WIDTH - 12 - p.width;
            p.vx = -Math.abs(p.vx);
          }
        });

        const { prevY } = stepClimbPlayerVertical(player, dt);

        // Slow natural energy drain while climbing
        player.energy = Math.max(0, player.energy - dt * 2.2);

        // Bounce detection against floating platforms
        for (const p of platforms) {
          if (!checkPlatformBounce(player, prevY, p)) continue;
          player.y = p.y + p.height;
          player.squash = 1;
          const isSpring = p.kind === 'spring';
          player.vy = computeClimbJumpVelocity(player.energy, isSpring);

          if (p.kind === 'crumbly') {
            p.broken = true;
            soundSynth.slide();
            spawnBurst(p.x + p.width / 2, p.y + 8, '#DFC4A3', 8);
          } else if (isSpring) {
            soundSynth.powerup();
            spawnBurst(player.x, p.y + 14, '#F2C14E', 12);
            player.energy = Math.min(CLIMB_ENERGY_MAX, player.energy + 8);
          } else if (p.kind === 'checkpoint') {
            soundSynth.jump();
            if (!p.reached && (p.checkpointMeter || 0) > lastCheckpointM) {
              p.reached = true;
              lastCheckpointM = p.checkpointMeter || 0;
              reviveAvailable = true;
              player.energy = CLIMB_ENERGY_MAX;
              spawnBurst(player.x, p.y + 20, '#7EE7B8', 18);
              soundSynth.coin();
              flashToast(`Checkpoint ${lastCheckpointM} m tercapai!`);
            }
          } else {
            soundSynth.jump();
            spawnBurst(player.x, p.y + 14, '#DEC0A3', 5);
          }
          break;
        }

        // Collectible energy / point items
        for (const it of items) {
          if (it.collected) continue;
          const dx = player.x - it.x;
          const dy = player.y + 24 - it.y;
          if (dx * dx + dy * dy <= 34 * 34) {
            it.collected = true;
            itemScore += itemScoreGain(it.kind);
            player.energy = Math.min(CLIMB_ENERGY_MAX, player.energy + itemEnergyGain(it.kind));
            if (it.kind === 'fiber') {
              soundSynth.catchFiber();
              spawnBurst(it.x, it.y, '#5BB365', 9);
            } else if (it.kind === 'water') {
              soundSynth.catchWater();
              spawnBurst(it.x, it.y, '#4AAEE0', 9);
            } else {
              soundSynth.coin();
              spawnBurst(it.x, it.y, '#F2C14E', 7);
            }
          }
        }

        // Track height & raise smooth upward camera
        const curM = Math.max(0, Math.floor(player.y / CLIMB_PIXELS_PER_METER));
        if (curM > maxHeightM) maxHeightM = curM;

        const targetCamY = player.y - CLIMB_WORLD_HEIGHT * 0.42;
        if (targetCamY > cameraY) {
          cameraY += (targetCamY - cameraY) * Math.min(1, dt * 10);
        }

        // Generate fresh platforms above & trim old ones far below
        populateUpTo(cameraY + CLIMB_WORLD_HEIGHT + 420);
        if (platforms.length > 60) {
          platforms = platforms.filter((p) => p.y > cameraY - 220 || (p.kind === 'checkpoint' && p.checkpointMeter === lastCheckpointM));
        }
        if (items.length > 60) {
          items = items.filter((it) => !it.collected && it.y > cameraY - 120);
        }

        // Fall below bottom edge -> Game Over (with optional checkpoint revive!)
        if (player.y < cameraY - 65) {
          finishRun();
        }

        syncHud(false);
      }

      // Update sparks
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy -= 260 * dt;
        if (pt.life >= pt.maxLife) particles.splice(i, 1);
      }

      render();
      rafId = requestAnimationFrame(tick);
    };

    render();
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const energyTone = energy < 25 ? 'bg-rose-500' : energy < 50 ? 'bg-amber-500' : 'bg-sage-600';

  return (
    <div className="flex flex-col items-center space-y-3 select-none">
      <div className="relative w-full max-w-[440px] rounded-3xl overflow-hidden border border-[#DEC7A3] bg-[#F6EFE1] shadow-sm">
        <canvas
          ref={canvasRef}
          data-testid="poop-climb-canvas"
          className="block w-full aspect-[420/600] max-h-[430px] sm:max-h-[560px] object-contain cursor-pointer touch-none"
        />

        {/* Top HUD inside climb viewport */}
        <div className="pointer-events-none absolute inset-x-0 top-0 p-3 z-10 flex items-start justify-between gap-2">
          <div className="bg-[#FFFDF9]/94 border border-[#DEC7A3] rounded-2xl px-3 py-1.5 shadow-sm space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className="font-extrabold text-cocoa-900">{heightM} m</span>
              <span className="text-cocoa-300">·</span>
              <span className="font-bold text-amber-700">{score}</span>
              {checkpointM > 0 && (
                <>
                  <span className="text-cocoa-300">·</span>
                  <span className="inline-flex items-center gap-0.5 text-sage-700 font-bold">
                    <Flag className="w-3 h-3" />
                    {checkpointM}m
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <Zap className="w-3 h-3 text-sage-700 shrink-0" />
              <div className="w-28 h-2 rounded-full bg-cream-200 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${energyTone}`}
                  style={{ width: `${Math.max(0, Math.min(100, energy))}%` }}
                />
              </div>
            </div>
          </div>

          {(phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={() => (phase === 'playing' ? controlsRef.current?.pause() : controlsRef.current?.resume())}
              aria-label={phase === 'playing' ? 'Jeda Panjat Puncak' : 'Lanjutkan Panjat Puncak'}
              className="pointer-events-auto w-9 h-9 rounded-xl bg-[#FFFDF9]/94 hover:bg-cream-100 border border-[#DEC7A3] text-cocoa-800 flex items-center justify-center shadow-sm cursor-pointer"
            >
              {phase === 'playing' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Checkpoint Toast */}
        {phase === 'playing' && toastMsg && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-sage-700 text-white text-xs font-extrabold shadow-md whitespace-nowrap">
            {toastMsg}
          </div>
        )}

        {/* Title Overlay */}
        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-5">
            <div className="w-full max-w-[290px] rounded-3xl bg-[#FFFDF9]/95 border border-[#DEC7A3] shadow-xl p-5 text-center space-y-3">
              <div>
                <h3 className="text-xl font-extrabold text-cocoa-900">Panjat Puncak</h3>
                <p className="text-xs text-cocoa-600 mt-1 leading-relaxed">
                  Lompat naik melewati pijakan, ambil air & serat untuk energi, dan raih checkpoint tiap 50 m.
                </p>
              </div>
              {best.height > 0 && (
                <p className="text-xs font-mono tabular-nums font-bold text-sage-700">
                  Rekor: {best.height} m · {best.score} poin
                </p>
              )}
              <button
                type="button"
                data-climb-start="true"
                onClick={() => controlsRef.current?.start()}
                className="w-full py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Mulai Panjat
              </button>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {phase === 'paused' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2E1E14]/38 p-4">
            <div className="w-full max-w-xs rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] shadow-xl p-5 text-center space-y-3">
              <h3 className="text-lg font-extrabold text-cocoa-900">Pendakian Dijeda</h3>
              <p className="text-xs text-cocoa-600 font-mono tabular-nums">
                {heightM} m · {score} poin · CP {checkpointM} m
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => controlsRef.current?.resume()}
                  className="w-full py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-sm font-bold cursor-pointer"
                >
                  Lanjutkan
                </button>
                <button
                  type="button"
                  onClick={() => controlsRef.current?.start()}
                  className="w-full py-2 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-800 text-sm font-semibold cursor-pointer"
                >
                  Ulang dari Dasar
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

        {/* Game Over Overlay with Checkpoint Revive & localStorage History */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2E1E14]/42 p-4">
            <div className="w-full max-w-xs rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] shadow-xl p-5 text-center space-y-3">
              <h3 className="text-lg font-extrabold text-cocoa-900">Aduh, Jatuh!</h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-cream-100 p-2.5">
                  <p className="text-[11px] font-semibold text-cocoa-500">Tinggi</p>
                  <p className="text-xl font-extrabold font-mono tabular-nums text-cocoa-900">{heightM} m</p>
                </div>
                <div className="rounded-2xl bg-sage-100 p-2.5">
                  <p className="text-[11px] font-semibold text-sage-700">Skor</p>
                  <p className="text-xl font-extrabold font-mono tabular-nums text-sage-700">{score}</p>
                </div>
              </div>
              {runHistory.length > 0 && (
                <div className="rounded-2xl bg-cream-50 border border-cream-200 px-3 py-2 text-left space-y-1">
                  <p className="text-[10px] font-bold text-cocoa-600">Riwayat Terakhir</p>
                  {runHistory.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-[11px] font-mono tabular-nums text-cocoa-800"
                    >
                      <span className="font-bold">{item.height} m</span>
                      <span>
                        {item.score} poin · CP {item.checkpoint}m
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-2">
                {canRevive && (
                  <button
                    type="button"
                    onClick={() => controlsRef.current?.reviveFromCheckpoint()}
                    className="w-full py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
                    Lanjut CP {checkpointM} m
                  </button>
                )}
                <button
                  type="button"
                  data-climb-start="true"
                  onClick={() => controlsRef.current?.start()}
                  className="w-full py-2.5 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Ulang dari Dasar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Compact controls bar */}
      <div className="w-full max-w-[440px] flex items-center justify-between gap-2 rounded-2xl bg-[#FFFDF9] border border-[#DEC7A3] px-3.5 py-2.5">
        <p className="text-xs text-cocoa-600 font-mono tabular-nums truncate">
          Rekor <span className="font-bold text-cocoa-900">{best.height}m</span>
          {runHistory.length > 0 && ` · ${runHistory.length}x`}
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              controlsRef.current?.setInputLeft(true);
            }}
            onPointerUp={() => controlsRef.current?.setInputLeft(false)}
            onPointerCancel={() => controlsRef.current?.setInputLeft(false)}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Geser kiri"
            className="w-12 h-11 rounded-xl bg-cream-100 hover:bg-cream-200 border border-cream-300 text-cocoa-900 flex items-center justify-center active:scale-95 active:bg-cream-200 cursor-pointer touch-none select-none"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              controlsRef.current?.setInputRight(true);
            }}
            onPointerUp={() => controlsRef.current?.setInputRight(false)}
            onPointerCancel={() => controlsRef.current?.setInputRight(false)}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Geser kanan"
            className="w-12 h-11 rounded-xl bg-sage-600 hover:bg-sage-700 text-white flex items-center justify-center active:scale-95 active:bg-sage-700 cursor-pointer touch-none select-none"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
