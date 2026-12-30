import * as THREE from 'three';
import type { PoopFinishSpec } from '../data/constants';

export interface ProceduralTextureSet {
  clayBump: THREE.CanvasTexture;
  travertineAlbedo: THREE.CanvasTexture;
  travertineBump: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  rugAlbedo: THREE.CanvasTexture;
  paperBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const rand = seededRand(42077);

  // 1. Subtle sculpted clay / artisan ceramic micro-relief bump map
  const [clayC, clayCtx] = makeCanvas(256);
  clayCtx.fillStyle = '#808080';
  clayCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.6 + rand() * 2.1;
    const v = 114 + Math.floor(rand() * 28);
    clayCtx.fillStyle = `rgba(${v},${v},${v},0.32)`;
    clayCtx.beginPath();
    clayCtx.arc(x, y, r, 0, Math.PI * 2);
    clayCtx.fill();
  }
  const clayBump = new THREE.CanvasTexture(clayC);
  clayBump.wrapS = clayBump.wrapT = THREE.RepeatWrapping;
  clayBump.repeat.set(3, 2);

  // 2. Warm travertine stone stage albedo + bump
  const [travC, travCtx] = makeCanvas(512);
  travCtx.fillStyle = '#EFE5D5';
  travCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 6 + Math.sin(y * 0.13) * 2;
    const lum = 224 + Math.floor(wave + (rand() - 0.5) * 14);
    travCtx.fillStyle = `rgba(${lum}, ${lum - 11}, ${lum - 26}, 0.28)`;
    travCtx.fillRect(0, y, 512, 2 + rand() * 2);
  }
  // Tiny organic travertine pores & mineral veins
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 2 + rand() * 14;
    const h = 1 + rand() * 2;
    travCtx.fillStyle = rand() > 0.3 ? 'rgba(182, 160, 132, 0.24)' : 'rgba(252, 247, 239, 0.38)';
    travCtx.fillRect(x, y, w, h);
  }
  const travertineAlbedo = new THREE.CanvasTexture(travC);
  travertineAlbedo.colorSpace = THREE.SRGBColorSpace;
  travertineAlbedo.wrapS = travertineAlbedo.wrapT = THREE.RepeatWrapping;
  travertineAlbedo.repeat.set(2, 2);
  travertineAlbedo.anisotropy = maxAnisotropy;

  const [travBC, travBCtx] = makeCanvas(256);
  travBCtx.fillStyle = '#808080';
  travBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 1 + rand() * 10;
    const v = 90 + Math.floor(rand() * 75);
    travBCtx.fillStyle = `rgba(${v},${v},${v},0.3)`;
    travBCtx.fillRect(x, y, w, 1.5);
  }
  const travertineBump = new THREE.CanvasTexture(travBC);
  travertineBump.wrapS = travertineBump.wrapT = THREE.RepeatWrapping;
  travertineBump.repeat.set(2, 2);

  // 3. Walnut wood grain albedo + bump
  const [woodC, woodCtx] = makeCanvas(256);
  woodCtx.fillStyle = '#755036';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const band = Math.sin(y * 0.11) * 14 + Math.sin(y * 0.31) * 6;
    const r = Math.min(255, Math.max(0, 114 + Math.floor(band + (rand() - 0.5) * 10)));
    const g = Math.min(255, Math.max(0, 77 + Math.floor(band * 0.72 + (rand() - 0.5) * 8)));
    const b = Math.min(255, Math.max(0, 50 + Math.floor(band * 0.5 + (rand() - 0.5) * 6)));
    woodCtx.fillStyle = `rgb(${r},${g},${b})`;
    woodCtx.fillRect(0, y, 256, 2);
  }
  const woodAlbedo = new THREE.CanvasTexture(woodC);
  woodAlbedo.colorSpace = THREE.SRGBColorSpace;
  woodAlbedo.wrapS = woodAlbedo.wrapT = THREE.RepeatWrapping;
  woodAlbedo.anisotropy = maxAnisotropy;

  const woodBump = new THREE.CanvasTexture(woodC);
  woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;

  // 4. Woven sage linen accent rug (rich contrast against bright porcelain & hero)
  const [rugC, rugCtx] = makeCanvas(256);
  rugCtx.fillStyle = '#C4D3C2';
  rugCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    rugCtx.fillStyle = y % 8 === 0 ? 'rgba(69, 107, 71, 0.24)' : 'rgba(253, 251, 247, 0.18)';
    rugCtx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    rugCtx.fillStyle = x % 8 === 0 ? 'rgba(69, 107, 71, 0.18)' : 'rgba(253, 251, 247, 0.12)';
    rugCtx.fillRect(x, 0, 2, 256);
  }
  const rugAlbedo = new THREE.CanvasTexture(rugC);
  rugAlbedo.colorSpace = THREE.SRGBColorSpace;
  rugAlbedo.wrapS = rugAlbedo.wrapT = THREE.RepeatWrapping;
  rugAlbedo.repeat.set(3, 3);
  rugAlbedo.anisotropy = maxAnisotropy;

  // 5. Soft quilted tissue paper bump map
  const [paperC, paperCtx] = makeCanvas(128);
  paperCtx.fillStyle = '#828282';
  paperCtx.fillRect(0, 0, 128, 128);
  paperCtx.strokeStyle = '#686868';
  paperCtx.lineWidth = 1.2;
  for (let i = -128; i < 256; i += 16) {
    paperCtx.beginPath();
    paperCtx.moveTo(i, 0);
    paperCtx.lineTo(i + 128, 128);
    paperCtx.stroke();
    paperCtx.beginPath();
    paperCtx.moveTo(i + 128, 0);
    paperCtx.lineTo(i, 128);
    paperCtx.stroke();
  }
  const paperBump = new THREE.CanvasTexture(paperC);
  paperBump.wrapS = paperBump.wrapT = THREE.RepeatWrapping;
  paperBump.repeat.set(3, 2);

  // 6. Soft radial contact shadow disc
  const [shC, shCtx] = makeCanvas(256);
  const grad = shCtx.createRadialGradient(128, 128, 14, 128, 128, 120);
  grad.addColorStop(0, 'rgba(44, 24, 10, 0.72)');
  grad.addColorStop(0.52, 'rgba(44, 24, 10, 0.32)');
  grad.addColorStop(1, 'rgba(44, 24, 10, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shC);

  return {
    clayBump,
    travertineAlbedo,
    travertineBump,
    woodAlbedo,
    woodBump,
    rugAlbedo,
    paperBump,
    contactShadow,
    dispose: () => {
      clayBump.dispose();
      travertineAlbedo.dispose();
      travertineBump.dispose();
      woodAlbedo.dispose();
      woodBump.dispose();
      rugAlbedo.dispose();
      paperBump.dispose();
      contactShadow.dispose();
    },
  };
}

