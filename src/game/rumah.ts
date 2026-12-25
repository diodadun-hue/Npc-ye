import * as THREE from 'three';
import type { BoxCollider } from './warung';
import { WallClock } from './wallClock';

export interface HousePlacement {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  floorTopOffset: number;
  ceilingBottomOffset: number;
}

/**
 * Positioned behind the Warung SATE and offset to the right ("belakang warung sate agak pinggir")
 * with generous open soil corridor between the two buildings.
 */
export const HOUSE_PLACEMENT: HousePlacement = {
  x: 5.8,
  z: -18.5,
  halfW: 3.35,
  halfD: 2.75,
  floorTopOffset: 0.28,
  ceilingBottomOffset: 2.72,
};

function createOrangeRoofTexture(maxAniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#9c3f1d';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, w, h);

  const cols = 12;
  const rows = 10;
  const tw = w / cols;
  const th = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * tw;
      const y = r * th;
      const jitter = ((r * 11 + c * 7) % 5) - 2;
      const g = ctx.createLinearGradient(x, y, x + tw, y);
      g.addColorStop(0, `rgb(${150 + jitter * 5}, ${62 + jitter * 3}, ${30 + jitter * 2})`);
      g.addColorStop(0.45, `rgb(${216 + jitter * 6}, ${106 + jitter * 4}, ${56 + jitter * 3})`);
      g.addColorStop(0.7, `rgb(${198 + jitter * 5}, ${92 + jitter * 3}, ${44 + jitter * 2})`);
      g.addColorStop(1, `rgb(${132 + jitter * 4}, ${52 + jitter * 2}, ${24 + jitter * 2})`);
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y, tw - 2, th - 3);

      // Crisp tile lip shadow
      ctx.fillStyle = 'rgba(54, 18, 6, 0.52)';
      ctx.fillRect(x, y + th - 6, tw, 6);

      const bg = bCtx.createLinearGradient(x, y, x + tw, y);
      bg.addColorStop(0, '#383838');
      bg.addColorStop(0.5, '#f2f2f2');
      bg.addColorStop(1, '#303030');
      bCtx.fillStyle = bg;
      bCtx.fillRect(x + 1, y, tw - 2, th - 4);
    }
  }

  const color = new THREE.CanvasTexture(cCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(2.4, 1.5);
  color.anisotropy = Math.min(8, Math.max(1, maxAniso));
  color.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.4, 1.5);
  bump.anisotropy = Math.min(8, Math.max(1, maxAniso));
  bump.needsUpdate = true;

  return { color, bump };
}

function createDoorWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#8a4c22');
  g.addColorStop(0.5, '#a4602e');
  g.addColorStop(1, '#7c431c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical wood grain
  for (let i = 0; i < 42; i++) {
    const x = (i / 42) * w;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(55, 24, 8, 0.14)' : 'rgba(220, 160, 100, 0.1)';
    ctx.fillRect(x, 0, 2, h);
  }

  // Subtle recessed horizontal decorative grooves like modern Indonesian wood doors
  ctx.strokeStyle = 'rgba(48, 20, 6, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 26, w - 44, h - 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function createSimpleTileTexture(maxAniso: number, base: string, line: string, grid: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const step = size / grid;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= grid; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function createLawnTexture(maxAniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  // Rich natural tropical base grass tone
  ctx.fillStyle = '#387020';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, size, size);

  // Soft mottled turf tonal variation so it never looks flat
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 28 + rand() * 52;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const bright = rand() > 0.48;
    g.addColorStop(0, bright ? 'rgba(98, 162, 46, 0.28)' : 'rgba(28, 66, 16, 0.3)');
    g.addColorStop(1, 'rgba(56, 112, 32, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Dense layered crisp grass blades across color & bump maps
  for (let i = 0; i < 3800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 9;
    const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.4;
    const tx = x + Math.cos(ang) * len;
    const ty = y + Math.sin(ang) * len;
    const v = rand();

    if (v > 0.72) ctx.strokeStyle = 'rgba(134, 198, 62, 0.72)';
    else if (v > 0.38) ctx.strokeStyle = 'rgba(84, 148, 38, 0.72)';
    else ctx.strokeStyle = 'rgba(34, 78, 20, 0.75)';
    ctx.lineWidth = 1.2 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    const lum = Math.round(90 + v * 145);
    bCtx.strokeStyle = `rgb(${lum},${lum},${lum})`;
    bCtx.lineWidth = 1.4;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(tx, ty);
    bCtx.stroke();
  }

  const color = new THREE.CanvasTexture(cCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(2.2, 1.8);
  color.anisotropy = Math.min(8, Math.max(1, maxAniso));
  color.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.2, 1.8);
  bump.anisotropy = Math.min(8, Math.max(1, maxAniso));
  bump.needsUpdate = true;

  return { color, bump };
}

function createPebbleBedTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b8378';
  ctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 3 + rand() * 5.5;
    const ry = 2.5 + rand() * 4.5;
    const tone = Math.round(175 + rand() * 68);
    ctx.fillStyle = `rgb(${tone}, ${tone - 3}, ${tone - 9})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 66, 58, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Detailed 3D Indonesian minimalist house ("Rumah") faithfully matching the
 * user's attached reference photo — with solid walls, walkable interior,
 * front porch & carport, lawn, pebbles, and a smooth openable hinged door.
 */
export class RumahMinimalis {
  public readonly group = new THREE.Group();
  public readonly baseX = HOUSE_PLACEMENT.x;
  public readonly baseZ = HOUSE_PLACEMENT.z;
  public readonly baseY: number;

  private readonly staticColliders: BoxCollider[] = [];
  private readonly closedColliders: BoxCollider[] = [];
  private readonly closedDoorCollider: BoxCollider;
  private readonly doorPivot = new THREE.Group();
  private readonly doorWorldCenterX: number;
  private readonly doorWorldCenterZ: number;
  private doorOpen = false;
  private doorAngle = 0;
  private readonly interiorLight: THREE.PointLight;
  private readonly porchLight: THREE.PointLight;
  private readonly bulbMat: THREE.MeshBasicMaterial;
  private readonly wallClock: WallClock;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  constructor(baseY: number, maxAniso: number) {
    this.baseY = baseY;
    this.group.position.set(this.baseX, baseY, this.baseZ);

    const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const addMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };
    const addTex = <T extends THREE.Texture>(t: T): T => {
      this.textures.push(t);
      return t;
    };

    const makeBox = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const m = new THREE.Mesh(addGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      this.group.add(m);
      return m;
    };

    const roofMaps = createOrangeRoofTexture(maxAniso);
    addTex(roofMaps.color);
    addTex(roofMaps.bump);
    const doorTex = addTex(createDoorWoodTexture(maxAniso));
    const floorTex = addTex(createSimpleTileTexture(maxAniso, '#ddd6c8', '#c0b8a8', 4));
    floorTex.repeat.set(3, 3);
    const porchTileTex = addTex(createSimpleTileTexture(maxAniso, '#c2bbb0', '#9f988c', 4));
    porchTileTex.repeat.set(2, 2);

    const wallMat = addMat(new THREE.MeshLambertMaterial({ color: 0xeee5cd }));
    const wallInnerMat = addMat(new THREE.MeshLambertMaterial({ color: 0xf4eee0 }));
    const trimWhiteMat = addMat(new THREE.MeshLambertMaterial({ color: 0xf7f5ef }));
    const plinthMat = addMat(new THREE.MeshLambertMaterial({ color: 0xb6b5ae }));
    const roofMat = addMat(new THREE.MeshLambertMaterial({
      map: roofMaps.color,
      bumpMap: roofMaps.bump,
      bumpScale: 0.09,
      side: THREE.DoubleSide,
    }));
    const fasciaMat = addMat(new THREE.MeshLambertMaterial({ color: 0x4b2e1d }));
    const frameDarkMat = addMat(new THREE.MeshLambertMaterial({ color: 0x3a2419 }));
    const glassMat = addMat(new THREE.MeshLambertMaterial({
      color: 0x2f434e,
      transparent: true,
      opacity: 0.78,
    }));
    const doorMat = addMat(new THREE.MeshLambertMaterial({ map: doorTex }));
    const handleMat = addMat(new THREE.MeshLambertMaterial({ color: 0xd9dce0 }));
    const concreteMat = addMat(new THREE.MeshLambertMaterial({ color: 0xd2ccc1 }));
    const porchMat = addMat(new THREE.MeshLambertMaterial({ map: porchTileTex }));
    const floorMat = addMat(new THREE.MeshLambertMaterial({ map: floorTex }));
    const lawnMaps = createLawnTexture(maxAniso);
    addTex(lawnMaps.color);
    addTex(lawnMaps.bump);
    const pebbleBedTex = addTex(createPebbleBedTexture(maxAniso));
    pebbleBedTex.repeat.set(1.8, 3.0);

    const lawnMat = addMat(new THREE.MeshLambertMaterial({
      map: lawnMaps.color,
      bumpMap: lawnMaps.bump,
      bumpScale: 0.055,
    }));
    const pebbleMat = addMat(new THREE.MeshLambertMaterial({ map: pebbleBedTex }));
    const curbMat = addMat(new THREE.MeshLambertMaterial({ color: 0xaca59a }));
    const bushMat = addMat(new THREE.MeshLambertMaterial({ color: 0x2f6d1e }));
    const bushMidMat = addMat(new THREE.MeshLambertMaterial({ color: 0x458b28 }));
    const bushLightMat = addMat(new THREE.MeshLambertMaterial({ color: 0x67ad38 }));
    const stemMat = addMat(new THREE.MeshLambertMaterial({ color: 0x5c3e26 }));
    const lampBlackMat = addMat(new THREE.MeshLambertMaterial({ color: 0x242426 }));
    this.bulbMat = addMat(new THREE.MeshBasicMaterial({ color: 0xc9c6be }));
    const bulbMat = this.bulbMat;
    const woodTableMat = addMat(new THREE.MeshLambertMaterial({ color: 0x8f562b }));
    const rugMat = addMat(new THREE.MeshLambertMaterial({ color: 0xb86f49 }));

    const fTop = HOUSE_PLACEMENT.floorTopOffset; // 0.28
    const wallH = 2.92;
    const wallCenterY = fTop + wallH * 0.5;
    const wallThick = 0.18;

    // 1. Solid grounded foundation plinth extending 0.45m below ground (zero gap/float!)
    makeBox(6.7, 0.73, 5.5, plinthMat, 0, fTop - 0.365, 0);
    // Walkable interior ceramic tile floor slightly raised (+0.008) for zero Z-fighting
    const innerFloor = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(6.32, 5.12)), floorMat);
    innerFloor.rotation.x = -Math.PI * 0.5;
    innerFloor.position.set(0, fTop + 0.008, 0);
    this.group.add(innerFloor);

    // Gray concrete base perimeter trim on exterior
    makeBox(6.72, 0.26, 0.04, plinthMat, 0, fTop + 0.13, 2.75);

    // 2. SOLID EXTERIOR WALLS (with crisp real open doorway on front wall!)
    // Rear wall
    makeBox(6.7, wallH, wallThick, wallMat, 0, wallCenterY, -2.66);
    // Left wall
    makeBox(wallThick, wallH, 5.5, wallMat, -3.26, wallCenterY, 0);
    // Right wall
    makeBox(wallThick, wallH, 5.5, wallMat, 3.26, wallCenterY, 0);

    // Front wall split precisely around the doorway opening:
    // Doorway span: x from -0.58 to +0.52 (width = 1.10m), height = 2.18m (fTop .. fTop + 2.18)
    // Left front section: x from -3.35 to -0.58 (width 2.77, center -1.965)
    makeBox(2.77, wallH, wallThick, wallMat, -1.965, wallCenterY, 2.66);
    // Right front section: x from +0.52 to +3.35 (width 2.83, center +1.935)
    makeBox(2.83, wallH, wallThick, wallMat, 1.935, wallCenterY, 2.66);
    // Header lintel right above doorway (height 0.74, bottom at fTop + 2.18)
    makeBox(1.1, wallH - 2.18, wallThick, wallMat, -0.03, fTop + 2.18 + (wallH - 2.18) * 0.5, 2.66);

    // Crisp white doorway casing (kusen pintu putih)
    makeBox(0.11, 2.26, 0.22, trimWhiteMat, -0.61, fTop + 1.13, 2.68);
    makeBox(0.11, 2.26, 0.22, trimWhiteMat, 0.55, fTop + 1.13, 2.68);
    makeBox(1.28, 0.12, 0.22, trimWhiteMat, -0.03, fTop + 2.24, 2.68);
    // Dark ventilation slit above door
    makeBox(0.9, 0.06, 0.21, fasciaMat, -0.03, fTop + 2.38, 2.66);

    // 3. OPENABLE HINGED FRONT WOODEN DOOR
    const doorWidth = 1.04;
    const doorHeight = 2.16;
    const doorThick = 0.065;
    // Hinge placed cleanly at the left inside doorjamb (-0.55, fTop, 2.66)
    this.doorPivot.position.set(-0.55, fTop, 2.66);
    this.group.add(this.doorPivot);

    const doorLeaf = new THREE.Mesh(addGeo(new THREE.BoxGeometry(doorWidth, doorHeight, doorThick)), doorMat);
    doorLeaf.position.set(doorWidth * 0.5, doorHeight * 0.5 + 0.01, 0);
    this.doorPivot.add(doorLeaf);

    // Silver door handles on BOTH front & back faces so it reads crisply from inside too
    [0.055, -0.055].forEach((hz) => {
      const plate = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.05, 0.18, 0.02)), handleMat);
      plate.position.set(doorWidth - 0.12, 0.98, hz);
      this.doorPivot.add(plate);

      const lever = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.13, 0.03, 0.03)), handleMat);
      lever.position.set(doorWidth - 0.16, 1.0, hz + (hz > 0 ? 0.03 : -0.03));
      this.doorPivot.add(lever);
    });

    this.doorWorldCenterX = this.baseX - 0.03;
    this.doorWorldCenterZ = this.baseZ + 2.66;

    // 4. Two dark-brown framed glass windows with white sills & teralis bars
    const buildWindow = (wx: number, wWidth: number) => {
      const wy = fTop + 1.32;
      const wh = 1.38;
      // Outer white frame casing (offset cleanly forward of front wall)
      makeBox(wWidth + 0.22, 0.1, 0.06, trimWhiteMat, wx, wy + wh * 0.5 + 0.05, 2.77);
      makeBox(wWidth + 0.34, 0.09, 0.12, trimWhiteMat, wx, wy - wh * 0.5 - 0.045, 2.79);
      makeBox(0.1, wh + 0.14, 0.06, trimWhiteMat, wx - wWidth * 0.5 - 0.05, wy, 2.77);
      makeBox(0.1, wh + 0.14, 0.06, trimWhiteMat, wx + wWidth * 0.5 + 0.05, wy, 2.77);

      // Dark brown aluminum frame + mullion
      makeBox(wWidth, wh, 0.06, frameDarkMat, wx, wy, 2.755);
      // Two reflective glass panes
      const paneW = (wWidth - 0.16) * 0.5;
      makeBox(paneW, wh - 0.16, 0.075, glassMat, wx - paneW * 0.5 - 0.025, wy, 2.755);
      makeBox(paneW, wh - 0.16, 0.075, glassMat, wx + paneW * 0.5 + 0.025, wy, 2.755);
      // Horizontal security bars (teralis)
      for (let b = 0; b < 5; b++) {
        const by = wy - wh * 0.38 + b * (wh * 0.18);
        makeBox(wWidth - 0.08, 0.022, 0.09, frameDarkMat, wx, by, 2.755);
      }
      // Small dark ventilation slit above window
      makeBox(wWidth * 0.85, 0.055, 0.05, fasciaMat, wx, wy + wh * 0.5 + 0.24, 2.76);
    };
    buildWindow(-1.95, 1.38);
    buildWindow(1.9, 1.38);

    // 5. Front Porch Steps, Carport Pad & Flat Concrete Canopy (Kanopi Teras)
    // Concrete step right outside the door
    makeBox(1.58, fTop * 0.6 + 0.2, 0.65, concreteMat, -0.03, fTop * 0.3 - 0.1, 3.04);
    makeBox(1.58, fTop + 0.2, 0.36, porchMat, -0.03, fTop * 0.5 - 0.1, 2.86);

    // Left carport tiled pad + sloping driveway apron
    makeBox(2.75, 0.26, 2.4, porchMat, -1.98, 0.0, 3.9);
    makeBox(2.75, 0.16, 1.6, concreteMat, -1.98, -0.04, 5.85);

    // Flat white concrete canopy roof over left window & doorway
    makeBox(3.98, 0.18, 2.2, trimWhiteMat, -1.36, fTop + 2.52, 3.72);
    // Left cream carport corner pillar
    makeBox(0.24, fTop + 2.52, 0.24, wallMat, -3.22, (fTop + 2.52) * 0.5, 4.65);

    // Subtle porch wall lamp right beside the door
    makeBox(0.11, 0.18, 0.11, lampBlackMat, -0.82, fTop + 1.85, 2.8);
    makeBox(0.08, 0.08, 0.08, bulbMat, -0.03, fTop + 2.48, 2.82);
    this.porchLight = new THREE.PointLight(0xffdfb0, 1.4, 7.5, 1.7);
    this.porchLight.position.set(-0.03, fTop + 2.25, 3.2);
    this.group.add(this.porchLight);

    // 6. Front-right lush textured lawn & clean wide stone walkway aligned straight with the door
    const lawnW = 3.92;
    const lawnD = 2.82;
    const lawnCX = 1.38;
    const lawnCZ = 4.18;

    // Slight raised stone garden curb so lawn transitions cleanly onto soil
    makeBox(lawnW + 0.14, 0.06, 0.09, curbMat, lawnCX, 0.015, lawnCZ + lawnD * 0.5 + 0.02);
    makeBox(0.09, 0.06, lawnD + 0.14, curbMat, lawnCX + lawnW * 0.5 + 0.02, 0.015, lawnCZ);
    makeBox(0.09, 0.06, lawnD + 0.14, curbMat, lawnCX - lawnW * 0.5 - 0.02, 0.015, lawnCZ);

    // Rich textured lawn pad with bump relief (clean, natural, zero spiky cones)
    const lawn = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(lawnW, lawnD)), lawnMat);
    lawn.rotation.x = -Math.PI * 0.5;
    lawn.position.set(lawnCX, 0.026, lawnCZ);
    this.group.add(lawn);

    // Clean wide pebble walkway aligned directly with the front door (-0.03)
    const pathCenterX = -0.03;
    const pathW = 1.18;
    const pebbleStrip = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(pathW, 2.74)), pebbleMat);
    pebbleStrip.rotation.x = -Math.PI * 0.5;
    pebbleStrip.position.set(pathCenterX, 0.032, 4.16);
    this.group.add(pebbleStrip);

    const pebbleFront = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.74, 0.64)), pebbleMat);
    pebbleFront.rotation.x = -Math.PI * 0.5;
    pebbleFront.position.set(1.94, 0.032, 3.12);
    this.group.add(pebbleFront);

    // 3D Instanced white river pebbles neatly along the open walkway & window planter
    const stoneGeo = addGeo(new THREE.DodecahedronGeometry(0.048, 0));
    const stoneMat = addMat(new THREE.MeshLambertMaterial({ color: 0xffffff }));
    const stoneCount = 110;
    const stoneInst = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();
    let gSeed = 8821;
    const gRand = () => {
      gSeed = (gSeed * 16807) % 2147483647;
      return (gSeed - 1) / 2147483646;
    };

    for (let i = 0; i < stoneCount; i++) {
      const inFront = i < 42;
      const sx = inFront
        ? 0.68 + gRand() * 2.5
        : pathCenterX + (gRand() - 0.5) * (pathW - 0.14);
      const sz = inFront
        ? 3.12 + (gRand() - 0.5) * 0.54
        : 2.86 + gRand() * 2.58;
      dummy.position.set(sx, 0.038, sz);
      dummy.rotation.set(gRand() * Math.PI, gRand() * Math.PI, gRand() * Math.PI);
      dummy.scale.set(0.85 + gRand() * 0.85, 0.36 + gRand() * 0.22, 0.8 + gRand() * 0.8);
      dummy.updateMatrix();
      stoneInst.setMatrixAt(i, dummy.matrix);

      const sTone = gRand();
      if (sTone > 0.6) tmpCol.setHex(0xf2eee8);
      else if (sTone > 0.25) tmpCol.setHex(0xded9d0);
      else tmpCol.setHex(0xc4beb5);
      stoneInst.setColorAt(i, tmpCol);
    }
    stoneInst.instanceMatrix.needsUpdate = true;
    if (stoneInst.instanceColor) stoneInst.instanceColor.needsUpdate = true;
    stoneInst.computeBoundingSphere();
    this.group.add(stoneInst);

    // Lush multi-lobe ornamental shrubs positioned neatly ON THE GRASS beside the walkway (100% clear path!)
    const addShrub = (sx: number, sz: number, scale: number, tall = false) => {
      const g = new THREE.Group();
      g.position.set(sx, 0.025, sz);
      if (tall) {
        const stem = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.028, 0.042, 0.42 * scale, 6)), stemMat);
        stem.position.y = 0.2 * scale;
        g.add(stem);
      }
      const lobes: [number, number, number, number, THREE.Material][] = tall
        ? [
            [0, 0.52, 0, 0.24, bushMat],
            [-0.14, 0.46, 0.1, 0.18, bushMidMat],
            [0.14, 0.5, -0.08, 0.19, bushMidMat],
            [0.06, 0.68, 0.08, 0.17, bushLightMat],
            [-0.08, 0.66, -0.1, 0.16, bushLightMat],
            [0.1, 0.36, 0.12, 0.14, bushMat],
          ]
        : [
            [0, 0.16, 0, 0.17, bushMat],
            [-0.11, 0.14, 0.07, 0.13, bushMidMat],
            [0.11, 0.15, -0.06, 0.14, bushMidMat],
            [0.04, 0.25, 0.05, 0.12, bushLightMat],
            [-0.06, 0.24, -0.07, 0.11, bushLightMat],
          ];
      lobes.forEach(([lx, ly, lz, lr, mat]) => {
        const m = new THREE.Mesh(addGeo(new THREE.IcosahedronGeometry(lr * scale, 1)), mat);
        m.position.set(lx * scale, ly * scale, lz * scale);
        m.scale.set(1.05, 0.92, 1.0);
        g.add(m);
      });
      this.group.add(g);
    };

    // Border shrubs neatly along the right side of the stone path
    addShrub(0.92, 3.82, 0.95);
    addShrub(0.96, 4.42, 1.02);
    addShrub(1.02, 5.02, 0.92);
    // Ornamental shrubs under the right window
    addShrub(1.38, 3.22, 1.05, true);
    addShrub(1.68, 3.28, 0.88, true);
    addShrub(2.68, 3.3, 1.25, true);

    // 7. Two-Tier Pitched Orange Terracotta Roof (Atap Genteng)
    const eaveY = fTop + wallH;
    const roofPeakY = eaveY + 1.48;
    const roofGeo = addGeo(new THREE.BoxGeometry(7.7, 0.16, 3.62));
    const frontRoof = new THREE.Mesh(roofGeo, roofMat);
    frontRoof.position.set(0, roofPeakY - 0.88, 1.56);
    frontRoof.rotation.x = 0.52;
    this.group.add(frontRoof);

    const backRoof = new THREE.Mesh(roofGeo, roofMat);
    backRoof.position.set(0, roofPeakY - 0.88, -1.56);
    backRoof.rotation.x = -0.52;
    this.group.add(backRoof);

    // Dark fascia ridge cap & side fascia eaves
    makeBox(7.78, 0.22, 0.28, fasciaMat, 0, roofPeakY + 0.04, 0);
    makeBox(7.74, 0.18, 0.12, fasciaMat, 0, eaveY - 0.02, 3.16);
    makeBox(7.74, 0.18, 0.12, fasciaMat, 0, eaveY - 0.02, -3.16);

    // Left & right cream gable triangles tucked cleanly under the roof slopes
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-2.78, 0);
    gableShape.lineTo(2.78, 0);
    gableShape.lineTo(0, 1.42);
    gableShape.closePath();
    const gableGeo = addGeo(new THREE.ShapeGeometry(gableShape));
    [-3.26, 3.26].forEach((gx, i) => {
      const gMesh = new THREE.Mesh(gableGeo, wallMat);
      gMesh.rotation.y = i === 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      gMesh.position.set(gx, eaveY - 0.02, 0);
      this.group.add(gMesh);
    });

    // 8. Cozy Interior Ceiling, Rug, Table & Warm Lamp
    const ceiling = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(6.38, 5.18)), wallInnerMat);
    ceiling.rotation.x = Math.PI * 0.5;
    ceiling.position.set(0, fTop + wallH - 0.06, 0);
    this.group.add(ceiling);

    const rug = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.8, 2.0)), rugMat);
    rug.rotation.x = -Math.PI * 0.5;
    rug.position.set(0.0, fTop + 0.018, -0.35);
    this.group.add(rug);

    // Small low wooden coffee table inside
    makeBox(1.2, 0.06, 0.72, woodTableMat, 0.0, fTop + 0.48, -0.35);
    [
      [-0.5, -0.28],
      [0.5, -0.28],
      [-0.5, 0.28],
      [0.5, 0.28],
    ].forEach(([lx, lz]) => {
      makeBox(0.07, 0.46, 0.07, fasciaMat, lx, fTop + 0.23, -0.35 + lz);
    });

    // Live animated Wall Clock centered cleanly on the wide-open rear interior wall (faces +Z toward door)
    this.wallClock = new WallClock(0.24, maxAniso);
    this.wallClock.group.position.set(0, fTop + 2.02, -2.57 + 0.022);
    this.group.add(this.wallClock.group);

    // Interior ceiling light
    makeBox(0.18, 0.06, 0.18, bulbMat, 0, fTop + wallH - 0.09, -0.2);
    this.interiorLight = new THREE.PointLight(0xffe1ad, 1.8, 8.5, 1.5);
    this.interiorLight.position.set(0, fTop + wallH - 0.35, -0.2);
    this.group.add(this.interiorLight);

    // 9. PRECISE SOLID WORLD-SPACE AABB COLLIDERS (Zero wall clipping / zero stuck corners!)
    const addCollider = (lx1: number, lx2: number, lz1: number, lz2: number, topY = 3.5) => {
      this.staticColliders.push({
        minX: this.baseX + Math.min(lx1, lx2),
        maxX: this.baseX + Math.max(lx1, lx2),
        minZ: this.baseZ + Math.min(lz1, lz2),
        maxZ: this.baseZ + Math.max(lz1, lz2),
        topY,
      });
    };

    // Exterior walls
    addCollider(-3.36, 3.36, -2.76, -2.56);   // Back wall
    addCollider(-3.36, -3.16, -2.76, 2.76);   // Left wall
    addCollider(3.16, 3.36, -2.76, 2.76);     // Right wall
    addCollider(-3.36, -0.58, 2.55, 2.78);    // Front-left wall (stops at door jamb!)
    addCollider(0.52, 3.36, 2.55, 2.78);      // Front-right wall (starts at door jamb!)
    addCollider(-3.35, -3.09, 4.52, 4.78);    // Left carport pillar
    addCollider(-0.62, 0.62, -0.72, 0.02);    // Interior coffee table

    // Dynamic door collider (active ONLY when door is closed!)
    this.closedDoorCollider = {
      minX: this.baseX - 0.6,
      maxX: this.baseX + 0.54,
      minZ: this.baseZ + 2.56,
      maxZ: this.baseZ + 2.76,
      topY: 3.5,
    };
    this.closedColliders.push(...this.staticColliders, this.closedDoorCollider);
  }

  public isDoorOpen(): boolean {
    return this.doorOpen;
  }

  public toggleDoor(): boolean {
    this.doorOpen = !this.doorOpen;
    return this.doorOpen;
  }

  public isNearDoor(wx: number, wz: number): boolean {
    return Math.hypot(wx - this.doorWorldCenterX, wz - this.doorWorldCenterZ) <= 3.1;
  }

  public isInsideFootprint(wx: number, wz: number): boolean {
    return (
      Math.abs(wx - this.baseX) <= HOUSE_PLACEMENT.halfW &&
      Math.abs(wz - this.baseZ) <= HOUSE_PLACEMENT.halfD
    );
  }

  public getActiveColliders(): BoxCollider[] {
    return this.doorOpen ? this.staticColliders : this.closedColliders;
  }

  public update(dt: number, lampFactor: number, clockHour = 12): void {
    // Smoothly swing door inward (+100 deg when open, 0 when closed)
    const target = this.doorOpen ? Math.PI * 0.56 : 0;
    this.doorAngle = THREE.MathUtils.damp(this.doorAngle, target, 9.5, dt);
    this.doorPivot.rotation.y = this.doorAngle;
    this.wallClock.update(clockHour);

    // Strictly ON at 18:00, OFF automatically at 07:00
    this.porchLight.intensity = lampFactor * 5.0;
    this.interiorLight.intensity = lampFactor * 4.5;
    this.bulbMat.color.setHex(lampFactor > 0.1 ? 0xfff3c4 : 0xc9c6be);
  }

  public dispose(): void {
    this.wallClock.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
