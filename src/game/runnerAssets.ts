import * as THREE from 'three';
import { CHUNK_COUNT, CHUNK_LENGTH, LANE_WIDTH, type CollectibleKind, type ObstacleKind, type ObstacleVariant, type RunnerBiome } from './runnerLogic';
import type { RunnerOutfitId } from './runnerShop';

export interface RunnerTextureSet {
  roadAlbedo: THREE.CanvasTexture;
  metroFloorAlbedo: THREE.CanvasTexture;
  metroTileAlbedo: THREE.CanvasTexture;
  bridgeRoadAlbedo: THREE.CanvasTexture;
  grassAlbedo: THREE.CanvasTexture;
  barrierStripe: THREE.CanvasTexture;
  awningStripe: THREE.CanvasTexture;
  windowTex: THREE.CanvasTexture;
  metroPosterTex: THREE.CanvasTexture;
  metroSignTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createRunnerTextures(maxAnisotropy: number): RunnerTextureSet {
  const rand = seededRand(8831);

  // 1. Sunny asphalt road with crisp dashed lane dividers & aggregate grain
  const [roadC, roadCtx] = makeCanvas(512, 512);
  roadCtx.fillStyle = '#4A515E';
  roadCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 60 + Math.floor(rand() * 34);
    roadCtx.fillStyle = `rgba(${v},${v + 3},${v + 10},0.48)`;
    roadCtx.fillRect(x, y, 2, 2);
  }
  // Subtle tire wear tracks in lanes
  roadCtx.fillStyle = 'rgba(28,32,40,0.22)';
  [85, 256, 427].forEach((cx) => {
    roadCtx.fillRect(cx - 26, 0, 14, 512);
    roadCtx.fillRect(cx + 12, 0, 14, 512);
  });
  // Edge curb warning stripes
  roadCtx.fillStyle = '#FFFDF5';
  roadCtx.fillRect(10, 0, 10, 512);
  roadCtx.fillRect(492, 0, 10, 512);
  // Crisp yellow-cream dashed lane lines
  roadCtx.fillStyle = '#FCD34D';
  for (let y = 0; y < 512; y += 64) {
    roadCtx.fillRect(166, y + 10, 10, 36);
    roadCtx.fillRect(336, y + 10, 10, 36);
  }
  const roadAlbedo = new THREE.CanvasTexture(roadC);
  roadAlbedo.colorSpace = THREE.SRGBColorSpace;
  roadAlbedo.wrapS = roadAlbedo.wrapT = THREE.RepeatWrapping;
  roadAlbedo.repeat.set(1, 2);
  roadAlbedo.anisotropy = maxAnisotropy;