/**
 * Generates a smooth, continuous, tapered helical soft-serve swirl geometry
 * (replaces stacked separate torus donuts with a realistic sculpted silhouette).
 */
function buildTaperedSwirlGeometry(
  turns = 2.65,
  height = 1.65,
  radialSegments = 28,
  tubularSegments = 128
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const center = new THREE.Vector3();
  const nextCenter = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const vertex = new THREE.Vector3();

  const evalPath = (t: number, out: THREE.Vector3) => {
    const angle = t * turns * Math.PI * 2;
    const baseR = 0.72 * Math.pow(1 - t * 0.96, 0.85);
    const swayX = t > 0.78 ? Math.pow((t - 0.78) / 0.22, 1.5) * 0.14 : 0;
    const y = t * height;
    out.set(Math.cos(angle) * baseR + swayX, y, Math.sin(angle) * baseR);
  };

  const evalRadius = (t: number): number => {
    if (t < 0.06) {
      return THREE.MathUtils.lerp(0.18, 0.37, t / 0.06);
    }
    return Math.max(0.03, 0.37 * Math.pow(1 - t * 0.92, 0.78));
  };

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    evalPath(t, center);
    evalPath(Math.min(1, t + 0.004), nextCenter);
    tangent.subVectors(nextCenter, center).normalize();

    if (Math.abs(tangent.dot(worldUp)) > 0.94) {
      normal.set(1, 0, 0).cross(tangent).normalize();
    } else {
      normal.crossVectors(tangent, worldUp).normalize();
    }
    binormal.crossVectors(tangent, normal).normalize();

    const r = evalRadius(t);
    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const phi = v * Math.PI * 2;
      const cx = Math.cos(phi) * r;
      const sy = Math.sin(phi) * r;
      vertex
        .copy(center)
        .addScaledVector(normal, cx)
        .addScaledVector(binormal, sy);
      // Slight ground flattening near the base so it sits solidly
      if (vertex.y < 0) vertex.y *= 0.2;

      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(t * 3.0, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface MascotRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouth: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  contactShadow: THREE.Mesh;
  hitProxy: THREE.Mesh;
  applyFinish: (finish: PoopFinishSpec) => void;
}

export function createHeroMascot(
  textures: ProceduralTextureSet,
  initialFinish: PoopFinishSpec,
  enableShadows: boolean
): MascotRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: initialFinish.color,
    roughness: initialFinish.roughness,
    metalness: initialFinish.metalness,
    clearcoat: initialFinish.clearcoat,
    clearcoatRoughness: initialFinish.clearcoatRoughness,
    bumpMap: textures.clayBump,
    bumpScale: 0.012,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: initialFinish.accentColor,
    roughness: Math.min(0.95, initialFinish.roughness + 0.25),
    metalness: initialFinish.metalness * 0.6,
  });

  // 1. Primary Silhouette: Continuous sculpted helical swirl + grounded inner cushion core
  const swirlGeo = buildTaperedSwirlGeometry(2.6, 1.56, 28, 128);
  const swirlMesh = new THREE.Mesh(swirlGeo, bodyMaterial);
  swirlMesh.position.y = 0.24;
  swirlMesh.castShadow = enableShadows;
  swirlMesh.receiveShadow = enableShadows;
  bodyGroup.add(swirlMesh);

  // Inner solid core recessed inside the spiral so sculpted tiers stay crisp
  const coreLathePts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.66, 0.02),
    new THREE.Vector2(0.72, 0.24),
    new THREE.Vector2(0.58, 0.62),
    new THREE.Vector2(0.42, 0.96),
    new THREE.Vector2(0.22, 1.28),
    new THREE.Vector2(0.06, 1.52),
    new THREE.Vector2(0.0, 1.58),
  ];
  const coreGeo = new THREE.LatheGeometry(coreLathePts, 32);
  const coreMesh = new THREE.Mesh(coreGeo, bodyMaterial);
  coreMesh.position.y = 0.14;
  coreMesh.castShadow = enableShadows;
  coreMesh.receiveShadow = enableShadows;
  bodyGroup.add(coreMesh);

  // Soft lower collar rim cushion
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.27, 20, 44), bodyMaterial);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.28;
  baseRing.castShadow = enableShadows;
  baseRing.receiveShadow = enableShadows;
  bodyGroup.add(baseRing);

  // Mid sculpted cushion tier for unmistakable soft-serve silhouette
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.23, 18, 40), bodyMaterial);
  midRing.rotation.x = Math.PI / 2;
  midRing.position.y = 0.72;
  midRing.castShadow = enableShadows;
  midRing.receiveShadow = enableShadows;
  bodyGroup.add(midRing);

  // Upper sculpted cushion tier
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.17, 16, 32), bodyMaterial);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 1.12;
  topRing.castShadow = enableShadows;
  topRing.receiveShadow = enableShadows;
  bodyGroup.add(topRing);

  // Plush soft-serve curled crown tip
  const tipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 1.38, 0.0),
    new THREE.Vector3(0.05, 1.58, 0.03),
    new THREE.Vector3(0.11, 1.75, 0.0),
    new THREE.Vector3(0.04, 1.84, -0.02),
  ]);
  const tipGeo = new THREE.TubeGeometry(tipCurve, 20, 0.16, 16, false);
  const tipPos = tipGeo.attributes.position;
  // Taper tip geometry gently toward its endpoint
  const _p = new THREE.Vector3();
  const _c = new THREE.Vector3();
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    tipCurve.getPoint(t, _c);
    const scale = 1 - t * 0.86;
    for (let j = 0; j <= 14; j++) {
      const idx = i * 15 + j;
      _p.fromBufferAttribute(tipPos, idx).sub(_c).multiplyScalar(scale).add(_c);
      tipPos.setXYZ(idx, _p.x, _p.y, _p.z);
    }
  }
  tipGeo.computeVertexNormals();
  const tipMesh = new THREE.Mesh(tipGeo, bodyMaterial);
  tipMesh.castShadow = enableShadows;
  bodyGroup.add(tipMesh);

  // 2. Layered Porcelain Eyes (sclera + deep iris + dual catchlights + eyelids)
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffdf8,
    roughness: 0.12,
    metalness: 0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0x26150b,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.29, 0.72, 0.84);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), scleraMat);
    sclera.scale.set(1, 1.06, 0.62);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), irisMat);
    iris.scale.set(1, 1.06, 0.52);
    iris.position.set(side * -0.015, 0.0, 0.062);
    eyeGroup.add(iris);

    const bigShine = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), shineMat);
    bigShine.position.set(0.04, 0.048, 0.118);
    eyeGroup.add(bigShine);

    const smallShine = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), shineMat);
    smallShine.position.set(-0.04, -0.036, 0.112);
    eyeGroup.add(smallShine);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.172, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      bodyMaterial
    );
    lid.scale.set(1.04, 1.08, 0.68);
    lid.rotation.x = -Math.PI * 0.52;
    eyeGroup.add(lid);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.12, 6, 12), accentMaterial);
    brow.rotation.z = Math.PI / 2 - side * 0.14;
    brow.position.set(0, 0.21, 0.04);
    eyeGroup.add(brow);

    bodyGroup.add(eyeGroup);
    return { eyeGroup, lid, brow };
  };

  const lEye = buildEye(-1);
  const rEye = buildEye(1);

  // 3. Soft Matte Blush Cheeks
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xea9d9d,
    roughness: 0.9,
    metalness: 0,
  });
  const blushGeo = new THREE.SphereGeometry(0.115, 16, 12);
  const leftBlush = new THREE.Mesh(blushGeo, blushMat);
  leftBlush.scale.set(1.3, 0.68, 0.38);
  leftBlush.position.set(-0.56, 0.56, 0.78);
  leftBlush.rotation.y = -0.35;
  bodyGroup.add(leftBlush);

  const rightBlush = new THREE.Mesh(blushGeo, blushMat);
  rightBlush.scale.set(1.3, 0.68, 0.38);
  rightBlush.position.set(0.56, 0.56, 0.78);
  rightBlush.rotation.y = 0.35;
  bodyGroup.add(rightBlush);

  // 4. Expressive 3D Curved Mouth (seated cleanly proud of the mid swirl)
  const mouthMat = new THREE.MeshStandardMaterial({
    color: 0x3b1e10,
    roughness: 0.45,
    metalness: 0,
  });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.036, 12, 24, Math.PI), mouthMat);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, 0.60, 0.98);
  bodyGroup.add(mouth);

  // 5. Articulated Stubby Arms & Rounded Hands
  const buildArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.82, 0.62, 0.08);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.24, 0.06, 0.08),
      new THREE.Vector3(side * 0.38, 0.24, 0.14),
    ]);
    const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.105, 12, false), bodyMaterial);
    armMesh.castShadow = enableShadows;
    pivot.add(armMesh);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), accentMaterial);
    hand.position.set(side * 0.4, 0.26, 0.15);
    hand.castShadow = enableShadows;
    pivot.add(hand);

    bodyGroup.add(pivot);
    return pivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // 6. Grounded Little Boots / Feet sitting flush at y = 0
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x476b4a,
    roughness: 0.62,
    metalness: 0.05,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf7f1e5,
    roughness: 0.78,
    metalness: 0,
  });

  const buildFoot = (side: -1 | 1) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), bootMat);
    foot.scale.set(1.0, 0.56, 1.38);
    foot.position.set(side * 0.34, 0.11, 0.16);
    foot.castShadow = enableShadows;
    foot.receiveShadow = enableShadows;

    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.04, 16), soleMat);
    sole.scale.set(1.05, 1, 1.35);
    sole.position.set(0, -0.14, 0);
    foot.add(sole);

    root.add(foot);
    return foot;
  };
  const leftFoot = buildFoot(-1);
  const rightFoot = buildFoot(1);

  // 7. Grounded Contact Shadow Disc
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.014;
  root.add(contactShadow);

  // 8. Invisible Proxy Collider for fast raycasting
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.05, 1.9, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 0.95;
  hitProxy.layers.set(1);
  bodyGroup.add(hitProxy);

  const applyFinish = (finish: PoopFinishSpec) => {
    bodyMaterial.color.setHex(finish.color);
    bodyMaterial.roughness = finish.roughness;
    bodyMaterial.metalness = finish.metalness;
    bodyMaterial.clearcoat = finish.clearcoat;
    bodyMaterial.clearcoatRoughness = finish.clearcoatRoughness;
    accentMaterial.color.setHex(finish.accentColor);
    accentMaterial.roughness = Math.min(0.95, finish.roughness + 0.22);
    accentMaterial.metalness = finish.metalness * 0.7;
  };

  return {
    root,
    bodyGroup,
    bodyMaterial,
    accentMaterial,
    leftEye: lEye.eyeGroup,
    rightEye: rEye.eyeGroup,
    leftEyelid: lEye.lid,
    rightEyelid: rEye.lid,
    leftBrow: lEye.brow,
    rightBrow: rEye.brow,
    mouth,
    leftArm,
    rightArm,
    leftFoot,
    rightFoot,
    contactShadow,
    hitProxy,
    applyFinish,
  };
}

