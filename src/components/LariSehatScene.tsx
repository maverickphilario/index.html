import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Heart,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Shield,
} from 'lucide-react';
import { POOP_FINISHES, STORAGE_KEYS } from '../data/constants';
import {
  CHUNK_COUNT,
  CHUNK_LENGTH,
  DESPAWN_Z,
  INVULN_DURATION,
  MAGNET_DURATION,
  RUNNER_MAX_LIVES,
  SPAWN_Z,
  checkCollectiblePickup,
  checkObstacleCollision,
  clampLane,
  collectiblePoints,
  computeRunnerSpeed,
  generateWave,
  laneToX,
  stepPlayerRunner,
  triggerJump,
  triggerSlide,
  type CollectibleKind,
  type LaneIndex,
  type ObstacleKind,
  type PlayerRunnerState,
} from '../game/runnerLogic';
import {
  createCloudGroup,
  createRunnerCollectibleMesh,
  createRunnerEnvironment,
  createRunnerObstacleMesh,
  createRunnerTextures,
  createSunnySkyDome,
} from '../game/runnerAssets';
import { createHeroMascot, createProceduralTextures } from '../game/proceduralAssets';
import { soundSynth } from '../game/soundSynth';
import { loadLocal, saveLocal } from '../utils/storage';
import type { GamePhase, PoopFinishId } from '../types/tracker';

interface LariSehatSceneProps {
  finishId: PoopFinishId;
  onExitToInteract: () => void;
}

interface RunnerRunRecord {
  id: string;
  score: number;
  coins: number;
  distance: number;
  playedAt: string;
}

const MAX_RUNNER_HISTORY = 20;

interface ActiveObstacle {
  kind: ObstacleKind;
  lane: LaneIndex;
  x: number;
  z: number;
  hit: boolean;
  mesh: THREE.Group;
}

interface ActiveCollectible {
  kind: CollectibleKind;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  baseY: number;
  phase: number;
  collected: boolean;
  mesh: THREE.Group;
}

interface BurstParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  colorHex: number;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _col = new THREE.Color();

