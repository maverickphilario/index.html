import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowUp,
  Bug,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  Footprints,
  Gamepad2,
  Heart,
  Leaf,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { LariSehatScene } from './LariSehatScene';
import { PoopDinoScene } from './PoopDinoScene';
import { PoopClimbScene } from './PoopClimbScene';
import { POOP_FINISHES, STORAGE_KEYS } from '../data/constants';
import {
  ARENA_RADIUS,
  ITEM_SPAWN_Y,
  MAX_VITALITY,
  checkItemCatch,
  chooseItemKind,
  clampToArena,
  computeDifficulty,
  isGameOver,
  resolveCatch,
  stepPlayerPosition,
  type FallingItemKind,
  type FallingItemState,
} from '../game/gameLogic';
import {
  createFiberFruitProp,
  createHazardChiliProp,
  createHeroMascot,
  createProceduralTextures,
  createSanctuaryEnvironment,
  createSmellyAuraAndFlies,
  createWaterDropProp,
  type MascotRig,
} from '../game/proceduralAssets';
import { soundSynth } from '../game/soundSynth';
import { loadLocal, saveLocal } from '../utils/storage';
import type { GameMood, GamePhase, PoopFinishId, SceneMode } from '../types/tracker';

interface MoodConfig {
  label: string;
  lines: string[];
}

const MOOD_COPY: Record<GameMood, MoodConfig> = {
  happy: {
    label: 'Senang',
    lines: ['Hehe geli tau!', 'Jangan lupa minum air ya!', 'Pencernaan sehat bikin mood naik!'],
  },
  surprised: {
    label: 'Kaget',
    lines: ['Waa! Kaget!', 'Eh, dicolek tiba-tiba!', 'Hmpf, lumayan kaget juga!'],
  },
  wink: {
    label: 'Kedip',
    lines: ['Mantap jiwa!', 'Serat & air = combo juara!', 'Hai sahabat, semangat hari ini!'],
  },
  dizzy: {
    label: 'Pusing',
    lines: ['Waduh muter-muter...', 'Pelan-pelan yaa~', 'Pusing tapi masih lucu kok!'],
  },
};

// Pre-allocated scratch math objects (zero GC inside render loop)
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeHit = new THREE.Vector3();