/**
 * Sculpted Ceramic Sanctuary Studio Stage + Natural Props
 */
export function createSanctuaryEnvironment(
  textures: ProceduralTextureSet,
  enableShadows: boolean
): THREE.Group {
  const env = new THREE.Group();

  // Outer warm studio floor stretching smoothly to horizon fog
  const studioFloor = new THREE.Mesh(
    new THREE.CircleGeometry(36, 48),
    new THREE.MeshStandardMaterial({
      color: 0xeae0cf,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.position.y = -0.34;
  studioFloor.receiveShadow = enableShadows;
  env.add(studioFloor);

  // Sculpted Lathed Travertine Plinth Stage (top sits exactly at y = 0)
  const plinthPts = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(3.65, -0.34),
    new THREE.Vector2(3.58, -0.14),
    new THREE.Vector2(3.38, -0.04),
    new THREE.Vector2(3.26, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const plinth = new THREE.Mesh(
    new THREE.LatheGeometry(plinthPts, 64),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.travertineAlbedo,
      bumpMap: textures.travertineBump,
      bumpScale: 0.015,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  plinth.receiveShadow = enableShadows;
  plinth.castShadow = enableShadows;
  env.add(plinth);

  // Brushed walnut plinth trim ring
  const walnutTrim = new THREE.Mesh(
    new THREE.TorusGeometry(3.52, 0.075, 14, 72),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.012,
      roughness: 0.52,
      metalness: 0.06,
    })
  );
  walnutTrim.rotation.x = Math.PI / 2;
  walnutTrim.position.y = -0.22;
  walnutTrim.receiveShadow = enableShadows;
  env.add(walnutTrim);

  // Woven circular sage linen mat (offset +0.012 above floor for zero Z-fighting)
  const matMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.72, 2.75, 0.024, 56),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.rugAlbedo,
      roughness: 0.94,
      metalness: 0,
    })
  );
  matMesh.position.y = -0.002;
  matMesh.receiveShadow = enableShadows;
  env.add(matMesh);

  // Subtle decorative terracotta ring inlay marking the playable arena rim
  const inlayRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.72, 0.032, 12, 72),
    new THREE.MeshStandardMaterial({
      color: 0x8b5e3c,
      roughness: 0.65,
      metalness: 0.08,
    })
  );
  inlayRing.rotation.x = Math.PI / 2;
  inlayRing.position.y = 0.01;
  inlayRing.receiveShadow = enableShadows;
  env.add(inlayRing);

  // Prop 1: Potted Sage Botanical Plant (back-left on plinth outer rim)
  const plant = createPottedPlant(textures, enableShadows);
  plant.position.set(-2.75, -0.02, -1.65);
  plant.scale.setScalar(0.95);
  env.add(plant);

  // Prop 2: Walnut & Ceramic Toilet Roll Tower (back-right on plinth outer rim)
  const rolls = createToiletRollTower(textures, enableShadows);
  rolls.position.set(2.68, -0.02, -1.45);
  rolls.rotation.y = -0.55;
  env.add(rolls);

  // Prop 3: Ceramic Soap Dispenser & Wooden Tray (back-left accent)
  const soap = createSoapDispenser(textures, enableShadows);
  soap.position.set(-2.15, -0.02, -2.35);
  soap.rotation.y = 0.45;
  env.add(soap);

  // Prop 4: Back-stage warm walnut decorative arch with sage leaf vines & tiny warm glowing orbs
  const backArch = new THREE.Group();
  const archWoodMat = new THREE.MeshStandardMaterial({
    color: 0xc2a27d,
    map: textures.woodAlbedo,
    roughness: 0.65,
    metalness: 0.04,
  });
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.05, -0.02, -2.1),
    new THREE.Vector3(-2.65, 2.35, -2.55),
    new THREE.Vector3(-1.35, 3.45, -2.75),
    new THREE.Vector3(0.0, 3.68, -2.8),
    new THREE.Vector3(1.35, 3.45, -2.75),
    new THREE.Vector3(2.65, 2.35, -2.55),
    new THREE.Vector3(3.05, -0.02, -2.1),
  ]);
  const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 36, 0.1, 10, false), archWoodMat);
  archMesh.castShadow = enableShadows;
  backArch.add(archMesh);

  const vineLeafMat = new THREE.MeshStandardMaterial({ color: 0x6ea06c, roughness: 0.78 });
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  for (let i = 0; i < 11; i++) {
    const t = 0.1 + (i / 10) * 0.8;
    const pt = archCurve.getPoint(t);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18 + (i % 2) * 0.05, 8, 6), vineLeafMat);
    leaf.scale.set(1.35, 0.55, 0.85);
    leaf.position.set(pt.x, pt.y + (i % 2 === 0 ? 0.1 : -0.1), pt.z + 0.06);
    leaf.rotation.z = (i - 5) * 0.25;
    backArch.add(leaf);
    if (i % 2 === 1) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), orbMat);
      bulb.position.set(pt.x, pt.y - 0.18, pt.z + 0.1);
      backArch.add(bulb);
    }
  }
  env.add(backArch);

  // Prop 5: Ironic mini scented candle jar (front-right outer rim) + decorative smooth river pebbles
  const candleGroup = new THREE.Group();
  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.22, 0.34, 18),
    new THREE.MeshPhysicalMaterial({ color: 0xfff7ec, roughness: 0.25, clearcoat: 0.6 })
  );
  jar.position.y = 0.17;
  jar.castShadow = enableShadows;
  candleGroup.add(jar);
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.245, 0.14, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x7da47c, roughness: 0.82 })
  );
  label.position.y = 0.16;
  candleGroup.add(label);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.15, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb84d })
  );
  flame.position.y = 0.41;
  candleGroup.add(flame);
  candleGroup.position.set(2.25, -0.01, -2.08);
  env.add(candleGroup);

  const pebbleColors = [0xd6c3a8, 0xb9aa96, 0x9cb398, 0xc7a382];
  const pebbleCoords: Array<[number, number, number]> = [
    [-2.85, 0.04, 0.72],
    [-2.58, 0.03, 1.05],
    [2.82, 0.04, 0.55],
    [2.48, 0.03, 0.96],
    [-2.96, 0.03, -0.68],
    [2.95, 0.03, -0.45],
  ];
  pebbleCoords.forEach(([px, py, pz], idx) => {
    const pebble = new THREE.Mesh(
      new THREE.SphereGeometry(0.14 + (idx % 3) * 0.04, 10, 8),
      new THREE.MeshStandardMaterial({ color: pebbleColors[idx % pebbleColors.length], roughness: 0.88 })
    );
    pebble.scale.set(1.3, 0.45, 1.05);
    pebble.position.set(px, py, pz);
    pebble.receiveShadow = enableShadows;
    env.add(pebble);
  });

  // Prop 6: Cute extra flowering sage bush on back-right rim
  const rightFlower = new THREE.Group();
  const potSmall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.22, 0.36, 16),
    new THREE.MeshStandardMaterial({ color: 0xc27b58, roughness: 0.82 })
  );
  potSmall.position.y = 0.18;
  potSmall.castShadow = enableShadows;
  rightFlower.add(potSmall);
  const bush = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.32, 1),
    new THREE.MeshStandardMaterial({ color: 0x5c915b, roughness: 0.86, flatShading: true })
  );
  bush.position.y = 0.5;
  rightFlower.add(bush);
  const bloom = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffa6b8, roughness: 0.72 })
  );
  bloom.position.set(0.14, 0.7, 0.16);
  rightFlower.add(bloom);
  rightFlower.position.set(1.85, -0.02, -2.52);
  env.add(rightFlower);

  return env;
}

