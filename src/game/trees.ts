import * as THREE from 'three';
import type { BoxCollider } from './warung';
import { WARUNG_PLACEMENT } from './warung';
import { HOUSE_PLACEMENT } from './rumah';
import { POS_RONDA_PLACEMENT } from './posRonda';
import { RUMAH_PAK_RT_PLACEMENT } from './rumahPakRt';
import { WARUNG_24_PLACEMENT } from './warung24';
import { ROAD_LAYOUT } from './road';
import { WORLD_BOUNDS } from './bambooFence';
import { groundHeightAt } from './terrain';

const OAK_IMG_URL = '/assets/aistudio/IMG-20261224-WA6359_6eb8c54a.jpg';
const PINE_IMG_URL = '/assets/aistudio/IMG-20261224-WA0689_6a0a564d.jpg';
const BANANA_IMG_URL = '/assets/aistudio/IMG-20261224-WA5689_2333c30a.jpg';
const TREMBESI_IMG_URL = '/assets/aistudio/IMG-20261224-WA4637_de45d7b7.jpg';

type TreeKind = 'oak' | 'pine' | 'banana' | 'trembesi';

interface ProcessedTreeAsset {
  texture: THREE.CanvasTexture;
  aspect: number; // width / height of tightly trimmed tree image
}

interface TreePlacement {
  x: number;
  z: number;
  height: number;
  yaw: number;
  kind: TreeKind;
  trunkRadius: number;
}

/**
 * Loads a black-background tree photo, strips pure black background into crisp
 * alpha transparency (protecting dark green needles, warm bark, yellow bananas,
 * and purple banana blossoms), tightly crops transparent margins so the exact
 * lowest trunk pixel sits at v = 0 (zero floating gap!), and caps resolution
 * for ultra-smooth mobile FPS.
 */
function loadCutoutTreeTexture(
  url: string,
  maxAniso: number,
  maxHeight: number,
  onReady: (asset: ProcessedTreeAsset) => void
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const scale = Math.min(1, maxHeight / Math.max(1, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);

        // Protect dark shaded green leaves, warm brown bark, and purple/maroon blossom tones
        const isFoliageOrBark = ((g - b > 6) || (r - b > 9)) && maxC >= 11;

        let a = 255;
        if (maxC <= 10) {
          a = 0;
        } else if (isFoliageOrBark) {
          a = 255;
        } else if (maxC <= 28) {
          a = Math.round(((maxC - 10) / 18) * 255);
        }

        d[i + 3] = a;

        if (a > 128) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);

    if (maxX <= minX || maxY <= minY) {
      minX = 0;
      maxX = w - 1;
      minY = 0;
      maxY = h - 1;
    }

    const cropX = Math.max(0, minX - 2);
    const cropY = Math.max(0, minY - 2);
    const cropW = Math.min(w - cropX, maxX - cropX + 3);
    const cropH = Math.min(h - cropY, maxY - cropY + 1);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cropW;
    outCanvas.height = cropH;
    const outCtx = outCanvas.getContext('2d')!;
    outCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    const tex = new THREE.CanvasTexture(outCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = Math.min(4, Math.max(1, maxAniso));
    tex.needsUpdate = true;

    onReady({ texture: tex, aspect: cropW / Math.max(1, cropH) });
  };
  img.src = url;
}

/**
 * Generates a soft feathered woodland earth-moss decal texture for the
 * dedicated "Area Perhutanan" zones.
 */
function createForestFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size * 0.5;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(c, c, size * 0.14, c, c, size * 0.5);
  grad.addColorStop(0.0, 'rgba(66, 94, 42, 0.85)');
  grad.addColorStop(0.58, 'rgba(78, 92, 46, 0.62)');
  grad.addColorStop(0.84, 'rgba(104, 82, 50, 0.28)');
  grad.addColorStop(1.0, 'rgba(116, 80, 48, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  let seed = 6613;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * size * 0.45;
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(98, 128, 56, 0.28)' : 'rgba(54, 42, 26, 0.24)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a 3-plane star-crossed tree geometry (0°, 60°, 120°) with bottom at y = 0
 * and upward-leaning normals so intersecting planes share smooth, natural sunlight
 * from every angle with zero harsh dark X-seam.
 */
function createStarCrossTreeGeometry(width: number, height: number): THREE.BufferGeometry {
  const planes: number[] = [];
  const uvs: number[] = [];
  const norms: number[] = [];
  const indices: number[] = [];

  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  const hw = width * 0.5;
  let vOffset = 0;

  for (const ang of angles) {
    const cx = Math.cos(ang) * hw;
    const cz = Math.sin(ang) * hw;

    planes.push(
      -cx, 0, -cz,
      cx, 0, cz,
      cx, height, cz,
      -cx, height, -cz
    );
    uvs.push(
      0, 0,
      1, 0,
      1, 1,
      0, 1
    );
    const nx = Math.sin(ang) * 0.24;
    const nz = -Math.cos(ang) * 0.24;
    const ny = 0.94;
    for (let k = 0; k < 4; k++) {
      norms.push(nx, ny, nz);
    }
    indices.push(
      vOffset, vOffset + 1, vOffset + 2,
      vOffset, vOffset + 2, vOffset + 3
    );
    vOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(planes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function isClearOfStructures(x: number, z: number, pad: number): boolean {
  // Keep strictly inside the bamboo perimeter fence so no crown clips past the border
  if (
    x < WORLD_BOUNDS.minX + 3.4 ||
    x > WORLD_BOUNDS.maxX - 3.4 ||
    z < WORLD_BOUNDS.minZ + 3.4 ||
    z > WORLD_BOUNDS.maxZ - 3.2
  ) {
    return false;
  }

  // Main concrete road corridor
  if (Math.abs(z - ROAD_LAYOUT.mainCenterZ) < ROAD_LAYOUT.mainWidth * 0.5 + pad) return false;

  // Branch concrete driveway corridor
  const bMinZ = Math.min(ROAD_LAYOUT.branchStartZ, ROAD_LAYOUT.branchEndZ) - pad;
  const bMaxZ = Math.max(ROAD_LAYOUT.branchStartZ, ROAD_LAYOUT.branchEndZ) + pad;
  if (Math.abs(x - ROAD_LAYOUT.branchCenterX) < ROAD_LAYOUT.branchWidth * 0.5 + pad && z > bMinZ && z < bMaxZ) {
    return false;
  }

  // Warung SATE
  if (
    Math.abs(x - WARUNG_PLACEMENT.x) < WARUNG_PLACEMENT.halfW + pad + 1.0 &&
    Math.abs(z - WARUNG_PLACEMENT.z) < WARUNG_PLACEMENT.halfD + pad + 1.0
  ) {
    return false;
  }

  // Rumah Minimalis + carport + garden lawn
  if (
    Math.abs(x - HOUSE_PLACEMENT.x) < HOUSE_PLACEMENT.halfW + pad + 1.0 &&
    z > HOUSE_PLACEMENT.z - HOUSE_PLACEMENT.halfD - pad - 1.0 &&
    z < HOUSE_PLACEMENT.z + HOUSE_PLACEMENT.halfD + 4.4 + pad
  ) {
    return false;
  }

  // Pos Ronda + hangout yard + campfire
  if (
    Math.abs(x - POS_RONDA_PLACEMENT.x) < POS_RONDA_PLACEMENT.halfW + pad + 1.8 &&
    z > POS_RONDA_PLACEMENT.z - POS_RONDA_PLACEMENT.halfD - pad - 0.8 &&
    z < POS_RONDA_PLACEMENT.z + POS_RONDA_PLACEMENT.halfD + 4.0 + pad
  ) {
    return false;
  }

  // Rumah Pak RT + front porch + swept-earth yard
  if (
    Math.abs(x - RUMAH_PAK_RT_PLACEMENT.x) < RUMAH_PAK_RT_PLACEMENT.halfW + pad + 1.6 &&
    z > RUMAH_PAK_RT_PLACEMENT.z - RUMAH_PAK_RT_PLACEMENT.halfD - 3.6 - pad &&
    z < RUMAH_PAK_RT_PLACEMENT.z + RUMAH_PAK_RT_PLACEMENT.halfD + pad + 0.8
  ) {
    return false;
  }

  // Warung Buka 24 Jam + front splayed bench & apron across from Rumah Pak RT
  if (
    Math.abs(x - WARUNG_24_PLACEMENT.x) < WARUNG_24_PLACEMENT.halfW + pad + 1.4 &&
    z > WARUNG_24_PLACEMENT.z - WARUNG_24_PLACEMENT.halfD - pad - 0.8 &&
    z < WARUNG_24_PLACEMENT.z + WARUNG_24_PLACEMENT.halfD + 2.2 + pad
  ) {
    return false;
  }

  // Keep player spawn sightline wide open
  if (Math.abs(x) < 3.8 && z > -7.0 && z < 4.5) return false;

  return true;
}

/**
 * Curated, neat compact tree layout inside the 64m × 48m fenced village:
 * - Two tidy dedicated woodland groves ("Area Perhutanan") in NW & NE corners
 *   featuring Trembesi umbrella trees & Banana trees (not overcrowded!).
 * - Balanced Oak & Pine shade trees framing the roadside & south edge.
 */
function generateCompactVillageTrees(): TreePlacement[] {
  const candidates: TreePlacement[] = [
    // --- Dedicated NW Woodland Grove ("Perhutanan Barat") ---
    { x: -24.5, z: -24.5, height: 10.2, yaw: 0.3, kind: 'trembesi', trunkRadius: 0.44 },
    { x: -16.8, z: -22.2, height: 9.2, yaw: 1.5, kind: 'trembesi', trunkRadius: 0.4 },
    { x: -21.2, z: -18.4, height: 5.4, yaw: 0.8, kind: 'banana', trunkRadius: 0.2 },
    { x: -25.8, z: -17.0, height: 4.8, yaw: 2.3, kind: 'banana', trunkRadius: 0.18 },
    { x: -18.6, z: -26.8, height: 5.0, yaw: 1.1, kind: 'banana', trunkRadius: 0.19 },
    { x: -27.4, z: -26.0, height: 10.8, yaw: 0.6, kind: 'pine', trunkRadius: 0.28 },
    { x: -14.8, z: -13.2, height: 9.8, yaw: 2.1, kind: 'oak', trunkRadius: 0.5 },

    // --- Dedicated NE Woodland Grove ("Perhutanan Timur") ---
    { x: 22.8, z: -24.2, height: 10.4, yaw: 2.4, kind: 'trembesi', trunkRadius: 0.45 },
    { x: 16.5, z: -25.5, height: 9.4, yaw: 0.7, kind: 'trembesi', trunkRadius: 0.4 },
    { x: 25.4, z: -17.2, height: 5.2, yaw: 1.9, kind: 'banana', trunkRadius: 0.19 },
    { x: 18.8, z: -19.2, height: 4.9, yaw: 0.4, kind: 'banana', trunkRadius: 0.18 },
    { x: 21.4, z: -15.4, height: 5.3, yaw: 2.8, kind: 'banana', trunkRadius: 0.2 },
    { x: 27.6, z: -22.8, height: 11.2, yaw: 1.2, kind: 'pine', trunkRadius: 0.3 },
    { x: 14.8, z: -12.6, height: 9.6, yaw: 0.9, kind: 'oak', trunkRadius: 0.48 },

    // --- Clean Roadside & South Perimeter Framing Trees ---
    { x: -24.8, z: -10.8, height: 10.2, yaw: 1.7, kind: 'pine', trunkRadius: 0.28 },
    { x: 24.4, z: -9.8, height: 9.8, yaw: 2.6, kind: 'pine', trunkRadius: 0.28 },
    { x: -15.6, z: 5.2, height: 9.6, yaw: 0.5, kind: 'oak', trunkRadius: 0.48 },
    { x: -25.6, z: 7.4, height: 10.0, yaw: 1.8, kind: 'pine', trunkRadius: 0.28 },
    { x: -6.2, z: 9.2, height: 8.8, yaw: 2.2, kind: 'oak', trunkRadius: 0.44 },
    { x: 8.6, z: 6.8, height: 9.4, yaw: 0.3, kind: 'oak', trunkRadius: 0.46 },
    { x: 20.6, z: 7.8, height: 10.2, yaw: 1.1, kind: 'pine', trunkRadius: 0.29 },
    { x: 27.2, z: 4.8, height: 8.9, yaw: 2.4, kind: 'oak', trunkRadius: 0.45 },
    { x: -4.2, z: -24.4, height: 10.6, yaw: 0.8, kind: 'pine', trunkRadius: 0.28 },
    { x: -10.8, z: -25.8, height: 9.2, yaw: 1.6, kind: 'oak', trunkRadius: 0.45 },
  ];

  return candidates.filter((c) => {
    const pad = c.kind === 'banana' ? 1.5 : c.kind === 'pine' ? 1.8 : 2.3;
    return isClearOfStructures(c.x, c.z, pad);
  });
}

/**
 * Lightweight, photorealistic compact village trees built directly from the user's
 * 4 attached photos (Oak, Pine, Banana, and Trembesi) with alpha-cutout 3-plane
 * star geometry, dedicated woodland floor decals, solid trunk colliders, and
 * ultra-fast FPS.
 */
export class VillageTrees {
  public readonly group = new THREE.Group();
  public readonly colliders: BoxCollider[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private disposed = false;

  constructor(maxAniso: number) {
    const placements = generateCompactVillageTrees();

    // Subtle soft ground-moss decals marking the 2 dedicated woodland groves ("Area Perhutanan")
    const floorTex = createForestFloorTexture(maxAniso);
    this.textures.push(floorTex);
    const floorMat = new THREE.MeshBasicMaterial({
      map: floorTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const floorGeo = new THREE.PlaneGeometry(1, 1);
    floorGeo.rotateX(-Math.PI * 0.5);
    this.geometries.push(floorGeo);
    this.materials.push(floorMat);

    // NW & NE dedicated woodland pads
    [
      { x: -21.8, z: -22.4, w: 17.5, d: 15.5 },
      { x: 21.8, z: -21.6, w: 17.0, d: 16.0 },
    ].forEach((zone) => {
      const m = new THREE.Mesh(floorGeo, floorMat);
      m.position.set(zone.x, groundHeightAt(zone.x, zone.z) + 0.016, zone.z);
      m.scale.set(zone.w, 1, zone.d);
      this.group.add(m);
    });

    // Soft contact shadow discs beneath every tree
    const shadowGeo = new THREE.CircleGeometry(1, 12);
    shadowGeo.rotateX(-Math.PI * 0.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x1c130c,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.geometries.push(shadowGeo);
    this.materials.push(shadowMat);

    for (const p of placements) {
      const groundY = groundHeightAt(p.x, p.z);
      const shadowR =
        p.kind === 'trembesi'
          ? p.height * 0.44
          : p.kind === 'oak'
            ? p.height * 0.34
            : p.kind === 'banana'
              ? p.height * 0.3
              : p.height * 0.19;
      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.scale.set(shadowR, 1, shadowR);
      sh.position.set(p.x, groundY + 0.025, p.z);
      this.group.add(sh);

      const tr = p.trunkRadius;
      this.colliders.push({
        minX: p.x - tr,
        maxX: p.x + tr,
        minZ: p.z - tr,
        maxZ: p.z + tr,
        topY: groundY + Math.min(3.5, p.height * 0.45),
      });
    }

    const setupSpecies = (kind: TreeKind, url: string, tintHex: number, maxH: number) => {
      const mat = new THREE.MeshLambertMaterial({
        alphaTest: 0.48,
        side: THREE.DoubleSide,
        color: tintHex,
        transparent: false,
        visible: false,
      });
      this.materials.push(mat);

      loadCutoutTreeTexture(url, maxAniso, maxH, ({ texture, aspect }) => {
        if (this.disposed) {
          texture.dispose();
          return;
        }
        this.textures.push(texture);
        mat.map = texture;
        mat.visible = true;
        mat.needsUpdate = true;

        const geo = createStarCrossTreeGeometry(aspect, 1.0);
        this.geometries.push(geo);

        for (const p of placements) {
          if (p.kind !== kind) continue;
          const groundY = groundHeightAt(p.x, p.z);
          const m = new THREE.Mesh(geo, mat);
          m.position.set(p.x, groundY - 0.08, p.z);
          m.scale.setScalar(p.height);
          m.rotation.y = p.yaw;
          this.group.add(m);
        }
      });
    };

    setupSpecies('oak', OAK_IMG_URL, 0xe6e9e2, 768);
    setupSpecies('pine', PINE_IMG_URL, 0xe4e8e1, 768);
    setupSpecies('banana', BANANA_IMG_URL, 0xeef0e8, 768);
    setupSpecies('trembesi', TREMBESI_IMG_URL, 0xeaece4, 768);
  }

  public dispose(): void {
    this.disposed = true;
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