export const LariSehatScene: React.FC<LariSehatSceneProps> = ({ finishId, onExitToInteract }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [score, setScore] = useState<number>(0);
  const [coins, setCoins] = useState<number>(0);
  const [distance, setDistance] = useState<number>(0);
  const [lives, setLives] = useState<number>(RUNNER_MAX_LIVES);
  const [bestScore, setBestScore] = useState<number>(() => loadLocal<number>(STORAGE_KEYS.runnerBest, 0));
  const [runHistory, setRunHistory] = useState<RunnerRunRecord[]>(() => {
    const saved = loadLocal<RunnerRunRecord[]>(STORAGE_KEYS.runnerHistory, []);
    return Array.isArray(saved)
      ? saved.filter(
          (r) =>
            r &&
            typeof r.id === 'string' &&
            typeof r.score === 'number' &&
            typeof r.coins === 'number' &&
            typeof r.distance === 'number'
        )
      : [];
  });
  const [magnetLeft, setMagnetLeft] = useState<number>(0);
  const [hasShield, setHasShield] = useState<boolean>(false);
  const [bannerMsg, setBannerMsg] = useState<string>('');

  const phaseRef = useRef<GamePhase>(phase);
  const bestScoreRef = useRef<number>(bestScore);
  const runHistoryRef = useRef<RunnerRunRecord[]>(runHistory);
  const bannerTimerRef = useRef<number>(0);

  phaseRef.current = phase;
  bestScoreRef.current = bestScore;
  runHistoryRef.current = runHistory;

  const controlsRef = useRef<{
    start: () => void;
    pause: () => void;
    resume: () => void;
    moveLane: (delta: -1 | 1) => void;
    jump: () => void;
    slide: () => void;
    applyFinish: (id: PoopFinishId) => void;
  } | null>(null);

  useEffect(() => {
    controlsRef.current?.applyFinish(finishId);
  }, [finishId]);

  useEffect(() => {
    return () => window.clearTimeout(bannerTimerRef.current);
  }, []);

  const flashBanner = (msg: string) => {
    setBannerMsg(msg);
    window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBannerMsg(''), 1200);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 360);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const fogColor = 0xc8ebff;
    scene.background = new THREE.Color(fogColor);
    scene.fog = new THREE.Fog(fogColor, 34, 118);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const initAspect = width / height;
    const initFov = initAspect < 1 ? Math.min(72, 56 + (1 - initAspect) * 28) : 56;
    const camera = new THREE.PerspectiveCamera(initFov, initAspect, 0.2, 200);
    camera.position.set(0, 2.25, 5.6);
    camera.lookAt(0, -2.0, -16);

    // Bright daylight sun + cool sky hemisphere bounce
    const hemiLight = new THREE.HemisphereLight(0xd9f2ff, 0x6ea35d, 0.92);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.3);
    sunLight.position.set(16, 26, 12);
    sunLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 75;
      sunLight.shadow.camera.left = -14;
      sunLight.shadow.camera.right = 14;
      sunLight.shadow.camera.top = 18;
      sunLight.shadow.camera.bottom = -22;
      sunLight.shadow.bias = -0.0006;
    }
    scene.add(sunLight);

    // Sky dome, drifting clouds, sunny neighborhood boulevard chunks, distant hills
    const skyDome = createSunnySkyDome();
    scene.add(skyDome);

    const clouds = createCloudGroup(7711);
    scene.add(clouds);

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    const heroTextures = createProceduralTextures(maxAniso);
    const runnerTextures = createRunnerTextures(maxAniso);
    const { chunks, hills } = createRunnerEnvironment(runnerTextures, !isSoftwareGl);
    chunks.forEach((c) => scene.add(c));
    scene.add(hills);

    // Hero mascot (reuses user's porcelain finish!)
    const initFinish = POOP_FINISHES.find((f) => f.id === finishId) || POOP_FINISHES[0];
    const hero = createHeroMascot(heroTextures, initFinish, !isSoftwareGl);
    hero.root.scale.setScalar(0.86);
    scene.add(hero.root);

    // Active shield bubble around hero
    const shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 20, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x7ef2d4,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.34,
        emissive: 0x1ca382,
        emissiveIntensity: 0.25,
        depthWrite: false,
      })
    );
    shieldBubble.position.set(0, 0.85, 0);
    shieldBubble.visible = false;
    hero.root.add(shieldBubble);

    // Magnet aura ring around hero
    const magnetRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x52e0f5, transparent: true, opacity: 0.85 })
    );
    magnetRing.rotation.x = Math.PI / 2;
    magnetRing.position.set(0, 0.65, 0);
    magnetRing.visible = false;
    hero.root.add(magnetRing);

    // Instanced burst particles (zero GC allocations during runs)
    const PARTICLE_COUNT = 56;
    const particles: BurstParticle[] = Array.from({ length: PARTICLE_COUNT }, () => ({
      active: false,
      life: 0,
      maxLife: 0.5,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      scale: 0.14,
      colorHex: 0xffd045,
    }));
    const particleMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      PARTICLE_COUNT
    );
    particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      _mat4.makeScale(0, 0, 0);
      particleMesh.setMatrixAt(i, _mat4);
      particleMesh.setColorAt(i, _col.setHex(0xffffff));
    }
    scene.add(particleMesh);

    const spawnBurst = (x: number, y: number, z: number, colorHex: number, count = 10) => {
      let spawned = 0;
      for (let i = 0; i < PARTICLE_COUNT && spawned < count; i++) {
        const p = particles[i];
        if (!p.active) {
          p.active = true;
          p.life = 0;
          p.maxLife = 0.36 + Math.random() * 0.24;
          p.x = x;
          p.y = y;
          p.z = z;
          const ang = Math.random() * Math.PI * 2;
          const spd = 2.0 + Math.random() * 4.2;
          p.vx = Math.cos(ang) * spd;
          p.vy = 2.6 + Math.random() * 3.8;
          p.vz = Math.sin(ang) * spd - 2.0;
          p.scale = 0.75 + Math.random() * 0.65;
          p.colorHex = colorHex;
          spawned++;
        }
      }
    };

    // Active runtime state
    const player: PlayerRunnerState = {
      lane: 1,
      x: 0,
      y: 0,
      vy: 0,
      isJumping: false,
      slideTimer: 0,
      fastFall: false,
    };

    let runTime = 0;
    let distMeters = 0;
    let scoreVal = 0;
    let coinVal = 0;
    let livesVal = RUNNER_MAX_LIVES;
    let magnetTimer = 0;
    let shieldActive = false;
    let invulnTimer = 0;
    let shakeTimer = 0;
    let nextWaveDist = 18;
    let lastHudSync = 0;
    let titleYaw = 0;

    const obstacles: ActiveObstacle[] = [];
    const collectibles: ActiveCollectible[] = [];

    const clearEntities = () => {
      while (obstacles.length > 0) {
        const o = obstacles.pop()!;
        scene.remove(o.mesh);
      }
      while (collectibles.length > 0) {
        const c = collectibles.pop()!;
        scene.remove(c.mesh);
      }
    };

    const spawnWaveAt = (zBase: number) => {
      const wave = generateWave(distMeters);
      for (const ob of wave.obstacles) {
        const mesh = createRunnerObstacleMesh(ob.kind, runnerTextures, !isSoftwareGl);
        const ox = laneToX(ob.lane);
        const oz = zBase + ob.zOffset;
        mesh.position.set(ox, 0, oz);
        scene.add(mesh);
        obstacles.push({ kind: ob.kind, lane: ob.lane, x: ox, z: oz, hit: false, mesh });
      }
      for (const cb of wave.collectibles) {
        const mesh = createRunnerCollectibleMesh(cb.kind);
        const cx = laneToX(cb.lane);
        const cz = zBase + cb.zOffset;
        mesh.position.set(cx, cb.y, cz);
        scene.add(mesh);
        collectibles.push({
          kind: cb.kind,
          lane: cb.lane,
          x: cx,
          y: cb.y,
          z: cz,
          baseY: cb.y,
          phase: Math.random() * Math.PI * 2,
          collected: false,
          mesh,
        });
      }
      return wave.nextDistance;
    };

    const syncHud = (force = false) => {
      const now = performance.now();
      if (!force && now - lastHudSync < 80) return;
      lastHudSync = now;
      setScore(Math.round(scoreVal));
      setCoins(coinVal);
      setDistance(Math.floor(distMeters));
      setLives(livesVal);
      setMagnetLeft(Math.max(0, Number(magnetTimer.toFixed(1))));
      setHasShield(shieldActive);
    };

    const resetRun = () => {
      clearEntities();
      player.lane = 1;
      player.x = 0;
      player.y = 0;
      player.vy = 0;
      player.isJumping = false;
      player.slideTimer = 0;
      player.fastFall = false;

      distMeters = 0;
      scoreVal = 0;
      coinVal = 0;
      livesVal = RUNNER_MAX_LIVES;
      magnetTimer = 0;
      shieldActive = false;
      invulnTimer = 0;
      shakeTimer = 0;
      nextWaveDist = 18;
      shieldBubble.visible = false;
      magnetRing.visible = false;

      // Seed a welcoming first vista wave downrange
      spawnWaveAt(-44);
      spawnWaveAt(-72);

      chunks.forEach((c, idx) => {
        c.position.z = -idx * CHUNK_LENGTH;
      });

      phaseRef.current = 'playing';
      setPhase('playing');
      setBannerMsg('');
      syncHud(true);
    };

    const pauseRun = () => {
      if (phaseRef.current !== 'playing') return;
      phaseRef.current = 'paused';
      setPhase('paused');
    };

    const resumeRun = () => {
      if (phaseRef.current !== 'paused') return;
      phaseRef.current = 'playing';
      setPhase('playing');
    };

    const moveLane = (delta: -1 | 1) => {
      if (phaseRef.current !== 'playing') return;
      const next = clampLane(player.lane + delta);
      if (next !== player.lane) {
        player.lane = next;
        soundSynth.laneSwitch();
      }
    };

    const doJump = () => {
      if (phaseRef.current !== 'playing') return;
      if (triggerJump(player)) {
        soundSynth.jump();
      }
    };

    const doSlide = () => {
      if (phaseRef.current !== 'playing') return;
      if (triggerSlide(player)) {
        soundSynth.slide();
      }
    };

    controlsRef.current = {
      start: resetRun,
      pause: pauseRun,
      resume: resumeRun,
      moveLane,
      jump: doJump,
      slide: doSlide,
      applyFinish: (id) => {
        const f = POOP_FINISHES.find((p) => p.id === id) || POOP_FINISHES[0];
        hero.applyFinish(f);
      },
    };

    // Keyboard controls
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
          pauseRun();
        } else if (phaseRef.current === 'paused') {
          e.preventDefault();
          resumeRun();
        }
        return;
      }
      if (phaseRef.current !== 'playing') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        moveLane(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        moveLane(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        doJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        doSlide();
      }
    };

    // Touch / pointer swipe controls anywhere on canvas (supports chained swipes with zero delay)
    let activeSwipePointerId: number | null = null;
    let swipeStartX = 0;
    let swipeStartY = 0;
    let lastSwipeTime = 0;
    let swipeArmed = false;

    const onPointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return;
      e.preventDefault();
      activeSwipePointerId = e.pointerId;
      swipeArmed = true;
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
      try {
        domCanvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic pointers without capture support
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activeSwipePointerId === null || e.pointerId !== activeSwipePointerId || phaseRef.current !== 'playing') {
        return;
      }
      e.preventDefault();
      const dx = e.clientX - swipeStartX;
      const dy = e.clientY - swipeStartY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const now = performance.now();
      const threshold = swipeArmed ? 16 : 38;
      if (!swipeArmed && now - lastSwipeTime < 140) return;
      if (absX < threshold && absY < threshold) return;

      if (absX > absY) {
        moveLane(dx > 0 ? 1 : -1);
      } else {
        if (dy < 0) doJump();
        else doSlide();
      }
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
      swipeArmed = false;
      lastSwipeTime = now;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeSwipePointerId !== null && e.pointerId !== activeSwipePointerId) return;
      activeSwipePointerId = null;
      swipeArmed = false;
    };

    window.addEventListener('keydown', onKeyDown);
    const domCanvas = renderer.domElement;
    domCanvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 360);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    // Seed an inviting backdrop wave for the title screen preview
    spawnWaveAt(-42);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      runTime += dt;

      const curPhase = phaseRef.current;
      const speed = curPhase === 'playing' ? computeRunnerSpeed(distMeters) : curPhase === 'title' ? 5.5 : 0;

      // Scroll sunny neighborhood chunks seamlessly
      if (speed > 0) {
        const dz = speed * dt;
        const maxBackZ = -(CHUNK_COUNT - 1) * CHUNK_LENGTH;
        for (const chunk of chunks) {
          chunk.position.z += dz;
          if (chunk.position.z > CHUNK_LENGTH) {
            chunk.position.z += maxBackZ - CHUNK_LENGTH;
          }
        }
        // Subtle cloud drift
        clouds.children.forEach((cl, idx) => {
          cl.position.z += dt * (0.45 + (idx % 3) * 0.18);
          if (cl.position.z > 20) cl.position.z = -112;
        });
      }

      if (curPhase === 'playing') {
        const dz = speed * dt;
        distMeters += dz;
        scoreVal += dz * 0.45;
        nextWaveDist -= dz;

        if (nextWaveDist <= 0) {
          nextWaveDist = spawnWaveAt(SPAWN_Z);
        }

        if (magnetTimer > 0) {
          magnetTimer = Math.max(0, magnetTimer - dt);
        }
        if (invulnTimer > 0) {
          invulnTimer = Math.max(0, invulnTimer - dt);
        }
        if (shakeTimer > 0) {
          shakeTimer = Math.max(0, shakeTimer - dt);
        }

        stepPlayerRunner(player, dt);

        // Move & check obstacles
        for (let i = obstacles.length - 1; i >= 0; i--) {
          const ob = obstacles[i];
          ob.z += dz;
          ob.mesh.position.z = ob.z;

          if (!ob.hit && invulnTimer <= 0 && checkObstacleCollision(player, ob.kind, ob.x, ob.z)) {
            ob.hit = true;
            if (shieldActive) {
              shieldActive = false;
              invulnTimer = 0.85;
              shakeTimer = 0.18;
              soundSynth.shieldBreak();
              spawnBurst(player.x, player.y + 0.9, 0, 0x7ef2d4, 16);
              flashBanner('Perisai Melindungi!');
              scene.remove(ob.mesh);
              obstacles.splice(i, 1);
              continue;
            }
            livesVal = Math.max(0, livesVal - 1);
            invulnTimer = INVULN_DURATION;
            shakeTimer = 0.28;
            soundSynth.hazardHit();
            spawnBurst(player.x, player.y + 0.9, 0, 0xff5a3c, 16);
            if (livesVal <= 0) {
              const finalScore = Math.round(scoreVal);
              const finalDist = Math.floor(distMeters);
              if (finalScore > bestScoreRef.current) {
                bestScoreRef.current = finalScore;
                setBestScore(finalScore);
                saveLocal(STORAGE_KEYS.runnerBest, finalScore);
              }
              const entry: RunnerRunRecord = {
                id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                score: finalScore,
                coins: coinVal,
                distance: finalDist,
                playedAt: new Date().toISOString(),
              };
              const nextHistory = [entry, ...runHistoryRef.current].slice(0, MAX_RUNNER_HISTORY);
              runHistoryRef.current = nextHistory;
              setRunHistory(nextHistory);
              saveLocal(STORAGE_KEYS.runnerHistory, nextHistory);
              phaseRef.current = 'gameover';
              setPhase('gameover');
              soundSynth.gameOver();
              syncHud(true);
            } else {
              flashBanner('Awas Rintangan!');
              syncHud(true);
            }
          }

          if (ob.z > DESPAWN_Z) {
            scene.remove(ob.mesh);
            obstacles.splice(i, 1);
          }
        }

        // Move, magnetize & check collectibles
        for (let i = collectibles.length - 1; i >= 0; i--) {
          const cb = collectibles[i];
          cb.z += dz;
          cb.phase += dt * 3.8;

          if (
            magnetTimer > 0 &&
            (cb.kind === 'coin' || cb.kind === 'water' || cb.kind === 'fiber') &&
            cb.z > -19 &&
            cb.z < 2.2
          ) {
            const pull = 1 - Math.exp(-12 * dt);
            cb.x += (player.x - cb.x) * pull;
            cb.y += (player.y + 0.85 - cb.y) * pull;
            cb.z += (0 - cb.z) * pull * 0.35;
          } else {
            cb.y = cb.baseY + Math.sin(cb.phase) * 0.14;
          }

          cb.mesh.position.set(cb.x, cb.y, cb.z);
          cb.mesh.rotation.y += dt * 2.8;

          if (!cb.collected && checkCollectiblePickup(player, cb.x, cb.y, cb.z)) {
            cb.collected = true;
            scoreVal += collectiblePoints(cb.kind);
            if (cb.kind === 'coin') {
              coinVal += 1;
              soundSynth.coin();
              spawnBurst(cb.x, cb.y, cb.z, 0xffd045, 7);
            } else if (cb.kind === 'water') {
              soundSynth.catchWater();
              spawnBurst(cb.x, cb.y, cb.z, 0x38bdf8, 8);
              flashBanner('Air +10');
            } else if (cb.kind === 'fiber') {
              soundSynth.catchFiber();
              spawnBurst(cb.x, cb.y, cb.z, 0x4ade80, 10);
              flashBanner('Serat +20');
            } else if (cb.kind === 'magnet') {
              magnetTimer = MAGNET_DURATION;
              soundSynth.powerup();
              spawnBurst(cb.x, cb.y, cb.z, 0x22d3ee, 14);
              flashBanner('Magnet Aktif!');
            } else if (cb.kind === 'shield') {
              shieldActive = true;
              soundSynth.powerup();
              spawnBurst(cb.x, cb.y, cb.z, 0x7ef2d4, 14);
              flashBanner('Perisai Yogurt!');
            }
            scene.remove(cb.mesh);
            collectibles.splice(i, 1);
            continue;
          }

          if (cb.z > DESPAWN_Z) {
            scene.remove(cb.mesh);
            collectibles.splice(i, 1);
          }
        }

        // Hero running pose & animations
        const isSliding = player.slideTimer > 0 && !player.isJumping;
        hero.root.position.set(player.x, player.y, 0);
        // Face forward down the sunny boulevard during active play
        hero.root.rotation.y += (Math.PI - hero.root.rotation.y) * Math.min(1, dt * 12);
        const leanZ = -(laneToX(player.lane) - player.x) * 0.14;
        hero.bodyGroup.rotation.z = leanZ;
        hero.bodyGroup.rotation.x = isSliding ? 0.35 : player.isJumping ? -0.14 : 0.12;

        const targetScaleY = isSliding ? 0.48 : player.isJumping ? 1.08 : 1 + Math.sin(runTime * 16) * 0.045;
        const targetScaleXZ = isSliding ? 1.24 : player.isJumping ? 0.94 : 1 - Math.sin(runTime * 16) * 0.025;
        hero.bodyGroup.scale.set(
          hero.bodyGroup.scale.x + (targetScaleXZ - hero.bodyGroup.scale.x) * 0.25,
          hero.bodyGroup.scale.y + (targetScaleY - hero.bodyGroup.scale.y) * 0.25,
          hero.bodyGroup.scale.z + (targetScaleXZ - hero.bodyGroup.scale.z) * 0.25
        );

        // Pumping arms & feet stride
        const stride = Math.sin(runTime * 18);
        hero.leftFoot.position.z = stride * 0.28;
        hero.rightFoot.position.z = -stride * 0.28;
        hero.leftFoot.position.y = Math.max(0.08, stride * 0.12 + 0.08);
        hero.rightFoot.position.y = Math.max(0.08, -stride * 0.12 + 0.08);
        hero.leftArm.rotation.x = -stride * 0.65;
        hero.rightArm.rotation.x = stride * 0.65;

        // Blink transparency flash when invulnerable
        hero.root.visible = invulnTimer <= 0 || Math.floor(invulnTimer * 14) % 2 === 0;
        shieldBubble.visible = shieldActive;
        shieldBubble.rotation.y += dt * 1.4;
        magnetRing.visible = magnetTimer > 0;
        if (magnetTimer > 0) {
          magnetRing.scale.setScalar(0.95 + Math.sin(runTime * 10) * 0.08);
        }

        // Dynamic camera chase responsive to portrait aspect ratio + speed FOV boost & hit shake
        const isPortrait = camera.aspect < 1;
        const speedNorm = Math.min(1, (speed - 14.5) / 16.5);
        const baseFov = isPortrait ? Math.min(78, 55 + (1 - camera.aspect) * 38) : 55;
        const targetFov = baseFov + speedNorm * 8.5;
        if (Math.abs(camera.fov - targetFov) > 0.08) {
          camera.fov += (targetFov - camera.fov) * 0.1;
          camera.updateProjectionMatrix();
        }
        const targetCamY = isPortrait ? 4.65 : 4.05;
        const targetCamZ = isPortrait ? 9.4 : 7.6;
        const lookYBase = isPortrait ? 1.15 : 1.45;
        const shakeX = shakeTimer > 0 ? (Math.random() - 0.5) * 0.36 : 0;
        const shakeY = shakeTimer > 0 ? (Math.random() - 0.5) * 0.28 : 0;
        camera.position.x += (player.x * (isPortrait ? 0.42 : 0.52) - camera.position.x) * Math.min(1, dt * 8) + shakeX;
        camera.position.y += (targetCamY + player.y * 0.42 - (isSliding ? 0.55 : 0) - camera.position.y) * Math.min(1, dt * 8) + shakeY;
        camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 8);
        camera.lookAt(player.x * 0.28, lookYBase + player.y * 0.22, -18);

        syncHud(false);
      } else if (curPhase === 'title') {
        // Cheerful hero clearly framed in the open center above the compact start card
        titleYaw += dt * 0.8;
        hero.root.position.set(0, Math.abs(Math.sin(runTime * 3.4)) * 0.14, -0.4);
        hero.root.rotation.y = Math.sin(titleYaw) * 0.28;
        hero.bodyGroup.rotation.set(0, 0, 0);
        hero.bodyGroup.scale.set(1, 1 + Math.sin(runTime * 4) * 0.03, 1);
        hero.rightArm.rotation.z = -0.35 + Math.sin(runTime * 7) * 0.3;
        hero.leftArm.rotation.x = 0.2;
        hero.root.visible = true;
        const titleTargetFov = camera.aspect < 1 ? Math.min(72, 56 + (1 - camera.aspect) * 28) : 56;
        if (Math.abs(camera.fov - titleTargetFov) > 0.1) {
          camera.fov += (titleTargetFov - camera.fov) * 0.15;
          camera.updateProjectionMatrix();
        }
        camera.position.set(0, 2.25, 5.6);
        camera.lookAt(0, -2.0, -16);
      }

      // Update burst particles
      let dirty = false;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i];
        if (!p.active) continue;
        dirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _mat4.makeScale(0, 0, 0);
          particleMesh.setMatrixAt(i, _mat4);
          continue;
        }
        p.vy -= 12 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const s = p.scale * (1 - p.life / p.maxLife);
        _pos.set(p.x, p.y, p.z);
        _scl.setScalar(Math.max(0.001, s));
        _mat4.compose(_pos, _quat, _scl);
        particleMesh.setMatrixAt(i, _mat4);
        particleMesh.setColorAt(i, _col.setHex(p.colorHex));
      }
      if (dirty) {
        particleMesh.instanceMatrix.needsUpdate = true;
        if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    // Synchronous opening frame positioned cleanly for title view
    hero.root.position.set(0, 0, -0.4);
    hero.root.rotation.y = 0;
    renderer.render(scene, camera);
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      domCanvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      clearEntities();
      heroTextures.dispose();
      runnerTextures.dispose();
      envTarget.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
          else mat?.dispose();
        }
      });
      renderer.dispose();
      if (domCanvas.parentElement === container) {
        container.removeChild(domCanvas);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-[540px] sm:h-[600px] lg:h-[640px] rounded-3xl overflow-hidden border border-sky-200 bg-[#BFE6FF] shadow-sm select-none">
      <div
        ref={mountRef}
        data-testid="lari-sehat-viewport"
        className="absolute inset-0 cursor-pointer touch-none"
      />

      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 p-4 flex items-start justify-between gap-2 z-10">
        <div className="flex flex-wrap items-center gap-2 bg-[#FFFDF9]/95 border border-[#DEC7A3] rounded-2xl px-3.5 py-2 shadow-sm">
          <div className="flex items-center gap-1" aria-label={`Nyawa ${lives} dari ${RUNNER_MAX_LIVES}`}>
            {Array.from({ length: RUNNER_MAX_LIVES }).map((_, i) => (
              <Heart
                key={i}
                className={`w-4 h-4 ${i < lives ? 'fill-rose-500 text-rose-600' : 'fill-cream-200 text-cream-300'}`}
              />
            ))}
          </div>
          <span aria-hidden="true" className="text-cocoa-300">|</span>
          <span className="text-xs font-mono tabular-nums font-extrabold text-cocoa-900" data-testid="runner-score">
            {score}
          </span>
          <span aria-hidden="true" className="text-cocoa-300">·</span>
          <span className="text-xs font-mono tabular-nums font-bold text-amber-700 inline-flex items-center gap-1">
            <Coins className="w-3.5 h-3.5" />
            {coins}
          </span>
          <span aria-hidden="true" className="text-cocoa-300 hidden sm:inline">·</span>
          <span className="text-xs font-mono tabular-nums text-cocoa-600 hidden sm:inline">
            {distance} m
          </span>
          <span aria-hidden="true" className="text-cocoa-300 hidden md:inline">·</span>
          <span className="text-xs font-mono tabular-nums text-sage-700 font-semibold hidden md:inline">
            Rekor {bestScore}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {magnetLeft > 0 && (
            <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-600 text-white text-xs font-bold font-mono tabular-nums shadow-sm">
              <Magnet className="w-3.5 h-3.5" />
              {magnetLeft}s
            </div>
          )}
          {hasShield && (
            <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-sm">
              <Shield className="w-3.5 h-3.5" />
              Aktif
            </div>
          )}
          {(phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={() => (phase === 'playing' ? controlsRef.current?.pause() : controlsRef.current?.resume())}
              aria-label={phase === 'playing' ? 'Jeda Lari Sehat' : 'Lanjutkan Lari Sehat'}
              className="pointer-events-auto w-10 h-10 rounded-xl bg-[#FFFDF9]/95 hover:bg-cream-100 border border-[#DEC7A3] text-cocoa-800 flex items-center justify-center shadow-sm cursor-pointer"
            >
              {phase === 'playing' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Transient pickup / shield banner */}
      {phase === 'playing' && bannerMsg && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-full bg-cocoa-900/90 text-[#FFFDF9] text-xs font-extrabold tracking-wide shadow-md whitespace-nowrap">
          {bannerMsg}
        </div>
      )}

      {/* Title Overlay — compact bottom card so the waving mascot & sunny boulevard stay fully visible */}
      {phase === 'title' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3.5 px-4 z-20 flex flex-col items-center">
          <div className="pointer-events-auto w-full max-w-sm rounded-3xl bg-[#FFFDF9]/95 border border-[#DEC7A3] shadow-xl p-4 text-center space-y-2.5">
            <div>
              <h3 className="text-lg font-extrabold text-cocoa-900 leading-tight">Lari Sehat</h3>
              <p className="text-xs text-cocoa-600 mt-0.5">
                Geser / ← → pindah jalur · ↑ lompat · ↓ merunduk
              </p>
            </div>
            <button
              type="button"
              data-runner-start="true"
              onClick={() => controlsRef.current?.start()}
              className="w-full py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              Mulai Lari
            </button>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {phase === 'paused' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#1F3A52]/35 p-4">
          <div className="w-full max-w-xs rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] p-6 text-center shadow-xl space-y-4">
            <h3 className="text-xl font-extrabold text-cocoa-900">Lari Dijeda</h3>
            <p className="text-xs text-cocoa-600 font-mono tabular-nums">
              Skor {score} · {distance} m · Rekor {bestScore}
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
                className="w-full py-2.5 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-800 text-sm font-semibold cursor-pointer"
              >
                Ulangi
              </button>
              <button
                type="button"
                onClick={onExitToInteract}
                className="w-full py-2 rounded-xl text-cocoa-600 hover:bg-cream-100 text-xs font-semibold cursor-pointer"
              >
                Kembali ke Interaksi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {phase === 'gameover' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#1F3A52]/42 p-4">
          <div className="w-full max-w-xs rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] p-6 text-center shadow-xl space-y-4">
            <h3 className="text-xl font-extrabold text-cocoa-900">Finish!</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-cream-100 p-3">
                <p className="text-[11px] font-semibold text-cocoa-500">Skor</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-cocoa-900">{score}</p>
              </div>
              <div className="rounded-2xl bg-sage-100 p-3">
                <p className="text-[11px] font-semibold text-sage-700">Rekor</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-sage-700">{bestScore}</p>
              </div>
              <div className="rounded-2xl bg-amber-50 p-2.5">
                <p className="text-[11px] font-semibold text-amber-800">Koin</p>
                <p className="text-base font-extrabold font-mono tabular-nums text-amber-900">{coins}</p>
              </div>
              <div className="rounded-2xl bg-sky-50 p-2.5">
                <p className="text-[11px] font-semibold text-sky-800">Jarak</p>
                <p className="text-base font-extrabold font-mono tabular-nums text-sky-900">{distance} m</p>
              </div>
            </div>
            {runHistory.length > 0 && (
              <div className="rounded-2xl bg-cream-50 border border-cream-200 p-2.5 text-left space-y-1.5">
                <p className="text-[11px] font-bold text-cocoa-600">Riwayat Terakhir</p>
                <ul className="space-y-1">
                  {runHistory.slice(0, 3).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between text-[11px] font-mono tabular-nums text-cocoa-700"
                    >
                      <span className="font-bold text-cocoa-900">{item.score} poin</span>
                      <span>
                        {item.distance} m · {item.coins} koin
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-runner-start="true"
                onClick={() => controlsRef.current?.start()}
                className="w-full py-2.5 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Lari Lagi
              </button>
              <button
                type="button"
                onClick={onExitToInteract}
                className="w-full py-2 rounded-xl text-cocoa-600 hover:bg-cream-100 text-xs font-semibold cursor-pointer"
              >
                Kembali ke Interaksi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle mobile touch thumb pad during play (desktop uses keyboard/swipe) */}
      {phase === 'playing' && (
        <div className="md:hidden absolute inset-x-0 bottom-3 px-4 z-10 flex items-center justify-between pointer-events-none select-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                controlsRef.current?.moveLane(-1);
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Jalur kiri"
              className="w-12 h-12 rounded-2xl bg-[#FFFDF9]/90 border border-[#DEC7A3] text-cocoa-900 flex items-center justify-center shadow-sm active:scale-95 touch-none select-none"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                controlsRef.current?.moveLane(1);
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Jalur kanan"
              className="w-12 h-12 rounded-2xl bg-[#FFFDF9]/90 border border-[#DEC7A3] text-cocoa-900 flex items-center justify-center shadow-sm active:scale-95 touch-none select-none"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                controlsRef.current?.slide();
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Merunduk"
              className="w-12 h-12 rounded-2xl bg-[#FFFDF9]/90 border border-[#DEC7A3] text-cocoa-900 flex items-center justify-center shadow-sm active:scale-95 touch-none select-none"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                controlsRef.current?.jump();
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Lompat"
              className="w-12 h-12 rounded-2xl bg-sage-600 border border-sage-700 text-white flex items-center justify-center shadow-sm active:scale-95 touch-none select-none"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