function createPottedPlant(textures: ProceduralTextureSet, enableShadows: boolean): THREE.Group {
  const g = new THREE.Group();

  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb97a58,
    roughness: 0.84,
    metalness: 0.02,
    bumpMap: textures.clayBump,
    bumpScale: 0.016,
  });

  // Saucer
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.07, 24), terracottaMat);
  saucer.position.y = 0.035;
  saucer.receiveShadow = enableShadows;
  saucer.castShadow = enableShadows;
  g.add(saucer);

  // Lathed pot with rolled lip
  const potPts = [
    new THREE.Vector2(0.0, 0.06),
    new THREE.Vector2(0.32, 0.06),
    new THREE.Vector2(0.42, 0.54),
    new THREE.Vector2(0.48, 0.62),
    new THREE.Vector2(0.48, 0.72),
    new THREE.Vector2(0.38, 0.72),
    new THREE.Vector2(0.36, 0.62),
    new THREE.Vector2(0.0, 0.62),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 28), terracottaMat);
  pot.castShadow = enableShadows;
  pot.receiveShadow = enableShadows;
  g.add(pot);

  // Dark potting soil mound
  const soil = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 16, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.96, metalness: 0 })
  );
  soil.scale.set(1, 0.28, 1);
  soil.position.y = 0.63;
  g.add(soil);

  // Sculpted leaf shape
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.24, 0.14, 0.28, 0.5, 0, 0.68);
  leafShape.bezierCurveTo(-0.28, 0.5, -0.24, 0.14, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.01,
    bevelSegments: 2,
  });

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x456b47, roughness: 0.74 });
  const leafConfigs = [
    { angle: 0.3, h: 0.78, tilt: 0.55, hue: 0x557e57, s: 1.0 },
    { angle: 1.5, h: 0.96, tilt: 0.42, hue: 0x476b4a, s: 1.15 },
    { angle: 2.8, h: 0.72, tilt: 0.62, hue: 0x678f69, s: 0.88 },
    { angle: 4.1, h: 0.9, tilt: 0.48, hue: 0x527a54, s: 1.05 },
    { angle: 5.2, h: 0.64, tilt: 0.66, hue: 0x709671, s: 0.82 },
  ];

  leafConfigs.forEach((cfg) => {
    const start = new THREE.Vector3(Math.cos(cfg.angle) * 0.06, 0.62, Math.sin(cfg.angle) * 0.06);
    const mid = new THREE.Vector3(Math.cos(cfg.angle) * 0.18, 0.62 + cfg.h * 0.55, Math.sin(cfg.angle) * 0.18);
    const end = new THREE.Vector3(Math.cos(cfg.angle) * 0.36, 0.62 + cfg.h, Math.sin(cfg.angle) * 0.36);

    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, end]), 10, 0.022, 8, false),
      stemMat
    );
    stem.castShadow = enableShadows;
    g.add(stem);

    const leaf = new THREE.Mesh(
      leafGeo,
      new THREE.MeshStandardMaterial({ color: cfg.hue, roughness: 0.42, metalness: 0.02 })
    );
    leaf.position.copy(end);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = -cfg.angle + Math.PI / 2;
    leaf.rotation.x = cfg.tilt;
    leaf.scale.setScalar(cfg.s);
    leaf.castShadow = enableShadows;
    g.add(leaf);
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  g.add(shadow);

  return g;
}