  // 2. Underground metro floor: concrete + steel rails + yellow tactile warning borders
  const [mfC, mfCtx] = makeCanvas(512, 512);
  mfCtx.fillStyle = '#2F3640';
  mfCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    // Concrete sleepers
    mfCtx.fillStyle = y % 64 === 0 ? 'rgba(65,73,84,0.65)' : 'rgba(52,58,68,0.5)';
    mfCtx.fillRect(28, y + 4, 456, 12);
  }
  for (let i = 0; i < 4000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 35 + Math.floor(rand() * 35);
    mfCtx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.4)`;
    mfCtx.fillRect(x, y, 2, 2);
  }
  // Yellow tactile safety edges
  mfCtx.fillStyle = '#F5B82E';
  mfCtx.fillRect(8, 0, 18, 512);
  mfCtx.fillRect(486, 0, 18, 512);
  // Subtle glowing cyan/white guide dashes between lanes
  mfCtx.fillStyle = '#38BDF8';
  for (let y = 0; y < 512; y += 64) {
    mfCtx.fillRect(168, y + 14, 7, 28);
    mfCtx.fillRect(337, y + 14, 7, 28);
  }
  // Sleek steel rails in each lane
  mfCtx.fillStyle = '#8B9BB4';
  [85, 256, 427].forEach((cx) => {
    mfCtx.fillRect(cx - 28, 0, 5, 512);
    mfCtx.fillRect(cx + 23, 0, 5, 512);
  });
  const metroFloorAlbedo = new THREE.CanvasTexture(mfC);
  metroFloorAlbedo.colorSpace = THREE.SRGBColorSpace;
  metroFloorAlbedo.wrapS = metroFloorAlbedo.wrapT = THREE.RepeatWrapping;
  metroFloorAlbedo.repeat.set(1, 2);
  metroFloorAlbedo.anisotropy = maxAnisotropy;

  // 3. Underground subway ceramic tile wall texture
  const [mtC, mtCtx] = makeCanvas(512, 256);
  mtCtx.fillStyle = '#D5DCE4';
  mtCtx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 24) {
    const offset = (y / 24) % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 512; x += 48) {
      const shade = 205 + Math.floor(rand() * 28);
      mtCtx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
      mtCtx.fillRect(x + offset + 1, y + 1, 46, 22);
    }
  }
  // Iconic blue & teal metro route stripe band
  mtCtx.fillStyle = '#1E5F8A';
  mtCtx.fillRect(0, 108, 512, 24);
  mtCtx.fillStyle = '#2ECC71';
  mtCtx.fillRect(0, 132, 512, 8);
  // Subtle lower grime gradient
  const grime = mtCtx.createLinearGradient(0, 190, 0, 256);
  grime.addColorStop(0, 'rgba(38,44,54,0)');
  grime.addColorStop(1, 'rgba(38,44,54,0.45)');
  mtCtx.fillStyle = grime;
  mtCtx.fillRect(0, 190, 512, 66);
  const metroTileAlbedo = new THREE.CanvasTexture(mtC);
  metroTileAlbedo.colorSpace = THREE.SRGBColorSpace;
  metroTileAlbedo.wrapS = metroTileAlbedo.wrapT = THREE.RepeatWrapping;
  metroTileAlbedo.repeat.set(3, 1);
  metroTileAlbedo.anisotropy = maxAnisotropy;

  // 4. Sunset bridge deck texture
  const [brC, brCtx] = makeCanvas(512, 512);
  brCtx.fillStyle = '#5B5360';
  brCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 78 + Math.floor(rand() * 30);
    brCtx.fillStyle = `rgba(${v + 8},${v},${v + 12},0.42)`;
    brCtx.fillRect(x, y, 2, 2);
  }
  // Warm cream lane edges & gold dashes
  brCtx.fillStyle = '#FDE68A';
  brCtx.fillRect(10, 0, 10, 512);
  brCtx.fillRect(492, 0, 10, 512);
  brCtx.fillStyle = '#FDBA74';
  for (let y = 0; y < 512; y += 64) {
    brCtx.fillRect(166, y + 10, 10, 36);
    brCtx.fillRect(336, y + 10, 10, 36);
  }
  const bridgeRoadAlbedo = new THREE.CanvasTexture(brC);
  bridgeRoadAlbedo.colorSpace = THREE.SRGBColorSpace;
  bridgeRoadAlbedo.wrapS = bridgeRoadAlbedo.wrapT = THREE.RepeatWrapping;
  bridgeRoadAlbedo.repeat.set(1, 2);
  bridgeRoadAlbedo.anisotropy = maxAnisotropy;

  // 5. Lush sidewalk park grass texture
  const [grC, grCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#62A84C';
  grCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    grCtx.fillStyle = (y / 32) % 2 === 0 ? 'rgba(116,184,88,0.34)' : 'rgba(68,128,52,0.22)';
    grCtx.fillRect(0, y, 256, 32);
  }
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    grCtx.fillStyle = rand() > 0.5 ? 'rgba(155,215,112,0.45)' : 'rgba(56,112,44,0.4)';
    grCtx.fillRect(x, y, 3, 5);
  }
  // Tiny pastel meadow flowers
  const flColors = ['#FFF8DC', '#FBCFE8', '#FDE68A'];
  for (let i = 0; i < 28; i++) {
    grCtx.fillStyle = flColors[i % flColors.length];
    grCtx.beginPath();
    grCtx.arc(rand() * 256, rand() * 256, 2.2, 0, Math.PI * 2);
    grCtx.fill();
  }
  const grassAlbedo = new THREE.CanvasTexture(grC);
  grassAlbedo.colorSpace = THREE.SRGBColorSpace;
  grassAlbedo.wrapS = grassAlbedo.wrapT = THREE.RepeatWrapping;
  grassAlbedo.repeat.set(2, 6);
  grassAlbedo.anisotropy = maxAnisotropy;

  // 6. Crisp diagonal coral/white caution barrier stripe
  const [bsC, bsCtx] = makeCanvas(256, 128);
  bsCtx.fillStyle = '#FFFDF9';
  bsCtx.fillRect(0, 0, 256, 128);
  bsCtx.fillStyle = '#E84A38';
  for (let i = -128; i < 384; i += 44) {
    bsCtx.beginPath();
    bsCtx.moveTo(i, 0);
    bsCtx.lineTo(i + 22, 0);
    bsCtx.lineTo(i - 22, 128);
    bsCtx.lineTo(i - 44, 128);
    bsCtx.closePath();
    bsCtx.fill();
  }
  const barrierStripe = new THREE.CanvasTexture(bsC);
  barrierStripe.colorSpace = THREE.SRGBColorSpace;
  barrierStripe.wrapS = barrierStripe.wrapT = THREE.RepeatWrapping;

  // 7. Bright cafe/market striped awning texture
  const [awC, awCtx] = makeCanvas(256, 128);
  for (let i = 0; i < 8; i++) {
    awCtx.fillStyle = i % 2 === 0 ? '#E85D4F' : '#FFF8EB';
    awCtx.fillRect(i * 32, 0, 32, 128);
  }
  const awningStripe = new THREE.CanvasTexture(awC);
  awningStripe.colorSpace = THREE.SRGBColorSpace;

  // 8. Facade window texture
  const [winC, winCtx] = makeCanvas(128, 128);
  winCtx.fillStyle = '#335E7D';
  winCtx.fillRect(0, 0, 128, 128);
  const wGrad = winCtx.createLinearGradient(0, 0, 128, 128);
  wGrad.addColorStop(0, '#9AD9F8');
  wGrad.addColorStop(0.5, '#5DA9D6');
  wGrad.addColorStop(1, '#316288');
  winCtx.fillStyle = wGrad;
  winCtx.fillRect(8, 8, 112, 112);
  winCtx.fillStyle = '#FFFDF9';
  winCtx.fillRect(0, 58, 128, 10);
  winCtx.fillRect(58, 0, 10, 128);
  const windowTex = new THREE.CanvasTexture(winC);
  windowTex.colorSpace = THREE.SRGBColorSpace;

  // 9. Metro illuminated wall poster
  const [mpC, mpCtx] = makeCanvas(256, 160);
  mpCtx.fillStyle = '#0F172A';
  mpCtx.fillRect(0, 0, 256, 160);
  const pGrad = mpCtx.createLinearGradient(12, 12, 244, 148);
  pGrad.addColorStop(0, '#38BDF8');
  pGrad.addColorStop(1, '#34D399');
  mpCtx.fillStyle = pGrad;
  mpCtx.fillRect(10, 10, 236, 140);
  mpCtx.fillStyle = '#0F172A';
  mpCtx.font = 'bold 28px sans-serif';
  mpCtx.textAlign = 'center';
  mpCtx.fillText('MINUM AIR', 128, 72);
  mpCtx.fillStyle = '#FFFDF9';
  mpCtx.font = 'bold 20px sans-serif';
  mpCtx.fillText('SEHAT SETIAP HARI', 128, 108);
  const metroPosterTex = new THREE.CanvasTexture(mpC);
  metroPosterTex.colorSpace = THREE.SRGBColorSpace;

  // 10. Overhead metro directional sign texture
  const [msC, msCtx] = makeCanvas(256, 96);
  msCtx.fillStyle = '#1E293B';
  msCtx.fillRect(0, 0, 256, 96);
  msCtx.fillStyle = '#38BDF8';
  msCtx.fillRect(0, 0, 256, 10);
  msCtx.fillStyle = '#F8FAFC';
  msCtx.font = 'bold 34px sans-serif';
  msCtx.textAlign = 'center';
  msCtx.fillText('BAWAH TANAH', 128, 60);
  const metroSignTex = new THREE.CanvasTexture(msC);
  metroSignTex.colorSpace = THREE.SRGBColorSpace;

  return {
    roadAlbedo,
    metroFloorAlbedo,
    metroTileAlbedo,
    bridgeRoadAlbedo,
    grassAlbedo,
    barrierStripe,
    awningStripe,
    windowTex,
    metroPosterTex,
    metroSignTex,
    dispose: () => {
      roadAlbedo.dispose();
      metroFloorAlbedo.dispose();
      metroTileAlbedo.dispose();
      bridgeRoadAlbedo.dispose();
      grassAlbedo.dispose();
      barrierStripe.dispose();
      awningStripe.dispose();
      windowTex.dispose();
      metroPosterTex.dispose();
      metroSignTex.dispose();
    },
  };
}

export function createSunnySkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(165, 32, 20);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const topCol = new THREE.Color('#479BE8');
  const midCol = new THREE.Color('#9ED8FF');
  const horCol = new THREE.Color('#FFF5DE');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = Math.max(0, pos.getY(i) / 165);
    if (y < 0.35) {
      tmp.copy(horCol).lerp(midCol, y / 0.35);
    } else {
      tmp.copy(midCol).lerp(topCol, (y - 0.35) / 0.65);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
}

export function createSunsetSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(163, 32, 20);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const topCol = new THREE.Color('#3B3F72');
  const midCol = new THREE.Color('#D46E78');
  const horCol = new THREE.Color('#FFD08A');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = Math.max(0, pos.getY(i) / 163);
    if (y < 0.38) {
      tmp.copy(horCol).lerp(midCol, y / 0.38);
    } else {
      tmp.copy(midCol).lerp(topCol, (y - 0.38) / 0.62);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
}

export function createCloudGroup(seed: number): THREE.Group {
  const rand = seededRand(seed);
  const group = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0,
    emissive: 0xdff2ff,
    emissiveIntensity: 0.25,
  });
  for (let i = 0; i < 12; i++) {
    const cl = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < puffs; j++) {
      const r = 1.6 + rand() * 1.4;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
      puff.position.set((j - puffs / 2) * 1.75, (rand() - 0.5) * 0.6, (rand() - 0.5) * 1.0);
      puff.scale.set(1.25, 0.72, 0.95);
      cl.add(puff);
    }
    cl.position.set((rand() - 0.5) * 86, 17 + rand() * 13, -18 - i * 9);
    group.add(cl);
  }

  // Cheerful hot-air balloons drifting far above the skyline!
  const balloonColors = [0xff6b57, 0xfbbf24, 0x38bdf8];
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.85 });
  for (let b = 0; b < 3; b++) {
    const bal = new THREE.Group();
    const env = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 16, 14),
      new THREE.MeshStandardMaterial({ color: balloonColors[b], roughness: 0.55 })
    );
    env.scale.set(1, 1.18, 1);
    bal.add(env);

    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(1.98, 0.2, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.5 })
    );
    stripe.rotation.x = Math.PI / 2;
    bal.add(stripe);

    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.95), basketMat);
    basket.position.y = -3.2;
    bal.add(basket);

    bal.position.set((b - 1) * 26 + (rand() - 0.5) * 8, 22 + b * 2.5, -52 - b * 22);
    group.add(bal);
  }
  return group;
}

function createParkedCar(colorHex: number, enableShadows: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a52,
    roughness: 0.12,
    metalness: 0.6,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.85 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.28 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.74, 3.6), bodyMat);
  chassis.position.y = 0.64;
  chassis.castShadow = enableShadows;
  chassis.receiveShadow = enableShadows;
  g.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.64, 1.9), bodyMat);
  cabin.position.set(0, 1.28, -0.15);
  cabin.castShadow = enableShadows;
  g.add(cabin);

  const windFront = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.46, 0.08), glassMat);
  windFront.position.set(0, 1.25, 0.8);
  g.add(windFront);

  const windBack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.46, 0.08), glassMat);
  windBack.position.set(0, 1.25, -1.1);
  g.add(windBack);

  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
  [-0.54, 0.54].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
    hl.position.set(x, 0.68, 1.81);
    g.add(hl);
  });

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  [-0.54, 0.54].forEach((x) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.08), tailMat);
    tl.position.set(x, 0.68, -1.81);
    g.add(tl);
  });

  [
    [-0.84, 1.05],
    [0.84, 1.05],
    [-0.84, -1.05],
    [0.84, -1.05],
  ].forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.34, wz);
    g.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 10), hubMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, 0.34, wz);
    g.add(hub);
  });
  return g;
}

function createCafeStall(awningTex: THREE.CanvasTexture, sideColor: number, enableShadows: boolean): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.15, 3.2),
    new THREE.MeshStandardMaterial({ color: sideColor, roughness: 0.72 })
  );
  base.position.y = 0.58;
  base.castShadow = enableShadows;
  base.receiveShadow = enableShadows;
  g.add(base);

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.14, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xfef3e2, roughness: 0.5 })
  );
  counter.position.y = 1.2;
  g.add(counter);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, metalness: 0.4, roughness: 0.55 });
  [-1.15, 1.15].forEach((x) => {
    [-1.4, 1.4].forEach((z) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.75, 8), poleMat);
      pole.position.set(x, 2.08, z);
      g.add(pole);
    });
  });

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.18, 3.6),
    new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.78 })
  );
  awning.position.set(0, 2.95, 0);
  awning.rotation.z = 0.08;
  awning.castShadow = enableShadows;
  g.add(awning);

  const menu = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.9, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, emissive: 0x1e3a52, emissiveIntensity: 0.35 })
  );
  menu.position.set(1.18, 2.15, 0);
  g.add(menu);

  return g;
}

function createBuntingArch(sideX: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const flagColors = [0xff6b57, 0xfbbf24, 0x34d399, 0x38bdf8, 0xf472b6];
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, sideX * 2, 6),
    new THREE.MeshStandardMaterial({ color: 0x2c3440, roughness: 0.8 })
  );
  cord.rotation.z = Math.PI / 2;
  cord.position.set(0, y, z);
  g.add(cord);

  const count = 9;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const fx = -sideX + 1.2 + t * (sideX * 2 - 2.4);
    const sag = Math.sin(t * Math.PI) * 0.65;
    const flag = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.56, 3),
      new THREE.MeshStandardMaterial({ color: flagColors[i % flagColors.length], roughness: 0.65 })
    );
    flag.rotation.x = Math.PI;
    flag.position.set(fx, y - sag - 0.28, z);
    g.add(flag);
  }
  return g;
}

function createTreeGroup(rand: () => number, enableShadows: boolean, foliagePalette: number[]): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.36, 2.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.92 })
  );
  trunk.position.y = 1.3;
  trunk.castShadow = enableShadows;
  g.add(trunk);

  const mat = new THREE.MeshStandardMaterial({
    color: foliagePalette[Math.floor(rand() * foliagePalette.length)],
    roughness: 0.78,
  });
  const top1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 1), mat);
  top1.position.set(0, 3.3, 0);
  top1.castShadow = enableShadows;
  g.add(top1);

  const top2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.02, 1), mat);
  top2.position.set((rand() - 0.5) * 1.1, 2.8, (rand() - 0.5) * 0.9);
  g.add(top2);

  const top3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.88, 1), mat);
  top3.position.set((rand() - 0.5) * 0.9, 3.9, (rand() - 0.5) * 0.7);
  g.add(top3);
  return g;
}

export interface RunnerEnvironmentSet {
  cityChunks: THREE.Group[];
  undergroundChunks: THREE.Group[];
  sunsetChunks: THREE.Group[];
  portalArch: THREE.Group;
  hills: THREE.Group;
}

export function createRunnerEnvironment(
  textures: RunnerTextureSet,
  enableShadows: boolean
): RunnerEnvironmentSet {
  const rand = seededRand(5052);
  const roadWidth = LANE_WIDTH * 3 + 1.5;

  const housePalette = [0xfef1d6, 0xfbd5cb, 0xd8f0dc, 0xdbeafe, 0xfde68a, 0xede9fe];
  const roofPalette = [0xc2543e, 0x527a57, 0x4b7496, 0xb8753e];
  const carPalette = [0xef4444, 0x3b82f6, 0xfbbf24, 0x10b981, 0xf97316, 0xfdf2f8];
  const cityFoliage = [0x4c9e47, 0x62b453, 0x3e8842];
  const sunsetFoliage = [0x3d7b5a, 0x6c8e4b, 0xb86f3f];

  const curbMat = new THREE.MeshStandardMaterial({ color: 0xc8bba6, roughness: 0.88 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xd8cbb6, roughness: 0.9 });
  const grassMat = new THREE.MeshStandardMaterial({ map: textures.grassAlbedo, roughness: 0.92 });
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.58, roughness: 0.36 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
  const warmBulbMat = new THREE.MeshBasicMaterial({ color: 0xffc66d });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x9c6239, roughness: 0.82 });
  const winMat = new THREE.MeshStandardMaterial({ map: textures.windowTex, roughness: 0.18, metalness: 0.28 });

  const cityChunks: THREE.Group[] = [];
  const undergroundChunks: THREE.Group[] = [];
  const sunsetChunks: THREE.Group[] = [];

  // Shared road materials per biome
  const cityRoadMat = new THREE.MeshStandardMaterial({ map: textures.roadAlbedo, roughness: 0.84 });
  const metroRoadMat = new THREE.MeshStandardMaterial({ map: textures.metroFloorAlbedo, roughness: 0.72, metalness: 0.18 });
  const metroWallMat = new THREE.MeshStandardMaterial({ map: textures.metroTileAlbedo, roughness: 0.42, metalness: 0.08 });
  const metroCeilingMat = new THREE.MeshStandardMaterial({ color: 0x2a313c, roughness: 0.82, metalness: 0.12 });
  const metroStripMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff });
  const metroWarnMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.45 });
  const metroPosterMat = new THREE.MeshBasicMaterial({ map: textures.metroPosterTex });
  const metroPillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.28 });

  const bridgeRoadMat = new THREE.MeshStandardMaterial({ map: textures.bridgeRoadAlbedo, roughness: 0.78 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2e5b7d,
    roughness: 0.14,
    metalness: 0.55,
    emissive: 0x422a40,
    emissiveIntensity: 0.28,
  });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4a3d4d, metalness: 0.65, roughness: 0.35 });

  for (let i = 0; i < CHUNK_COUNT; i++) {
    // ── 1. CITY CHUNK (lively neighborhood + cafes + parked cars + bunting + skyline) ──
    const city = new THREE.Group();
    const road = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, CHUNK_LENGTH + 0.05), cityRoadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = enableShadows;
    city.add(road);

    for (const side of [-1, 1] as const) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, CHUNK_LENGTH + 0.05), curbMat);
      curb.position.set(side * (roadWidth / 2 + 0.3), 0.12, 0);
      curb.receiveShadow = enableShadows;
      city.add(curb);

      const walk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, CHUNK_LENGTH + 0.05), sidewalkMat);
      walk.position.set(side * (roadWidth / 2 + 2.3), 0.1, 0);
      walk.receiveShadow = enableShadows;
      city.add(walk);

      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(24, CHUNK_LENGTH + 0.05), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(side * (roadWidth / 2 + 16), 0.03, 0);
      lawn.receiveShadow = enableShadows;
      city.add(lawn);

      // Houses / Townhouses
      for (let h = 0; h < 2; h++) {
        const hw = 4.6 + rand() * 1.6;
        const hh = 5.4 + rand() * 4.8;
        const hd = 6.2 + rand() * 2.0;
        const hx = side * (roadWidth / 2 + 7.2 + rand() * 1.4);
        const hz = -6.5 + h * 13;

        const house = new THREE.Group();
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(hw, hh, hd),
          new THREE.MeshStandardMaterial({
            color: housePalette[Math.floor(rand() * housePalette.length)],
            roughness: 0.78,
          })
        );
        wall.position.y = hh / 2;
        wall.castShadow = enableShadows;
        wall.receiveShadow = enableShadows;
        house.add(wall);

        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(Math.max(hw, hd) * 0.72, 2.4, 4),
          new THREE.MeshStandardMaterial({
            color: roofPalette[Math.floor(rand() * roofPalette.length)],
            roughness: 0.72,
          })
        );
        roof.rotation.y = Math.PI / 4;
        roof.position.y = hh + 1.2;
        roof.castShadow = enableShadows;
        house.add(roof);

        const door = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.85, 1.05),
          new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.7 })
        );
        door.position.set(-side * (hw / 2 + 0.03), 0.92, 0);
        house.add(door);

        [-1.4, 1.4].forEach((wz) => {
          const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 1.15), winMat);
          w1.position.set(-side * (hw / 2 + 0.03), 3.1, wz);
          house.add(w1);
          if (hh > 7.2) {
            const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 1.15), winMat);
            w2.position.set(-side * (hw / 2 + 0.03), 5.6, wz);
            house.add(w2);
          }
        });

        house.position.set(hx, 0, hz);
        city.add(house);
      }

      // Lively sidewalk cafe stall OR parked colorful car (never both overlapping!)
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        const stall = createCafeStall(
          textures.awningStripe,
          housePalette[Math.floor(rand() * housePalette.length)],
          enableShadows
        );
        stall.position.set(side * (roadWidth / 2 + 3.0), 0.2, -3 + (rand() - 0.5) * 4);
        if (side > 0) stall.rotation.y = Math.PI;
        city.add(stall);
      } else {
        const car = createParkedCar(carPalette[(i * 2 + (side > 0 ? 1 : 0)) % carPalette.length], enableShadows);
        car.position.set(side * (roadWidth / 2 + 2.3), 0.2, 4.5 + (rand() - 0.5) * 4);
        city.add(car);
      }

      // Park bench on sidewalk
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 1.6), benchMat);
      seat.position.y = 0.48;
      bench.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 1.6), benchMat);
      back.position.set(side * 0.24, 0.74, 0);
      bench.add(back);
      bench.position.set(side * (roadWidth / 2 + 1.35), 0.2, -8.5);
      city.add(bench);

      // Tall distant skyline towers behind houses
      for (let t = 0; t < 2; t++) {
        const th = 14 + rand() * 18;
        const tw = 5.5 + rand() * 3.5;
        const td = 6.5 + rand() * 3.5;
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(tw, th, td),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0xaec6dd : 0xc5d5e6,
            roughness: 0.65,
            metalness: 0.18,
          })
        );
        tower.position.set(side * (roadWidth / 2 + 20 + rand() * 6), th / 2, -6 + t * 13);
        city.add(tower);
      }

      // Street trees
      for (const tz of [-10.5, 1.5, 10.5]) {
        const tree = createTreeGroup(rand, enableShadows, cityFoliage);
        tree.position.set(side * (roadWidth / 2 + 3.8 + rand() * 0.8), 0, tz);
        city.add(tree);
      }

      // Street lamps
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8), lampPoleMat);
      pole.position.y = 2.6;
      lamp.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.12), lampPoleMat);
      arm.position.set(-side * 0.55, 5.1, 0);
      lamp.add(arm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bulbMat);
      bulb.position.set(-side * 1.0, 4.95, 0);
      lamp.add(bulb);
      lamp.position.set(side * (roadWidth / 2 + 0.9), 0.1, 0);
      city.add(lamp);
    }

    // Overhead fluttering bunting garlands high above chase camera sightline on alternating city chunks
    if (i % 2 === 0) {
      city.add(createBuntingArch(roadWidth / 2 + 0.95, 7.25, -2));
      for (const side of [-1, 1] as const) {
        const bPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7.45, 8), lampPoleMat);
        bPole.position.set(side * (roadWidth / 2 + 0.95), 3.72, -2);
        city.add(bPole);
      }
    }
    city.position.z = -i * CHUNK_LENGTH;
    cityChunks.push(city);

    // ── 2. UNDERGROUND / BAWAH TANAH METRO CHUNK ──
    const metro = new THREE.Group();
    const mFloor = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth + 1.2, CHUNK_LENGTH + 0.05), metroRoadMat);
    mFloor.rotation.x = -Math.PI / 2;
    mFloor.receiveShadow = enableShadows;
    metro.add(mFloor);

    // Left & right ceramic tiled tunnel walls
    for (const side of [-1, 1] as const) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.6, CHUNK_LENGTH + 0.05), metroWallMat);
      wall.position.set(side * (roadWidth / 2 + 0.95), 2.8, 0);
      metro.add(wall);

      // Platform walkway strip along walls
      const plat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, CHUNK_LENGTH + 0.05), metroPillarMat);
      plat.position.set(side * (roadWidth / 2 + 0.45), 0.18, 0);
      metro.add(plat);

      // Structural tunnel pillars with yellow hazard bases
      for (const pz of [-8.5, 4.5]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.9, 0.8), metroPillarMat);
        pil.position.set(side * (roadWidth / 2 + 0.42), 2.95, pz);
        metro.add(pil);

        const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.86), metroWarnMat);
        base.position.set(side * (roadWidth / 2 + 0.42), 0.5, pz);
        metro.add(base);
      }

      // Glowing illuminated metro poster lightbox on wall
      const poster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 3.2), metroPosterMat);
      poster.position.set(side * (roadWidth / 2 + 0.44), 2.55, -2.0);
      metro.add(poster);

      // Overhead steel ventilation pipe running along side ceiling
      const sidePipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, CHUNK_LENGTH + 0.05, 10),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.32 })
      );
      sidePipe.rotation.x = Math.PI / 2;
      sidePipe.position.set(side * (roadWidth / 2 - 0.15), 5.2, 0);
      metro.add(sidePipe);
    }

    // Arched concrete tunnel vault ceiling enclosing the scene!
    const archGeo = new THREE.CylinderGeometry(roadWidth / 2 + 1.4, roadWidth / 2 + 1.4, CHUNK_LENGTH + 0.05, 20, 1, true, 0, Math.PI);
    archGeo.rotateX(Math.PI / 2);
    archGeo.rotateZ(Math.PI / 2);
    const arch = new THREE.Mesh(archGeo, metroCeilingMat);
    arch.scale.set(1, 0.58, 1);
    metroCeilingMat.side = THREE.DoubleSide;
    arch.position.set(0, 4.9, 0);
    metro.add(arch);

    // Overhead bright LED strip light bars mounted inside the tunnel arch
    for (const lz of [-9, 0, 9]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 0.48), metroStripMat);
      strip.position.set(0, 7.65, lz);
      metro.add(strip);

      // Subtle glowing side strip accents
      for (const side of [-1, 1] as const) {
        const sLight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 2.2), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        sLight.position.set(side * (roadWidth / 2 + 0.38), 4.65, lz);
        metro.add(sLight);
      }
    }

    // Cross steel beam ribs framing tunnel depth
    for (const bz of [-12, 0]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(roadWidth / 2 + 0.65, 0.2, 8, 22, Math.PI), metroPillarMat);
      rib.position.set(0, 4.85, bz);
      rib.scale.set(1, 0.58, 1);
      metro.add(rib);
    }

    metro.position.z = -i * CHUNK_LENGTH;
    metro.visible = false;
    undergroundChunks.push(metro);

    // ── 3. SUNSET BRIDGE CHUNK (Jembatan Senja over shimmering water) ──
    const sunset = new THREE.Group();
    const bRoad = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, CHUNK_LENGTH + 0.05), bridgeRoadMat);
    bRoad.rotation.x = -Math.PI / 2;
    bRoad.receiveShadow = enableShadows;
    sunset.add(bRoad);

    // Shimmering twilight river water below on both sides
    for (const side of [-1, 1] as const) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, CHUNK_LENGTH + 0.05), curbMat);
      curb.position.set(side * (roadWidth / 2 + 0.45), 0.19, 0);
      sunset.add(curb);

      const river = new THREE.Mesh(new THREE.PlaneGeometry(54, CHUNK_LENGTH + 0.05), waterMat);
      river.rotation.x = -Math.PI / 2;
      river.position.set(side * (roadWidth / 2 + 27.5), -1.6, 0);
      sunset.add(river);

      // Steel bridge railing & posts
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, CHUNK_LENGTH + 0.05), railMat);
      topRail.position.set(side * (roadWidth / 2 + 0.85), 1.48, 0);
      sunset.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, CHUNK_LENGTH + 0.05), railMat);
      midRail.position.set(side * (roadWidth / 2 + 0.85), 0.92, 0);
      sunset.add(midRail);

      for (const rz of [-10, -3.5, 3.5, 10]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.22), railMat);
        post.position.set(side * (roadWidth / 2 + 0.85), 0.78, rz);
        sunset.add(post);
      }

      // Warm glowing lantern lamps
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.4, 8), railMat);
      pole.position.y = 2.7;
      lamp.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.12), railMat);
      arm.position.set(-side * 0.55, 5.3, 0);
      lamp.add(arm);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), warmBulbMat);
      lantern.position.set(-side * 1.0, 5.0, 0);
      lamp.add(lantern);
      lamp.position.set(side * (roadWidth / 2 + 0.85), 0.2, 0);
      sunset.add(lamp);

      // Decorative island planters along bridge outskirts
      if (i % 2 === 0) {
        const tree = createTreeGroup(rand, enableShadows, sunsetFoliage);
        tree.position.set(side * (roadWidth / 2 + 5.8), -0.8, 0);
        sunset.add(tree);
      }
    }

    // Dramatic bridge suspension arch cable overhead every other chunk
    if (i % 2 === 0) {
      const archBridge = new THREE.Mesh(
        new THREE.TorusGeometry(roadWidth / 2 + 1.0, 0.3, 10, 28, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xe05d52, metalness: 0.45, roughness: 0.4 })
      );
      archBridge.position.set(0, 0.2, 0);
      archBridge.scale.set(1, 1.35, 1);
      sunset.add(archBridge);
    }

    sunset.position.z = -i * CHUNK_LENGTH;
    sunset.visible = false;
    sunsetChunks.push(sunset);
  }

  // ── Dramatic Biome Transition Portal Arch (sweeps past hero on biome change!) ──
  const portalArch = new THREE.Group();
  const pMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.38 });
  for (const side of [-1, 1] as const) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.8), pMat);
    col.position.set(side * (roadWidth / 2 + 0.65), 3.1, 0);
    portalArch.add(col);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(roadWidth + 2.6, 1.35, 2.0), pMat);
  topBeam.position.set(0, 6.2, 0);
  portalArch.add(topBeam);

  const neonStrip = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth + 1.8, 0.22, 2.1),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  neonStrip.position.set(0, 5.46, 0);
  portalArch.add(neonStrip);

  const signBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.05),
    new THREE.MeshBasicMaterial({ map: textures.metroSignTex })
  );
  signBoard.position.set(0, 6.2, 1.03);
  portalArch.add(signBoard);
  portalArch.visible = false;

  // Distant rolling sunlit hills
  const hills = new THREE.Group();
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x74b76e, roughness: 0.96 });
  for (let i = 0; i < 8; i++) {
    const r = 18 + rand() * 14;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), hillMat);
    const angle = (i / 8) * Math.PI - Math.PI * 0.5;
    hill.position.set(Math.sin(angle) * 78, -r * 0.62, -98 - Math.cos(angle) * 20);
    hill.scale.set(1.5, 0.85, 1);
    hills.add(hill);
  }

  return { cityChunks, undergroundChunks, sunsetChunks, portalArch, hills };
}

export function createRunnerObstacleMesh(
  kind: ObstacleKind,
  textures: RunnerTextureSet,
  enableShadows: boolean,
  variant?: ObstacleVariant
): THREE.Group {
  const g = new THREE.Group();
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.58, roughness: 0.36 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  const redLight = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const chosen: ObstacleVariant =
    variant ?? (kind === 'low' ? 'barrier' : kind === 'high' ? 'awning' : 'cart');

  if (kind === 'low') {
    if (chosen === 'cone') {
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.4 });
      [-0.65, 0, 0.65].forEach((cx) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.88, 12), coneMat);
        cone.position.set(cx, 0.44, 0);
        cone.castShadow = enableShadows;
        g.add(cone);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.16, 12), stripeMat);
        band.position.set(cx, 0.5, 0);
        g.add(band);
      });
      const tape = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.16, 0.08),
        new THREE.MeshStandardMaterial({ map: textures.barrierStripe, roughness: 0.5 })
      );
      tape.position.set(0, 0.66, 0.18);
      g.add(tape);
      return g;
    }

    if (chosen === 'turnstile') {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.25 });
      [-0.95, 0.95].forEach((x) => {
        const unit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 1.0), bodyMat);
        unit.position.set(x, 0.48, 0);
        unit.castShadow = enableShadows;
        g.add(unit);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.06), redLight);
        led.position.set(x, 0.78, 0.51);
        g.add(led);
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      bar.position.set(0, 0.68, 0);
      g.add(bar);
      return g;
    }

    if (chosen === 'hydrant') {
      const redMat = new THREE.MeshPhysicalMaterial({ color: 0xd93a32, roughness: 0.34, clearcoat: 0.65 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.85, 14), redMat);
      body.position.y = 0.43;
      body.castShadow = enableShadows;
      g.add(body);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), redMat);
      cap.position.y = 0.85;
      g.add(cap);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.95, 10), darkSteel);
      nozzle.rotation.z = Math.PI / 2;
      nozzle.position.y = 0.56;
      g.add(nozzle);
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.62, 0.75),
        new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.82 })
      );
      crate.position.set(0.68, 0.31, 0);
      crate.castShadow = enableShadows;
      g.add(crate);
      return g;
    }

    // Default striped barrier
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.76, 0.24),
      new THREE.MeshStandardMaterial({ map: textures.barrierStripe, roughness: 0.48 })
    );
    board.position.y = 0.58;
    board.castShadow = enableShadows;
    g.add(board);
    [-0.86, 0.86].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.32), darkSteel);
      leg.position.set(x, 0.34, 0);
      leg.castShadow = enableShadows;
      g.add(leg);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), beaconMat);
      beacon.position.set(x, 1.04, 0);
      g.add(beacon);
    });
    return g;
  }

  if (kind === 'high') {
    [-1.08, 1.08].forEach((x) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.75, 10), darkSteel);
      post.position.set(x, 1.38, 0);
      post.castShadow = enableShadows;
      g.add(post);
    });

    if (chosen === 'pipe') {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 2.38, 14),
        new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.38 })
      );
      pipe.rotation.z = Math.PI / 2;
      pipe.position.y = 1.68;
      pipe.castShadow = enableShadows;
      g.add(pipe);
      const ring = new THREE.Mesh(
        new THREE.BoxGeometry(2.26, 0.34, 0.12),
        new THREE.MeshStandardMaterial({ map: textures.barrierStripe, roughness: 0.48 })
      );
      ring.position.set(0, 1.24, 0.34);
      g.add(ring);
      return g;
    }

    if (chosen === 'bunting') {
      g.add(createBuntingArch(1.12, 1.95, 0));
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.25, 0.22), darkSteel);
      beam.position.y = 2.55;
      g.add(beam);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.65, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48 })
      );
      sign.position.y = 1.72;
      g.add(sign);
      return g;
    }

    if (chosen === 'sign') {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 1.15, 0.24),
        new THREE.MeshStandardMaterial({ map: textures.metroSignTex, roughness: 0.4 })
      );
      board.position.y = 1.75;
      board.castShadow = enableShadows;
      g.add(board);
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.12, 0.28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      strip.position.y = 1.15;
      g.add(strip);
      return g;
    }

    // Default striped café awning
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.32, 1.22, 0.42),
      new THREE.MeshStandardMaterial({ map: textures.awningStripe, roughness: 0.56 })
    );
    awning.position.y = 1.75;
    awning.castShadow = enableShadows;
    g.add(awning);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.2, 0.48), new THREE.MeshStandardMaterial({ color: 0x1e3a52, roughness: 0.4 }));
    bar.position.y = 1.14;
    g.add(bar);
    return g;
  }

  // Tall obstacles: MUST switch lane!
  if (chosen === 'metro') {
    const trainMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.45, clearcoat: 0.8 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.55, 5.2), trainMat);
    body.position.y = 1.48;
    body.castShadow = enableShadows;
    g.add(body);

    const livery = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.45, 5.24), stripeMat);
    livery.position.y = 0.85;
    g.add(livery);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.92, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.7 })
    );
    windshield.position.set(0, 1.85, 2.61);
    g.add(windshield);

    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    [-0.68, 0.68].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), headMat);
      hl.position.set(x, 0.65, 2.62);
      g.add(hl);
    });
    const dest = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.26, 0.08), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    dest.position.set(0, 2.52, 2.61);
    g.add(dest);
    return g;
  }

  if (chosen === 'van') {
    const colors = [0x60a5fa, 0xfb7185, 0xfbbf24, 0x34d399];
    const vanMat = new THREE.MeshPhysicalMaterial({
      color: colors[Math.floor(Math.random() * colors.length)],
      roughness: 0.26,
      metalness: 0.28,
      clearcoat: 0.85,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.9, 3.6), vanMat);
    body.position.y = 1.25;
    body.castShadow = enableShadows;
    g.add(body);
    const wind = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.72, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x1e3a52, roughness: 0.1, metalness: 0.65 })
    );
    wind.position.set(0, 1.62, 1.81);
    g.add(wind);
    [-0.62, 0.62].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff8d6 }));
      hl.position.set(x, 0.75, 1.81);
      g.add(hl);
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });
    [
      [-0.95, 1.1],
      [0.95, 1.1],
      [-0.95, -1.1],
      [0.95, -1.1],
    ].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 12), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.35, wz);
      g.add(wheel);
    });
    return g;
  }

  if (chosen === 'scaffold') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.4, roughness: 0.45 });
    [-0.95, 0.95].forEach((x) => {
      [-0.7, 0.7].forEach((z) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.75, 0.14), frameMat);
        leg.position.set(x, 1.38, z);
        leg.castShadow = enableShadows;
        g.add(leg);
      });
    });
    [0.9, 1.9, 2.7].forEach((y) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 1.55), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 }));
      plank.position.y = y;
      g.add(plank);
    });
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.56, 0.12),
      new THREE.MeshStandardMaterial({ map: textures.barrierStripe, roughness: 0.45 })
    );
    sign.position.set(0, 1.4, 0.78);
    g.add(sign);
    return g;
  }

  // Default tall street food / delivery cart
  const cartBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 1.72, 1.45),
    new THREE.MeshStandardMaterial({ color: 0xe69a5c, roughness: 0.76 })
  );
  cartBody.position.y = 1.02;
  cartBody.castShadow = enableShadows;
  g.add(cartBody);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(2.12, 0.24, 1.65),
    new THREE.MeshStandardMaterial({ map: textures.awningStripe, roughness: 0.55 })
  );
  roof.position.y = 2.58;
  roof.castShadow = enableShadows;
  g.add(roof);

  [-0.86, 0.86].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.88, 8), darkSteel);
    leg.position.set(x, 2.15, 0.6);
    g.add(leg);
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.2, 14),
      new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.85 })
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.32, 0);
    g.add(wheel);
  });
  return g;
}

export function createRunnerCollectibleMesh(kind: CollectibleKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'coin') {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.11, 20),
      new THREE.MeshStandardMaterial({
        color: 0xffd045,
        metalness: 0.9,
        roughness: 0.18,
        emissive: 0x704a00,
        emissiveIntensity: 0.38,
      })
    );
    coin.rotation.z = Math.PI / 2;
    g.add(coin);
    return g;
  }
  if (kind === 'water') {
    const drop = new THREE.Mesh(
      new THREE.SphereGeometry(0.33, 14, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.08,
        clearcoat: 1.0,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.3,
      })
    );
    drop.scale.set(0.85, 1.18, 0.85);
    g.add(drop);
    return g;
  }
  if (kind === 'fiber') {
    const leaf = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0x4ade80,
        roughness: 0.28,
        clearcoat: 0.65,
        emissive: 0x166534,
        emissiveIntensity: 0.28,
      })
    );
    leaf.scale.set(1.15, 0.95, 0.72);
    g.add(leaf);
    return g;
  }
  if (kind === 'magnet') {
    const u = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.11, 10, 20, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.45, roughness: 0.25 })
    );
    u.rotation.z = Math.PI;
    g.add(u);
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
    [-0.3, 0.3].forEach((x) => {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), tipMat);
      tip.position.set(x, 0.04, 0);
      g.add(tip);
    });
    return g;
  }
  if (kind === 'turbo') {
    // Glowing golden-coral rocket jet power-up!
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.26, 0.72, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0xf97316,
        metalness: 0.45,
        roughness: 0.22,
        clearcoat: 0.9,
        emissive: 0x9a3412,
        emissiveIntensity: 0.45,
      })
    );
    g.add(body);
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.34, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.7, roughness: 0.2 })
    );
    nose.position.y = 0.52;
    g.add(nose);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.42, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    flame.rotation.x = Math.PI;
    flame.position.y = -0.52;
    g.add(flame);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
    return g;
  }
  // Shield bubble
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.07, 10, 22),
    new THREE.MeshBasicMaterial({ color: 0x7ef2d4 })
  );
  g.add(ring);
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 14, 12),
    new THREE.MeshPhysicalMaterial({ color: 0x34d399, clearcoat: 1.0, roughness: 0.1 })
  );
  g.add(core);
  return g;
}

/**
 * Multi-part procedural 3D outfits attached directly to hero.bodyGroup
 * (visible both from front on Title Screen and from back during gameplay!).
 */
export function createOutfitAccessory(outfitId: RunnerOutfitId): THREE.Group {
  const g = new THREE.Group();
  if (outfitId === 'default') return g;

  if (outfitId === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0x4e7c51, roughness: 0.65 });
    const brimMat = new THREE.MeshStandardMaterial({ color: 0xf5ead6, roughness: 0.55 });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      capMat
    );
    dome.position.set(0, 1.18, 0.02);
    g.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.07, 18, 1, false, -0.9, 1.8), brimMat);
    brim.position.set(0, 1.19, 0.25);
    brim.rotation.x = 0.12;
    g.add(brim);
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), brimMat);
    btn.position.set(0, 1.66, 0.02);
    g.add(btn);
    return g;
  }

  if (outfitId === 'sunglasses') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.22, metalness: 0.5 });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.06,
      metalness: 0.85,
      clearcoat: 1.0,
    });
    [-0.29, 0.29].forEach((x) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.1), frameMat);
      frame.position.set(x, 0.72, 0.96);
      g.add(frame);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.21, 0.11), lensMat);
      lens.position.set(x, 0.72, 0.97);
      g.add(lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.09), frameMat);
    bridge.position.set(0, 0.76, 0.97);
    g.add(bridge);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.04, 8, 28), frameMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0.74, 0.24);
    g.add(strap);
    return g;
  }

  if (outfitId === 'scarf') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd4483b, roughness: 0.82 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5c962, roughness: 0.7 });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.13, 12, 32), redMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, 0.42, 0.04);
    g.add(wrap);
    // Trailing fluttering tails on back (-Z), cleanly clear of the wide base ring
    [-0.18, 0.18].forEach((x, idx) => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.09), redMat);
      tail.position.set(x, 0.48 - idx * 0.06, -1.02 - idx * 0.04);
      tail.rotation.x = 0.42;
      tail.rotation.z = idx === 0 ? -0.14 : 0.16;
      g.add(tail);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.11, 0.1), goldMat);
      trim.position.set(x, 0.18 - idx * 0.06, -1.16 - idx * 0.04);
      trim.rotation.x = 0.42;
      g.add(trim);
    });
    return g;
  }

  if (outfitId === 'headphones') {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.4 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.075, 10, 28, Math.PI), bandMat);
    arch.position.set(0, 0.82, 0.04);
    g.add(arch);
    [-0.74, 0.74].forEach((x) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 16), bandMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(x, 0.78, 0.04);
      g.add(cup);
      const led = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 18), glowMat);
      led.rotation.y = Math.PI / 2;
      led.position.set(x + (x > 0 ? 0.09 : -0.09), 0.78, 0.04);
      g.add(led);
    });
    return g;
  }

  if (outfitId === 'cape') {
    const capeMat = new THREE.MeshStandardMaterial({ color: 0xb9333e, roughness: 0.72, side: THREE.DoubleSide });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.78, roughness: 0.25 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.065, 10, 28), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.62, 0.02);
    g.add(collar);
    // Sweeping back cape panel angled cleanly outside the base swirl ring!
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.05, 0.08), capeMat);
    sheet.position.set(0, 0.52, -0.96);
    sheet.rotation.x = 0.46;
    g.add(sheet);
    const hem = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.11, 0.09), goldMat);
    hem.position.set(0, 0.06, -1.19);
    hem.rotation.x = 0.46;
    g.add(hem);
    return g;
  }

  if (outfitId === 'crown') {
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xeab308,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.8,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.36, 0.28, 18), goldMat);
    base.position.set(0, 1.48, 0);
    g.add(base);
    const gemColors = [0x10b981, 0xef4444, 0x38bdf8, 0xef4444, 0x10b981];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.31, 6), goldMat);
      spike.position.set(Math.cos(a) * 0.35, 1.74, Math.sin(a) * 0.35);
      g.add(spike);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(0.072, 10, 8),
        new THREE.MeshBasicMaterial({ color: gemColors[i] })
      );
      gem.position.set(Math.cos(a) * 0.4, 1.48, Math.sin(a) * 0.4);
      g.add(gem);
    }
    return g;
  }

  // Jetpack Turbo!
  const tankMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.24, clearcoat: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.4 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.2), darkMat);
  backPlate.position.set(0, 0.78, -0.9);
  g.add(backPlate);
  [-0.26, 0.26].forEach((x) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.74, 14), tankMat);
    tank.position.set(x, 0.76, -1.04);
    g.add(tank);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }));
    cap.position.set(x, 1.12, -1.04);
    g.add(cap);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 10), glowMat);
    flame.rotation.x = Math.PI;
    flame.position.set(x, 0.24, -1.04);
    g.add(flame);
  });
  return g;
}

export function disposeRunnerEnvironment(env: RunnerEnvironmentSet): void {
  const roots = [...env.cityChunks, ...env.undergroundChunks, ...env.sunsetChunks, env.portalArch, env.hills];
  roots.forEach((root) => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
      }
    });
  });
}
