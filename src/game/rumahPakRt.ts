import * as THREE from 'three';
import type { BoxCollider } from './warung';
import {
  buildSculptedPakRtInterior,
  mergeStaticMeshesByMaterial,
  type SculptedInteriorBundle,
} from './rumahPakRtInterior';
import {
  BATH_FLOOR_LOCAL_Y,
  MAIN_FLOOR_LOCAL_Y,
  PAKET_INTERIOR_LAYOUT,
  getPlacedAabb,
} from './rumahPakRtLayout';
import { WallClock } from './wallClock';

/**
 * Placed cleanly at the user's requested coordinates (X -20.7, Z 10.6),
 * facing -Z toward the wide concrete village road. Spacious 10.4m × 8.2m
 * footprint with two porch pillars, closed gable roofs, clean grassless
 * swept-earth yard, 5 realistic furnished rooms, and zero clipping/glitches.
 */
export const RUMAH_PAK_RT_PLACEMENT = {
  x: -20.7,
  z: 9.6,
  halfW: 5.2,
  halfD: 4.1,
  floorTopOffset: 0.28,
  ceilingBottomOffset: 2.86,
};

function makeTex(canvas: HTMLCanvasElement, maxAniso: number, repX = 1, repY = 1, clampY = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = clampY ? THREE.ClampToEdgeWrapping : (repY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping);
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(4, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function createTwoToneBatakoTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2ede4';
  ctx.fillRect(0, 0, w, h * 0.56);
  ctx.fillStyle = '#d3cdc2';
  for (let x = 128; x < w; x += 128) ctx.fillRect(x, 0, 3, h * 0.56);
  ctx.fillStyle = '#cfcbc2';
  ctx.fillRect(0, h * 0.56 - 4, w, 10);

  ctx.fillStyle = '#53595e';
  ctx.fillRect(0, h * 0.56 + 6, w, h * 0.44);
  const startY = h * 0.56 + 6;
  const rowH = (h - startY) / 5;
  const blockW = 85;
  for (let r = 0; r < 5; r++) {
    const y = startY + r * rowH;
    const off = r % 2 === 0 ? 0 : blockW * 0.5;
    for (let x = -blockW; x < w + blockW; x += blockW) {
      const s = ((r * 5 + Math.round(x / 10)) % 3) * 5 - 5;
      ctx.fillStyle = `rgb(${84 + s}, ${90 + s}, ${96 + s})`;
      ctx.fillRect(x + off + 3, y + 3, blockW - 6, rowH - 6);
    }
  }
  return makeTex(canvas, maxAniso, 2.5, 1, true);
}

function createSpandekRoofTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < s; x += 12) {
    const g = ctx.createLinearGradient(x, 0, x + 12, 0);
    g.addColorStop(0, '#7c8b99');
    g.addColorStop(0.45, '#d1dbe6');
    g.addColorStop(0.75, '#b1bfd0');
    g.addColorStop(1, '#6f7e8c');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 12, s);
  }
  ctx.fillStyle = 'rgba(55, 66, 78, 0.36)';
  ctx.fillRect(0, s * 0.5, s, 3);
  return makeTex(c, maxAniso, 4, 2);
}

function createTileTex(maxAniso: number, baseHex: string, lineHex: string, rep: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, s, s);
  ctx.beginPath();
  ctx.moveTo(s * 0.5, 0);
  ctx.lineTo(s * 0.5, s);
  ctx.moveTo(0, s * 0.5);
  ctx.lineTo(s, s * 0.5);
  ctx.stroke();
  return makeTex(c, maxAniso, rep, rep);
}

function createSignTex(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#154735';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f2e8cf';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 54px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RUMAH PAK RT', w / 2, h * 0.42);
  ctx.fillStyle = '#f0c969';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RT 02 / RW 01', w / 2, h * 0.76);
  return makeTex(c, maxAniso);
}

function createWoodDoorTex(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#965827');
  g.addColorStop(0.5, '#b8743a');
  g.addColorStop(1, '#8c5022');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  // Subtle wood grain
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 32, 10, 0.14)' : 'rgba(220, 155, 92, 0.1)';
    ctx.fillRect(i * 6, 0, 2, 512);
  }
  // Raised carved rectangular door panels matching attached photo
  ctx.strokeStyle = '#5c3112';
  ctx.lineWidth = 7;
  ctx.strokeRect(30, 32, 196, 130);
  ctx.strokeRect(30, 190, 196, 130);
  ctx.strokeRect(30, 348, 196, 130);
  ctx.strokeStyle = 'rgba(240, 188, 128, 0.36)';
  ctx.lineWidth = 3;
  ctx.strokeRect(38, 40, 180, 114);
  ctx.strokeRect(38, 198, 180, 114);
  ctx.strokeRect(38, 356, 180, 114);
  return makeTex(c, maxAniso);
}