function createToiletRollTower(textures: ProceduralTextureSet, enableShadows: boolean): THREE.Group {
  const g = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.01,
    roughness: 0.5,
    metalness: 0.05,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xfbf7f0,
    roughness: 0.9,
    metalness: 0,
    bumpMap: textures.paperBump,
    bumpScale: 0.008,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xb79977,
    roughness: 0.92,
    metalness: 0,
  });

  // Walnut base + spindle
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.08, 28), woodMat);
  base.position.y = 0.04;
  base.castShadow = enableShadows;
  base.receiveShadow = enableShadows;
  g.add(base);

  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.38, 16), woodMat);
  spindle.position.y = 0.72;
  spindle.castShadow = enableShadows;
  g.add(spindle);

  const buildRoll = (y: number, rotY: number) => {
    const roll = new THREE.Group();
    roll.position.y = y;
    roll.rotation.y = rotY;

    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.48, 28, 1, false), paperMat);
    outer.castShadow = enableShadows;
    outer.receiveShadow = enableShadows;
    roll.add(outer);

    const coreTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.495, 20), coreMat);
    roll.add(coreTop);

    // Subtle unrolled curved paper tail
    const tail = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.44),
      new THREE.MeshStandardMaterial({
        color: 0xfdfaf4,
        roughness: 0.9,
        side: THREE.DoubleSide,
      })
    );
    tail.position.set(0.325, -0.02, 0.14);
    tail.rotation.y = Math.PI / 2 - 0.18;
    tail.rotation.z = -0.05;
    roll.add(tail);

    g.add(roll);
  };

  buildRoll(0.33, 0.4);
  buildRoll(0.84, -0.35);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  g.add(shadow);

  return g;
}

