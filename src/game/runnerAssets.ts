import * as THREE from 'three';
import { CHUNK_LENGTH, LANE_WIDTH, type CollectibleKind, type ObstacleKind } from './runnerLogic';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export interface RunnerTextureSet {
  roadAlbedo: THREE.CanvasTexture;
  grassAlbedo: THREE.CanvasTexture;
  barrierStripe: THREE.CanvasTexture;
  awningStripe: THREE.CanvasTexture;
  windowTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createRunnerTextures(maxAnisotropy: number): RunnerTextureSet {
  const rand = seededRand(88211);

  // 1. Crisp sunlit 3-lane boulevard texture
  const [rc, rctx] = makeCanvas(512, 512);
  rctx.fillStyle = '#606875';
  rctx.fillRect(0, 0, 512, 512);

  // Subtle sunny asphalt speckle
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 86 + Math.floor(rand() * 34);
    rctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, 0.35)`;
    rctx.fillRect(x, y, 2, 2);
  }

  // Slight worn brightness along the 3 lane centers
  const laneCenters = [85, 256, 427];
  laneCenters.forEach((cx) => {
    const g = rctx.createLinearGradient(cx - 58, 0, cx + 58, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,248,232,0.085)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    rctx.fillStyle = g;
    rctx.fillRect(cx - 58, 0, 116, 512);
  });

  // Warm cream edge lines
  rctx.fillStyle = '#F7F1E3';
  rctx.fillRect(10, 0, 10, 512);
  rctx.fillRect(492, 0, 10, 512);

  // Crisp dashed lane dividers (between lanes 0-1 and 1-2)
  rctx.fillStyle = '#FFF8E6';
  const divXs = [168, 338];
  for (const dx of divXs) {
    for (let y = 12; y < 512; y += 64) {
      rctx.fillRect(dx, y, 9, 34);
    }
  }

  const roadAlbedo = new THREE.CanvasTexture(rc);
  roadAlbedo.colorSpace = THREE.SRGBColorSpace;
  roadAlbedo.wrapS = THREE.ClampToEdgeWrapping;
  roadAlbedo.wrapT = THREE.RepeatWrapping;
  roadAlbedo.repeat.set(1, 2.5);
  roadAlbedo.anisotropy = maxAnisotropy;

  // 2. Sunny mowed-stripe park lawn
  const [gc, gctx] = makeCanvas(256, 256);
  for (let i = 0; i < 4; i++) {
    gctx.fillStyle = i % 2 === 0 ? '#6CB359' : '#5DA34C';
    gctx.fillRect(0, i * 64, 256, 64);
  }
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    gctx.fillStyle = rand() > 0.5 ? 'rgba(165, 222, 128, 0.25)' : 'rgba(62, 112, 50, 0.22)';
    gctx.fillRect(x, y, 2, 4);
  }
  const grassAlbedo = new THREE.CanvasTexture(gc);
  grassAlbedo.colorSpace = THREE.SRGBColorSpace;
  grassAlbedo.wrapS = grassAlbedo.wrapT = THREE.RepeatWrapping;
  grassAlbedo.repeat.set(2, 2);
  grassAlbedo.anisotropy = maxAnisotropy;

  // 3. Coral & cream warning barrier stripes
  const [bc, bctx] = makeCanvas(256, 64);
  bctx.fillStyle = '#FFF9EE';
  bctx.fillRect(0, 0, 256, 64);
  bctx.fillStyle = '#E04D3B';
  for (let x = -64; x < 320; x += 64) {
    bctx.beginPath();
    bctx.moveTo(x, 64);
    bctx.lineTo(x + 32, 64);
    bctx.lineTo(x + 64, 0);
    bctx.lineTo(x + 32, 0);
    bctx.closePath();
    bctx.fill();
  }
  const barrierStripe = new THREE.CanvasTexture(bc);
  barrierStripe.colorSpace = THREE.SRGBColorSpace;
  barrierStripe.wrapS = THREE.RepeatWrapping;
  barrierStripe.anisotropy = maxAnisotropy;

  // 4. Striped cheerful market awning (for tall cart obstacles & overhead banner)
  const [ac, actx] = makeCanvas(256, 128);
  for (let x = 0; x < 256; x += 32) {
    actx.fillStyle = (x / 32) % 2 === 0 ? '#E8613C' : '#FFF7E8';
    actx.fillRect(x, 0, 32, 128);
  }
  const awningStripe = new THREE.CanvasTexture(ac);
  awningStripe.colorSpace = THREE.SRGBColorSpace;
  awningStripe.anisotropy = maxAnisotropy;

  // 5. Cozy house window texture
  const [wc, wctx] = makeCanvas(128, 128);
  wctx.fillStyle = '#5B3A24';
  wctx.fillRect(0, 0, 128, 128);
  const skyWin = wctx.createLinearGradient(0, 10, 0, 118);
  skyWin.addColorStop(0, '#9AD8FA');
  skyWin.addColorStop(0.55, '#CFEFFF');
  skyWin.addColorStop(1, '#FDE9B6');
  wctx.fillStyle = skyWin;
  wctx.fillRect(10, 10, 48, 48);
  wctx.fillRect(70, 10, 48, 48);
  wctx.fillRect(10, 70, 48, 48);
  wctx.fillRect(70, 70, 48, 48);
  wctx.fillStyle = 'rgba(255,255,255,0.5)';
  wctx.beginPath();
  wctx.moveTo(14, 52);
  wctx.lineTo(36, 14);
  wctx.lineTo(48, 14);
  wctx.lineTo(26, 52);
  wctx.fill();
  const windowTex = new THREE.CanvasTexture(wc);
  windowTex.colorSpace = THREE.SRGBColorSpace;

  return {
    roadAlbedo,
    grassAlbedo,
    barrierStripe,
    awningStripe,
    windowTex,
    dispose: () => {
      roadAlbedo.dispose();
      grassAlbedo.dispose();
      barrierStripe.dispose();
      awningStripe.dispose();
      windowTex.dispose();
    },
  };
}

export function createSunnySkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(140, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3ba6f6) },
      midColor: { value: new THREE.Color(0x91d8ff) },
      horizonColor: { value: new THREE.Color(0xfff4dd) },
      sunDir: { value: new THREE.Vector3(0.45, 0.34, -0.82).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = normalize(wp.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(vWorldPos.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));
        float sunAmt = max(dot(vWorldPos, sunDir), 0.0);
        col += vec3(1.0, 0.94, 0.72) * pow(sunAmt, 12.0) * 0.42;
        col += vec3(1.0, 0.98, 0.90) * pow(sunAmt, 180.0) * 1.1;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

export function createCloudGroup(seed: number): THREE.Group {
  const rand = seededRand(seed);
  const group = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    emissive: 0xe6f3ff,
    emissiveIntensity: 0.35,
  });
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);

  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const s = 1.6 + rand() * 1.8;
      m.scale.set(s * 1.35, s * 0.78, s * 0.95);
      m.position.set((p - (puffs - 1) * 0.5) * 1.85, rand() * 0.8, (rand() - 0.5) * 1.0);
      cloud.add(m);
    }
    const side = rand() > 0.5 ? 1 : -1;
    cloud.position.set(
      side * (12 + rand() * 38) + (rand() - 0.5) * 16,
      19 + rand() * 16,
      -20 - rand() * 92
    );
    const scale = 0.9 + rand() * 0.8;
    cloud.scale.setScalar(scale);
    group.add(cloud);
  }
  return group;
}

const HOUSE_PALETTES = [
  { wall: 0xfff0d9, roof: 0xc95f3c, door: 0x6f4324, shutter: 0x5c8561 },
  { wall: 0xffe0cb, roof: 0x8f4c36, door: 0x567b5b, shutter: 0xc95f3c },
  { wall: 0xe2f0e4, roof: 0xb06b42, door: 0x7c4f31, shutter: 0x476b4a },
  { wall: 0xe3eef8, roof: 0xc6694a, door: 0x5a4232, shutter: 0x4f7899 },
  { wall: 0xfbf2c4, roof: 0xa8553b, door: 0x5f4b32, shutter: 0x6a936d },
];

function createSuburbanHouse(
  paletteIdx: number,
  windowTex: THREE.CanvasTexture,
  enableShadows: boolean
): THREE.Group {
  const pal = HOUSE_PALETTES[paletteIdx % HOUSE_PALETTES.length];
  const g = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.82, metalness: 0.0 });
  const roofMat = new THREE.MeshStandardMaterial({ color: pal.roof, roughness: 0.72, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.75 });
  const doorMat = new THREE.MeshStandardMaterial({ color: pal.door, roughness: 0.6 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: pal.shutter, roughness: 0.7 });
  const winMat = new THREE.MeshStandardMaterial({ map: windowTex, roughness: 0.25, metalness: 0.15 });
  const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x9b654a, roughness: 0.9 });

  const w = 5.4;
  const h = 4.0 + (paletteIdx % 2) * 1.1;
  const d = 5.2;

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.castShadow = enableShadows;
  body.receiveShadow = enableShadows;
  g.add(body);

  // Foundation plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.24, 0.42, d + 0.24),
    new THREE.MeshStandardMaterial({ color: 0xc8bcae, roughness: 0.9 })
  );
  plinth.position.y = 0.21;
  g.add(plinth);

  // Pitched prism roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.45, 2.55, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = h + 1.15;
  roof.castShadow = enableShadows;
  g.add(roof);

  // Chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.75, 0.75), chimneyMat);
  chim.position.set(1.3, h + 1.55, -0.7);
  g.add(chim);

  // Door facing the road (+X side in local space; rotated properly on placement)
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.95, 1.05), doorMat);
  door.position.set(w / 2 + 0.05, 1.02, 0);
  g.add(door);

  const porchAwning = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 1.6), roofMat);
  porchAwning.position.set(w / 2 + 0.36, 2.15, 0);
  porchAwning.rotation.z = -0.18;
  g.add(porchAwning);

  // Two cute windows with frames
  [-1.55, 1.55].forEach((wz) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.28, 1.16), trimMat);
    frame.position.set(w / 2 + 0.04, 2.4, wz);
    g.add(frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.06, 0.94), winMat);
    glass.position.set(w / 2 + 0.06, 2.4, wz);
    g.add(glass);

    const shutterL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.22), shutterMat);
    shutterL.position.set(w / 2 + 0.06, 2.4, wz - 0.68);
    g.add(shutterL);
    const shutterR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.22), shutterMat);
    shutterR.position.set(w / 2 + 0.06, 2.4, wz + 0.68);
    g.add(shutterR);
  });

  // Front-facing side window (+Z) so approaching camera always sees windows
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.18), winMat);
  sideWin.position.set(0, 2.4, d / 2 + 0.04);
  g.add(sideWin);
  const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.36, 0.12), trimMat);
  sideFrame.position.set(0, 2.4, d / 2 + 0.01);
  g.add(sideFrame);

  return g;
}

function createStylizedTree(variant: number, enableShadows: boolean): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5233, roughness: 0.92 });
  const leafColors = [0x4c9a49, 0x5fb054, 0x3e8848, 0x6ec05e];

  if (variant % 2 === 0) {
    // Broadleaf park tree
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.2, 8), trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = enableShadows;
    g.add(trunk);

    const mainLeaf = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.55, 1),
      new THREE.MeshStandardMaterial({ color: leafColors[variant % leafColors.length], roughness: 0.85, flatShading: true })
    );
    mainLeaf.position.set(0, 3.1, 0);
    mainLeaf.scale.set(1.05, 0.94, 1.0);
    mainLeaf.castShadow = enableShadows;
    g.add(mainLeaf);

    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.0, 1),
      new THREE.MeshStandardMaterial({ color: leafColors[(variant + 1) % leafColors.length], roughness: 0.85, flatShading: true })
    );
    puff.position.set(0.85, 2.75, 0.4);
    g.add(puff);
  } else {
    // Tiered cheerful pine / cypress
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.5, 8), trunkMat);
    trunk.position.y = 0.75;
    trunk.castShadow = enableShadows;
    g.add(trunk);

    const tierMat = new THREE.MeshStandardMaterial({ color: 0x3f8f4e, roughness: 0.86, flatShading: true });
    for (let t = 0; t < 3; t++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.55 - t * 0.36, 1.8 - t * 0.2, 8), tierMat);
      cone.position.y = 1.95 + t * 1.08;
      cone.castShadow = enableShadows;
      g.add(cone);
    }
  }
  return g;
}

function createLamppost(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a434c, roughness: 0.45, metalness: 0.65 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 4.4, 8), poleMat);
  pole.position.y = 2.2;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), poleMat);
  arm.position.set(0.42, 4.28, 0);
  g.add(arm);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 6), poleMat);
  cap.position.set(0.82, 4.22, 0);
  g.add(cap);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffdd88,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  bulb.position.set(0.82, 4.0, 0);
  g.add(bulb);
  return g;
}

function createOverheadArch(awningStripe: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe3b14d, roughness: 0.3, metalness: 0.75 });
  const bannerMat = new THREE.MeshStandardMaterial({ map: awningStripe, roughness: 0.65 });

  [-4.95, 4.95].forEach((px) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7.6, 8), woodMat);
    col.position.set(px, 3.8, 0);
    g.add(col);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldMat);
    cap.position.set(px, 7.7, 0);
    g.add(cap);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.42, 0.48), woodMat);
  beam.position.set(0, 7.5, 0);
  g.add(beam);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.9, 0.56), bannerMat);
  awning.position.set(0, 6.85, 0);
  g.add(awning);

  return g;
}

export function createRunnerEnvironment(
  textures: RunnerTextureSet,
  enableShadows: boolean
): {
  chunks: THREE.Group[];
  hills: THREE.Group;
} {
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadAlbedo,
    roughness: 0.84,
    metalness: 0.04,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassAlbedo,
    roughness: 0.92,
    metalness: 0.0,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xefe5d4, roughness: 0.82 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd99e77, roughness: 0.78 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.7 });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x4ca14c, roughness: 0.88, flatShading: true });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffa6b8, roughness: 0.75 });

  const roadHalfW = LANE_WIDTH * 1.5 + 0.35; // 4.25 -> total road width 8.5
  const chunks: THREE.Group[] = [];

  for (let i = 0; i < 6; i++) {
    const chunk = new THREE.Group();
    const rand = seededRand(1200 + i * 313);

    // Boulevard asphalt
    const road = new THREE.Mesh(new THREE.PlaneGeometry(roadHalfW * 2, CHUNK_LENGTH), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = enableShadows;
    chunk.add(road);

    // Left & right curbs + sidewalks + lawn verges
    [-1, 1].forEach((side) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, CHUNK_LENGTH), curbMat);
      curb.position.set(side * (roadHalfW + 0.22), 0.12, 0);
      curb.receiveShadow = enableShadows;
      chunk.add(curb);

      const walk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, CHUNK_LENGTH), sidewalkMat);
      walk.position.set(side * (roadHalfW + 1.48), 0.1, 0);
      walk.receiveShadow = enableShadows;
      chunk.add(walk);

      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(24, CHUNK_LENGTH), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(side * (roadHalfW + 14.5), 0.01, 0);
      lawn.receiveShadow = enableShadows;
      chunk.add(lawn);

      // Picket fence along lawn boundary
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, CHUNK_LENGTH), fenceMat);
      rail.position.set(side * (roadHalfW + 2.68), 0.65, 0);
      chunk.add(rail);
      for (let z = -CHUNK_LENGTH / 2 + 1.2; z < CHUNK_LENGTH / 2; z += 2.2) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.18), fenceMat);
        post.position.set(side * (roadHalfW + 2.68), 0.46, z);
        chunk.add(post);
      }

      // Cozy suburban house set back on the lawn
      const house = createSuburbanHouse(i * 2 + (side > 0 ? 1 : 0), textures.windowTex, enableShadows);
      house.position.set(side * (roadHalfW + 8.6), 0, (rand() - 0.5) * 4.5);
      house.rotation.y = side < 0 ? 0 : Math.PI;
      chunk.add(house);

      // Two stylized trees flanking the house
      const treeA = createStylizedTree(i + (side > 0 ? 2 : 0), enableShadows);
      treeA.position.set(side * (roadHalfW + 4.8 + rand() * 1.4), 0, -9.2 + rand() * 2.5);
      treeA.scale.setScalar(0.92 + rand() * 0.25);
      chunk.add(treeA);

      const treeB = createStylizedTree(i + (side > 0 ? 3 : 1), enableShadows);
      treeB.position.set(side * (roadHalfW + 5.2 + rand() * 2.2), 0, 8.8 - rand() * 2.2);
      treeB.scale.setScalar(0.88 + rand() * 0.3);
      chunk.add(treeB);

      // Small flowering shrubs near sidewalk
      for (let b = 0; b < 2; b++) {
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.65 + rand() * 0.22, 1), bushMat);
        bush.position.set(side * (roadHalfW + 3.45), 0.42, (b === 0 ? -4.8 : 5.2) + (rand() - 0.5) * 2.0);
        chunk.add(bush);
        const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), flowerMat);
        blossom.position.set(
          bush.position.x - side * 0.32,
          0.66,
          bush.position.z + 0.25
        );
        chunk.add(blossom);
      }

      // Street lamp every chunk on alternating sides
      const lamp = createLamppost();
      lamp.position.set(side * (roadHalfW + 0.9), 0.2, side < 0 ? -6.5 : 6.5);
      lamp.rotation.y = side < 0 ? 0 : Math.PI;
      chunk.add(lamp);
    });

    // Overhead sunny boulevard arch every other chunk
    if (i % 2 === 1) {
      const arch = createOverheadArch(textures.awningStripe);
      arch.position.set(0, 0, 0);
      chunk.add(arch);
    }

    chunk.position.z = -i * CHUNK_LENGTH;
    chunks.push(chunk);
  }

  // Distant rolling pastel hills flanking the horizon (strictly outside houses & lawns)
  const hills = new THREE.Group();
  const hillMatA = new THREE.MeshStandardMaterial({ color: 0x77b96b, roughness: 0.95 });
  const hillMatB = new THREE.MeshStandardMaterial({ color: 0x62a866, roughness: 0.95 });
  const hillGeo = new THREE.SphereGeometry(1, 14, 10);
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const h = new THREE.Mesh(hillGeo, i % 3 === 0 ? hillMatA : hillMatB);
    const sx = 16 + (i % 4) * 6;
    const sy = 9 + (i % 3) * 4.5;
    h.scale.set(sx, sy, 22);
    // Inner edge |x| - sx >= 28 so hills never touch the road, sidewalks, or houses
    const centerDist = 28 + sx + (i % 3) * 10;
    h.position.set(side * centerDist, -3.0, -14 - Math.floor(i / 2) * 18);
    hills.add(h);
  }
  // Low distant horizon backdrop hills way past the visible road end
  for (let i = 0; i < 5; i++) {
    const h = new THREE.Mesh(hillGeo, i % 2 === 0 ? hillMatA : hillMatB);
    h.scale.set(28, 8 + (i % 2) * 3.5, 16);
    h.position.set(-48 + i * 24, -3.8, -138 - (i % 2) * 10);
    hills.add(h);
  }

  return { chunks, hills };
}

export function createRunnerObstacleMesh(
  kind: ObstacleKind,
  textures: RunnerTextureSet,
  enableShadows: boolean
): THREE.Group {
  const g = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.75 });

  if (kind === 'low') {
    // Low road barrier (JUMP OVER!) — striped plank + legs + bright chili accents
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.56, 0.28),
      new THREE.MeshStandardMaterial({ map: textures.barrierStripe, roughness: 0.55 })
    );
    plank.position.y = 0.62;
    plank.castShadow = enableShadows;
    g.add(plank);

    [-0.86, 0.86].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 0.42), legMat);
      leg.position.set(lx, 0.41, 0);
      g.add(leg);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: 0xff6233, roughness: 0.45 })
      );
      cone.position.set(lx, 1.04, 0);
      g.add(cone);
    });
  } else if (kind === 'high') {
    // Overhead banner signboard (SLIDE UNDER!) — wide clear open gap below y = 1.02
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x6f4a2e, roughness: 0.7 });
    [-1.08, 1.08].forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.7, 8), poleMat);
      pole.position.set(px, 1.35, 0);
      pole.castShadow = enableShadows;
      g.add(pole);
    });

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 1.18, 0.3),
      new THREE.MeshStandardMaterial({ map: textures.awningStripe, roughness: 0.52 })
    );
    board.position.y = 1.98;
    board.castShadow = enableShadows;
    g.add(board);

    // Coral underside warning bar showing clear slide clearance
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(2.32, 0.14, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.45 })
    );
    bar.position.y = 1.34;
    g.add(bar);
  } else {
    // Tall food-cart / wooden crate stack (DODGE LATERALLY!)
    const cartMat = new THREE.MeshStandardMaterial({ color: 0x9b5a34, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf4e4c7, roughness: 0.78 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x2d2a2e, roughness: 0.65 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.75, 1.45), cartMat);
    base.position.y = 1.02;
    base.castShadow = enableShadows;
    g.add(base);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.62), trimMat);
    counter.position.y = 1.92;
    g.add(counter);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(2.28, 0.52, 1.7),
      new THREE.MeshStandardMaterial({ map: textures.awningStripe, roughness: 0.55 })
    );
    canopy.position.y = 2.52;
    canopy.castShadow = enableShadows;
    g.add(canopy);

    [-0.95, 0.95].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 6), trimMat);
      post.position.set(px, 2.2, 0.68);
      g.add(post);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(px * 1.06, 0.28, 0);
      g.add(wheel);
    });
  }

  return g;
}

export function createRunnerCollectibleMesh(kind: CollectibleKind): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'coin') {
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffc83b,
      roughness: 0.18,
      metalness: 0.88,
      emissive: 0x996000,
      emissiveIntensity: 0.22,
    });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 18), coinMat);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    const star = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.04, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff0a3, roughness: 0.2, metalness: 0.85 })
    );
    star.position.z = 0.06;
    g.add(star);
  } else if (kind === 'water') {
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: 0x35a7f2,
      roughness: 0.1,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      emissive: 0x0e5e99,
      emissiveIntensity: 0.25,
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), dropMat);
    ball.scale.set(0.95, 1.1, 0.95);
    g.add(ball);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 12), dropMat);
    tip.position.y = 0.34;
    g.add(tip);
  } else if (kind === 'fiber') {
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x4ec46a,
      roughness: 0.35,
      metalness: 0.1,
      emissive: 0x1e6b32,
      emissiveIntensity: 0.2,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), leafMat);
    body.scale.set(1.0, 1.25, 0.35);
    body.rotation.z = -0.35;
    g.add(body);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 0.4, 6),
      new THREE.MeshStandardMaterial({ color: 0x6f4b2a, roughness: 0.7 })
    );
    stem.position.set(-0.08, -0.36, 0);
    g.add(stem);
  } else if (kind === 'magnet') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe63e3a, roughness: 0.25, metalness: 0.35 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xe5eaf0, roughness: 0.2, metalness: 0.85 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 10, 18, Math.PI), redMat);
    arc.rotation.z = Math.PI;
    g.add(arc);
    [-0.34, 0.34].forEach((tx) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10), tipMat);
      cap.position.set(tx, 0.09, 0);
      g.add(cap);
    });
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.03, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0x6ee7f7 })
    );
    g.add(halo);
  } else {
    // Iridescent yogurt bubble shield power-up
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0x8ef5dc,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.78,
        emissive: 0x1ca382,
        emissiveIntensity: 0.35,
      })
    );
    g.add(bubble);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.04, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    ring.rotation.x = Math.PI / 3;
    g.add(ring);
  }

  return g;
}
