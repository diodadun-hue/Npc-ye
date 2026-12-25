import * as THREE from 'three';
import { WallClock } from './wallClock';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Maximum top height of the obstacle relative to stall base Y */
  topY: number;
}

export interface WarungPlacement {
  x: number;
  z: number;
  /** Half-width & half-depth of the stall footprint for smooth ground flattening */
  halfW: number;
  halfD: number;
  floorTopOffset: number;
  ceilingBottomOffset: number;
}

export const WARUNG_PLACEMENT: WarungPlacement = {
  x: 0,
  z: -8.5,
  halfW: 2.75,
  halfD: 1.65,
  floorTopOffset: 0.2,
  ceilingBottomOffset: 2.58,
};

interface SmokePuff {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
}

/**
 * Generates a crisp high-resolution wooden "SATE" signboard canvas texture.
 */
function createSateSignTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 300;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich warm horizontal wood plank background
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#784826');
  grad.addColorStop(0.5, '#683b1e');
  grad.addColorStop(1, '#583017');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle wood grain streaks
  for (let i = 0; i < 65; i++) {
    const y = (i / 65) * h;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(42, 20, 8, 0.22)' : 'rgba(155, 98, 52, 0.14)';
    ctx.lineWidth = 1.5 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + ((i % 5) - 2) * 2.5, w * 0.7, y - ((i % 4) - 1.5) * 2.5, w, y);
    ctx.stroke();
  }

  // Plank seam
  ctx.fillStyle = 'rgba(30, 14, 5, 0.45)';
  ctx.fillRect(0, h * 0.52, w, 3);

  // Flame icon above SATE
  ctx.save();
  ctx.translate(w / 2, 54);
  ctx.fillStyle = '#f5821f';
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.bezierCurveTo(22, -16, 30, 6, 16, 22);
  ctx.lineTo(-16, 22);
  ctx.bezierCurveTo(-30, 6, -22, -16, 0, -40);
  ctx.fill();
  ctx.fillStyle = '#ffd15c';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(10, -8, 12, 8, 6, 18);
  ctx.lineTo(-6, 18);
  ctx.bezierCurveTo(-12, 8, -10, -8, 0, -24);
  ctx.fill();
  ctx.restore();

  // Curved orange ribbon underline
  ctx.strokeStyle = '#ee7b1d';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.24, 198);
  ctx.quadraticCurveTo(w * 0.5, 178, w * 0.76, 198);
  ctx.stroke();

  // Small chili accents on left & right
  const drawChili = (cx: number, cy: number, flip: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(flip, 1);
    ctx.strokeStyle = '#538a2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-24, -14);
    ctx.lineTo(-16, -4);
    ctx.stroke();
    ctx.fillStyle = '#e03e1a';
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.quadraticCurveTo(8, 22, 28, 10);
    ctx.quadraticCurveTo(8, 2, -16, -4);
    ctx.fill();
    ctx.restore();
  };
  drawChili(w * 0.25, 178, 1);
  drawChili(w * 0.75, 178, -1);

  // Main "SATE" title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 132px "Bricolage Grotesque", sans-serif';
  ctx.fillStyle = '#331708';
  ctx.fillText('SATE', w / 2 + 4, 134);
  ctx.fillStyle = '#fff3df';
  ctx.fillText('SATE', w / 2, 130);

  // Subtitle line
  ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#2d1407';
  ctx.fillText('SATE AYAM • SATE KAMBING • SATE SAPI', w / 2 + 2, 248);
  ctx.fillStyle = '#fff4e0';
  ctx.fillText('SATE AYAM • SATE KAMBING • SATE SAPI', w / 2, 245);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp wooden "MENU" board canvas texture matching the attached photo.
 */
function createMenuTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5a3118';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#9c6841';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.fillStyle = '#fff2dd';
  ctx.textAlign = 'center';
  ctx.font = '800 66px "Bricolage Grotesque", sans-serif';
  ctx.fillText('MENU', w / 2, 108);

  ctx.strokeStyle = '#d49a5d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(68, 138);
  ctx.lineTo(w - 68, 138);
  ctx.stroke();

  const rows: [string, string][] = [
    ['Sate Ayam', '15K'],
    ['Sate Kambing', '18K'],
    ['Sate Sapi', '18K'],
    ['Nasi', '5K'],
    ['Es Teh', '5K'],
  ];

  ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
  rows.forEach(([label, price], idx) => {
    const y = 225 + idx * 78;
    ctx.fillStyle = '#fff0d6';
    ctx.textAlign = 'left';
    ctx.fillText(label, 52, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd178';
    ctx.fillText(price, w - 52, y);

    ctx.fillStyle = 'rgba(255, 232, 198, 0.22)';
    ctx.fillRect(52, y + 20, w - 104, 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates vertical warm teak wood planks texture for the stall body.
 */
function createWoodPlanksTexture(maxAniso: number, baseHex: string, vertical = true): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const planks = 8;
  const step = size / planks;
  for (let i = 0; i < planks; i++) {
    const pos = i * step;
    const tone = i % 2 === 0 ? 'rgba(255,210,160,0.08)' : 'rgba(35,16,5,0.1)';
    ctx.fillStyle = tone;
    if (vertical) ctx.fillRect(pos, 0, step, size);
    else ctx.fillRect(0, pos, size, step);

    ctx.fillStyle = 'rgba(32, 14, 4, 0.45)';
    if (vertical) ctx.fillRect(pos, 0, 2.2, size);
    else ctx.fillRect(0, pos, size, 2.2);

    // Fine wood grain
    for (let g = 0; g < 6; g++) {
      ctx.fillStyle = g % 2 === 0 ? 'rgba(255,220,175,0.06)' : 'rgba(40,18,6,0.08)';
      if (vertical) ctx.fillRect(pos + 4 + g * ((step - 6) / 6), 0, 1.5, size);
      else ctx.fillRect(0, pos + 4 + g * ((step - 6) / 6), size, 1.5);
    }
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
 * Generates scalloped terracotta clay-tile roof texture (Genteng).
 */
function createRoofTileTexture(maxAniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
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

  ctx.fillStyle = '#5c311d';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#333333';
  bCtx.fillRect(0, 0, w, h);

  const cols = 12;
  const rows = 10;
  const tw = w / cols;
  const th = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * tw;
      const y = r * th;
      const shade = ((r * 7 + c * 13) % 5) - 2;
      const g = ctx.createLinearGradient(x, y, x + tw, y);
      g.addColorStop(0, `rgb(${78 + shade * 4}, ${40 + shade * 2}, ${24 + shade * 2})`);
      g.addColorStop(0.5, `rgb(${144 + shade * 6}, ${82 + shade * 4}, ${48 + shade * 3})`);
      g.addColorStop(1, `rgb(${68 + shade * 3}, ${34 + shade * 2}, ${20 + shade * 2})`);
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y, tw - 2, th - 3);

      // Overlap shadow lip
      ctx.fillStyle = 'rgba(20, 8, 2, 0.55)';
      ctx.fillRect(x, y + th - 6, tw, 6);

      const bg = bCtx.createLinearGradient(x, y, x + tw, y);
      bg.addColorStop(0, '#404040');
      bg.addColorStop(0.5, '#f0f0f0');
      bg.addColorStop(1, '#383838');
      bCtx.fillStyle = bg;
      bCtx.fillRect(x + 1, y, tw - 2, th - 4);
    }
  }

  const color = new THREE.CanvasTexture(cCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(2.2, 1.3);
  color.anisotropy = Math.min(8, Math.max(1, maxAniso));
  color.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.2, 1.3);
  bump.anisotropy = Math.min(8, Math.max(1, maxAniso));
  bump.needsUpdate = true;

  return { color, bump };
}

/**
 * Generates clean cream-ceramic tiled floor & backsplash texture.
 */
function createTileTexture(maxAniso: number, base: string, line: string, grid: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const step = size / grid;
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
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

/**
 * Detailed, grounded, collision-precise 3D Warung SATE stall modeled after the
 * user's attached reference photo.
 */
export class WarungSate {
  public readonly group = new THREE.Group();
  public readonly colliders: BoxCollider[] = [];
  public readonly baseX = WARUNG_PLACEMENT.x;
  public readonly baseZ = WARUNG_PLACEMENT.z;
  public readonly baseY: number;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly smokePuffs: SmokePuff[] = [];
  private readonly grillGlowLight: THREE.PointLight;
  private readonly flagMesh: THREE.Mesh;
  private readonly pennantGroup = new THREE.Group();
  private readonly lampLights: THREE.PointLight[] = [];
  private readonly bulbMat: THREE.MeshBasicMaterial;
  private readonly wallClock: WallClock;
  private disposed = false;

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

    // Textures
    const woodVertTex = addTex(createWoodPlanksTexture(maxAniso, '#9a5d2e', true));
    woodVertTex.repeat.set(2, 1);
    const woodHorizTex = addTex(createWoodPlanksTexture(maxAniso, '#8a5026', false));
    woodHorizTex.repeat.set(2, 1);
    const roofMaps = createRoofTileTexture(maxAniso);
    addTex(roofMaps.color);
    addTex(roofMaps.bump);
    const floorTileTex = addTex(createTileTexture(maxAniso, '#cfc6b8', '#aba090', 4));
    floorTileTex.repeat.set(3, 2);
    const wallTileTex = addTex(createTileTexture(maxAniso, '#dfd8cc', '#c2b9aa', 4));
    wallTileTex.repeat.set(3, 2);
    const signTex = addTex(createSateSignTexture(maxAniso));
    const menuTex = addTex(createMenuTexture(maxAniso));

    // Materials
    const woodMat = addMat(new THREE.MeshLambertMaterial({ map: woodVertTex }));
    const woodDarkMat = addMat(new THREE.MeshLambertMaterial({ color: 0x6f3e1d }));
    const woodCounterMat = addMat(new THREE.MeshLambertMaterial({ map: woodHorizTex }));
    const trimMat = addMat(new THREE.MeshLambertMaterial({ color: 0x874e26 }));
    const roofMat = addMat(new THREE.MeshLambertMaterial({
      map: roofMaps.color,
      bumpMap: roofMaps.bump,
      bumpScale: 0.08,
      side: THREE.DoubleSide,
    }));
    const floorMat = addMat(new THREE.MeshLambertMaterial({ map: floorTileTex }));
    const creamWallMat = addMat(new THREE.MeshLambertMaterial({ color: 0xe3dcd0 }));
    const backTileMat = addMat(new THREE.MeshLambertMaterial({ map: wallTileTex }));
    const plinthSideMat = addMat(new THREE.MeshLambertMaterial({ color: 0xa69c8e }));
    const leafMat = addMat(new THREE.MeshLambertMaterial({ color: 0x3d8b2f }));
    const leafDarkMat = addMat(new THREE.MeshLambertMaterial({ color: 0x2b6e22 }));
    const lampShadeMat = addMat(new THREE.MeshLambertMaterial({ color: 0x232220 }));
    this.bulbMat = addMat(new THREE.MeshBasicMaterial({ color: 0xc9c6be }));
    const bulbMat = this.bulbMat;

    // 1. Solid grounded floor plinth (extends 0.45m below ground so ZERO gap or float!)
    const fTop = WARUNG_PLACEMENT.floorTopOffset; // 0.20
    makeBox(5.5, 0.65, 3.2, plinthSideMat, 0, fTop - 0.325, 0);
    // Clean tiled floor surface slightly raised (+0.005) above plinth so zero Z-fighting
    const floorCap = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(5.44, 3.14)), floorMat);
    floorCap.rotation.x = -Math.PI / 2;
    floorCap.position.set(0, fTop + 0.006, 0);
    this.group.add(floorCap);

    // 2. Corner & divider timber posts (grounded cleanly on plinth)
    const postH = 2.65;
    const postY = fTop + postH * 0.5;
    const postPositions: [number, number][] = [
      [-2.58, 1.44],  // Front-left
      [0.34, 1.44],   // Center divider front
      [2.58, 1.44],   // Front-right
      [-2.58, -1.42], // Back-left
      [0.34, -1.42],  // Center back
      [2.58, -1.42],  // Back-right
    ];
    for (const [px, pz] of postPositions) {
      makeBox(0.16, postH, 0.16, woodMat, px, postY, pz);
    }

    // Horizontal top tie beams
    makeBox(5.36, 0.16, 0.16, trimMat, 0, fTop + 2.52, 1.44);
    makeBox(5.36, 0.16, 0.16, trimMat, 0, fTop + 2.52, -1.42);
    makeBox(0.16, 0.16, 3.02, trimMat, -2.58, fTop + 2.52, 0);
    makeBox(0.16, 0.16, 3.02, trimMat, 2.58, fTop + 2.52, 0);
    makeBox(0.14, 0.14, 2.95, woodDarkMat, 0.34, fTop + 2.5, 0);

    // Corner diagonal knee braces (siku kayu)
    const addBrace = (x: number, y: number, z: number, rz: number) => {
      const b = makeBox(0.68, 0.09, 0.09, woodDarkMat, x, y, z);
      b.rotation.z = rz;
    };
    addBrace(-2.34, fTop + 2.26, 1.44, Math.PI * 0.25);
    addBrace(2.34, fTop + 2.26, 1.44, -Math.PI * 0.25);
    addBrace(-2.34, fTop + 2.26, -1.42, Math.PI * 0.25);
    addBrace(2.34, fTop + 2.26, -1.42, -Math.PI * 0.25);

    // Side knee braces
    const addSideBrace = (x: number, y: number, z: number, rx: number) => {
      const b = makeBox(0.09, 0.09, 0.65, woodDarkMat, x, y, z);
      b.rotation.x = rx;
    };
    addSideBrace(-2.58, fTop + 2.26, 1.18, -Math.PI * 0.25);
    addSideBrace(2.58, fTop + 2.26, 1.18, -Math.PI * 0.25);

    // 3. Rear walls (Left tiled kitchen wall + Right cream dining wall)
    makeBox(2.94, 2.48, 0.14, backTileMat, -1.12, fTop + 1.24, -1.42);
    makeBox(2.28, 2.48, 0.14, creamWallMat, 1.46, fTop + 1.24, -1.42);

    // Side wainscot half-wall (Right dining backrest matching photo)
    makeBox(0.12, 0.96, 2.84, woodMat, 2.58, fTop + 0.48, 0.0);
    makeBox(0.18, 0.06, 2.9, woodCounterMat, 2.58, fTop + 0.98, 0.0);

    // Right side upper window rail (left side is kept fully open as a walk-through entrance)
    makeBox(0.14, 0.06, 2.85, woodDarkMat, 2.58, fTop + 1.98, 0.0);

    // 4. LEFT BAY — Wooden Sate Counter, Charcoal Glow, Smoke & Rear Wall Shelf
    // Main wooden counter body
    makeBox(2.74, 0.88, 0.96, woodMat, -1.16, fTop + 0.44, 0.72);
    // Projecting thick wooden countertop
    makeBox(3.12, 0.09, 1.22, woodCounterMat, -1.18, fTop + 0.92, 0.74);

    const counterTopY = fTop + 0.965;
    const shelfTopY = fTop + 1.51;

    // Subtle warm charcoal glow light right over the grill sprite
    this.grillGlowLight = new THREE.PointLight(0xff7426, 0.9, 2.8, 1.8);
    this.grillGlowLight.position.set(-1.16, counterTopY + 0.42, 0.84);
    this.group.add(this.grillGlowLight);

    // Soft rising charcoal grill smoke puffs above the sizzling skewers
    const smokeGeo = addGeo(new THREE.SphereGeometry(0.15, 8, 6));
    for (let i = 0; i < 6; i++) {
      const smMat = addMat(new THREE.MeshBasicMaterial({
        color: 0xf4eee6,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }));
      const sm = new THREE.Mesh(smokeGeo, smMat);
      const bx = -1.62 + (i % 5) * 0.23;
      const bz = 0.68 + (i % 2) * 0.1;
      sm.position.set(bx, counterTopY + 0.56, bz);
      this.group.add(sm);
      this.smokePuffs.push({
        mesh: sm,
        baseX: bx,
        baseZ: bz,
        phase: i * 0.9,
        speed: 0.55 + (i % 3) * 0.12,
      });
    }

    // Wall shelf behind kitchen (stocked with real WebP kerupuk tin, kecap, bawang, cabai & jeruk nipis)
    makeBox(1.85, 0.06, 0.28, woodDarkMat, -1.16, fTop + 1.48, -1.2);

    // Live animated Wall Clock mounted cleanly above the kitchen shelf (clear of jars & front signboard sightline)
    this.wallClock = new WallClock(0.18, maxAniso);
    this.wallClock.group.position.set(-1.12, fTop + 2.11, -1.35 + 0.022);
    this.group.add(this.wallClock.group);

    // Realistic wooden seller chair ("Kursi Tukang Sate") behind the grill counter facing +Z
    const chX = -0.88;
    const chZ = -0.36;
    const chGrp = new THREE.Group();
    chGrp.position.set(chX, fTop, chZ);
    // Plank seat (top at fTop + 0.45)
    [-0.125, 0, 0.125].forEach((sz) => {
      const plank = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.44, 0.036, 0.118)), woodCounterMat);
      plank.position.set(0, 0.432, sz);
      chGrp.add(plank);
    });
    // Seat apron frame
    [
      [0, 0.4, 0.17, 0.39, 0.038, 0.03],
      [0, 0.4, -0.17, 0.39, 0.038, 0.03],
      [-0.18, 0.4, 0, 0.03, 0.038, 0.34],
      [0.18, 0.4, 0, 0.03, 0.038, 0.34],
    ].forEach(([px, py, pz, w, h, d]) => {
      const rail = new THREE.Mesh(addGeo(new THREE.BoxGeometry(w, h, d)), woodDarkMat);
      rail.position.set(px, py, pz);
      chGrp.add(rail);
    });
    // 4 slightly splayed sturdy legs grounded flush at y = 0 (fTop)
    [
      [-0.175, 0.165, -0.05, -0.04],
      [0.175, 0.165, -0.05, 0.04],
      [-0.175, -0.165, 0.05, -0.04],
      [0.175, -0.165, 0.05, 0.04],
    ].forEach(([lx, lz, rx, rz]) => {
      const leg = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.042, 0.425, 0.042)), woodDarkMat);
      leg.position.set(lx, 0.212, lz);
      leg.rotation.set(rx, 0, rz);
      chGrp.add(leg);
    });
    // Stretcher rungs
    const rungL = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.028, 0.028, 0.33)), woodMat);
    rungL.position.set(-0.18, 0.14, 0);
    chGrp.add(rungL);
    const rungR = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.028, 0.028, 0.33)), woodMat);
    rungR.position.set(0.18, 0.14, 0);
    chGrp.add(rungR);
    const rungMid = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.36, 0.028, 0.028)), woodMat);
    rungMid.position.set(0, 0.14, 0);
    chGrp.add(rungMid);
    // Gently reclined slatted backrest (facing +Z toward grill & customers)
    const backGrp = new THREE.Group();
    backGrp.position.set(0, 0.445, -0.185);
    backGrp.rotation.x = -0.1;
    [-0.18, 0.18].forEach((sx) => {
      const stile = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.036, 0.46, 0.036)), woodDarkMat);
      stile.position.set(sx, 0.23, 0);
      backGrp.add(stile);
    });
    const crest = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.41, 0.072, 0.034)), woodCounterMat);
    crest.position.set(0, 0.425, 0);
    backGrp.add(crest);
    const midRail = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.36, 0.03, 0.026)), woodDarkMat);
    midRail.position.set(0, 0.095, 0);
    backGrp.add(midRail);
    [-0.09, 0, 0.09].forEach((bxS) => {
      const slat = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.036, 0.3, 0.018)), woodCounterMat);
      slat.position.set(bxS, 0.26, 0);
      backGrp.add(slat);
    });
    chGrp.add(backGrp);
    this.group.add(chGrp);

    // Two hanging industrial pendant lamps over the grill (shared shade material + single centered light for smoother FPS)
    const shadeMatDouble = addMat(new THREE.MeshLambertMaterial({ color: 0x232220, side: THREE.DoubleSide }));
    [-1.65, -0.58].forEach((lx) => {
      const cord = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6)), lampShadeMat);
      cord.position.set(lx, fTop + 2.26, 0.52);
      this.group.add(cord);

      const shade = new THREE.Mesh(addGeo(new THREE.ConeGeometry(0.22, 0.18, 14, 1, true)), shadeMatDouble);
      shade.position.set(lx, fTop + 2.02, 0.52);
      this.group.add(shade);

      const bulb = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.065, 8, 6)), bulbMat);
      bulb.position.set(lx, fTop + 1.94, 0.52);
      this.group.add(bulb);
    });
    const pt = new THREE.PointLight(0xffcf82, 3.0, 8.2, 1.6);
    pt.position.set(-1.115, fTop + 1.84, 0.52);
    this.group.add(pt);
    this.lampLights.push(pt);

    // 5. RIGHT BAY — Dining Table, Bench, Menu Board & Hanging Plant
    // Wooden framed MENU board mounted cleanly forward of rear wall (+0.03m offset = zero Z-fight)
    makeBox(0.92, 1.12, 0.05, woodDarkMat, 1.28, fTop + 1.62, -1.32);
    const menuPlane = new THREE.Mesh(
      addGeo(new THREE.PlaneGeometry(0.82, 1.02)),
      addMat(new THREE.MeshLambertMaterial({ map: menuTex }))
    );
    menuPlane.position.set(1.28, fTop + 1.62, -1.29);
    this.group.add(menuPlane);

    // Dining table (walkable space around it!)
    const tx = 1.25;
    const tz = 0.18;
    makeBox(0.96, 0.065, 1.08, woodCounterMat, tx, fTop + 0.76, tz);
    [
      [-0.4, -0.45],
      [0.4, -0.45],
      [-0.4, 0.45],
      [0.4, 0.45],
    ].forEach(([lx, lz]) => {
      makeBox(0.075, 0.74, 0.075, woodMat, tx + lx, fTop + 0.37, tz + lz);
    });

    // Dining table props are loaded below from crisp optimized WebP sprites
    const diningTopY = fTop + 0.7925;

    // Wooden bench along right wall
    const bx = 2.18;
    makeBox(0.42, 0.06, 1.56, woodCounterMat, bx, fTop + 0.45, 0.12);
    makeBox(0.36, 0.44, 0.07, woodMat, bx, fTop + 0.22, -0.52);
    makeBox(0.36, 0.44, 0.07, woodMat, bx, fTop + 0.22, 0.76);

    // Hanging green plant pot in right bay
    const potHang = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.14, 0.09, 0.18, 10)), woodDarkMat);
    potHang.position.set(2.05, fTop + 1.85, -0.95);
    this.group.add(potHang);
    const vineRope = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.56, 6)), woodMat);
    vineRope.position.set(2.05, fTop + 2.22, -0.95);
    this.group.add(vineRope);
    for (let v = 0; v < 8; v++) {
      const ang = (v / 8) * Math.PI * 2;
      const leaf = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.14, 7, 6)), v % 2 === 0 ? leafMat : leafDarkMat);
      leaf.scale.set(0.85, 1.3 + (v % 3) * 0.4, 0.85);
      leaf.position.set(2.05 + Math.cos(ang) * 0.14, fTop + 1.82 - (v % 3) * 0.14, -0.95 + Math.sin(ang) * 0.14);
      this.group.add(leaf);
    }

    // 6. Front Wooden Signboard ("SATE") — cleanly tucked below the front roof eave (zero overlap!)
    makeBox(3.85, 0.86, 0.1, woodDarkMat, 0, fTop + 2.22, 1.54);
    const signPlane = new THREE.Mesh(
      addGeo(new THREE.PlaneGeometry(3.78, 0.8)),
      addMat(new THREE.MeshLambertMaterial({ map: signTex }))
    );
    signPlane.position.set(0, fTop + 2.22, 1.596);
    this.group.add(signPlane);

    // 7. Pitched Terracotta Clay-Tile Roof (Atap Genteng)
    const roofPeakY = fTop + 3.82;
    const roofSlopeGeo = addGeo(new THREE.BoxGeometry(6.36, 0.14, 2.34));
    const frontRoof = new THREE.Mesh(roofSlopeGeo, roofMat);
    frontRoof.position.set(0, roofPeakY - 0.56, 0.96);
    frontRoof.rotation.x = 0.5;
    this.group.add(frontRoof);

    const backRoof = new THREE.Mesh(roofSlopeGeo, roofMat);
    backRoof.position.set(0, roofPeakY - 0.56, -0.96);
    backRoof.rotation.x = -0.5;
    this.group.add(backRoof);

    // Ridge beam (bubungan genteng)
    makeBox(6.44, 0.18, 0.24, woodDarkMat, 0, roofPeakY + 0.04, 0);

    // Wooden gable side triangles flush beneath roof slopes
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.82, 0);
    gableShape.lineTo(1.82, 0);
    gableShape.lineTo(0, 1.04);
    gableShape.closePath();
    const gableGeo = addGeo(new THREE.ShapeGeometry(gableShape));
    [-2.58, 2.58].forEach((gx, i) => {
      const gMesh = new THREE.Mesh(gableGeo, woodDarkMat);
      gMesh.rotation.y = i === 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      gMesh.position.set(gx, fTop + 2.6, 0);
      this.group.add(gMesh);
    });

    // 8. Indonesian Flag (Merah Putih) on front-left pole & bunting
    const flagPole = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 8)), woodDarkMat);
    flagPole.position.set(-2.78, fTop + 2.08, 1.56);
    flagPole.rotation.z = 0.52;
    this.group.add(flagPole);

    const flagGeo = addGeo(new THREE.PlaneGeometry(0.56, 0.36, 4, 2));
    const flagCanvas = document.createElement('canvas');
    flagCanvas.width = 128;
    flagCanvas.height = 80;
    const fCtx = flagCanvas.getContext('2d')!;
    fCtx.fillStyle = '#d91f26';
    fCtx.fillRect(0, 0, 128, 40);
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(0, 40, 128, 40);
    const flagTex = addTex(new THREE.CanvasTexture(flagCanvas));
    flagTex.colorSpace = THREE.SRGBColorSpace;
    const flagMat = addMat(new THREE.MeshLambertMaterial({ map: flagTex, side: THREE.DoubleSide }));
    this.flagMesh = new THREE.Mesh(flagGeo, flagMat);
    this.flagMesh.position.set(-3.04, fTop + 2.32, 1.56);
    this.flagMesh.rotation.z = 0.25;
    this.group.add(this.flagMesh);

    // Festive red-and-white triangular pennant bunting on left opening
    const pGeo = addGeo(new THREE.ConeGeometry(0.09, 0.22, 3));
    pGeo.rotateX(Math.PI);
    const redPenMat = addMat(new THREE.MeshLambertMaterial({ color: 0xd92528 }));
    const whitePenMat = addMat(new THREE.MeshLambertMaterial({ color: 0xfaf7f2 }));
    for (let i = 0; i < 6; i++) {
      const pen = new THREE.Mesh(pGeo, i % 2 === 0 ? redPenMat : whitePenMat);
      pen.position.set(-2.35 + i * 0.2, fTop + 2.18 - Math.sin((i / 5) * Math.PI) * 0.08, 1.44);
      this.pennantGroup.add(pen);
    }
    this.group.add(this.pennantGroup);

    // 8b. USER'S 17 REAL OPTIMIZED WEBP WARUNG SATE SPRITES (150KB TOTAL!)
    interface SateSpriteSpec {
      file: string;
      x: number;
      y: number;
      z: number;
      height: number;
      mode: 'upright' | 'flat';
      rotY?: number;
      rotZ?: number;
    }

    const spriteSpecs: SateSpriteSpec[] = [
      // --- Main Counter: Sate Grill Station ---
      { file: 'panggangan_sate', x: -1.16, y: counterTopY, z: 0.72, height: 0.62, mode: 'upright' },
      { file: 'kipas_bambu', x: -2.04, y: counterTopY, z: 0.66, height: 0.48, mode: 'upright', rotY: 0.18, rotZ: 0.16 },
      { file: 'penjepit_arang', x: -0.34, y: counterTopY, z: 0.64, height: 0.46, mode: 'upright', rotY: -0.12, rotZ: -0.18 },

      // --- Main Counter: Raw Prep & Mortar (flat top-down on wood, +8mm = zero Z-fight) ---
      { file: 'sate_mentah', x: -2.36, y: counterTopY + 0.008, z: 1.0, height: 0.55, mode: 'flat', rotZ: 0.12 },
      { file: 'cobek', x: -1.44, y: counterTopY + 0.008, z: 1.12, height: 0.33, mode: 'flat' },
      { file: 'ulekan', x: -1.21, y: counterTopY + 0.015, z: 1.13, height: 0.24, mode: 'flat', rotZ: -0.45 },

      // --- Main Counter: Sauces & Condiments ---
      { file: 'bumbu_kacang', x: -0.82, y: counterTopY, z: 1.08, height: 0.18, mode: 'upright' },
      { file: 'sambal_kecap', x: -0.56, y: counterTopY, z: 1.1, height: 0.175, mode: 'upright' },
      { file: 'bawang_merah', x: -0.32, y: counterTopY, z: 1.06, height: 0.26, mode: 'upright' },
      { file: 'cabai_rawit', x: -0.1, y: counterTopY, z: 1.12, height: 0.155, mode: 'upright' },
      { file: 'jeruk_nipis', x: 0.16, y: counterTopY, z: 1.11, height: 0.135, mode: 'upright' },
      { file: 'kecap_manis', x: 0.14, y: counterTopY, z: 0.72, height: 0.4, mode: 'upright' },

      // --- Kitchen Floor (tucked cleanly against rear tiled wall; doorway stays open!) ---
      { file: 'karung_arang', x: -2.26, y: fTop + 0.006, z: -1.04, height: 0.62, mode: 'upright', rotY: 0.15 },
      { file: 'ember_arang', x: -1.68, y: fTop + 0.006, z: -1.02, height: 0.42, mode: 'upright', rotY: -0.1 },

      // --- Rear Kitchen Wall Shelf ---
      { file: 'kaleng_kerupuk', x: -1.74, y: shelfTopY, z: -1.18, height: 0.38, mode: 'upright' },
      { file: 'kecap_manis', x: -1.32, y: shelfTopY, z: -1.18, height: 0.36, mode: 'upright' },
      { file: 'kecap_manis', x: -1.12, y: shelfTopY, z: -1.19, height: 0.36, mode: 'upright' },
      { file: 'bawang_merah', x: -0.82, y: shelfTopY, z: -1.18, height: 0.25, mode: 'upright' },
      { file: 'cabai_rawit', x: -0.54, y: shelfTopY, z: -1.18, height: 0.17, mode: 'upright' },
      { file: 'jeruk_nipis', x: -0.34, y: shelfTopY, z: -1.18, height: 0.15, mode: 'upright' },

      // --- Right Bay Dining Table (authentic served sate meal!) ---
      { file: 'sate_matang', x: tx - 0.16, y: diningTopY + 0.008, z: tz + 0.16, height: 0.42, mode: 'flat', rotZ: -0.08 },
      { file: 'teko_teh', x: tx + 0.24, y: diningTopY, z: tz - 0.18, height: 0.29, mode: 'upright', rotY: -0.25 },
      { file: 'kaleng_kerupuk', x: tx - 0.26, y: diningTopY, z: tz - 0.28, height: 0.33, mode: 'upright', rotY: 0.22 },
      { file: 'kecap_manis', x: tx - 0.04, y: diningTopY, z: tz - 0.28, height: 0.32, mode: 'upright' },
      { file: 'bumbu_kacang', x: tx + 0.26, y: diningTopY, z: tz + 0.26, height: 0.14, mode: 'upright' },
    ];

    const grouped = new Map<string, SateSpriteSpec[]>();
    for (const s of spriteSpecs) {
      let arr = grouped.get(s.file);
      if (!arr) {
        arr = [];
        grouped.set(s.file, arr);
      }
      arr.push(s);
    }

    const loader = new THREE.TextureLoader();
    grouped.forEach((items, file) => {
      loader.load(`/assets/warung-sate/${file}.webp`, (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
        addTex(tex);

        const img = tex.image as HTMLImageElement;
        const aspect = Math.max(0.15, (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1));
        const mat = addMat(
          new THREE.MeshLambertMaterial({
            map: tex,
            alphaTest: 0.36,
            side: THREE.DoubleSide,
          })
        );

        for (const p of items) {
          const w = p.height * aspect;
          const mesh = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(w, p.height)), mat);
          if (p.mode === 'flat') {
            mesh.rotation.x = -Math.PI * 0.5;
            mesh.rotation.z = p.rotZ ?? 0;
            mesh.position.set(p.x, p.y, p.z);
          } else {
            mesh.position.set(p.x, p.y + p.height * 0.5, p.z);
            mesh.rotation.y = p.rotY ?? 0;
            mesh.rotation.z = p.rotZ ?? 0;
          }
          this.group.add(mesh);
        }
      });
    });

    // 9. PRECISE SOLID WORLD-SPACE AABB COLLIDERS (Zero clipping / zero stuck corners!)
    const addCollider = (lx1: number, lx2: number, lz1: number, lz2: number, topY: number) => {
      this.colliders.push({
        minX: this.baseX + Math.min(lx1, lx2),
        maxX: this.baseX + Math.max(lx1, lx2),
        minZ: this.baseZ + Math.min(lz1, lz2),
        maxZ: this.baseZ + Math.max(lz1, lz2),
        topY,
      });
    };

    // Counter + grill solid block (front-left) — full-height so player cannot clip into counter
    addCollider(-2.74, 0.38, 0.13, 1.36, 3.2);
    // Rear solid wall (full width)
    addCollider(-2.74, 2.74, -1.56, -1.28, 3.2);
    // Back-left corner post only (left entrance between z=-1.28 and z=0.13 is completely open!)
    addCollider(-2.7, -2.46, -1.54, -1.3, 3.2);
    // Right side wainscot solid wall
    addCollider(2.44, 2.72, -1.52, 1.52, 3.2);
    // Front corner & divider posts
    addCollider(-2.7, -2.46, 1.32, 1.56, 3.2);
    addCollider(0.22, 0.46, 1.32, 1.56, 3.2);
    addCollider(2.46, 2.7, 1.32, 1.56, 3.2);
    // Dining table & bench (right bay)
    addCollider(0.75, 1.75, -0.38, 0.74, 3.2);
    addCollider(1.94, 2.44, -0.68, 0.92, 3.2);
    // Charcoal sack & metal bucket tucked along rear kitchen wall (entrance remains wide open!)
    addCollider(-2.54, -1.48, -1.28, -0.82, 0.85);
    // Wooden seller chair ("Kursi Tukang Sate") behind the grill counter
    addCollider(chX - 0.24, chX + 0.24, chZ - 0.25, chZ + 0.22, fTop + 0.94);
  }

  public isInsideFootprint(wx: number, wz: number): boolean {
    return (
      Math.abs(wx - this.baseX) <= WARUNG_PLACEMENT.halfW &&
      Math.abs(wz - this.baseZ) <= WARUNG_PLACEMENT.halfD
    );
  }

  public update(dt: number, elapsed: number, lampFactor: number, clockHour = 12): void {
    this.wallClock.update(clockHour);
    // Subtle charcoal ember pulse illuminating the grill sprite
    this.grillGlowLight.intensity = 0.78 + Math.sin(elapsed * 5.2) * 0.22 + Math.cos(elapsed * 8.7) * 0.1;

    // Strictly ON at 18:00, OFF automatically at 07:00
    const lampIntensity = lampFactor * 5.2;
    this.bulbMat.color.setHex(lampFactor > 0.1 ? 0xfff3c4 : 0xc9c6be);
    for (const l of this.lampLights) {
      l.intensity = lampIntensity;
    }

    // Gentle rising smoke wisps above the sizzling sate grill
    for (const s of this.smokePuffs) {
      s.phase = (s.phase + dt * s.speed) % 2.4;
      const t = s.phase / 2.4;
      s.mesh.position.set(
        s.baseX + Math.sin(elapsed * 1.4 + s.baseX * 3) * 0.08 * t,
        WARUNG_PLACEMENT.floorTopOffset + 1.42 + t * 0.85,
        s.baseZ + Math.cos(elapsed * 1.1 + s.baseZ * 2) * 0.06 * t
      );
      const scale = 0.45 + t * 0.9;
      s.mesh.scale.setScalar(scale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.34;
    }

    // Subtle breeze sway on Indonesian flag & bunting
    this.flagMesh.rotation.y = Math.sin(elapsed * 2.8) * 0.18;
    this.pennantGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.015;
  }

  public dispose(): void {
    this.disposed = true;
    this.wallClock.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