function createSoapDispenser(textures: ProceduralTextureSet, enableShadows: boolean): THREE.Group {
  const g = new THREE.Group();

  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.07, 0.48),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodAlbedo,
      roughness: 0.54,
      metalness: 0.04,
    })
  );
  tray.position.y = 0.035;
  tray.receiveShadow = enableShadows;
  tray.castShadow = enableShadows;
  g.add(tray);

  const bottlePts = [
    new THREE.Vector2(0.0, 0.07),
    new THREE.Vector2(0.18, 0.07),
    new THREE.Vector2(0.2, 0.14),
    new THREE.Vector2(0.2, 0.48),
    new THREE.Vector2(0.13, 0.58),
    new THREE.Vector2(0.065, 0.61),
    new THREE.Vector2(0.065, 0.68),
    new THREE.Vector2(0.0, 0.68),
  ];
  const bottle = new THREE.Mesh(
    new THREE.LatheGeometry(bottlePts, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xf4eee4,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
    })
  );
  bottle.position.set(-0.1, 0, 0);
  bottle.castShadow = enableShadows;
  bottle.receiveShadow = enableShadows;
  g.add(bottle);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a059,
    roughness: 0.24,
    metalness: 0.9,
  });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.07, 18), brassMat);
  collar.position.set(-0.1, 0.69, 0);
  g.add(collar);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.11, 12), brassMat);
  stem.position.set(-0.1, 0.77, 0);
  g.add(stem);

  const nozzleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, 0.82, 0),
    new THREE.Vector3(-0.02, 0.84, 0.08),
    new THREE.Vector3(0.05, 0.78, 0.13),
  ]);
  const nozzle = new THREE.Mesh(new THREE.TubeGeometry(nozzleCurve, 10, 0.018, 10, false), brassMat);
  g.add(nozzle);

  // Small artisan sage soap bar beside bottle
  const soapBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.1, 0.3),
    new THREE.MeshStandardMaterial({
      color: 0xaec2af,
      roughness: 0.76,
      metalness: 0,
    })
  );
  soapBar.position.set(0.18, 0.12, 0.02);
  soapBar.rotation.y = 0.22;
  soapBar.castShadow = enableShadows;
  g.add(soapBar);

  return g;
}