interface ParticleSlot {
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

interface ActiveItemVisual {
  state: FallingItemState;
  mesh: THREE.Group;
  shadowRing: THREE.Mesh;
}

interface Poop3DSceneProps {
  visible: boolean;
  onSyncScore?: (bestScore: number) => void;
}

export const Poop3DScene: React.FC<Poop3DSceneProps> = ({ visible }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<SceneMode>('interact');
  const [gamePhase, setGamePhase] = useState<GamePhase>('title');
  const [mood, setMood] = useState<GameMood>('happy');
  const [smellyOn, setSmellyOn] = useState<boolean>(true);
  const [finishId, setFinishId] = useState<PoopFinishId>(() => {
    const saved = loadLocal<PoopFinishId>(STORAGE_KEYS.finishId, 'cocoa');
    return POOP_FINISHES.some((f) => f.id === saved) ? saved : 'cocoa';
  });
  const [boopCount, setBoopCount] = useState<number>(() => loadLocal<number>(STORAGE_KEYS.boopCount, 0));
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [vitality, setVitality] = useState<number>(MAX_VITALITY);
  const [bestScore, setBestScore] = useState<number>(() => loadLocal<number>(STORAGE_KEYS.gameBest, 0));
  const [muted, setMuted] = useState<boolean>(() => {
    const m = loadLocal<boolean>(STORAGE_KEYS.muted, false);
    soundSynth.muted = m;
    return m;
  });
  const [dockExpanded, setDockExpanded] = useState<boolean>(true);
  const [bubbleText, setBubbleText] = useState<string>('Ketuk aku atau seret untuk memutar!');

  // Refs synced to the imperative Three.js loop so UI updates never tear down WebGL
  const visibleRef = useRef(visible);
  const modeRef = useRef<SceneMode>(mode);
  const gamePhaseRef = useRef<GamePhase>(gamePhase);
  const moodRef = useRef<GameMood>(mood);
  const boopCountRef = useRef<number>(boopCount);
  const bestScoreRef = useRef<number>(bestScore);
  const scoreRef = useRef<number>(0);
  const comboRef = useRef<number>(0);
  const vitalityRef = useRef<number>(MAX_VITALITY);

  const controlsRef = useRef<{
    triggerMood: (m: GameMood, jump?: boolean, fromClick?: boolean) => void;
    triggerJump: () => void;
    applyFinish: (id: PoopFinishId) => void;
    startGame: () => void;
    pauseGame: () => void;
    resumeGame: () => void;
    exitGame: () => void;
  } | null>(null);

  visibleRef.current = visible;
  modeRef.current = mode;
  gamePhaseRef.current = gamePhase;
  moodRef.current = mood;
  boopCountRef.current = boopCount;
  bestScoreRef.current = bestScore;

  const smellyOnRef = useRef<boolean>(smellyOn);
  smellyOnRef.current = smellyOn;

  const wakeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (visible && mode !== 'runner' && mode !== 'dino' && mode !== 'climb') {
      wakeLoopRef.current?.();
    }
  }, [visible, mode]);

  useEffect(() => {
    document.body.dataset.state = mode === 'game' ? gamePhase : 'studio';
  }, [mode, gamePhase]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL strictly by renderer string (never userAgent)
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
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
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const horizonHex = 0xe8dac3;
    scene.background = new THREE.Color(horizonHex);
    scene.fog = new THREE.Fog(horizonHex, 10.5, 26);

    // Mandatory studio environment map for realistic PBR reflections on gold/porcelain/water
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 2.35, 6.2);
    camera.lookAt(0, 0.92, 0);

    // Studio warm/cool lighting rig with sculpted contrast
    const hemiLight = new THREE.HemisphereLight(0xf3f7ff, 0x8e6b4a, 0.62);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.38);
    keyLight.position.set(4.8, 7.6, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -4.5;
      keyLight.shadow.camera.right = 4.5;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd2e6d3, 1.05);
    rimLight.position.set(-4.5, 4.2, -5.0);
    scene.add(rimLight);

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    const stage = createSanctuaryEnvironment(textures, !isSoftwareGl);
    scene.add(stage);

    const initialFinish = POOP_FINISHES[0];
    const mascot: MascotRig = createHeroMascot(textures, initialFinish, !isSoftwareGl);
    scene.add(mascot.root);

    // Funny green smelly aura, rising stink puffs & buzzing flies in Interaksi showcase
    const smellyRig = createSmellyAuraAndFlies();
    mascot.root.add(smellyRig.root);

    // Ambient floating dust motes (InstancedMesh)
    const MOTE_COUNT = 36;
    const moteGeo = new THREE.SphereGeometry(0.028, 6, 6);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xfff8ec,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
    const moteSeeds = new Float32Array(MOTE_COUNT * 4);
    for (let i = 0; i < MOTE_COUNT; i++) {
      moteSeeds[i * 4 + 0] = (Math.random() - 0.5) * 8.5;
      moteSeeds[i * 4 + 1] = 0.4 + Math.random() * 3.8;
      moteSeeds[i * 4 + 2] = (Math.random() - 0.5) * 6.5 - 0.5;
      moteSeeds[i * 4 + 3] = Math.random() * Math.PI * 2;
    }
    motes.frustumCulled = false;
    scene.add(motes);

    // Pooled burst particles (InstancedMesh, zero allocations in frame loop)
    const PARTICLE_COUNT = 54;
    const particleGeo = new THREE.SphereGeometry(0.075, 8, 6);
    const particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.1,
    });
    const particlesMesh = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_COUNT);
    particlesMesh.frustumCulled = false;
    const particlePool: ParticleSlot[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particlePool.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        colorHex: 0xffffff,
      });
      _mat4.makeScale(0, 0, 0);
      particlesMesh.setMatrixAt(i, _mat4);
      particlesMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    particlesMesh.instanceMatrix.needsUpdate = true;
    scene.add(particlesMesh);

    const emitParticles = (x: number, y: number, z: number, colorHex: number, count: number) => {
      let spawned = 0;
      for (let i = 0; i < PARTICLE_COUNT && spawned < count; i++) {
        const slot = particlePool[i];
        if (slot.active) continue;
        const angle = Math.random() * Math.PI * 2;
        const spd = 1.1 + Math.random() * 2.4;
        slot.active = true;
        slot.life = 0;
        slot.maxLife = 0.42 + Math.random() * 0.28;
        slot.x = x;
        slot.y = y;
        slot.z = z;
        slot.vx = Math.cos(angle) * spd;
        slot.vy = 1.6 + Math.random() * 2.6;
        slot.vz = Math.sin(angle) * spd;
        slot.scale = 0.65 + Math.random() * 0.75;
        slot.colorHex = colorHex;
        spawned++;
      }
    };

    // Active falling items for Tangkap Sehat mode
    const itemsGroup = new THREE.Group();
    scene.add(itemsGroup);
    const activeItems: ActiveItemVisual[] = [];
    let itemIdSeq = 1;
    let spawnTimer = 0.6;
    let gameElapsed = 0;
    let hitstopTimer = 0;
    let trauma = 0;
    let flashTimer = 0;

    // Shared telegraph ring geometries/materials
    const ringGeo = new THREE.RingGeometry(0.24, 0.36, 28);
    const waterRingMat = new THREE.MeshBasicMaterial({
      color: 0x3b9ae1,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    const fiberRingMat = new THREE.MeshBasicMaterial({
      color: 0x5c8c50,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const hazardRingMat = new THREE.MeshBasicMaterial({
      color: 0xc9352b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    const clearFallingItems = () => {
      while (activeItems.length > 0) {
        const entry = activeItems.pop()!;
        itemsGroup.remove(entry.mesh);
        itemsGroup.remove(entry.shadowRing);
      }
    };

    const spawnFallingItem = (
      forcedKind?: FallingItemKind,
      avoidPoint?: { x: number; z: number },
      yOffset: number = 0
    ): { x: number; z: number } => {
      const diff = computeDifficulty(gameElapsed);
      const kind: FallingItemKind = forcedKind ?? chooseItemKind(Math.random(), diff.hazardChance);
      let x = 0;
      let z = 0;
      for (let attempt = 0; attempt < 8; attempt++) {
        const r = Math.sqrt(Math.random()) * (ARENA_RADIUS - 0.35);
        const theta = Math.random() * Math.PI * 2;
        x = Math.cos(theta) * r;
        z = Math.sin(theta) * r;
        if (!avoidPoint || Math.hypot(x - avoidPoint.x, z - avoidPoint.z) >= 1.1) {
          break;
        }
      }

      let mesh: THREE.Group;
      let ringMat: THREE.MeshBasicMaterial;
      let radius = 0.3;

      if (kind === 'water') {
        mesh = createWaterDropProp();
        ringMat = waterRingMat;
        radius = 0.3;
      } else if (kind === 'fiber') {
        mesh = createFiberFruitProp();
        ringMat = fiberRingMat;
        radius = 0.32;
      } else {
        mesh = createHazardChiliProp();
        ringMat = hazardRingMat;
        radius = 0.28;
      }
      const startY = ITEM_SPAWN_Y + yOffset;
      mesh.position.set(x, startY, z);
      itemsGroup.add(mesh);

      const shadowRing = new THREE.Mesh(ringGeo, ringMat);
      shadowRing.rotation.x = -Math.PI / 2;
      shadowRing.position.set(x, 0.025, z);
      itemsGroup.add(shadowRing);

      activeItems.push({
        state: {
          id: itemIdSeq++,
          kind,
          x,
          y: startY,
          z,
          vy: diff.fallSpeed + (Math.random() - 0.5) * 0.4,
          rotSpeed: 1.4 + Math.random() * 1.4,
          radius,
          caught: false,
        },
        mesh,
        shadowRing,
      });
      return { x, z };
    };

    // Mascot interactive physics & camera orbit state
    let orbitYaw = 0;
    let targetYaw = 0;
    let orbitPitch = 0.22;
    let targetPitch = 0.22;
    let spinBoost = 0;

    let playerX = 0;
    let playerZ = 0;
    let playerY = 0;
    let jumpVel = 0;
    let squish = 0;
    let blinkTimer = 2.6;
    let blinkAmt = 0;
    let facingYaw = 0;
    let walkPhase = 0;

    let pointerTargetActive = false;
    let pointerTargetX = 0;
    let pointerTargetZ = 0;

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (!visibleRef.current) return;
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        if (modeRef.current === 'game') e.preventDefault();
      }
      if (code === 'Escape' || code === 'KeyP') {
        if (modeRef.current === 'game') {
          if (gamePhaseRef.current === 'playing') {
            setGamePhase('paused');
          } else if (gamePhaseRef.current === 'paused') {
            setGamePhase('playing');
          }
        }
        return;
      }
      if (code === 'KeyM') {
        const nextMuted = !soundSynth.muted;
        soundSynth.muted = nextMuted;
        saveLocal(STORAGE_KEYS.muted, nextMuted);
        setMuted(nextMuted);
        return;
      }
      if (code === 'Space' && modeRef.current === 'interact') {
        jumpVel = 4.6;
        squish = 0.24;
        soundSynth.jump();
        return;
      }
      if ((code === 'Enter' || code === 'Space') && modeRef.current === 'game' && gamePhaseRef.current === 'title') {
        controlsRef.current?.startGame();
        return;
      }
      keys.add(code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const clearKeys = () => {
      keys.clear();
      pointerTargetActive = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);

    const flashBubble = (line: string) => {
      setBubbleText(line);
      const el = bubbleRef.current;
      if (el) {
        el.animate(
          [
            { transform: 'translate(-50%, 0) scale(1)' },
            { transform: 'translate(-50%, -6px) scale(1.07)' },
            { transform: 'translate(-50%, 0) scale(1)' },
          ],
          { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        );
      }
    };

    const applyMoodVisual = (nextMood: GameMood, triggerJump = false, fromClick = false) => {
      setMood(nextMood);
      moodRef.current = nextMood;
      const cfg = MOOD_COPY[nextMood];
      flashBubble(cfg.lines[Math.floor(Math.random() * cfg.lines.length)]);
      squish = 0.26;
      if (triggerJump) {
        jumpVel = 4.6;
        soundSynth.jump();
      } else if (fromClick) {
        soundSynth.boop();
      }
      if (nextMood === 'dizzy') {
        spinBoost = 9.5;
        soundSynth.dizzy();
      }
      if (fromClick) {
        emitParticles(mascot.root.position.x, mascot.root.position.y + 1.0, mascot.root.position.z, 0xf2c997, 10);
      }
    };

    // Imperative API exposed to React HUD controls
    controlsRef.current = {
      triggerMood: applyMoodVisual,
      triggerJump: () => {
        jumpVel = 5.1;
        squish = 0.28;
        soundSynth.jump();
        emitParticles(mascot.root.position.x, 0.2, mascot.root.position.z, 0xe8d4b7, 8);
      },
      applyFinish: (id: PoopFinishId) => {
        const spec = POOP_FINISHES.find((f) => f.id === id) || POOP_FINISHES[0];
        mascot.applyFinish(spec);
        emitParticles(mascot.root.position.x, mascot.root.position.y + 0.9, mascot.root.position.z, spec.color, 12);
        soundSynth.boop();
      },
      startGame: () => {
        clearFallingItems();
        playerX = 0;
        playerZ = 0;
        playerY = 0;
        jumpVel = 0;
        scoreRef.current = 0;
        comboRef.current = 0;
        vitalityRef.current = MAX_VITALITY;
        gameElapsed = 0;
        spawnTimer = 0.45;
        hitstopTimer = 0;
        trauma = 0;
        flashTimer = 0;
        setScore(0);
        setCombo(0);
        setVitality(MAX_VITALITY);
        setMood('happy');
        moodRef.current = 'happy';
        setMode('game');
        modeRef.current = 'game';
        setGamePhase('playing');
        gamePhaseRef.current = 'playing';
        soundSynth.jump();
      },
      pauseGame: () => {
        setGamePhase('paused');
        gamePhaseRef.current = 'paused';
      },
      resumeGame: () => {
        setGamePhase('playing');
        gamePhaseRef.current = 'playing';
      },
      exitGame: () => {
        clearFallingItems();
        playerX = 0;
        playerZ = 0;
        playerY = 0;
        jumpVel = 0;
        targetYaw = 0;
        targetPitch = 0.22;
        setMode('interact');
        modeRef.current = 'interact';
        setGamePhase('title');
        gamePhaseRef.current = 'title';
      },
    };

    // Pointer handling: Orbit + Raycast Boop in Interaksi mode, direct glide targeting in Game mode
    let activePointerId: number | null = null;
    let isDragging = false;
    let moved = false;
    let lastPX = 0;
    let lastPY = 0;
    _raycaster.layers.set(1);

    const domCanvas = renderer.domElement;

    const updatePointerTarget = (clientX: number, clientY: number) => {
      const rect = domCanvas.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.layers.set(0);
      _raycaster.setFromCamera(_pointerNdc, camera);
      if (_raycaster.ray.intersectPlane(_groundPlane, _planeHit)) {
        const clamped = clampToArena(_planeHit.x, _planeHit.z, ARENA_RADIUS);
        pointerTargetX = clamped.x;
        pointerTargetZ = clamped.z;
        pointerTargetActive = true;
      }
      _raycaster.layers.set(1);
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      activePointerId = e.pointerId;
      isDragging = true;
      moved = false;
      lastPX = e.clientX;
      lastPY = e.clientY;
      try {
        domCanvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic pointers without capture support
      }
      if (modeRef.current === 'game' && gamePhaseRef.current === 'playing') {
        updatePointerTarget(e.clientX, e.clientY);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      e.preventDefault();
      const dx = e.clientX - lastPX;
      const dy = e.clientY - lastPY;
      if (Math.hypot(dx, dy) > 4) moved = true;

      if (modeRef.current === 'interact') {
        targetYaw += dx * 0.01;
        targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.006, 0.06, 0.65);
      } else if (gamePhaseRef.current === 'playing') {
        updatePointerTarget(e.clientX, e.clientY);
      }

      lastPX = e.clientX;
      lastPY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      if (modeRef.current === 'interact' && isDragging && !moved) {
        const rect = domCanvas.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.layers.set(1);
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hit = _raycaster.intersectObject(mascot.hitProxy, false);
        if (hit.length > 0 || true) {
          const nextBoop = boopCountRef.current + 1;
          boopCountRef.current = nextBoop;
          setBoopCount(nextBoop);
          saveLocal(STORAGE_KEYS.boopCount, nextBoop);
          const moods: GameMood[] = ['happy', 'surprised', 'wink', 'dizzy'];
          applyMoodVisual(moods[Math.floor(Math.random() * moods.length)], true, true);
        }
      }
      activePointerId = null;
      isDragging = false;
      pointerTargetActive = false;
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = null;
      isDragging = false;
      pointerTargetActive = false;
    };

    domCanvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    // Resize observer
    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // Compile shaders up front on hardware GPU and draw first frame immediately
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    renderer.render(scene, camera);

    // Frame pacing loop (uses afterDraw fenceSync on software WebGL)
    let disposed = false;
    let frameId = 0;
    let lastNow = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    let loopRunning = false;

    const scheduleNext = () => {
      if (disposed) return;
      if (!visibleRef.current || modeRef.current === 'runner' || modeRef.current === 'dino' || modeRef.current === 'climb') {
        loopRunning = false;
        return;
      }
      loopRunning = true;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    wakeLoopRef.current = () => {
      if (disposed || loopRunning) return;
      lastNow = performance.now();
      scheduleNext();
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      // Fully suspend rendering loop while hidden or in 2D/runner modes so CPU/GPU stay light
      if (!visibleRef.current || modeRef.current === 'runner' || modeRef.current === 'dino' || modeRef.current === 'climb') {
        loopRunning = false;
        return;
      }

      const elapsed = now * 0.001;
      const isPlaying = modeRef.current === 'game' && gamePhaseRef.current === 'playing';
      smellyRig.update(elapsed, modeRef.current === 'interact' && smellyOnRef.current);

      // Real-time hitstop decay (camera shake & hit flash continue smoothly!)
      const simDt = hitstopTimer > 0 ? 0 : rawDt;
      if (hitstopTimer > 0) hitstopTimer = Math.max(0, hitstopTimer - rawDt);

      // --- Update Mascot Kinematics ---
      if (modeRef.current === 'interact') {
        targetYaw += spinBoost * rawDt;
        spinBoost *= Math.exp(-5.5 * rawDt);
        orbitYaw = THREE.MathUtils.damp(orbitYaw, targetYaw, 8, rawDt);
        orbitPitch = THREE.MathUtils.damp(orbitPitch, targetPitch, 8, rawDt);

        playerX = THREE.MathUtils.damp(playerX, 0, 8, rawDt);
        playerZ = THREE.MathUtils.damp(playerZ, 0, 8, rawDt);
        facingYaw = THREE.MathUtils.damp(facingYaw, 0, 8, rawDt);

        // Waving right arm in studio showcase
        mascot.rightArm.rotation.z = 0.25 + Math.sin(elapsed * 4.2) * 0.26;
        mascot.leftArm.rotation.z = -0.15 + Math.sin(elapsed * 2.1) * 0.08;
      } else if (isPlaying) {
        let moveX = 0;
        let moveZ = 0;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;

        let pointerDist = 0;
        let usingPointerFollow = false;
        if (moveX === 0 && moveZ === 0 && pointerTargetActive) {
          const dx = pointerTargetX - playerX;
          const dz = pointerTargetZ - playerZ;
          pointerDist = Math.hypot(dx, dz);
          if (pointerDist > 0.05) {
            moveX = dx / pointerDist;
            moveZ = dz / pointerDist;
            usingPointerFollow = true;
          }
        }

        const mag = Math.hypot(moveX, moveZ);
        if (mag > 0.01) {
          const speed = usingPointerFollow
            ? Math.min(7.2, 4.2 + pointerDist * 2.8)
            : 4.6;
          const vx = (moveX / mag) * speed;
          const vz = (moveZ / mag) * speed;
          const nextPos = stepPlayerPosition(playerX, playerZ, vx, vz, simDt);
          playerX = nextPos.x;
          playerZ = nextPos.z;
          const desiredYaw = THREE.MathUtils.clamp(vx * 0.11, -0.52, 0.52);
          facingYaw += (desiredYaw - facingYaw) * (1 - Math.exp(-10 * simDt));
          walkPhase += simDt * 14;
        } else {
          facingYaw += (0 - facingYaw) * (1 - Math.exp(-7 * simDt));
        }

        mascot.leftFoot.position.z = 0.16 + Math.sin(walkPhase) * 0.08;
        mascot.rightFoot.position.z = 0.16 - Math.sin(walkPhase) * 0.08;
        mascot.leftArm.rotation.z = Math.sin(walkPhase) * 0.25;
        mascot.rightArm.rotation.z = -Math.sin(walkPhase) * 0.25;
      }

      // Gravity & squash-stretch bounce
      if (playerY > 0 || jumpVel > 0) {
        playerY += jumpVel * rawDt;
        jumpVel -= 15.5 * rawDt;
        if (playerY <= 0) {
          playerY = 0;
          jumpVel = 0;
          squish = 0.22;
        }
      }
      squish = THREE.MathUtils.damp(squish, 0, 10, rawDt);

      const idleBob = playerY === 0 && modeRef.current === 'interact' ? Math.sin(elapsed * 2.4) * 0.035 : 0;
      mascot.root.position.set(playerX, playerY + idleBob, playerZ);
      mascot.bodyGroup.rotation.y = facingYaw;
      mascot.bodyGroup.scale.set(1 + squish * 0.55, 1 - squish, 1 + squish * 0.55);

      const shadowScale = Math.max(0.55, 1 - playerY * 0.3);
      mascot.contactShadow.scale.setScalar(shadowScale);
      mascot.contactShadow.position.y = -playerY - idleBob + 0.015;

      // Eyes / blink / mood expressions
      blinkTimer -= rawDt;
      if (blinkTimer <= 0) {
        blinkAmt = 1;
        blinkTimer = 2.4 + Math.random() * 2.8;
      }
      blinkAmt = THREE.MathUtils.damp(blinkAmt, 0, 16, rawDt);

      const curMood = moodRef.current;
      const lidBase = curMood === 'surprised' ? -0.15 : 0.02;
      const winkAmt = curMood === 'wink' ? 0.92 : 0;
      mascot.leftEyelid.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.52, -0.05, Math.min(1, lidBase + blinkAmt));
      mascot.rightEyelid.rotation.x = THREE.MathUtils.lerp(
        -Math.PI * 0.52,
        -0.05,
        Math.min(1, lidBase + blinkAmt + winkAmt)
      );

      if (curMood === 'surprised') {
        mascot.leftEye.scale.setScalar(1.16);
        mascot.rightEye.scale.setScalar(1.16);
        mascot.mouth.scale.set(0.65, 1.45, 1);
        mascot.mouth.rotation.z = Math.PI;
        mascot.leftBrow.position.y = 0.25;
        mascot.rightBrow.position.y = 0.25;
      } else if (curMood === 'dizzy') {
        mascot.leftEye.scale.set(1.12, 0.72, 1);
        mascot.rightEye.scale.set(0.88, 1.16, 1);
        mascot.mouth.scale.set(1.05, 0.85, 1);
        mascot.mouth.rotation.z = 0;
        mascot.leftBrow.position.y = 0.21;
        mascot.rightBrow.position.y = 0.21;
      } else {
        mascot.leftEye.scale.setScalar(1);
        mascot.rightEye.scale.setScalar(1);
        mascot.mouth.scale.set(1, 1, 1);
        mascot.mouth.rotation.z = Math.PI;
        mascot.leftBrow.position.y = 0.21;
        mascot.rightBrow.position.y = 0.21;
      }

      // Brief white emissive flash on hazard hit
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - rawDt);
        mascot.bodyMaterial.emissive.setHex(0xc9352b);
        mascot.bodyMaterial.emissiveIntensity = flashTimer * 4.5;
      } else {
        mascot.bodyMaterial.emissive.setHex(0x000000);
        mascot.bodyMaterial.emissiveIntensity = 0;
      }

      // --- Update Tangkap Sehat Mini-Game ---
      if (isPlaying && simDt > 0) {
        gameElapsed += simDt;
        const diff = computeDifficulty(gameElapsed);
        spawnTimer -= simDt;
        if (spawnTimer <= 0) {
          const primaryPos = spawnFallingItem();
          if (
            diff.extraChiliMax > 0 &&
            activeItems.length < 22 &&
            Math.random() < diff.extraChiliChance
          ) {
            const extraCount = 1 + Math.floor(Math.random() * diff.extraChiliMax);
            for (let k = 0; k < extraCount && activeItems.length < 24; k++) {
              spawnFallingItem('hazard', primaryPos, 0.55 + k * 0.6);
            }
          }
          spawnTimer = diff.spawnInterval;
        }

        for (let i = activeItems.length - 1; i >= 0; i--) {
          const entry = activeItems[i];
          const st = entry.state;
          st.y -= st.vy * simDt;
          entry.mesh.position.set(st.x, st.y, st.z);
          entry.mesh.rotation.y += st.rotSpeed * simDt;

          const heightFactor = Math.max(0.45, Math.min(1.15, 1.15 - (st.y / ITEM_SPAWN_Y) * 0.65));
          entry.shadowRing.scale.setScalar(heightFactor);

          if (checkItemCatch(st, playerX, playerY, playerZ)) {
            const res = resolveCatch(st.kind, comboRef.current);
            scoreRef.current += res.scoreDelta;
            comboRef.current = res.combo;
            vitalityRef.current = Math.max(0, vitalityRef.current + res.vitalityDelta);

            setScore(scoreRef.current);
            setCombo(comboRef.current);
            setVitality(vitalityRef.current);

            if (scoreRef.current > bestScoreRef.current) {
              bestScoreRef.current = scoreRef.current;
              setBestScore(scoreRef.current);
              saveLocal(STORAGE_KEYS.gameBest, scoreRef.current);
            }

            if (res.eventType === 'catch_water') {
              squish = 0.16;
              emitParticles(st.x, Math.max(0.6, st.y), st.z, 0x3b9ae1, 10);
              soundSynth.catchWater();
              setMood('happy');
              moodRef.current = 'happy';
            } else if (res.eventType === 'catch_fiber') {
              squish = 0.22;
              jumpVel = Math.max(jumpVel, 2.2);
              emitParticles(st.x, Math.max(0.6, st.y), st.z, 0x6ea95e, 14);
              soundSynth.catchFiber();
              setMood('wink');
              moodRef.current = 'wink';
            } else {
              hitstopTimer = 0.055;
              trauma = 0.7;
              flashTimer = 0.22;
              squish = 0.32;
              emitParticles(st.x, Math.max(0.6, st.y), st.z, 0xc9352b, 18);
              soundSynth.hazardHit();
              setMood('dizzy');
              moodRef.current = 'dizzy';
              if (isGameOver(vitalityRef.current)) {
                soundSynth.gameOver();
                setGamePhase('gameover');
                gamePhaseRef.current = 'gameover';
              }
            }

            itemsGroup.remove(entry.mesh);
            itemsGroup.remove(entry.shadowRing);
            activeItems.splice(i, 1);
            continue;
          }

          if (st.y < -0.35) {
            if (st.kind === 'water' || st.kind === 'fiber') {
              emitParticles(st.x, 0.08, st.z, st.kind === 'water' ? 0x9cd1f5 : 0xa5cf98, 4);
            }
            itemsGroup.remove(entry.mesh);
            itemsGroup.remove(entry.shadowRing);
            activeItems.splice(i, 1);
          }
        }
      }

      // --- Update ambient dust motes ---
      for (let i = 0; i < MOTE_COUNT; i++) {
        const bx = moteSeeds[i * 4 + 0];
        const by = moteSeeds[i * 4 + 1];
        const bz = moteSeeds[i * 4 + 2];
        const ph = moteSeeds[i * 4 + 3];
        _vec3.set(
          bx + Math.sin(elapsed * 0.4 + ph) * 0.22,
          by + Math.cos(elapsed * 0.5 + ph * 1.4) * 0.16,
          bz + Math.cos(elapsed * 0.35 + ph) * 0.22
        );
        const s = 0.75 + Math.sin(elapsed * 1.5 + ph) * 0.25;
        _scale.setScalar(s);
        _mat4.compose(_vec3, _quat, _scale);
        motes.setMatrixAt(i, _mat4);
      }
      motes.instanceMatrix.needsUpdate = true;

      // --- Update pooled burst particles ---
      let dirtyParticles = false;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const slot = particlePool[i];
        if (!slot.active) continue;
        dirtyParticles = true;
        slot.life += rawDt;
        if (slot.life >= slot.maxLife) {
          slot.active = false;
          _mat4.makeScale(0, 0, 0);
          particlesMesh.setMatrixAt(i, _mat4);
          continue;
        }
        slot.vy -= 7.8 * rawDt;
        slot.x += slot.vx * rawDt;
        slot.y = Math.max(0.05, slot.y + slot.vy * rawDt);
        slot.z += slot.vz * rawDt;
        const lifeT = 1 - slot.life / slot.maxLife;
        _vec3.set(slot.x, slot.y, slot.z);
        _scale.setScalar(slot.scale * lifeT);
        _mat4.compose(_vec3, _quat, _scale);
        particlesMesh.setMatrixAt(i, _mat4);
        particlesMesh.setColorAt(i, _color.setHex(slot.colorHex));
      }
      if (dirtyParticles) {
        particlesMesh.instanceMatrix.needsUpdate = true;
        if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;
      }

      // --- Damped Camera Rig + Trauma Shake ---
      const desiredDist = modeRef.current === 'game' ? 7.9 : 6.1;
      const desiredCamX =
        modeRef.current === 'game' ? playerX * 0.28 : Math.sin(orbitYaw) * Math.cos(orbitPitch) * desiredDist;
      const desiredCamY =
        modeRef.current === 'game' ? 4.35 : 1.15 + Math.sin(orbitPitch) * desiredDist;
      const desiredCamZ =
        modeRef.current === 'game' ? 6.5 : Math.cos(orbitYaw) * Math.cos(orbitPitch) * desiredDist;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 6, rawDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamY, 6, rawDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, 6, rawDt);

      trauma = Math.max(0, trauma - rawDt * 2.2);
      const shakeAmt = trauma * trauma * 0.24;
      const shakeX = (Math.random() - 0.5) * shakeAmt;
      const shakeY = (Math.random() - 0.5) * shakeAmt;
      camera.lookAt(
        (modeRef.current === 'game' ? playerX * 0.22 : 0) + shakeX,
        (modeRef.current === 'game' ? 0.65 : 0.92) + shakeY,
        modeRef.current === 'game' ? playerZ * 0.12 : 0
      );

      renderer.render(scene, camera);
      scheduleNext();
    };

    scheduleNext();

    return () => {
      disposed = true;
      loopRunning = false;
      wakeLoopRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      domCanvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      clearFallingItems();
      textures.dispose();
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

  const toggleMute = () => {
    const next = !muted;
    soundSynth.muted = next;
    saveLocal(STORAGE_KEYS.muted, next);
    setMuted(next);
  };

  const handleFinishChange = (id: PoopFinishId) => {
    setFinishId(id);
    saveLocal(STORAGE_KEYS.finishId, id);
    controlsRef.current?.applyFinish(id);
  };

  const moodInfo = MOOD_COPY[mood];

  return (
    <section aria-label="Studio & Mini-Game Poop 3D" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-cocoa-900">
            Studio Poop 3D
          </h2>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
            className="sm:hidden w-10 h-10 rounded-xl bg-cream-100 hover:bg-cream-200 border border-cream-300 text-cocoa-700 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex flex-wrap sm:inline-flex w-full sm:w-auto rounded-xl p-1 bg-cream-200/80 border border-cream-300 gap-1">
            <button
              type="button"
              onClick={() => controlsRef.current?.exitGame()}
              className={`px-2.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'interact' ? 'bg-cocoa-600 text-white' : 'text-cocoa-700 hover:text-cocoa-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Interaksi
            </button>
            <button
              type="button"
              data-start="true"
              onClick={() => controlsRef.current?.startGame()}
              className={`px-2.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'game' ? 'bg-cocoa-600 text-white' : 'text-cocoa-700 hover:text-cocoa-900'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              Tangkap
            </button>
            <button
              type="button"
              data-tab-runner="true"
              onClick={() => {
                setMode('runner');
                modeRef.current = 'runner';
              }}
              className={`px-2.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'runner' ? 'bg-sage-600 text-white' : 'text-cocoa-700 hover:text-cocoa-900'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
              Lari Sehat
            </button>
            <button
              type="button"
              data-tab-dino="true"
              onClick={() => {
                setMode('dino');
                modeRef.current = 'dino';
              }}
              className={`px-2.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'dino' ? 'bg-cocoa-600 text-white' : 'text-cocoa-700 hover:text-cocoa-900'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Lompat Poop
            </button>
            <button
              type="button"
              data-tab-climb="true"
              onClick={() => {
                setMode('climb');
                modeRef.current = 'climb';
              }}
              className={`px-2.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'climb' ? 'bg-sage-600 text-white' : 'text-cocoa-700 hover:text-cocoa-900'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" />
              Panjat Puncak
            </button>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
            className="hidden sm:flex w-10 h-10 rounded-xl bg-cream-100 hover:bg-cream-200 border border-cream-300 text-cocoa-700 items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Lari Sehat 3D Endless Runner (mounted only when active so GPU stays light) */}
      {mode === 'runner' && visible && (
        <LariSehatScene
          finishId={finishId}
          onExitToInteract={() => controlsRef.current?.exitGame()}
        />
      )}

      {/* Lompat Poop — warm cream/cocoa Chrome Dino-style 2D runner */}
      {mode === 'dino' && visible && (
        <PoopDinoScene
          finishId={finishId}
          onExitToInteract={() => controlsRef.current?.exitGame()}
        />
      )}

      {/* Panjat Puncak — 2D vertical platformer with energy items & checkpoints */}
      {mode === 'climb' && visible && (
        <PoopClimbScene
          finishId={finishId}
          onExitToInteract={() => controlsRef.current?.exitGame()}
        />
      )}

      {/* Full-bleed responsive 3D viewport container (no backdrop-filter over WebGL!) */}
      <div className={mode === 'runner' || mode === 'dino' || mode === 'climb' ? 'hidden' : 'relative w-full h-[540px] sm:h-[600px] lg:h-[640px] rounded-3xl overflow-hidden border border-cream-300 bg-[#EFE5D4] shadow-sm'}>
        <div
          ref={mountRef}
          data-testid="poop-3d-viewport"
          className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none"
        />

        {/* Minimal perimeter HUD (solid/rgba surfaces, never backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 p-4 flex items-start justify-between gap-2 z-10">
          {mode === 'interact' ? (
            <div className="pointer-events-auto flex items-center gap-2 bg-[#FFFDF9]/95 border border-[#DEC7A3] rounded-2xl px-3.5 py-2 shadow-sm text-xs text-cocoa-800">
              <span className="font-bold">{moodInfo.label}</span>
              <span aria-hidden="true" className="text-cocoa-300">
                ·
              </span>
              <span className="font-mono tabular-nums text-cocoa-600">Boop {boopCount}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-[#FFFDF9]/95 border border-[#DEC7A3] rounded-2xl px-3.5 py-2 shadow-sm">
              <div className="flex items-center gap-1" aria-label={`Nyawa ${vitality} dari ${MAX_VITALITY}`}>
                {Array.from({ length: MAX_VITALITY }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${
                      i < vitality ? 'fill-rose-500 text-rose-600' : 'fill-cream-200 text-cream-300'
                    }`}
                  />
                ))}
              </div>
              <span aria-hidden="true" className="text-cocoa-300">
                |
              </span>
              <span className="text-xs font-mono tabular-nums font-bold text-cocoa-900" data-testid="game-score">
                {Math.round(score)}
              </span>
              {combo >= 2 && (
                <>
                  <span aria-hidden="true" className="text-cocoa-300">
                    ·
                  </span>
                  <span className="text-xs font-bold text-sage-700 font-mono tabular-nums">
                    {combo}× Combo
                  </span>
                </>
              )}
              <span aria-hidden="true" className="text-cocoa-300 hidden sm:inline">
                ·
              </span>
              <span className="text-xs text-cocoa-500 font-mono tabular-nums hidden sm:inline">
                Rekor {bestScore}
              </span>
            </div>
          )}

          {mode === 'game' && (gamePhase === 'playing' || gamePhase === 'paused') && (
            <button
              type="button"
              onClick={() =>
                gamePhase === 'playing' ? controlsRef.current?.pauseGame() : controlsRef.current?.resumeGame()
              }
              aria-label={gamePhase === 'playing' ? 'Jeda permainan' : 'Lanjutkan permainan'}
              className="pointer-events-auto w-10 h-10 rounded-xl bg-[#FFFDF9]/95 hover:bg-cream-100 border border-[#DEC7A3] text-cocoa-800 flex items-center justify-center shadow-sm cursor-pointer"
            >
              {gamePhase === 'playing' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Floating dialogue bubble in Interaksi mode */}
        {mode === 'interact' && (
          <div
            ref={bubbleRef}
            className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-2xl bg-[#FFFDF9]/96 border border-[#DEC7A3] shadow-sm text-xs sm:text-sm font-bold text-cocoa-800 whitespace-nowrap"
          >
            {bubbleText}
          </div>
        )}

        {/* Game Pause / Game Over focused single card */}
        {mode === 'game' && gamePhase === 'paused' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2D1B0E]/35 p-4">
            <div className="w-full max-w-xs rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] p-6 text-center shadow-xl space-y-4">
              <h3 className="text-xl font-extrabold text-cocoa-900">Permainan Dijeda</h3>
              <p className="text-xs text-cocoa-600">Skor saat ini {score} · Rekor {bestScore}</p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => controlsRef.current?.resumeGame()}
                  className="w-full py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-sm font-bold cursor-pointer"
                >
                  Lanjutkan
                </button>
                <button
                  type="button"
                  onClick={() => controlsRef.current?.startGame()}
                  className="w-full py-2.5 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-800 text-sm font-semibold cursor-pointer"
                >
                  Ulangi
                </button>
                <button
                  type="button"
                  onClick={() => controlsRef.current?.exitGame()}
                  className="w-full py-2 rounded-xl text-cocoa-600 hover:bg-cream-100 text-xs font-semibold cursor-pointer"
                >
                  Kembali ke Interaksi
                </button>
              </div>
            </div>
          </div>
        )}

        {mode === 'game' && gamePhase === 'gameover' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2D1B0E]/42 p-4">
            <div className="w-full max-w-xs rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] p-6 text-center shadow-xl space-y-4">
              <h3 className="text-xl font-extrabold text-cocoa-900">Permainan Selesai</h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-cream-100 p-3">
                  <p className="text-[11px] font-semibold text-cocoa-500">Skor</p>
                  <p className="text-2xl font-extrabold font-mono tabular-nums text-cocoa-900">{score}</p>
                </div>
                <div className="rounded-2xl bg-sage-100 p-3">
                  <p className="text-[11px] font-semibold text-sage-700">Rekor</p>
                  <p className="text-2xl font-extrabold font-mono tabular-nums text-sage-700">{bestScore}</p>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  data-start="true"
                  onClick={() => controlsRef.current?.startGame()}
                  className="w-full py-2.5 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Main Lagi
                </button>
                <button
                  type="button"
                  onClick={() => controlsRef.current?.exitGame()}
                  className="w-full py-2 rounded-xl text-cocoa-600 hover:bg-cream-100 text-xs font-semibold cursor-pointer"
                >
                  Kembali ke Interaksi
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Collapsible bottom control dock inside the 3D scene */}
        <div className="absolute inset-x-0 bottom-3 px-3 z-10 flex flex-col items-center pointer-events-none">
          <button
            type="button"
            onClick={() => setDockExpanded((v) => !v)}
            className="pointer-events-auto mb-1.5 px-3 py-1 rounded-full bg-[#FFFDF9]/95 border border-[#DEC7A3] text-[11px] font-bold text-cocoa-700 shadow-sm flex items-center gap-1 cursor-pointer"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Sembunyikan Kontrol
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Tampilkan Kontrol
              </>
            )}
          </button>

          {dockExpanded && (
            <div className="pointer-events-auto max-w-full rounded-2xl bg-[#FFFDF9]/96 border border-[#DEC7A3] shadow-lg px-3 py-2.5 flex flex-wrap items-center justify-center gap-2">
              {mode === 'interact' ? (
                <>
                  <div className="flex items-center gap-1 pr-2 border-r border-cream-200">
                    {(['happy', 'surprised', 'wink', 'dizzy'] as GameMood[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => controlsRef.current?.triggerMood(m, false, true)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          mood === m ? 'bg-cocoa-600 text-white' : 'bg-cream-100 text-cocoa-700 hover:bg-cream-200'
                        }`}
                      >
                        {MOOD_COPY[m].label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => controlsRef.current?.triggerJump()}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sage-600 hover:bg-sage-700 text-white whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1"
                    >
                      <ArrowUp className="w-3 h-3" />
                      Lompat
                    </button>
                    <button
                      type="button"
                      onClick={() => setSmellyOn((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 transition-colors ${
                        smellyOn
                          ? 'bg-[#5A9A35] text-white'
                          : 'bg-cream-100 text-cocoa-700 hover:bg-cream-200'
                      }`}
                    >
                      <Bug className="w-3.5 h-3.5" />
                      Bau & Lalat
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5" role="group" aria-label="Pilih warna keramik 3D">
                    {POOP_FINISHES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        title={f.label}
                        aria-label={`Warna ${f.label}`}
                        onClick={() => handleFinishChange(f.id)}
                        className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                          finishId === f.id ? 'border-cocoa-900 scale-110' : 'border-white hover:scale-105'
                        }`}
                        style={{ backgroundColor: f.swatch }}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-cocoa-700 px-1">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Droplets className="w-3.5 h-3.5 text-sky-600" />
                    Air +10
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Leaf className="w-3.5 h-3.5 text-sage-600" />
                    Serat +15
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Flame className="w-3.5 h-3.5 text-rose-600" />
                    Hindari Cabai
                  </span>
                  <span className="text-cocoa-400">·</span>
                  <span className="text-cocoa-600">WASD / Panah / Seret panggung</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