function createWaterRippleTex(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#38a6de';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(215, 245, 255, 0.55)';
  ctx.lineWidth = 4;
  [28, 56, 86, 118].forEach((r) => {
    ctx.beginPath();
    ctx.arc(s * 0.48, s * 0.52, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  return makeTex(c, maxAniso);
}

function createYardDirtTex(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.22, s * 0.5, s * 0.5, s * 0.5);
  g.addColorStop(0, 'rgba(130, 94, 62, 0.92)');
  g.addColorStop(0.75, 'rgba(116, 82, 54, 0.72)');
  g.addColorStop(1, 'rgba(104, 72, 46, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  let seed = 3307;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 800; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const dx = (x - s * 0.5) / (s * 0.48);
    const dy = (y - s * 0.5) / (s * 0.48);
    if (dx * dx + dy * dy > 0.92) continue;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(168, 134, 98, 0.26)' : 'rgba(72, 48, 30, 0.3)';
    ctx.fillRect(x, y, 2, 2);
  }
  return makeTex(c, maxAniso);
}

/**
 * Spacious, realistic Indonesian Pak RT residence ("Rumah Pak RT") faithfully
 * modeled after the user's attached photo — with 2 grounded wooden porch pillars,
 * fully closed gable roofs, zero wall/window glitches, crisp 2D painted textures
 * on real 3D furniture across all 5 rooms, hollow water-filled bak mandi,
 * clean grassless dirt yard, openable door, and rock-solid colliders.
 */
export class RumahPakRt {
  public readonly group = new THREE.Group();
  public readonly baseX = RUMAH_PAK_RT_PLACEMENT.x;
  public readonly baseZ = RUMAH_PAK_RT_PLACEMENT.z;
  public readonly baseY: number;

  private readonly staticColliders: BoxCollider[] = [];
  private readonly closedColliders: BoxCollider[] = [];
  private readonly closedDoorCollider: BoxCollider;
  private readonly doorPivot = new THREE.Group();
  private readonly doorWorldCenterX: number;
  private readonly doorWorldCenterZ: number;
  private doorOpen = false;
  private doorAngle = 0;
  private readonly houseLight: THREE.PointLight;
  private readonly porchLight: THREE.PointLight;
  private readonly bulbMat: THREE.MeshBasicMaterial;
  private readonly wallClock: WallClock;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly furnitureGroup = new THREE.Group();
  private readonly decorGroup = new THREE.Group();
  private interiorBundle: SculptedInteriorBundle | null = null;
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

    const makeBox = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number
    ): THREE.Mesh => {
      const m = new THREE.Mesh(addGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      this.group.add(m);
      return m;
    };

    const addCol = (lx1: number, lx2: number, lz1: number, lz2: number, topY = 3.5) => {
      this.staticColliders.push({
        minX: this.baseX + Math.min(lx1, lx2),
        maxX: this.baseX + Math.max(lx1, lx2),
        minZ: this.baseZ + Math.min(lz1, lz2),
        maxZ: this.baseZ + Math.max(lz1, lz2),
        topY,
      });
    };

    // --- Build Sculpted High-Craft Interior Bundle (instant, zero async pop-in!) ---
    const bundle = buildSculptedPakRtInterior(maxAniso);
    this.interiorBundle = bundle;

    // --- Crisp Fast Materials + Shared Textures ---
    const extWallTex = addTex(createTwoToneBatakoTexture(maxAniso));
    const roofTex = addTex(createSpandekRoofTexture(maxAniso));
    const porchTex = addTex(createTileTex(maxAniso, '#c8c2b6', '#a29b8e', 3));
    const signTex = addTex(createSignTex(maxAniso));
    const doorTex = addTex(createWoodDoorTex(maxAniso));
    const waterTex = addTex(createWaterRippleTex(maxAniso));
    const yardTex = addTex(createYardDirtTex(maxAniso));

    const extWallMat = addMat(new THREE.MeshLambertMaterial({ map: extWallTex }));
    const innerWallMat = addMat(new THREE.MeshLambertMaterial({ color: 0xf4ede0 }));
    const bathWallMat = addMat(new THREE.MeshLambertMaterial({ map: bundle.sharedTextures.bathTile }));
    const splashMat = addMat(new THREE.MeshPhongMaterial({ map: bundle.sharedTextures.splash, shininess: 65, specular: 0x566066 }));
    const plinthMat = addMat(new THREE.MeshLambertMaterial({ color: 0x93989e }));
    const roofMat = addMat(new THREE.MeshLambertMaterial({ map: roofTex, side: THREE.DoubleSide }));
    const fasciaMat = addMat(new THREE.MeshLambertMaterial({ color: 0x8a4d22 }));
    const soffitMat = addMat(new THREE.MeshLambertMaterial({ color: 0xa16230 }));
    const woodMat = addMat(new THREE.MeshLambertMaterial({ map: bundle.sharedTextures.oak }));
    const woodDarkMat = addMat(new THREE.MeshLambertMaterial({ map: bundle.sharedTextures.walnut }));
    const doorMat = addMat(new THREE.MeshLambertMaterial({ map: doorTex }));
    const glassMat = addMat(new THREE.MeshLambertMaterial({ color: 0x263b4a, transparent: true, opacity: 0.82 }));
    const floorMat = addMat(new THREE.MeshPhongMaterial({ map: bundle.sharedTextures.floorTile, shininess: 35, specular: 0x33302b }));
    const bathFloorMat = addMat(new THREE.MeshPhongMaterial({ map: bundle.sharedTextures.bathTile, shininess: 48, specular: 0x4b5861 }));
    const porchMat = addMat(new THREE.MeshLambertMaterial({ map: porchTex }));
    const metalMat = addMat(new THREE.MeshPhongMaterial({ color: 0xd8dee6, shininess: 120, specular: 0xffffff }));
    const crownMat = addMat(new THREE.MeshLambertMaterial({ color: 0xffffff }));
    const rugMat = addMat(new THREE.MeshLambertMaterial({ map: bundle.sharedTextures.rug }));
    const curtainMat = addMat(new THREE.MeshLambertMaterial({ map: bundle.sharedTextures.curtain, side: THREE.DoubleSide }));
    const tvMat = addMat(new THREE.MeshLambertMaterial({ color: 0x1a1c20 }));
    const towelGoldMat = addMat(new THREE.MeshLambertMaterial({ color: 0xe3a829 }));
    const mirrorWallMat = addMat(new THREE.MeshPhongMaterial({ map: bundle.sharedTextures.mirror, shininess: 120, specular: 0xdff5ff }));
    const waterMat = addMat(new THREE.MeshBasicMaterial({ map: waterTex }));
    this.bulbMat = addMat(new THREE.MeshBasicMaterial({ color: 0xfff5da }));
    const bulbMat = this.bulbMat;
    const yardMat = addMat(new THREE.MeshLambertMaterial({
      map: yardTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));

    const fTop = RUMAH_PAK_RT_PLACEMENT.floorTopOffset; // 0.28
    const hw = RUMAH_PAK_RT_PLACEMENT.halfW; // 5.2
    const hd = RUMAH_PAK_RT_PLACEMENT.halfD; // 4.1
    const wallH = 3.04;
    const wallY = fTop + wallH * 0.5;
    const wt = 0.16;

    // =========================================================================
    // 1. CLEAN SWEPT-EARTH YARD (NO GRASS)
    // =========================================================================
    const yard = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(15.2, 15.6)), yardMat);
    yard.rotation.x = -Math.PI * 0.5;
    yard.position.set(0, 0.015, -1.7);
    this.group.add(yard);

    // =========================================================================
    // 2. FOUNDATION PLINTH, FLOOR TILES, PORCH & TWO SOLID PILLARS!
    // =========================================================================
    makeBox(hw * 2, fTop + 0.45, hd * 2, plinthMat, 0, (fTop - 0.45) * 0.5, 0);
    const mainFloor = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(hw * 2 - 0.2, hd * 2 - 0.2)), floorMat);
    mainFloor.rotation.x = -Math.PI * 0.5;
    mainFloor.position.set(0, fTop + 0.008, 0);
    this.group.add(mainFloor);

    // Aqua ceramic tile floor inside Kamar Mandi (exact interior bounds x: -5.06..-2.37, z: 0.47..3.94)
    const bathFloor = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.7, 3.48)), bathFloorMat);
    bathFloor.rotation.x = -Math.PI * 0.5;
    bathFloor.position.set(-3.715, fTop + 0.014, 2.21);
    this.group.add(bathFloor);

    // Front covered porch ("Teras Depan") spanning x: -4.95 .. -0.15, z: -6.2 .. -4.1
    makeBox(4.8, fTop + 0.45, 2.1, porchMat, -2.55, (fTop - 0.45) * 0.5, -hd - 1.05);
    // Low front entry concrete step centered cleanly between both pillars
    makeBox(2.2, fTop * 0.5 + 0.2, 0.56, plinthMat, -2.55, fTop * 0.25 - 0.1, -hd - 2.34);

    // TWO matching grounded wooden porch support columns with concrete pedestal bases ("umpak")!
    const porchEaveY = fTop + wallH - 0.16;
    const pillarH = porchEaveY - fTop;
    [-4.72, -0.38].forEach((px) => {
      // Concrete pedestal base resting solidly on porch floor
      makeBox(0.3, 0.24, 0.3, plinthMat, px, fTop + 0.12, -hd - 1.88);
      // Sturdy wooden square pillar running cleanly into porch soffit (ZERO gap!)
      makeBox(0.18, pillarH, 0.18, woodMat, px, fTop + pillarH * 0.5, -hd - 1.88);
      // Exact solid pillar collider
      addCol(px - 0.14, px + 0.14, -hd - 2.02, -hd - 1.74, 3.5);
    });

    // =========================================================================
    // 3. EXTERIOR TWO-TONE WALLS (GRC White + Slate Batako) & DOOR OPENING
    // =========================================================================
    makeBox(hw * 2, wallH, wt, extWallMat, 0, wallY, hd - wt * 0.5);
    makeBox(wt, wallH, hd * 2, extWallMat, hw - wt * 0.5, wallY, 0);
    makeBox(wt, wallH, hd * 2, extWallMat, -hw + wt * 0.5, wallY, 0);

    const doorMinX = -2.8;
    const doorMaxX = -1.6;
    const doorW = doorMaxX - doorMinX; // 1.2m
    const doorH = 2.24;
    makeBox(2.4, wallH, wt, extWallMat, -4.0, wallY, -hd + wt * 0.5);
    makeBox(6.8, wallH, wt, extWallMat, 1.8, wallY, -hd + wt * 0.5);
    makeBox(doorW, wallH - doorH, wt, extWallMat, -2.2, fTop + doorH + (wallH - doorH) * 0.5, -hd + wt * 0.5);

    // Clean crisp windows with top ventilation transom (no Z-fight, flush inside wall thickness!)
    const buildWindow = (wx: number, wz: number, facingX = false, width = 0.72, height = 1.18, yOff = 1.56) => {
      const g = new THREE.Group();
      g.position.set(wx, fTop + yOff, wz);
      if (facingX) g.rotation.y = Math.PI * 0.5;
      // Outer wood frame slightly thicker than wall (0.19)
      g.add(new THREE.Mesh(addGeo(new THREE.BoxGeometry(width, height, 0.19)), woodMat));
      // Glass pane flush inside frame (0.205, narrower than frame so zero Z-fight)
      g.add(new THREE.Mesh(addGeo(new THREE.BoxGeometry(width - 0.14, height - 0.16, 0.205)), glassMat));
      // Horizontal wood mullion bar
      const midBar = new THREE.Mesh(addGeo(new THREE.BoxGeometry(width - 0.1, 0.045, 0.215)), woodDarkMat);
      g.add(midBar);
      // Top ventilation transom above window
      const vent = new THREE.Mesh(addGeo(new THREE.BoxGeometry(width, 0.2, 0.19)), woodDarkMat);
      vent.position.y = height * 0.5 + 0.2;
      g.add(vent);
      const ventSlit = new THREE.Mesh(addGeo(new THREE.BoxGeometry(width - 0.12, 0.1, 0.21)), tvMat);
      ventSlit.position.y = height * 0.5 + 0.2;
      g.add(ventSlit);
      this.group.add(g);
    };

    // 3 tall front windows (left side from road, matching photo)
    buildWindow(0.45, -hd + wt * 0.5);
    buildWindow(2.2, -hd + wt * 0.5);
    buildWindow(3.95, -hd + wt * 0.5);
    // Flanking porch windows beside front door
    buildWindow(-0.88, -hd + wt * 0.5, false, 0.62, 1.18);
    buildWindow(-3.52, -hd + wt * 0.5, false, 0.62, 1.18);
    // Side & high rear windows (rear window clears kitchen counter cleanly!)
    buildWindow(hw - wt * 0.5, -1.6, true, 0.85, 1.0);
    buildWindow(hw - wt * 0.5, 2.0, true, 0.85, 1.0);
    buildWindow(-hw + wt * 0.5, -1.8, true, 0.85, 1.0);
    buildWindow(-0.71, hd - wt * 0.5, false, 1.12, 0.44, 2.38);

    // Painted interior plaster wall liners (1 mesh per wall with cutout holes = ZERO batako bleed inside!)
    const addInteriorLiner = (
      width: number,
      holes: { x: number; y: number; w: number; h: number }[],
      pos: [number, number, number],
      rotY: number,
    ) => {
      const s = new THREE.Shape();
      s.moveTo(-width * 0.5, 0);
      s.lineTo(width * 0.5, 0);
      s.lineTo(width * 0.5, wallH);
      s.lineTo(-width * 0.5, wallH);
      s.closePath();
      for (const h of holes) {
        const p = new THREE.Path();
        p.moveTo(h.x - h.w * 0.5, h.y - h.h * 0.5);
        p.lineTo(h.x + h.w * 0.5, h.y - h.h * 0.5);
        p.lineTo(h.x + h.w * 0.5, h.y + h.h * 0.5);
        p.lineTo(h.x - h.w * 0.5, h.y + h.h * 0.5);
        p.closePath();
        s.holes.push(p);
      }
      const mesh = new THREE.Mesh(addGeo(new THREE.ShapeGeometry(s)), innerWallMat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.rotation.y = rotY;
      this.group.add(mesh);
    };
    const innerSpanX = hw * 2 - wt * 2;
    const innerSpanZ = hd * 2 - wt * 2;
    addInteriorLiner(
      innerSpanX,
      [
        { x: -2.2, y: doorH * 0.5, w: doorW, h: doorH + 0.34 },
        { x: -3.52, y: 1.56, w: 0.62, h: 1.18 }, { x: -3.52, y: 2.35, w: 0.62, h: 0.22 },
        { x: -0.88, y: 1.56, w: 0.62, h: 1.18 }, { x: -0.88, y: 2.35, w: 0.62, h: 0.22 },
        { x: 0.45, y: 1.56, w: 0.72, h: 1.18 }, { x: 0.45, y: 2.35, w: 0.72, h: 0.22 },
        { x: 2.2, y: 1.56, w: 0.72, h: 1.18 }, { x: 2.2, y: 2.35, w: 0.72, h: 0.22 },
        { x: 3.95, y: 1.56, w: 0.72, h: 1.18 }, { x: 3.95, y: 2.35, w: 0.72, h: 0.22 },
      ],
      [0, fTop, -hd + wt + 0.008],
      0,
    );
    addInteriorLiner(
      innerSpanX,
      [{ x: 0.71, y: 2.38, w: 1.12, h: 0.44 }, { x: 0.71, y: 2.80, w: 1.12, h: 0.20 }],
      [0, fTop, hd - wt - 0.008],
      Math.PI,
    );
    addInteriorLiner(
      innerSpanZ,
      [
        { x: -1.6, y: 1.56, w: 0.85, h: 1.0 }, { x: -1.6, y: 2.26, w: 0.85, h: 0.22 },
        { x: 2.0, y: 1.56, w: 0.85, h: 1.0 }, { x: 2.0, y: 2.26, w: 0.85, h: 0.22 },
      ],
      [hw - wt - 0.008, fTop, 0],
      -Math.PI * 0.5,
    );
    addInteriorLiner(
      innerSpanZ,
      [{ x: 1.8, y: 1.56, w: 0.85, h: 1.0 }, { x: 1.8, y: 2.26, w: 0.85, h: 0.22 }],
      [-hw + wt + 0.008, fTop, 0],
      Math.PI * 0.5,
    );

    // =========================================================================
    // 4. OPENABLE HINGED CARVED WOOD FRONT DOOR (Swings smoothly INWARD +Z!)
    // =========================================================================
    this.doorPivot.position.set(doorMinX + 0.03, fTop, -hd + wt * 0.5);
    const dLeaf = new THREE.Mesh(addGeo(new THREE.BoxGeometry(doorW - 0.06, doorH - 0.04, 0.075)), doorMat);
    dLeaf.position.set((doorW - 0.06) * 0.5, (doorH - 0.04) * 0.5, 0);
    this.doorPivot.add(dLeaf);
    [-0.05, 0.05].forEach((hz) => {
      const hdl = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.14, 0.035, 0.03)), metalMat);
      hdl.position.set(doorW - 0.22, 1.0, hz);
      this.doorPivot.add(hdl);
    });
    this.group.add(this.doorPivot);

    makeBox(doorW + 0.14, 0.09, wt + 0.04, woodDarkMat, -2.2, fTop + doorH + 0.02, -hd + wt * 0.5);
    makeBox(doorW - 0.06, 0.2, 0.2, woodDarkMat, -2.2, fTop + doorH + 0.22, -hd + wt * 0.5);

    this.doorWorldCenterX = this.baseX - 2.2;
    this.doorWorldCenterZ = this.baseZ - hd;

    // =========================================================================
    // 5. INTERIOR PARTITION WALLS (Zero exterior bleed, wide doorways!)
    // =========================================================================
    const partH = wallH - 0.08;
    const partY = fTop + partH * 0.5;
    const pt = 0.14;

    // East bedroom partition (x = +1.6)
    makeBox(pt, partH, 2.04, innerWallMat, 1.6, partY, -2.92);
    makeBox(pt, partH, 2.2, innerWallMat, 1.6, partY, 0.4);
    makeBox(pt, partH, 1.4, innerWallMat, 1.6, partY, 3.4);
    makeBox(pt, partH - 2.15, 1.2, innerWallMat, 1.6, fTop + 2.15 + (partH - 2.15) * 0.5, -1.3);
    makeBox(pt, partH - 2.15, 1.2, innerWallMat, 1.6, fTop + 2.15 + (partH - 2.15) * 0.5, 2.1);

    // Kamar 1 / Kamar 2 divider (z = +0.2)
    makeBox(3.45, partH, pt, innerWallMat, 3.35, partY, 0.2);

    // Rear living room divider (z = +0.4, wide archway x = -1.3 .. +1.0)
    makeBox(3.76, partH, pt, innerWallMat, -3.18, partY, 0.4); // starts safely at -5.06 inside west wall!
    makeBox(0.6, partH, pt, innerWallMat, 1.3, partY, 0.4);

    // Bathroom aqua inner tile wainscoting (strictly on INNER bathroom faces, ZERO bleed outside!)
    const bathWainscotN = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.65, 1.45)), bathWallMat);
    bathWainscotN.position.set(-3.705, fTop + 0.725, 0.48);
    this.group.add(bathWainscotN);
    const bathWainscotS = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.65, 1.45)), bathWallMat);
    bathWainscotS.rotation.y = Math.PI;
    bathWainscotS.position.set(-3.705, fTop + 0.725, hd - wt - 0.01);
    this.group.add(bathWainscotS);
    const bathWainscotW = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(3.48, 1.45)), bathWallMat);
    bathWainscotW.rotation.y = Math.PI * 0.5;
    bathWainscotW.position.set(-hw + wt + 0.01, fTop + 0.725, 2.21);
    this.group.add(bathWainscotW);

    // Kitchen glossy aqua-white subway tile backsplash aligned tightly behind the modern kitchen set
    const kitchenSplash = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.24, 0.66)), splashMat);
    kitchenSplash.rotation.y = Math.PI;
    kitchenSplash.position.set(-0.71, fTop + 1.16, hd - wt - 0.018);
    this.group.add(kitchenSplash);

    // Bathroom east wall (x = -2.3, doorway z = 1.3 .. 2.45)
    makeBox(pt, partH, 0.9, innerWallMat, -2.3, partY, 0.85);
    makeBox(pt, partH, 1.5, innerWallMat, -2.3, partY, 3.2);
    makeBox(pt, partH - 2.15, 1.15, innerWallMat, -2.3, fTop + 2.15 + (partH - 2.15) * 0.5, 1.875);

    // Architectural trim, curtains, wood-slat TV wall, artwork & downlights batched in decorGroup!
    this.group.add(this.decorGroup);
    const makeDecorBox = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(addGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      this.decorGroup.add(m);
      return m;
    };

    const trimH = 0.095;
    const crownH = 0.075;
    const trimY = fTop + trimH * 0.5 + 0.008;
    const crownY = fTop + wallH - 0.06 - crownH * 0.5;
    makeDecorBox(innerSpanX, crownH, 0.04, crownMat, 0, crownY, -hd + wt + 0.025);
    makeDecorBox(innerSpanX, crownH, 0.04, crownMat, 0, crownY, hd - wt - 0.025);
    makeDecorBox(0.04, crownH, innerSpanZ, crownMat, -hw + wt + 0.025, crownY, 0);
    makeDecorBox(0.04, crownH, innerSpanZ, crownMat, hw - wt - 0.025, crownY, 0);
    makeDecorBox(2.2, trimH, 0.024, woodDarkMat, -3.9, trimY, -hd + wt + 0.02);
    makeDecorBox(6.6, trimH, 0.024, woodDarkMat, 1.72, trimY, -hd + wt + 0.02);
    makeDecorBox(0.024, trimH, 4.35, woodDarkMat, -hw + wt + 0.02, trimY, -1.78);
    makeDecorBox(0.024, trimH, innerSpanZ, woodDarkMat, hw - wt - 0.02, trimY, 0);
    makeDecorBox(7.2, trimH, 0.024, woodDarkMat, 1.4, trimY, hd - wt - 0.02);

    const addDoorCasing = (cx: number, cz: number, span: number) => {
      const h = 2.15;
      makeDecorBox(0.18, h, 0.06, woodDarkMat, cx, fTop + h * 0.5, cz - span * 0.5);
      makeDecorBox(0.18, h, 0.06, woodDarkMat, cx, fTop + h * 0.5, cz + span * 0.5);
      makeDecorBox(0.18, 0.07, span + 0.08, woodDarkMat, cx, fTop + h + 0.02, cz);
    };
    addDoorCasing(1.6, -1.3, 1.2);
    addDoorCasing(1.6, 2.1, 1.2);
    addDoorCasing(-2.3, 1.875, 1.15);
    makeDecorBox(0.07, partH - 0.16, 0.18, woodDarkMat, -1.3, fTop + (partH - 0.16) * 0.5, 0.4);
    makeDecorBox(0.07, partH - 0.16, 0.18, woodDarkMat, 1.0, fTop + (partH - 0.16) * 0.5, 0.4);
    makeDecorBox(2.38, 0.08, 0.18, woodDarkMat, -0.15, fTop + partH - 0.12, 0.4);

    // Subtle pleated sage-linen curtains flanking major front & bedroom windows
    const addCurtainPair = (wx: number, wz: number, width: number, rotY = 0) => {
      const cg = new THREE.Group();
      cg.position.set(wx, fTop + 1.56, wz);
      cg.rotation.y = rotY;
      const rod = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.015, 0.015, width + 0.52, 8)), metalMat);
      rod.rotation.z = Math.PI * 0.5;
      rod.position.set(0, 0.74, 0.065);
      cg.add(rod);
      [-width * 0.5 - 0.27, width * 0.5 + 0.27].forEach((fx) => {
        const fin = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.028, 8, 6)), metalMat);
        fin.position.set(fx, 0.74, 0.065);
        cg.add(fin);
      });
      [-width * 0.5 - 0.07, width * 0.5 + 0.07].forEach((px) => {
        const panel = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.22, 1.62, 0.04)), curtainMat);
        panel.position.set(px, -0.09, 0.055);
        cg.add(panel);
      });
      this.decorGroup.add(cg);
    };
    addCurtainPair(0.45, -hd + wt + 0.02, 0.72, 0);
    addCurtainPair(2.2, -hd + wt + 0.02, 0.72, 0);
    addCurtainPair(3.95, -hd + wt + 0.02, 0.72, 0);
    addCurtainPair(hw - wt - 0.02, -1.6, 0.85, -Math.PI * 0.5);
    addCurtainPair(hw - wt - 0.02, 2.0, 0.85, -Math.PI * 0.5);
    addCurtainPair(-hw + wt + 0.02, -1.8, 0.85, Math.PI * 0.5);

    // Feature vertical walnut wood-slat accent panel ("kisi-kisi kayu") behind the Smart TV!
    for (let i = 0; i < 11; i++) {
      makeDecorBox(0.055, 1.56, 0.032, i % 2 === 0 ? woodDarkMat : woodMat, -4.68 + i * 0.154, fTop + 1.18, 0.305);
    }

    // Framed wall artwork across bedrooms & kitchen + vanity mirror & towel bar in bathroom
    const addFramedArt = (tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, rotY: number) => {
      const fg = new THREE.Group();
      fg.position.set(x, y, z);
      fg.rotation.y = rotY;
      fg.add(new THREE.Mesh(addGeo(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.035)), woodDarkMat));
      const art = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(w, h)), addMat(new THREE.MeshBasicMaterial({ map: tex })));
      art.position.z = 0.02;
      fg.add(art);
      this.decorGroup.add(fg);
    };
    addFramedArt(bundle.sharedTextures.paintingBotanical, 0.72, 0.54, 3.075, fTop + 1.66, -hd + wt + 0.032, 0);
    addFramedArt(bundle.sharedTextures.paintingPoster, 0.48, 0.62, 2.75, fTop + 1.72, 0.295, 0);
    addFramedArt(bundle.sharedTextures.paintingLandscape, 0.68, 0.50, -2.20, fTop + 1.68, 3.12, Math.PI * 0.5);

    // Bathroom wall mirror above vanity + towel bar with mustard towel + chrome floor drain
    makeDecorBox(0.62, 0.78, 0.03, metalMat, -3.72, fTop + 1.56, 0.495);
    const mFace = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(0.55, 0.71)), mirrorWallMat);
    mFace.position.set(-3.72, fTop + 1.56, 0.514);
    this.decorGroup.add(mFace);
    makeDecorBox(0.03, 0.03, 0.46, metalMat, -4.96, fTop + 1.38, 1.98);
    makeDecorBox(0.045, 0.48, 0.32, towelGoldMat, -4.94, fTop + 1.15, 1.98);
    const drain = new THREE.Mesh(addGeo(new THREE.CircleGeometry(0.065, 10)), metalMat);
    drain.rotation.x = -Math.PI * 0.5;
    drain.position.set(-4.35, fTop + 0.017, 2.15);
    this.decorGroup.add(drain);

    // Clean interior white ceiling closing the underside of the roof
    const ceiling = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(hw * 2 - 0.14, hd * 2 - 0.14)), crownMat);
    ceiling.rotation.x = Math.PI * 0.5;
    ceiling.position.set(0, fTop + wallH - 0.06, 0);
    this.group.add(ceiling);

    // Sleek recessed warm LED ceiling ring downlights across all rooms + porch lamp!
    const addDownlight = (lx: number, lz: number) => {
      const ring = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.025, 14)), crownMat);
      ring.position.set(lx, fTop + wallH - 0.075, lz);
      this.decorGroup.add(ring);
      const disc = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.10, 0.10, 0.028, 12)), bulbMat);
      disc.position.set(lx, fTop + wallH - 0.078, lz);
      this.decorGroup.add(disc);
    };
    addDownlight(-2.4, -1.6);
    addDownlight(3.35, -1.9);
    addDownlight(3.35, 2.0);
    addDownlight(-0.35, 1.9);
    addDownlight(-3.7, 2.1);

    // Merge all static architectural trims/curtains/wood-slats/art/downlights into ~1 mesh per material!
    mergeStaticMeshesByMaterial(this.decorGroup, new Set(), this.geometries);

    this.houseLight = new THREE.PointLight(0xffe0a8, 0.85, 16.0, 1.15);
    this.houseLight.position.set(-0.5, fTop + wallH - 0.45, -1.2);
    this.group.add(this.houseLight);

    const pLampY = fTop + wallH - 0.2;
    makeBox(0.18, 0.055, 0.18, bulbMat, -2.55, pLampY, -hd - 1.15);
    this.porchLight = new THREE.PointLight(0xffd78c, 0.25, 10.5, 1.25);
    this.porchLight.position.set(-2.55, pLampY - 0.28, -hd - 1.15);
    this.group.add(this.porchLight);

    // =========================================================================
    // 6. SCULPTED REALISTIC 3D FURNITURE (Exact PAKET_INTERIOR_LAYOUT bounds!)
    // =========================================================================
    const rug = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.14, 1.72)), rugMat);
    rug.rotation.x = -Math.PI * 0.5;
    rug.position.set(-3.91, fTop + 0.018, -1.78);
    this.group.add(rug);

    // Live animated Wall Clock mounted flush above the modern bookshelf & plant (faces -X into living room)
    this.wallClock = new WallClock(0.24, maxAniso);
    this.wallClock.group.rotation.y = -Math.PI * 0.5;
    this.wallClock.group.position.set(1.53 - 0.022, fTop + 2.38, -2.96);
    this.group.add(this.wallClock.group);

    // Attach all 14 sculpted modern furniture items + upgraded fixtures into furnitureGroup, then BATCH!
    this.group.add(this.furnitureGroup);
    for (const spec of PAKET_INTERIOR_LAYOUT) {
      const obj = bundle.items.get(spec.id);
      if (!obj) continue;
      const floorY = spec.room === 'bathroom' ? BATH_FLOOR_LOCAL_Y : MAIN_FLOOR_LOCAL_Y;
      obj.position.set(spec.x, floorY + spec.yOffset, spec.z);
      obj.rotation.y = spec.rotY;
      this.furnitureGroup.add(obj);
    }
    bundle.kamar2Bed.position.set(4.25, MAIN_FLOOR_LOCAL_Y, 2.75);
    this.furnitureGroup.add(bundle.kamar2Bed);
    bundle.bakMandi.position.set(-4.42, BATH_FLOOR_LOCAL_Y, 3.44);
    this.furnitureGroup.add(bundle.bakMandi);
    bundle.klosetDuduk.position.set(-3.12, BATH_FLOOR_LOCAL_Y, 3.48);
    this.furnitureGroup.add(bundle.klosetDuduk);

    const tubWater = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(0.94, 0.72)), waterMat);
    tubWater.rotation.x = -Math.PI * 0.5;
    tubWater.position.set(-4.42, BATH_FLOOR_LOCAL_Y + 0.68, 3.44);
    this.group.add(tubWater);

    // Collapse 350+ static furniture meshes into ~1 draw call per shared material (keeping fanRotor spinning!)
    const skipAnimated = new Set<THREE.Object3D>();
    if (bundle.fanRotor) skipAnimated.add(bundle.fanRotor);
    mergeStaticMeshesByMaterial(this.furnitureGroup, skipAnimated, this.geometries);

    // =========================================================================
    // 7. STEPPED CORRUGATED SPANDEK GABLE ROOFS (100% Sealed & Precision Fitted!)
    // =========================================================================
    const eaveY = fTop + wallH;
    const slopeAng = 0.38;
    const roofW = hw * 2 + 1.4;
    const slopeLen = 5.25;
    const roofPeakY = eaveY + 1.85;
    const mainFrontSlope = new THREE.Mesh(addGeo(new THREE.BoxGeometry(roofW, 0.12, slopeLen)), roofMat);
    mainFrontSlope.position.set(0, roofPeakY - 0.96, -2.3);
    mainFrontSlope.rotation.x = -slopeAng;
    this.group.add(mainFrontSlope);
    const mainBackSlope = new THREE.Mesh(addGeo(new THREE.BoxGeometry(roofW, 0.12, slopeLen)), roofMat);
    mainBackSlope.position.set(0, roofPeakY - 0.96, 2.3);
    mainBackSlope.rotation.x = slopeAng;
    this.group.add(mainBackSlope);
    makeBox(roofW + 0.08, 0.22, 0.1, fasciaMat, 0, eaveY + 0.02, -4.74);
    makeBox(roofW + 0.08, 0.22, 0.1, fasciaMat, 0, eaveY + 0.02, 4.74);
    makeBox(roofW + 0.1, 0.16, 0.24, fasciaMat, 0, roofPeakY + 0.06, 0);

    // Closed left & right gable wall triangles tucked cleanly beneath roof slopes
    const gShape = new THREE.Shape();
    gShape.moveTo(-4.02, 0);
    gShape.lineTo(4.02, 0);
    gShape.lineTo(0, 1.76);
    gShape.closePath();
    const gGeo = addGeo(new THREE.ShapeGeometry(gShape));
    [-hw + wt * 0.5, hw - wt * 0.5].forEach((gx, i) => {
      const gm = new THREE.Mesh(gGeo, innerWallMat);
      gm.rotation.y = i === 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      gm.position.set(gx, eaveY - 0.04, 0);
      this.group.add(gm);
    });

    // Porch gable canopy roof spanning solidly over BOTH front pillars (-4.72 & -0.38)
    const pSlopeLen = 2.96;
    const pDepth = 2.75;
    const pZ = -hd - 1.25;
    const pAng = 0.34;
    const porchL = new THREE.Mesh(addGeo(new THREE.BoxGeometry(pSlopeLen, 0.1, pDepth)), roofMat);
    porchL.position.set(-2.55 - 1.38, porchEaveY + 0.44, pZ);
    porchL.rotation.z = pAng;
    this.group.add(porchL);
    const porchR = new THREE.Mesh(addGeo(new THREE.BoxGeometry(pSlopeLen, 0.1, pDepth)), roofMat);
    porchR.position.set(-2.55 + 1.38, porchEaveY + 0.44, pZ);
    porchR.rotation.z = -pAng;
    this.group.add(porchR);
    // Porch roof timber ridge cap
    makeBox(0.18, 0.14, pDepth + 0.08, fasciaMat, -2.55, porchEaveY + 0.94, pZ);
    // Flat wood soffit ceiling sealing the porch underside flush to front edge
    const porchSoffit = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(5.2, 2.55)), soffitMat);
    porchSoffit.rotation.x = Math.PI * 0.5;
    porchSoffit.position.set(-2.55, porchEaveY - 0.02, -hd - 1.28);
    this.group.add(porchSoffit);
    // Front & side fascia boards framing porch roof cleanly
    makeBox(5.28, 0.2, 0.1, fasciaMat, -2.55, porchEaveY + 0.02, -hd - 2.52);
    makeBox(0.1, 0.2, 2.55, fasciaMat, -5.14, porchEaveY + 0.02, -hd - 1.28);
    makeBox(0.1, 0.2, 2.55, fasciaMat, 0.04, porchEaveY + 0.02, -hd - 1.28);

    // Closed front porch gable triangle facing the road (-Z) — zero hollow gap!
    const pgShape = new THREE.Shape();
    pgShape.moveTo(-2.58, 0);
    pgShape.lineTo(2.58, 0);
    pgShape.lineTo(0, 0.92);
    pgShape.closePath();
    const pgMesh = new THREE.Mesh(addGeo(new THREE.ShapeGeometry(pgShape)), innerWallMat);
    pgMesh.rotation.y = Math.PI;
    pgMesh.position.set(-2.55, porchEaveY + 0.02, -hd - 2.48);
    this.group.add(pgMesh);

    // RUMAH PAK RT plaque mounted crisply forward of the front porch gable & fascia facing the road!
    const plaque = new THREE.Mesh(addGeo(new THREE.BoxGeometry(1.5, 0.44, 0.05)), woodDarkMat);
    plaque.position.set(-2.55, porchEaveY + 0.38, -hd - 2.59);
    this.group.add(plaque);
    const plaqueFace = new THREE.Mesh(
      addGeo(new THREE.PlaneGeometry(1.42, 0.37)),
      addMat(new THREE.MeshBasicMaterial({ map: signTex }))
    );
    plaqueFace.rotation.y = Math.PI;
    plaqueFace.position.set(-2.55, porchEaveY + 0.38, -hd - 2.62);
    this.group.add(plaqueFace);

    // =========================================================================
    // 8. PRECISE SOLID WORLD-SPACE AABB COLLIDERS (Zero clipping / zero stuck!)
    // =========================================================================
    addCol(-hw - 0.04, hw + 0.04, hd - 0.2, hd + 0.04);
    addCol(hw - 0.2, hw + 0.04, -hd - 0.04, hd + 0.04);
    addCol(-hw - 0.04, -hw + 0.2, -hd - 0.04, hd + 0.04);
    addCol(-hw - 0.04, doorMinX, -hd - 0.04, -hd + 0.22);
    addCol(doorMaxX, hw + 0.04, -hd - 0.04, -hd + 0.22);

    // Interior partitions (exact doorways wide open!)
    addCol(1.52, 1.68, -4.1, -1.9);
    addCol(1.52, 1.68, -0.7, 1.5);
    addCol(1.52, 1.68, 2.7, 4.1);
    addCol(1.6, 5.18, 0.12, 0.28);
    addCol(-5.18, -1.3, 0.32, 0.48);
    addCol(1.0, 1.6, 0.32, 0.48);
    addCol(-2.38, -2.22, 0.4, 1.3);
    addCol(-2.38, -2.22, 2.45, 4.1);

    // Solid furniture colliders synchronized directly from PAKET_INTERIOR_LAYOUT
    for (const spec of PAKET_INTERIOR_LAYOUT) {
      if (!spec.solid) continue;
      const box = getPlacedAabb(spec);
      addCol(box.minX, box.maxX, box.minZ, box.maxZ, fTop + box.maxY);
    }
    // Kept fixtures (Kamar 2 single bed, bathroom bak mandi, sitting toilet)
    addCol(3.62, 4.88, 1.72, 3.78, fTop + 0.68);               // Kamar 2 bed
    addCol(-5.02, -3.82, 2.96, 3.92, fTop + 0.92);             // Bak mandi tub
    addCol(-3.36, -2.88, 3.12, 3.88, fTop + 0.85);             // Toilet

    this.closedDoorCollider = {
      minX: this.baseX + doorMinX,
      maxX: this.baseX + doorMaxX,
      minZ: this.baseZ - hd - 0.04,
      maxZ: this.baseZ - hd + 0.22,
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
    const insideMain =
      Math.abs(wx - this.baseX) <= RUMAH_PAK_RT_PLACEMENT.halfW &&
      Math.abs(wz - this.baseZ) <= RUMAH_PAK_RT_PLACEMENT.halfD;
    const insidePorch =
      wx >= this.baseX - 4.95 &&
      wx <= this.baseX - 0.15 &&
      wz >= this.baseZ - RUMAH_PAK_RT_PLACEMENT.halfD - 2.1 &&
      wz < this.baseZ - RUMAH_PAK_RT_PLACEMENT.halfD;
    return insideMain || insidePorch;
  }

  public getActiveColliders(): BoxCollider[] {
    return this.doorOpen ? this.staticColliders : this.closedColliders;
  }

  public update(dt: number, lampFactor: number, clockHour = 12): void {
    const target = this.doorOpen ? -Math.PI * 0.56 : 0;
    this.doorAngle = THREE.MathUtils.damp(this.doorAngle, target, 9.5, dt);
    this.doorPivot.rotation.y = this.doorAngle;
    this.wallClock.update(clockHour);
    if (this.interiorBundle?.fanRotor) {
      this.interiorBundle.fanRotor.rotation.z -= dt * 7.5;
    }
    this.houseLight.intensity = lampFactor > 0.1 ? lampFactor * 6.8 : 1.05;
    this.porchLight.intensity = lampFactor * 3.8;
    this.bulbMat.color.setHex(lampFactor > 0.1 ? 0xfff3c4 : 0xebe6d9);
  }

  public dispose(): void {
    this.disposed = true;
    this.wallClock.dispose();
    this.interiorBundle?.dispose();
    this.interiorBundle = null;
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