export function createWaterDropProp(): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, -0.26),
    new THREE.Vector2(0.16, -0.22),
    new THREE.Vector2(0.25, -0.06),
    new THREE.Vector2(0.22, 0.1),
    new THREE.Vector2(0.12, 0.26),
    new THREE.Vector2(0.02, 0.38),
    new THREE.Vector2(0.0, 0.4),
  ];
  const drop = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0x3b9ae1,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      emissive: 0x0f4c75,
      emissiveIntensity: 0.2,
    })
  );
  g.add(drop);

  const highlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  highlight.position.set(0.08, 0.04, 0.15);
  g.add(highlight);
  return g;
}

export function createFiberFruitProp(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 20, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0x5c8c50,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    })
  );
  body.scale.set(1.06, 0.94, 1.06);
  g.add(body);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.028, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b4326, roughness: 0.85 })
  );
  stem.position.set(0.02, 0.26, 0);
  stem.rotation.z = -0.22;
  g.add(stem);

  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x8bc34a, roughness: 0.45 })
  );
  leaf.scale.set(1.4, 0.32, 0.72);
  leaf.position.set(0.12, 0.3, 0.02);
  leaf.rotation.z = 0.45;
  g.add(leaf);
  return g;
}

export function createHazardChiliProp(): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.3, 0.0),
    new THREE.Vector3(0.08, 0.12, 0.04),
    new THREE.Vector3(0.12, -0.1, 0.0),
    new THREE.Vector3(0.02, -0.32, -0.04),
    new THREE.Vector3(-0.1, -0.44, -0.06),
  ]);
  const bodyGeo = new THREE.TubeGeometry(curve, 16, 0.14, 12, false);
  const pos = bodyGeo.attributes.position;
  const _p = new THREE.Vector3();
  const _c = new THREE.Vector3();
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    curve.getPoint(t, _c);
    const taper = Math.max(0.18, 1 - t * 0.88);
    for (let j = 0; j <= 12; j++) {
      const idx = i * 13 + j;
      _p.fromBufferAttribute(pos, idx).sub(_c).multiplyScalar(taper).add(_c);
      pos.setXYZ(idx, _p.x, _p.y, _p.z);
    }
  }
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(
    bodyGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xc9352b,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.8,
      emissive: 0x5c110d,
      emissiveIntensity: 0.26,
    })
  );
  g.add(body);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.12, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.72 })
  );
  cap.position.set(0.0, 0.34, 0.0);
  g.add(cap);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.028, 0.16, 8),
    new THREE.MeshStandardMaterial({ color: 0x2e5529, roughness: 0.82 })
  );
  stem.position.set(-0.02, 0.44, 0.0);
  stem.rotation.z = 0.25;
  g.add(stem);

  return g;
}

export interface SmellyAuraRig {
  root: THREE.Group;
  update: (elapsed: number, active: boolean) => void;
}

/**
 * Hilarious cute-comic "Smelly Poop" aura:
 * - Wavy translucent lime-green stink ribbons curling upward
 * - Soft green stink cloud puffs billowing from base & crown
 * - 4 buzzing cartoon flies with flapping wings orbiting the mascot
 */
export function createSmellyAuraAndFlies(): SmellyAuraRig {
  const root = new THREE.Group();

  // 1. Wavy green stink ribbons
  const ribbonMatA = new THREE.MeshBasicMaterial({
    color: 0x76d645,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const ribbonMatB = new THREE.MeshBasicMaterial({
    color: 0xa2ec68,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });

  const ribbons: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number; baseY: number }> = [];
  const ribbonCoords: Array<[number, number, number]> = [
    [-0.58, 0.2, 1.32],
    [0.54, 0.18, 1.42],
    [-0.18, -0.45, 1.65],
    [0.24, 0.42, 1.56],
  ];
  ribbonCoords.forEach(([rx, rz, baseY], idx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.11, 0.26, 0.04),
      new THREE.Vector3(-0.11, 0.56, -0.04),
      new THREE.Vector3(0.09, 0.88, 0.02),
      new THREE.Vector3(-0.04, 1.15, 0),
    ]);
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 18, 0.042, 6, false),
      idx % 2 === 0 ? ribbonMatA : ribbonMatB
    );
    mesh.position.set(rx, baseY, rz);
    root.add(mesh);
    ribbons.push({ mesh, baseX: rx, baseZ: rz, phase: idx * 1.55, baseY });
  });

  // 2. Soft billowing green stink cloud puffs
  const puffGeo = new THREE.SphereGeometry(0.18, 10, 8);
  const puffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number; radius: number; angle: number; speed: number }> = [];
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x8be055 : 0xb5f286,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(puffGeo, mat);
    root.add(mesh);
    puffs.push({
      mesh,
      mat,
      phase: (i / 8) * Math.PI * 2,
      radius: 0.65 + (i % 3) * 0.24,
      angle: (i / 8) * Math.PI * 2,
      speed: 0.45 + (i % 3) * 0.14,
    });
  }

  // 3. Soft translucent green stink ground haze ring
  const hazeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.48, 36),
    new THREE.MeshBasicMaterial({
      color: 0x8be055,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  hazeRing.rotation.x = -Math.PI / 2;
  hazeRing.position.y = 0.025;
  root.add(hazeRing);

  // 4. Buzzing cartoon flies ("lalat") orbiting playfully around the mascot!
  const flyBodyMat = new THREE.MeshStandardMaterial({
    color: 0x22261e,
    roughness: 0.28,
    metalness: 0.35,
  });
  const flyEyeMat = new THREE.MeshBasicMaterial({ color: 0xe6f7c8 });
  const flyWingMat = new THREE.MeshBasicMaterial({
    color: 0xf4ffe3,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const flies: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    radiusX: number;
    radiusZ: number;
    baseY: number;
    speed: number;
    phase: number;
  }> = [];

  for (let i = 0; i < 4; i++) {
    const fg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), flyBodyMat);
    body.scale.set(0.95, 0.85, 1.35);
    fg.add(body);

    [-0.032, 0.032].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), flyEyeMat);
      eye.position.set(ex, 0.015, 0.072);
      fg.add(eye);
    });

    const wingGeo = new THREE.PlaneGeometry(0.11, 0.065);
    const leftWing = new THREE.Mesh(wingGeo, flyWingMat);
    leftWing.position.set(-0.075, 0.04, 0.0);
    fg.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, flyWingMat);
    rightWing.position.set(0.075, 0.04, 0.0);
    fg.add(rightWing);

    root.add(fg);
    flies.push({
      group: fg,
      leftWing,
      rightWing,
      radiusX: 1.05 + (i % 2) * 0.34,
      radiusZ: 0.92 + ((i + 1) % 2) * 0.32,
      baseY: 1.25 + (i % 3) * 0.38,
      speed: 1.65 + i * 0.38,
      phase: i * 1.72,
    });
  }

  const update = (elapsed: number, active: boolean) => {
    root.visible = active;
    if (!active) return;

    // Gentle green haze pulse
    const hPulse = 0.96 + Math.sin(elapsed * 2.2) * 0.06;
    hazeRing.scale.setScalar(hPulse);

    // Wavy rising stink lines
    ribbons.forEach((rb) => {
      const cycle = (elapsed * 0.55 + rb.phase) % 1;
      rb.mesh.position.x = rb.baseX + Math.sin(elapsed * 3.1 + rb.phase) * 0.08;
      rb.mesh.position.y = rb.baseY + cycle * 0.65;
      rb.mesh.position.z = rb.baseZ + Math.cos(elapsed * 2.4 + rb.phase) * 0.05;
      rb.mesh.rotation.y = Math.sin(elapsed * 1.9 + rb.phase) * 0.35;
      const sc = 0.72 + Math.sin(cycle * Math.PI) * 0.42;
      rb.mesh.scale.setScalar(sc);
    });

    // Soft rising green puffs
    puffs.forEach((pf) => {
      const cycle = (elapsed * pf.speed + pf.phase) % 1;
      const ang = pf.angle + elapsed * 0.42;
      pf.mesh.position.set(
        Math.cos(ang) * (pf.radius + cycle * 0.25),
        0.55 + cycle * 2.15,
        Math.sin(ang) * (pf.radius + cycle * 0.2)
      );
      const s = 0.45 + Math.sin(cycle * Math.PI) * 0.95;
      pf.mesh.scale.setScalar(s);
      pf.mat.opacity = Math.sin(cycle * Math.PI) * 0.4;
    });

    // Orbiting buzzing flies with crisp wing flaps!
    flies.forEach((fl) => {
      const a = elapsed * fl.speed + fl.phase;
      const x = Math.cos(a) * fl.radiusX;
      const z = Math.sin(a * 1.3 + fl.phase) * fl.radiusZ;
      const y = fl.baseY + Math.sin(a * 2.4) * 0.28;
      fl.group.position.set(x, y, z);

      // Face tangent travel direction
      const nextA = a + 0.06;
      const nx = Math.cos(nextA) * fl.radiusX;
      const nz = Math.sin(nextA * 1.3 + fl.phase) * fl.radiusZ;
      const ny = fl.baseY + Math.sin(nextA * 2.4) * 0.28;
      fl.group.lookAt(nx, ny, nz);

      const flap = Math.sin(elapsed * 52 + fl.phase) * 0.75;
      fl.leftWing.rotation.z = flap;
      fl.rightWing.rotation.z = -flap;
    });
  };

  return { root, update };
}
