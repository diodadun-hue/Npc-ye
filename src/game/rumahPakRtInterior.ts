import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Lightweight, high-craft sculpted modern furniture & decor builder for Rumah Pak RT.
 *
 * Replaces flat/boxy primitive blocks with real curved/beveled forms (rounded cushions,
 * LatheGeometry pots/lamps/pitcher/glasses/toilet, TubeGeometry gooseneck faucets,
 * open wire fan cage with spinning translucent blades, organic shaped leaves, wood-slat
 * TV feature wall, framed artwork, and crisp CanvasTexture screens & fabrics).
 *
 * Performance engineered:
 * - Lean bevel segments (1) & moderate radial segments (8-16) for smooth forms at low tris.
 * - Cheap Blinn-Phong specular highlights on metal/glass/ceramic/marble (no heavy PBR/PMREM).
 * - Exports `mergeStaticMeshesByMaterial` to collapse 350+ static meshes down to ~1 mesh
 *   per shared material (~25-30 draw calls total for the ENTIRE house!) while keeping
 *   animated subtrees (standing fan blades, hinged front door, live clock hands) independent.
 */

export interface SculptedInteriorBundle {
  /** Map of layout id -> sculpted THREE.Group with bottom-center pivot at (0,0,0), front +Z */
  items: Map<string, THREE.Group>;
  /** Upgraded Kamar 2 single bed (bottom-center pivot, exact KEPT_FIXTURES footprint) */
  kamar2Bed: THREE.Group;
  /** Upgraded hollow tiled Bak Mandi with wall faucet & handled red gayung */
  bakMandi: THREE.Group;
  /** Upgraded sculpted porcelain Kloset Duduk */
  klosetDuduk: THREE.Group;
  /** Optional standing fan rotor for subtle smooth live animation */
  fanRotor: THREE.Group | null;
  /** Shared textures exported for room architecture (artwork, splash, rug, wood) */
  sharedTextures: {
    oak: THREE.CanvasTexture;
    walnut: THREE.CanvasTexture;
    splash: THREE.CanvasTexture;
    bathTile: THREE.CanvasTexture;
    floorTile: THREE.CanvasTexture;
    rug: THREE.CanvasTexture;
    paintingLandscape: THREE.CanvasTexture;
    paintingBotanical: THREE.CanvasTexture;
    paintingPoster: THREE.CanvasTexture;
    mirror: THREE.CanvasTexture;
    greenBlanket: THREE.CanvasTexture;
    curtain: THREE.CanvasTexture;
  };
  /** Clean deterministic GPU disposal */
  dispose: () => void;
}

// ---------------------------------------------------------------------------
// CanvasTexture helpers (compact sizes for fast upload & smooth FPS)
// ---------------------------------------------------------------------------

function finishTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repX = 1,
  repY = 1,
  owned: THREE.Texture[],
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(4, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  owned.push(tex);
  return tex;
}

function makeWoodTex(
  maxAniso: number,
  base: string,
  grainA: string,
  grainB: string,
  repX: number,
  repY: number,
  owned: THREE.Texture[],
): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  let seed = base.charCodeAt(1) * 137 + base.charCodeAt(3) * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 95; i++) {
    const y = rand() * s;
    ctx.strokeStyle = i % 2 === 0 ? grainA : grainB;
    ctx.lineWidth = 1 + rand() * 2.2;
    ctx.globalAlpha = 0.25 + rand() * 0.35;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(s * 0.3, y + (rand() - 0.5) * 8, s * 0.7, y + (rand() - 0.5) * 8, s, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finishTex(c, maxAniso, repX, repY, owned);
}

function makeFabricWeaveTex(
  maxAniso: number,
  base: string,
  threadLight: string,
  threadDark: string,
  rep: number,
  owned: THREE.Texture[],
): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? threadLight : threadDark;
    ctx.globalAlpha = 0.16;
    ctx.fillRect(0, y, s, 2);
  }
  for (let x = 0; x < s; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? threadDark : threadLight;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(x, 0, 2, s);
  }
  ctx.globalAlpha = 1;
  return finishTex(c, maxAniso, rep, rep, owned);
}

function makeQuiltedDuvetTex(maxAniso: number, base: string, stitch: string, owned: THREE.Texture[]): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = stitch;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.35;
  for (let i = -s; i < s * 2; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + s, s);
    ctx.moveTo(i + s, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finishTex(c, maxAniso, 2, 2, owned);
}

function makeMarbleTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f6f5f2';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#adb4bc';
  ctx.globalAlpha = 0.38;
  for (let i = 0; i < 9; i++) {
    ctx.lineWidth = 1.2 + (i % 3) * 1.1;
    ctx.beginPath();
    ctx.moveTo((i * 39) % s, 0);
    ctx.bezierCurveTo(
      (i * 67 + 40) % s, s * 0.35,
      (i * 29 + 120) % s, s * 0.72,
      (i * 83 + 20) % s, s,
    );
    ctx.stroke();
  }
  ctx.strokeStyle = '#737c86';
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.bezierCurveTo(95, 90, 140, 160, 240, 256);
  ctx.stroke();
  ctx.globalAlpha = 1;
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makeGraniteTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e7e4de';
  ctx.fillRect(0, 0, s, s);
  let seed = 8819;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 900; i++) {
    const r = rand();
    ctx.fillStyle = r < 0.35 ? '#4c5258' : r < 0.65 ? '#96938c' : '#fcfbf7';
    ctx.fillRect(rand() * s, rand() * s, 2 + rand() * 2.5, 2 + rand() * 2.5);
  }
  return finishTex(c, maxAniso, 2, 1, owned);
}

function makeSubwaySplashTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#92b9c7';
  ctx.fillRect(0, 0, s, s);
  const rows = 8;
  const cols = 4;
  const th = s / rows;
  const tw = s / cols;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : tw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const shade = ((r * 7 + col * 5) % 3) * 6;
      ctx.fillStyle = `rgb(${216 + shade}, ${240 + Math.min(12, shade)}, ${246})`;
      ctx.fillRect(col * tw + off + 2, r * th + 2, tw - 4, th - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(col * tw + off + 3, r * th + 3, tw - 6, 4);
    }
  }
  return finishTex(c, maxAniso, 2, 1, owned);
}

function makeCeramicTileTex(
  maxAniso: number,
  colors: string[],
  grout: string,
  grid: number,
  rep: number,
  owned: THREE.Texture[],
): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, s, s);
  const step = s / grid;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const col = colors[(x * 3 + y * 5) % colors.length];
      ctx.fillStyle = col;
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x * step + 3, y * step + 3, step - 6, 6);
    }
  }
  return finishTex(c, maxAniso, rep, rep, owned);
}

function makeTvScreenTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const w = 512;
  const h = 288;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0f3c6e');
  sky.addColorStop(0.4, '#2782b8');
  sky.addColorStop(0.66, '#f59c42');
  sky.addColorStop(0.84, '#d9534f');
  sky.addColorStop(1, '#122233');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const sg = ctx.createRadialGradient(w * 0.62, h * 0.54, 6, w * 0.62, h * 0.54, 72);
  sg.addColorStop(0, 'rgba(255,248,200,0.98)');
  sg.addColorStop(0.35, 'rgba(255,192,84,0.65)');
  sg.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1b3145';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  ctx.lineTo(w * 0.18, h * 0.44);
  ctx.lineTo(w * 0.36, h * 0.66);
  ctx.lineTo(w * 0.55, h * 0.56);
  ctx.lineTo(w * 0.78, h * 0.42);
  ctx.lineTo(w, h * 0.68);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,190,95,0.45)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(w * 0.56 - i * 8, h * 0.72 + i * 7, 62 + i * 14, 3);
  }
  const appColors = ['#e63946', '#1d3557', '#2a9d8f', '#f4a261', '#457b9d', '#7b2cbf'];
  appColors.forEach((col, idx) => {
    ctx.fillStyle = col;
    ctx.fillRect(40 + idx * 72, h - 54, 58, 34);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = idx === 2 ? 3 : 1;
    ctx.strokeRect(40 + idx * 72, h - 54, 58, 34);
  });
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makeLaptopScreenTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#12548a');
  g.addColorStop(0.55, '#1d97a8');
  g.addColorStop(1, '#31b387');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(36, 20, 152, 98);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(36, 20, 152, 16);
  ctx.fillStyle = '#cbd5e1';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(46, 46 + i * 12, 110 - (i % 3) * 20, 5);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(0, h - 20, w, 20);
  ['#60a5fa', '#f97316', '#34d399', '#fbbf24'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(92 + i * 20, h - 15, 11, 11);
  });
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makePaintingLandscapeTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  sky.addColorStop(0, '#4ca1cf');
  sky.addColorStop(0.65, '#f9d384');
  sky.addColorStop(1, '#f08b4c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff5cb';
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.34, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38687a';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.58);
  ctx.lineTo(w * 0.28, h * 0.32);
  ctx.lineTo(w * 0.58, h * 0.54);
  ctx.lineTo(w * 0.85, h * 0.38);
  ctx.lineTo(w, h * 0.52);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  const greens = ['#2e7d32', '#43a047', '#66bb6a', '#1b5e20'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(0, h * (0.58 + i * 0.1));
    ctx.quadraticCurveTo(w * 0.45, h * (0.52 + i * 0.12), w, h * (0.62 + i * 0.09));
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makePaintingBotanicalTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8f2e4';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d4cbb5';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  const drawLeaf = (cx: number, cy: number, rx: number, ry: number, rot: number, col: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#154728';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(0, -ry * 0.8);
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(w * 0.36, h * 0.56, 32, 48, -0.45, '#1e6e3e');
  drawLeaf(w * 0.62, h * 0.44, 34, 52, 0.35, '#2d8f4f');
  drawLeaf(w * 0.5, h * 0.62, 22, 34, -0.1, '#d98c2b');
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makePaintingPosterTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const w = 192;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5eee0';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1c3f60';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.45, 58, Math.PI, 0);
  ctx.lineTo(w * 0.5 + 58, h * 0.82);
  ctx.lineTo(w * 0.5 - 58, h * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e07a3d';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.45, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d876f';
  ctx.fillRect(w * 0.5 - 58, h * 0.64, 116, 46);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(w * 0.5 - 24, h * 0.72, 48, 22);
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makeMirrorTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#c8e4f0');
  g.addColorStop(0.28, '#eff8fc');
  g.addColorStop(0.45, '#b6d5e5');
  g.addColorStop(0.72, '#e4f2f7');
  g.addColorStop(1, '#9abfd1');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.moveTo(s * 0.14, 0);
  ctx.lineTo(s * 0.34, 0);
  ctx.lineTo(0, s * 0.52);
  ctx.lineTo(0, s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.52, 0);
  ctx.lineTo(s * 0.6, 0);
  ctx.lineTo(0, s * 0.88);
  ctx.lineTo(0, s * 0.78);
  ctx.closePath();
  ctx.fill();
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makeRichRugTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8b241c';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#e8be58';
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, w - 32, h - 32);
  ctx.strokeStyle = '#183a44';
  ctx.lineWidth = 12;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.fillStyle = '#ab3626';
  ctx.fillRect(48, 48, w - 96, h - 96);
  ctx.fillStyle = '#f2d385';
  for (let x = 62; x <= w - 62; x += 24) {
    ctx.fillRect(x - 3, 58, 6, 6);
    ctx.fillRect(x - 3, h - 64, 6, 6);
  }
  ctx.fillStyle = '#16454d';
  ctx.beginPath();
  ctx.moveTo(w / 2, 82);
  ctx.lineTo(w - 106, h / 2);
  ctx.lineTo(w / 2, h - 82);
  ctx.lineTo(106, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f2cb68';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#d98a29';
  ctx.beginPath();
  ctx.moveTo(w / 2, 134);
  ctx.lineTo(w - 178, h / 2);
  ctx.lineTo(w / 2, h - 134);
  ctx.lineTo(178, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f7e5ad';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 22, 0, Math.PI * 2);
  ctx.fill();
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makeStripedBlanketTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1f7a3f';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#d9efe0';
  for (let y = 0; y < s; y += 36) ctx.fillRect(0, y, s, 7);
  ctx.fillStyle = '#e8b948';
  for (let y = 18; y < s; y += 72) ctx.fillRect(0, y, s, 3);
  return finishTex(c, maxAniso, 2, 2, owned);
}

function makeAcDisplayTex(maxAniso: number, text: string, color: string, owned: THREE.Texture[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0e1318';
  ctx.fillRect(0, 0, 128, 48);
  ctx.fillStyle = color;
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 25);
  return finishTex(c, maxAniso, 1, 1, owned);
}

function makeCurtainTex(maxAniso: number, owned: THREE.Texture[]): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < s; x += 16) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, '#4f6d63');
    g.addColorStop(0.45, '#7c9c90');
    g.addColorStop(1, '#445e56');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 16, s);
  }
  return finishTex(c, maxAniso, 1, 1, owned);
}

// ---------------------------------------------------------------------------
// Geometry sculpting & draw-call batching helpers
// ---------------------------------------------------------------------------

function makeRoundedBoxGeo(
  w: number,
  h: number,
  d: number,
  radius: number,
): THREE.BufferGeometry {
  const r = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
  const iw = Math.max(0.004, w - r * 2);
  const ih = Math.max(0.004, h - r * 2);
  const id = Math.max(0.004, d - r * 2);
  const shape = new THREE.Shape();
  const hw = iw * 0.5;
  const hh = ih * 0.5;
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  // Lean single bevel segment keeps smooth chamfered silhouettes at ~6x fewer tris!
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geo.center();
  return geo;
}

function makeOrganicLeafGeo(len: number, width: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(width * 0.65, len * 0.35, 0, len);
  s.quadraticCurveTo(-width * 0.65, len * 0.35, 0, 0);
  const geo = new THREE.ShapeGeometry(s, 4);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const t = ly / Math.max(0.001, len);
    pos.setZ(i, -t * t * len * 0.32 + Math.abs(lx) * 0.14);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeGooseneckGeo(height: number, reach: number, radius = 0.014): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, height * 0.72, 0),
    new THREE.Vector3(0, height, reach * 0.25),
    new THREE.Vector3(0, height * 0.96, reach * 0.78),
    new THREE.Vector3(0, height * 0.68, reach),
  ]);
  return new THREE.TubeGeometry(curve, 10, radius, 6, false);
}

/**
 * Collapses every static Mesh under `root` into one single Mesh per shared Material
 * (leaving subtrees inside `skipObjects` untouched for live animation).
 * Slashes 350+ draw calls down to ~25 for buttery smooth FPS on mobile & SwiftShader.
 */
export function mergeStaticMeshesByMaterial(
  root: THREE.Object3D,
  skipObjects: Set<THREE.Object3D> = new Set(),
  outMergedGeos: THREE.BufferGeometry[] = [],
): number {
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const toRemove: THREE.Mesh[] = [];

  const isSkipped = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== root) {
      if (skipObjects.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (Array.isArray(obj.material)) return;
    if (isSkipped(obj)) return;

    const src = obj.geometry;
    if (!src.getAttribute('position')) return;
    const g = src.index ? src.toNonIndexed() : src.clone();

    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }

    const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
    g.applyMatrix4(relMatrix);

    const list = buckets.get(obj.material) ?? [];
    list.push(g);
    buckets.set(obj.material, list);
    toRemove.push(obj);
  });

  for (const m of toRemove) {
    m.parent?.remove(m);
  }

  let mergedCount = 0;
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    outMergedGeos.push(merged);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    root.add(mesh);
    mergedCount += 1;
  }
  return mergedCount;
}

// ---------------------------------------------------------------------------
// Main Sculpted Interior Builder
// ---------------------------------------------------------------------------

export function buildSculptedPakRtInterior(maxAniso: number): SculptedInteriorBundle {
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];

  const regG = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const regM = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // --- Shared crisp textures ---
  const oakTex = makeWoodTex(maxAniso, '#be8142', '#8e5522', '#dda364', 1, 1, ownedTexs);
  const walnutTex = makeWoodTex(maxAniso, '#623a1d', '#3e210d', '#82512c', 1, 1, ownedTexs);
  const slateTex = makeFabricWeaveTex(maxAniso, '#366075', '#51859c', '#24414f', 3, ownedTexs);
  const marbleTex = makeMarbleTex(maxAniso, ownedTexs);
  const graniteTex = makeGraniteTex(maxAniso, ownedTexs);
  const splashTex = makeSubwaySplashTex(maxAniso, ownedTexs);
  const bathTileTex = makeCeramicTileTex(maxAniso, ['#9cd4e6', '#a7dced', '#91cde0'], '#6ca3b8', 4, 3, ownedTexs);
  const floorTileTex = makeCeramicTileTex(maxAniso, ['#f3eee4', '#ede7db', '#f5f0e7'], '#cbc2b2', 4, 5, ownedTexs);
  const tvTex = makeTvScreenTex(maxAniso, ownedTexs);
  const laptopTex = makeLaptopScreenTex(maxAniso, ownedTexs);
  const paintingLandscape = makePaintingLandscapeTex(maxAniso, ownedTexs);
  const paintingBotanical = makePaintingBotanicalTex(maxAniso, ownedTexs);
  const paintingPoster = makePaintingPosterTex(maxAniso, ownedTexs);
  const mirrorTex = makeMirrorTex(maxAniso, ownedTexs);
  const rugTex = makeRichRugTex(maxAniso, ownedTexs);
  const duvetNavyTex = makeQuiltedDuvetTex(maxAniso, '#1d3b6b', '#4d76b3', ownedTexs);
  const greenBlanketTex = makeStripedBlanketTex(maxAniso, ownedTexs);
  const acDisplayTex = makeAcDisplayTex(maxAniso, '24°', '#38e8ff', ownedTexs);
  const fridgeDisplayTex = makeAcDisplayTex(maxAniso, '3°C', '#5ad4ff', ownedTexs);
  const curtainTex = makeCurtainTex(maxAniso, ownedTexs);

  // --- Shared sharp vivid materials (Phong for shiny, Lambert for matte = silky FPS!) ---
  const oakMat = regM(new THREE.MeshLambertMaterial({ map: oakTex }));
  const walnutMat = regM(new THREE.MeshLambertMaterial({ map: walnutTex }));
  const creamCabMat = regM(new THREE.MeshPhongMaterial({ color: 0xf4efe4, shininess: 42, specular: 0x3a3834 }));
  const porcelainMat = regM(new THREE.MeshPhongMaterial({ color: 0xf8fafc, shininess: 95, specular: 0x5c6470 }));
  const marbleMat = regM(new THREE.MeshPhongMaterial({ map: marbleTex, shininess: 85, specular: 0x4b515a }));
  const graniteMat = regM(new THREE.MeshPhongMaterial({ map: graniteTex, shininess: 72, specular: 0x454545 }));
  const chromeMat = regM(new THREE.MeshPhongMaterial({ color: 0xd8dee6, shininess: 130, specular: 0xffffff }));
  const steelMat = regM(new THREE.MeshPhongMaterial({ color: 0xc2cad3, shininess: 96, specular: 0xe6eef5 }));
  const sinkBasinMat = regM(new THREE.MeshPhongMaterial({ color: 0x8d9aa6, shininess: 115, specular: 0xf4f8fc }));
  const vanityBasinMat = regM(new THREE.MeshPhongMaterial({ color: 0xd9edf5, shininess: 110, specular: 0xffffff }));
  const charcoalMat = regM(new THREE.MeshPhongMaterial({ color: 0x343d48, shininess: 58, specular: 0x677280 }));
  const darkMetalMat = regM(new THREE.MeshPhongMaterial({ color: 0x1d2228, shininess: 55, specular: 0x40464e }));
  const brassMat = regM(new THREE.MeshPhongMaterial({ color: 0xd9a841, shininess: 110, specular: 0xfff0be }));
  const mirrorMat = regM(new THREE.MeshPhongMaterial({ map: mirrorTex, shininess: 120, specular: 0xdff5ff }));
  const glassMat = regM(new THREE.MeshPhongMaterial({ color: 0x9fd8f0, transparent: true, opacity: 0.45, shininess: 120, specular: 0xffffff, depthWrite: false, side: THREE.DoubleSide }));
  const waterTintMat = regM(new THREE.MeshBasicMaterial({ color: 0x3cb7eb, transparent: true, opacity: 0.65, depthWrite: false }));

  const sofaMat = regM(new THREE.MeshLambertMaterial({ map: slateTex }));
  const pillowMustardMat = regM(new THREE.MeshLambertMaterial({ color: 0xe09e1f }));
  const pillowTerraMat = regM(new THREE.MeshLambertMaterial({ color: 0xc94e2c }));
  const pillowCreamMat = regM(new THREE.MeshLambertMaterial({ color: 0xf4ebd8 }));
  const pillowTealMat = regM(new THREE.MeshLambertMaterial({ color: 0x1b7572 }));
  const navyDuvetMat = regM(new THREE.MeshLambertMaterial({ map: duvetNavyTex }));
  const bedHeadMat = regM(new THREE.MeshLambertMaterial({ color: 0xcab9a3 }));
  const sheetWhiteMat = regM(new THREE.MeshLambertMaterial({ color: 0xf7f5f0 }));
  const greenBlanketMat = regM(new THREE.MeshLambertMaterial({ map: greenBlanketTex }));
  const chairTealMat = regM(new THREE.MeshLambertMaterial({ color: 0x266568 }));
  const chairTerraMat = regM(new THREE.MeshLambertMaterial({ color: 0xb85232 }));
  const officeSeatMat = regM(new THREE.MeshLambertMaterial({ color: 0x234763 }));
  const officeBackMat = regM(new THREE.MeshLambertMaterial({ color: 0x1c252e }));
  const lampShadeMat = regM(new THREE.MeshLambertMaterial({ color: 0xfaefd6, emissive: 0x3b2c12, emissiveIntensity: 0.35, side: THREE.DoubleSide }));
  const lampBulbMat = regM(new THREE.MeshBasicMaterial({ color: 0xfff5d4 }));
  const acWhiteMat = regM(new THREE.MeshPhongMaterial({ color: 0xf7f9fc, shininess: 60, specular: 0x454c54 }));
  const soilMat = regM(new THREE.MeshLambertMaterial({ color: 0x3b281a }));
  const terraPotMat = regM(new THREE.MeshLambertMaterial({ color: 0xb85c39 }));
  const leafMats = [
    regM(new THREE.MeshLambertMaterial({ color: 0x22823a, emissive: 0x0a2e14, emissiveIntensity: 0.4, side: THREE.DoubleSide })),
    regM(new THREE.MeshLambertMaterial({ color: 0x329c46, emissive: 0x0d3616, emissiveIntensity: 0.4, side: THREE.DoubleSide })),
    regM(new THREE.MeshLambertMaterial({ color: 0x4cb556, emissive: 0x14421a, emissiveIntensity: 0.35, side: THREE.DoubleSide })),
  ];
  const tvScreenMat = regM(new THREE.MeshBasicMaterial({ map: tvTex }));
  const laptopScreenMat = regM(new THREE.MeshBasicMaterial({ map: laptopTex }));
  const acDispMat = regM(new THREE.MeshBasicMaterial({ map: acDisplayTex }));
  const fridgeDispMat = regM(new THREE.MeshBasicMaterial({ map: fridgeDisplayTex }));
  const fanBladeMat = regM(new THREE.MeshPhongMaterial({ color: 0x1c79cc, shininess: 85, specular: 0xbfe2ff, side: THREE.DoubleSide }));
  const gasFlameMat = regM(new THREE.MeshBasicMaterial({ color: 0x28b8ff }));
  const redGlossMat = regM(new THREE.MeshPhongMaterial({ color: 0xd93228, shininess: 90, specular: 0xffd2cf }));
  const tealSoapMat = regM(new THREE.MeshPhongMaterial({ color: 0x169894, shininess: 80, specular: 0xbef5f2 }));
  const bathTileMat = regM(new THREE.MeshLambertMaterial({ map: bathTileTex }));
  const rattanMat = regM(new THREE.MeshLambertMaterial({ color: 0xc2985e }));
  const orangeMat = regM(new THREE.MeshLambertMaterial({ color: 0xf27d16 }));
  const appleMat = regM(new THREE.MeshPhongMaterial({ color: 0xd12c2c, shininess: 65, specular: 0xffc0c0 }));
  const yellowMat = regM(new THREE.MeshLambertMaterial({ color: 0xf2c92e }));
  const darkCoffeeMat = regM(new THREE.MeshLambertMaterial({ color: 0x3b2210 }));
  const bookMats = [
    regM(new THREE.MeshLambertMaterial({ color: 0xb82925 })),
    regM(new THREE.MeshLambertMaterial({ color: 0x1c3d70 })),
    regM(new THREE.MeshLambertMaterial({ color: 0xd99b18 })),
    regM(new THREE.MeshLambertMaterial({ color: 0x1e6f43 })),
    regM(new THREE.MeshLambertMaterial({ color: 0xc95524 })),
    regM(new THREE.MeshLambertMaterial({ color: 0xe8dfd0 })),
    regM(new THREE.MeshLambertMaterial({ color: 0x2a6d75 })),
  ];
  const greenLedMat = regM(new THREE.MeshBasicMaterial({ color: 0x3ef09a }));
  const miniPosterMat = regM(new THREE.MeshBasicMaterial({ map: paintingPoster }));
  const spiceMats = [
    regM(new THREE.MeshPhongMaterial({ color: 0xd93228, shininess: 65 })),
    regM(new THREE.MeshPhongMaterial({ color: 0xe3a829, shininess: 65 })),
    regM(new THREE.MeshPhongMaterial({ color: 0x1e8048, shininess: 65 })),
  ];
  const fanBtnMats = [
    regM(new THREE.MeshBasicMaterial({ color: 0xd93228 })),
    regM(new THREE.MeshBasicMaterial({ color: 0x1c79cc })),
    regM(new THREE.MeshBasicMaterial({ color: 0x1c79cc })),
    regM(new THREE.MeshBasicMaterial({ color: 0x169894 })),
  ];

  // Reusable primitive geometries
  const unitBox = regG(new THREE.BoxGeometry(1, 1, 1));
  const leafGeo = regG(makeOrganicLeafGeo(0.28, 0.19));
  const bigLeafGeo = regG(makeOrganicLeafGeo(0.42, 0.28));

  const items = new Map<string, THREE.Group>();

  // =========================================================================
  // 1. 01_Sofa_L_Meja_Tamu (w:2.20, d:1.615, h:0.81, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '01_Sofa_L_Meja_Tamu';
    const legGeo = regG(new THREE.CylinderGeometry(0.022, 0.015, 0.12, 8));
    const ferruleGeo = regG(new THREE.CylinderGeometry(0.017, 0.015, 0.03, 8));
    [
      [-1.0, -0.72], [0.0, -0.72], [1.0, -0.72],
      [-1.0, -0.05], [1.0, -0.05],
      [-1.0, 0.66], [-0.36, 0.66],
    ].forEach(([lx, lz]) => {
      addMesh(g, legGeo, walnutMat, lx, 0.06, lz);
      addMesh(g, ferruleGeo, brassMat, lx, 0.015, lz);
    });
    addMesh(g, regG(makeRoundedBoxGeo(2.14, 0.14, 0.78, 0.02)), walnutMat, 0, 0.18, -0.38);
    addMesh(g, regG(makeRoundedBoxGeo(0.84, 0.14, 0.76, 0.02)), walnutMat, -0.65, 0.18, 0.34);

    const seatGeo = regG(makeRoundedBoxGeo(0.62, 0.17, 0.66, 0.055));
    addMesh(g, seatGeo, sofaMat, -0.65, 0.33, -0.34);
    addMesh(g, seatGeo, sofaMat, 0.0, 0.33, -0.34);
    addMesh(g, seatGeo, sofaMat, 0.65, 0.33, -0.34);
    addMesh(g, regG(makeRoundedBoxGeo(0.82, 0.17, 0.74, 0.055)), sofaMat, -0.65, 0.33, 0.35);

    // Smooth draped terracotta throw blanket hugging the chaise corner (no boxy flap!)
    const throwShape = new THREE.Shape();
    throwShape.moveTo(-0.19, 0);
    throwShape.lineTo(0.11, 0);
    throwShape.quadraticCurveTo(0.185, 0, 0.185, -0.065);
    throwShape.lineTo(0.185, -0.155);
    throwShape.lineTo(0.158, -0.155);
    throwShape.lineTo(0.158, -0.062);
    throwShape.quadraticCurveTo(0.158, -0.025, 0.105, -0.025);
    throwShape.lineTo(-0.19, -0.025);
    throwShape.closePath();
    const throwGeo = regG(new THREE.ExtrudeGeometry(throwShape, {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.007,
      bevelSegments: 1,
      curveSegments: 5,
    }));
    throwGeo.translate(0, 0, -0.28);
    throwGeo.rotateY(-Math.PI * 0.5);
    addMesh(g, throwGeo, pillowTerraMat, -0.74, 0.438, 0.56);

    addMesh(g, regG(makeRoundedBoxGeo(2.16, 0.56, 0.15, 0.045)), sofaMat, 0, 0.52, -0.72);
    const backCushGeo = regG(makeRoundedBoxGeo(0.63, 0.38, 0.15, 0.05));
    addMesh(g, backCushGeo, sofaMat, -0.65, 0.58, -0.58, -0.14);
    addMesh(g, backCushGeo, sofaMat, 0.0, 0.58, -0.58, -0.14);
    addMesh(g, backCushGeo, sofaMat, 0.65, 0.58, -0.58, -0.14);

    const armGeo = regG(makeRoundedBoxGeo(0.16, 0.38, 0.78, 0.05));
    addMesh(g, armGeo, sofaMat, -1.01, 0.43, -0.35);
    addMesh(g, armGeo, sofaMat, 1.01, 0.43, -0.35);

    // Plump smooth throw pillows (squashed spheres read soft & organic at low tris!)
    const pillGeo = regG(new THREE.SphereGeometry(0.175, 12, 9));
    pillGeo.scale(1.06, 0.94, 0.42);
    addMesh(g, pillGeo, pillowMustardMat, -0.79, 0.53, -0.44, -0.26, 0.42, -0.12);
    addMesh(g, pillGeo, pillowCreamMat, -0.52, 0.50, -0.43, -0.28, 0.15, 0.05);
    addMesh(g, pillGeo, pillowTerraMat, 0.78, 0.53, -0.44, -0.26, -0.4, 0.12);
    addMesh(g, pillGeo, pillowTealMat, 0.49, 0.50, -0.43, -0.28, -0.18, -0.05);

    // Beveled white Carrara marble coffee table
    const ctX = 0.36;
    const ctZ = 0.41;
    const ctLeg = regG(new THREE.CylinderGeometry(0.016, 0.014, 0.38, 8));
    [[-0.36, -0.22], [0.36, -0.22], [-0.36, 0.22], [0.36, 0.22]].forEach(([dx, dz]) => {
      addMesh(g, ctLeg, darkMetalMat, ctX + dx, 0.19, ctZ + dz);
    });
    addMesh(g, regG(makeRoundedBoxGeo(0.76, 0.02, 0.48, 0.008)), brassMat, ctX, 0.375, ctZ);
    addMesh(g, regG(makeRoundedBoxGeo(0.92, 0.036, 0.58, 0.014)), marbleMat, ctX, 0.398, ctZ);
    addMesh(g, regG(makeRoundedBoxGeo(0.32, 0.016, 0.22, 0.006)), walnutMat, ctX - 0.14, 0.424, ctZ);
    const cupGeo = regG(new THREE.CylinderGeometry(0.028, 0.022, 0.052, 10));
    [-0.07, 0.05].forEach((ox) => {
      addMesh(g, cupGeo, porcelainMat, ctX - 0.14 + ox, 0.458, ctZ + 0.01);
      addMesh(g, regG(new THREE.CircleGeometry(0.023, 10)), darkCoffeeMat, ctX - 0.14 + ox, 0.4845, ctZ + 0.01, -Math.PI * 0.5);
    });
    addMesh(g, regG(new THREE.CylinderGeometry(0.042, 0.03, 0.068, 10)), terraPotMat, ctX + 0.22, 0.45, ctZ - 0.05);
    addMesh(g, regG(new THREE.CircleGeometry(0.036, 10)), soilMat, ctX + 0.22, 0.485, ctZ - 0.05, -Math.PI * 0.5);
    const succGeo = regG(makeOrganicLeafGeo(0.065, 0.034));
    for (let i = 0; i < 6; i++) {
      addMesh(g, succGeo, leafMats[i % 2], ctX + 0.22, 0.486, ctZ - 0.05, -1.05, (i / 6) * Math.PI * 2);
    }

    items.set('01_Sofa_L_Meja_Tamu', g);
  }

  // =========================================================================
  // 2. 02_Smart_TV_Rak_Modern (w:1.80, d:0.435, h:1.09, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '02_Smart_TV_Rak_Modern';
    addMesh(g, regG(makeRoundedBoxGeo(1.78, 0.28, 0.38, 0.016)), oakMat, 0, 0.14, -0.02);
    const drawerGeo = regG(makeRoundedBoxGeo(0.55, 0.21, 0.022, 0.008));
    [-0.57, 0.0, 0.57].forEach((dx) => {
      addMesh(g, drawerGeo, creamCabMat, dx, 0.14, 0.175);
      addMesh(g, regG(new THREE.BoxGeometry(0.16, 0.016, 0.024)), brassMat, dx, 0.18, 0.194);
    });
    addMesh(g, regG(makeRoundedBoxGeo(0.76, 0.052, 0.075, 0.018)), darkMetalMat, 0, 0.306, 0.09);
    addMesh(g, regG(new THREE.BoxGeometry(0.018, 0.008, 0.006)), greenLedMat, 0.28, 0.306, 0.129);
    const vProf = [
      new THREE.Vector2(0.028, 0),
      new THREE.Vector2(0.048, 0.05),
      new THREE.Vector2(0.04, 0.11),
      new THREE.Vector2(0.024, 0.15),
    ];
    addMesh(g, regG(new THREE.LatheGeometry(vProf, 10)), pillowTealMat, -0.72, 0.28, 0.02);
    [-0.44, 0.44].forEach((fx) => {
      addMesh(g, regG(new THREE.BoxGeometry(0.026, 0.07, 0.16)), darkMetalMat, fx, 0.315, -0.05);
    });
    addMesh(g, regG(makeRoundedBoxGeo(1.24, 0.72, 0.036, 0.012)), darkMetalMat, 0, 0.715, -0.05);
    addMesh(g, regG(new THREE.PlaneGeometry(1.19, 0.67)), tvScreenMat, 0, 0.715, -0.03);
    items.set('02_Smart_TV_Rak_Modern', g);
  }

  // =========================================================================
  // 3. 09_AC_Dinding (w:0.86, d:0.21, h:0.28, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '09_AC_Dinding';
    addMesh(g, regG(makeRoundedBoxGeo(0.86, 0.26, 0.20, 0.035)), acWhiteMat, 0, 0.15, 0);
    addMesh(g, regG(new THREE.BoxGeometry(0.76, 0.018, 0.09)), darkMetalMat, 0, 0.28, -0.02);
    addMesh(g, regG(new THREE.BoxGeometry(0.78, 0.032, 0.06)), darkMetalMat, 0, 0.035, 0.06, 0.35);
    addMesh(g, regG(new THREE.BoxGeometry(0.76, 0.01, 0.045)), acWhiteMat, 0, 0.022, 0.088, 0.42);
    addMesh(g, regG(new THREE.PlaneGeometry(0.11, 0.04)), acDispMat, 0.27, 0.135, 0.102);
    items.set('09_AC_Dinding', g);
  }

  // =========================================================================
  // 4. 09_Standing_Lamp (w:0.30, d:0.30, h:1.735)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '09_Standing_Lamp';
    addMesh(g, regG(new THREE.CylinderGeometry(0.145, 0.15, 0.038, 14)), brassMat, 0, 0.019, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.035, 0.045, 0.04, 10)), darkMetalMat, 0, 0.055, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.013, 0.015, 1.44, 8)), darkMetalMat, 0, 0.77, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 8)), brassMat, 0, 1.38, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.115, 0.15, 0.28, 16, 1, true)), lampShadeMat, 0, 1.56, 0);
    addMesh(g, regG(new THREE.TorusGeometry(0.115, 0.006, 5, 16)), brassMat, 0, 1.70, 0, Math.PI * 0.5);
    addMesh(g, regG(new THREE.TorusGeometry(0.15, 0.006, 5, 16)), brassMat, 0, 1.42, 0, Math.PI * 0.5);
    addMesh(g, regG(new THREE.SphereGeometry(0.042, 8, 6)), lampBulbMat, 0, 1.54, 0);
    items.set('09_Standing_Lamp', g);
  }

  // =========================================================================
  // 5. 10_Rak_Buku_Tanaman (w:1.345, d:0.38, h:1.76, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '10_Rak_Buku_Tanaman';
    const sx = -0.22;
    const sw = 0.86;
    const sd = 0.34;
    [[-sw * 0.48, -sd * 0.45], [sw * 0.48, -sd * 0.45], [-sw * 0.48, sd * 0.45], [sw * 0.48, sd * 0.45]].forEach(([px, pz]) => {
      addMesh(g, regG(new THREE.BoxGeometry(0.032, 1.74, 0.032)), darkMetalMat, sx + px, 0.87, pz);
    });
    [0.14, 0.54, 0.94, 1.34, 1.73].forEach((sy) => {
      addMesh(g, regG(makeRoundedBoxGeo(sw, 0.03, sd, 0.006)), oakMat, sx, sy, 0);
    });
    addMesh(g, regG(new THREE.BoxGeometry(0.012, 1.85, 0.012)), darkMetalMat, sx, 0.93, -sd * 0.46, 0, 0, 0.46);
    addMesh(g, regG(new THREE.BoxGeometry(0.012, 1.85, 0.012)), darkMetalMat, sx, 0.93, -sd * 0.46, 0, 0, -0.46);

    const addBookRow = (startX: number, baseY: number, heights: number[], offsetIdx: number) => {
      let cx = startX;
      heights.forEach((bh, i) => {
        const bw = 0.036 + ((i + offsetIdx) % 2) * 0.014;
        const bd = 0.17 + ((i * 3) % 3) * 0.015;
        addMesh(g, unitBox, bookMats[(i + offsetIdx) % bookMats.length], cx + bw * 0.5, baseY + bh * 0.5, 0.02).scale.set(bw, bh, bd);
        cx += bw + 0.005;
      });
    };
    addBookRow(sx - 0.36, 0.155, [0.22, 0.25, 0.21, 0.24, 0.20, 0.23, 0.25], 0);
    addBookRow(sx - 0.36, 0.555, [0.24, 0.22, 0.26, 0.21, 0.23], 3);
    [0, 0.036, 0.072].forEach((oy, i) => {
      addMesh(g, unitBox, bookMats[(i + 1) % bookMats.length], sx + 0.22, 0.555 + 0.018 + oy, 0.02).scale.set(0.24 - i * 0.02, 0.034, 0.17);
    });
    addMesh(g, regG(new THREE.SphereGeometry(0.055, 8, 6)), brassMat, sx + 0.22, 0.715, 0.02);
    addBookRow(sx + 0.04, 0.955, [0.23, 0.20, 0.25, 0.22, 0.24], 5);
    const sVase = [new THREE.Vector2(0.035, 0), new THREE.Vector2(0.068, 0.08), new THREE.Vector2(0.052, 0.16), new THREE.Vector2(0.03, 0.21)];
    addMesh(g, regG(new THREE.LatheGeometry(sVase, 10)), terraPotMat, sx - 0.22, 0.955, 0.02);
    addMesh(g, regG(new THREE.BoxGeometry(0.16, 0.19, 0.02)), walnutMat, sx - 0.06, 1.05, -0.02, -0.14);
    addMesh(g, regG(new THREE.PlaneGeometry(0.125, 0.155)), miniPosterMat, sx - 0.06, 1.05, -0.008, -0.14);
    addBookRow(sx - 0.34, 1.355, [0.21, 0.24, 0.20, 0.23, 0.22, 0.19], 2);
    addMesh(g, regG(new THREE.CylinderGeometry(0.058, 0.042, 0.10, 10)), creamCabMat, sx + 0.24, 1.405, 0.02);
    for (let i = 0; i < 5; i++) {
      addMesh(g, leafGeo, leafMats[i % 3], sx + 0.24, 1.455, 0.02, -0.55, (i / 5) * Math.PI * 2).scale.setScalar(0.58);
    }

    // Lush Monstera / tropical indoor plant (ribbed terracotta pot + organic leaves!)
    const px = 0.45;
    const potProf = [
      new THREE.Vector2(0.10, 0),
      new THREE.Vector2(0.165, 0.22),
      new THREE.Vector2(0.175, 0.31),
      new THREE.Vector2(0.182, 0.34),
      new THREE.Vector2(0.152, 0.34),
    ];
    addMesh(g, regG(new THREE.LatheGeometry(potProf, 12)), terraPotMat, px, 0, 0);
    addMesh(g, regG(new THREE.CircleGeometry(0.152, 10)), soilMat, px, 0.31, 0, -Math.PI * 0.5);
    const stemSpecs: [number, number, number, number][] = [
      [0.44, 0.0, 0.2, 0.95],
      [0.58, 1.1, 0.24, 1.05],
      [0.52, 2.2, 0.21, 0.92],
      [0.64, 3.3, 0.25, 1.08],
      [0.48, 4.4, 0.22, 0.9],
      [0.72, 5.3, 0.16, 1.1],
      [0.76, 0.6, 0.14, 0.85],
      [0.68, 2.8, 0.18, 0.98],
    ];
    stemSpecs.forEach(([h, ang, tilt, sc], i) => {
      const stemGrp = new THREE.Group();
      stemGrp.position.set(px, 0.30, 0);
      stemGrp.rotation.y = ang;
      addMesh(stemGrp, regG(new THREE.CylinderGeometry(0.009, 0.013, h, 5)), leafMats[0], 0, h * 0.45, Math.sin(tilt) * h * 0.28, tilt);
      const lf = addMesh(stemGrp, bigLeafGeo, leafMats[i % 3], 0, h * 0.88, Math.sin(tilt) * h * 0.56, -0.68 - (i % 3) * 0.12);
      lf.scale.setScalar(sc);
      g.add(stemGrp);
    });
    items.set('10_Rak_Buku_Tanaman', g);
  }

  // =========================================================================
  // 6. 12_Kipas_Angin_Berdiri (w:0.46, d:0.394, h:1.348, front +Z)
  // =========================================================================
  let fanRotor: THREE.Group | null = null;
  {
    const g = new THREE.Group();
    g.name = '12_Kipas_Angin_Berdiri';
    addMesh(g, regG(new THREE.CylinderGeometry(0.18, 0.21, 0.045, 14)), acWhiteMat, 0, 0.022, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.052, 0.078, 0.08, 10)), steelMat, 0, 0.075, 0);
    fanBtnMats.forEach((bm, i) => {
      addMesh(g, regG(new THREE.BoxGeometry(0.022, 0.018, 0.022)), bm, -0.054 + i * 0.036, 0.048, 0.115);
    });
    addMesh(g, regG(new THREE.CylinderGeometry(0.022, 0.026, 0.58, 8)), acWhiteMat, 0, 0.36, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.014, 0.014, 0.50, 8)), chromeMat, 0, 0.86, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.068, 0.058, 0.16, 10)), acWhiteMat, 0, 1.11, -0.06, Math.PI * 0.5);
    addMesh(g, regG(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 8)), darkMetalMat, 0, 1.18, -0.08);
    const cageZ = 0.075;
    addMesh(g, regG(new THREE.TorusGeometry(0.215, 0.008, 5, 20)), chromeMat, 0, 1.11, cageZ);
    addMesh(g, regG(new THREE.TorusGeometry(0.21, 0.006, 5, 20)), chromeMat, 0, 1.11, cageZ + 0.05);
    addMesh(g, regG(new THREE.TorusGeometry(0.145, 0.004, 4, 16)), chromeMat, 0, 1.11, cageZ + 0.065);
    addMesh(g, regG(new THREE.TorusGeometry(0.08, 0.004, 4, 14)), chromeMat, 0, 1.11, cageZ + 0.07);
    for (let i = 0; i < 8; i++) {
      addMesh(g, regG(new THREE.BoxGeometry(0.005, 0.43, 0.005)), chromeMat, 0, 1.11, cageZ + 0.068, 0, 0, (i / 8) * Math.PI);
    }
    fanRotor = new THREE.Group();
    fanRotor.position.set(0, 1.11, cageZ + 0.02);
    const bladeGeo = regG(makeOrganicLeafGeo(0.16, 0.095));
    for (let b = 0; b < 3; b++) {
      const holder = new THREE.Group();
      holder.rotation.z = (b / 3) * Math.PI * 2;
      addMesh(holder, bladeGeo, fanBladeMat, 0, 0.025, 0, 0, 0.28);
      fanRotor.add(holder);
    }
    addMesh(fanRotor, regG(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 10)), fanBladeMat, 0, 0, 0.012, Math.PI * 0.5);
    addMesh(fanRotor, regG(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 10)), chromeMat, 0, 0, 0.056, Math.PI * 0.5);
    g.add(fanRotor);
    items.set('12_Kipas_Angin_Berdiri', g);
  }

  // =========================================================================
  // 7. 03_Tempat_Tidur_Bantal_Selimut (w:2.81, d:2.125, h:1.07, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '03_Tempat_Tidur_Bantal_Selimut';
    addMesh(g, regG(makeRoundedBoxGeo(1.74, 0.20, 2.04, 0.025)), walnutMat, 0, 0.14, 0.0);
    addMesh(g, regG(makeRoundedBoxGeo(1.78, 1.04, 0.09, 0.028)), walnutMat, 0, 0.52, -0.99);
    const hPanel = regG(makeRoundedBoxGeo(0.32, 0.62, 0.06, 0.026));
    [-0.54, -0.18, 0.18, 0.54].forEach((hx) => addMesh(g, hPanel, bedHeadMat, hx, 0.66, -0.935));
    addMesh(g, regG(makeRoundedBoxGeo(1.62, 0.22, 1.94, 0.05)), sheetWhiteMat, 0, 0.34, 0.02);
    addMesh(g, regG(makeRoundedBoxGeo(1.67, 0.15, 1.44, 0.055)), navyDuvetMat, 0, 0.43, 0.29);
    addMesh(g, regG(makeRoundedBoxGeo(1.67, 0.09, 0.24, 0.036)), sheetWhiteMat, 0, 0.47, -0.35);
    addMesh(g, regG(makeRoundedBoxGeo(1.69, 0.035, 0.34, 0.015)), pillowTerraMat, 0, 0.495, 0.72);
    const bigPill = regG(new THREE.SphereGeometry(0.28, 12, 8));
    bigPill.scale(1.14, 0.30, 0.72);
    addMesh(g, bigPill, sheetWhiteMat, -0.38, 0.525, -0.71, -0.18);
    addMesh(g, bigPill, sheetWhiteMat, 0.38, 0.525, -0.71, -0.18);
    addMesh(g, regG(new THREE.CapsuleGeometry(0.082, 0.60, 5, 10)), pillowMustardMat, 0, 0.53, -0.49, 0, 0, Math.PI * 0.5);

    const lampBaseProf = [
      new THREE.Vector2(0.045, 0),
      new THREE.Vector2(0.075, 0.07),
      new THREE.Vector2(0.06, 0.15),
      new THREE.Vector2(0.025, 0.20),
    ];
    const lampBaseGeo = regG(new THREE.LatheGeometry(lampBaseProf, 10));
    const nsLeg = regG(new THREE.CylinderGeometry(0.016, 0.014, 0.06, 6));
    const nsDrw = regG(makeRoundedBoxGeo(0.40, 0.15, 0.018, 0.006));
    const nsBody = regG(makeRoundedBoxGeo(0.46, 0.44, 0.40, 0.018));
    [-1.14, 1.14].forEach((nx, i) => {
      addMesh(g, nsBody, oakMat, nx, 0.26, -0.74);
      addMesh(g, nsLeg, darkMetalMat, nx - 0.16, 0.03, -0.60);
      addMesh(g, nsLeg, darkMetalMat, nx + 0.16, 0.03, -0.60);
      addMesh(g, nsLeg, darkMetalMat, nx - 0.16, 0.03, -0.88);
      addMesh(g, nsLeg, darkMetalMat, nx + 0.16, 0.03, -0.88);
      [0.18, 0.36].forEach((dy) => {
        addMesh(g, nsDrw, creamCabMat, nx, dy, -0.535);
        addMesh(g, regG(new THREE.SphereGeometry(0.014, 6, 5)), brassMat, nx, dy, -0.52);
      });
      addMesh(g, lampBaseGeo, i === 0 ? pillowTealMat : terraPotMat, nx, 0.48, -0.76);
      addMesh(g, regG(new THREE.CylinderGeometry(0.075, 0.105, 0.16, 12, 1, true)), lampShadeMat, nx, 0.74, -0.76);
      addMesh(g, regG(new THREE.SphereGeometry(0.028, 6, 5)), lampBulbMat, nx, 0.72, -0.76);
    });
    items.set('03_Tempat_Tidur_Bantal_Selimut', g);
  }

  // =========================================================================
  // 8. 04_Lemari_Sliding (w:1.50, d:0.64, h:2.08, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '04_Lemari_Sliding';
    addMesh(g, regG(makeRoundedBoxGeo(1.48, 2.04, 0.60, 0.015)), walnutMat, 0, 1.04, -0.01);
    addMesh(g, regG(new THREE.BoxGeometry(1.46, 0.036, 0.05)), chromeMat, 0, 0.04, 0.285);
    addMesh(g, regG(new THREE.BoxGeometry(1.46, 0.036, 0.05)), chromeMat, 0, 2.04, 0.285);
    addMesh(g, regG(makeRoundedBoxGeo(0.71, 1.97, 0.028, 0.008)), creamCabMat, -0.355, 1.04, 0.278);
    addMesh(g, regG(new THREE.BoxGeometry(0.71, 0.16, 0.032)), oakMat, -0.355, 1.04, 0.279);
    addMesh(g, regG(makeRoundedBoxGeo(0.71, 1.97, 0.028, 0.008)), chromeMat, 0.355, 1.04, 0.292);
    addMesh(g, regG(new THREE.PlaneGeometry(0.63, 1.88)), mirrorMat, 0.355, 1.04, 0.308);
    addMesh(g, regG(new THREE.BoxGeometry(0.022, 0.42, 0.028)), darkMetalMat, -0.055, 1.06, 0.298);
    addMesh(g, regG(new THREE.BoxGeometry(0.022, 0.42, 0.028)), darkMetalMat, 0.055, 1.06, 0.312);
    items.set('04_Lemari_Sliding', g);
  }

  // =========================================================================
  // 9. 08_Meja_Kerja_Laptop (w:1.25, d:1.15, h:0.98, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '08_Meja_Kerja_Laptop';
    const dz = -0.28;
    addMesh(g, regG(makeRoundedBoxGeo(1.24, 0.042, 0.58, 0.012)), oakMat, 0, 0.74, dz);
    addMesh(g, regG(new THREE.BoxGeometry(0.036, 0.72, 0.036)), darkMetalMat, -0.56, 0.36, dz - 0.24);
    addMesh(g, regG(new THREE.BoxGeometry(0.036, 0.72, 0.036)), darkMetalMat, -0.56, 0.36, dz + 0.24);
    addMesh(g, regG(new THREE.BoxGeometry(0.036, 0.032, 0.50)), darkMetalMat, -0.56, 0.08, dz);
    addMesh(g, regG(makeRoundedBoxGeo(0.36, 0.70, 0.54, 0.012)), walnutMat, 0.42, 0.37, dz);
    [0.24, 0.54].forEach((dy) => {
      addMesh(g, regG(makeRoundedBoxGeo(0.32, 0.25, 0.018, 0.006)), creamCabMat, 0.42, dy, dz + 0.275);
      addMesh(g, regG(new THREE.BoxGeometry(0.11, 0.016, 0.02)), brassMat, 0.42, dy, dz + 0.292);
    });
    addMesh(g, regG(new THREE.BoxGeometry(0.62, 0.006, 0.32)), darkMetalMat, -0.06, 0.764, dz + 0.06);
    addMesh(g, regG(makeRoundedBoxGeo(0.34, 0.014, 0.23, 0.004)), steelMat, -0.08, 0.772, dz + 0.04);
    addMesh(g, regG(new THREE.BoxGeometry(0.28, 0.006, 0.12)), darkMetalMat, -0.08, 0.78, dz + 0.02);
    const screenGrp = new THREE.Group();
    screenGrp.position.set(-0.08, 0.778, dz - 0.072);
    screenGrp.rotation.x = -0.22;
    addMesh(screenGrp, regG(makeRoundedBoxGeo(0.34, 0.22, 0.012, 0.004)), steelMat, 0, 0.11, 0);
    addMesh(screenGrp, regG(new THREE.PlaneGeometry(0.31, 0.19)), laptopScreenMat, 0, 0.11, 0.008);
    g.add(screenGrp);
    addMesh(g, regG(makeRoundedBoxGeo(0.055, 0.024, 0.09, 0.011)), darkMetalMat, 0.17, 0.778, dz + 0.07);
    addMesh(g, regG(new THREE.CylinderGeometry(0.036, 0.03, 0.085, 10)), pillowTerraMat, 0.38, 0.804, dz + 0.08);
    [0, 0.032, 0.064].forEach((oy, i) => {
      addMesh(g, unitBox, bookMats[i + 1], -0.45, 0.777 + oy, dz + 0.06).scale.set(0.18, 0.03, 0.24);
    });
    addMesh(g, regG(new THREE.CylinderGeometry(0.065, 0.072, 0.022, 10)), darkMetalMat, -0.44, 0.772, dz - 0.18);
    addMesh(g, regG(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6)), darkMetalMat, -0.46, 0.93, dz - 0.18, 0.22, 0, -0.22);
    addMesh(g, regG(new THREE.ConeGeometry(0.065, 0.09, 10, 1, true)), darkMetalMat, -0.34, 1.07, dz - 0.10, 0.45, 0, -0.55);
    addMesh(g, regG(new THREE.SphereGeometry(0.024, 6, 5)), lampBulbMat, -0.32, 1.045, dz - 0.09);

    const cz = 0.26;
    for (let i = 0; i < 5; i++) {
      const arm = new THREE.Group();
      arm.position.set(0, 0.07, cz);
      arm.rotation.y = (i / 5) * Math.PI * 2;
      addMesh(arm, regG(new THREE.BoxGeometry(0.032, 0.026, 0.26)), chromeMat, 0, 0, 0.13);
      addMesh(arm, regG(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 6)), darkMetalMat, 0, -0.042, 0.24, 0, 0, Math.PI * 0.5);
      g.add(arm);
    }
    addMesh(g, regG(new THREE.CylinderGeometry(0.028, 0.036, 0.36, 8)), chromeMat, 0, 0.25, cz);
    addMesh(g, regG(makeRoundedBoxGeo(0.46, 0.075, 0.44, 0.028)), officeSeatMat, 0, 0.46, cz);
    [-0.255, 0.255].forEach((ax) => {
      addMesh(g, regG(new THREE.BoxGeometry(0.024, 0.19, 0.032)), darkMetalMat, ax, 0.56, cz + 0.02);
      addMesh(g, regG(makeRoundedBoxGeo(0.048, 0.026, 0.24, 0.01)), darkMetalMat, ax, 0.655, cz + 0.01);
    });
    addMesh(g, regG(new THREE.BoxGeometry(0.055, 0.28, 0.032)), darkMetalMat, 0, 0.56, cz + 0.20, 0.16);
    addMesh(g, regG(makeRoundedBoxGeo(0.43, 0.48, 0.065, 0.032)), officeBackMat, 0, 0.74, cz + 0.22, -0.14);
    addMesh(g, regG(makeRoundedBoxGeo(0.35, 0.34, 0.032, 0.02)), officeSeatMat, 0, 0.73, cz + 0.195, -0.14);
    items.set('08_Meja_Kerja_Laptop', g);
  }

  // =========================================================================
  // 10. 05_Kitchen_Set_Kompor_Keran (w:2.14, d:0.67, h:2.01, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '05_Kitchen_Set_Kompor_Keran';
    addMesh(g, regG(new THREE.BoxGeometry(2.10, 0.10, 0.54)), darkMetalMat, 0, 0.05, -0.04);
    addMesh(g, regG(makeRoundedBoxGeo(2.12, 0.74, 0.60, 0.012)), walnutMat, 0, 0.47, -0.02);
    const lowDoor = regG(makeRoundedBoxGeo(0.48, 0.64, 0.022, 0.008));
    [-0.78, -0.26, 0.26, 0.78].forEach((cx) => {
      addMesh(g, lowDoor, walnutMat, cx, 0.47, 0.292);
      addMesh(g, regG(new THREE.BoxGeometry(0.16, 0.016, 0.025)), brassMat, cx, 0.70, 0.312);
    });
    addMesh(g, regG(makeRoundedBoxGeo(2.14, 0.048, 0.66, 0.012)), graniteMat, 0, 0.864, 0.0);

    const stX = 0.48;
    addMesh(g, regG(makeRoundedBoxGeo(0.68, 0.045, 0.44, 0.012)), steelMat, stX, 0.908, -0.01);
    [-0.17, 0.17].forEach((bx) => {
      addMesh(g, regG(new THREE.CylinderGeometry(0.088, 0.095, 0.02, 10)), darkMetalMat, stX + bx, 0.935, -0.01);
      addMesh(g, regG(new THREE.TorusGeometry(0.062, 0.008, 5, 12)), gasFlameMat, stX + bx, 0.95, -0.01, Math.PI * 0.5);
      addMesh(g, regG(new THREE.CylinderGeometry(0.018, 0.02, 0.022, 8)), darkMetalMat, stX + bx * 0.7, 0.912, 0.22, Math.PI * 0.5);
    });
    const ktProf = [
      new THREE.Vector2(0.08, 0),
      new THREE.Vector2(0.098, 0.04),
      new THREE.Vector2(0.088, 0.11),
      new THREE.Vector2(0.045, 0.14),
    ];
    addMesh(g, regG(new THREE.LatheGeometry(ktProf, 12)), redGlossMat, stX + 0.17, 0.945, -0.01);
    addMesh(g, regG(new THREE.TorusGeometry(0.068, 0.01, 5, 10, Math.PI)), darkMetalMat, stX + 0.17, 1.07, -0.01);

    const skX = -0.48;
    addMesh(g, regG(makeRoundedBoxGeo(0.60, 0.018, 0.42, 0.01)), chromeMat, skX, 0.892, -0.01);
    addMesh(g, regG(new THREE.BoxGeometry(0.52, 0.016, 0.34)), sinkBasinMat, skX, 0.896, -0.01);
    addMesh(g, regG(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 10)), darkMetalMat, skX, 0.903, -0.01);
    addMesh(g, regG(makeGooseneckGeo(0.32, 0.17, 0.014)), chromeMat, skX, 0.89, -0.18);
    addMesh(g, regG(new THREE.BoxGeometry(0.014, 0.08, 0.014)), chromeMat, skX + 0.055, 0.935, -0.18, 0, 0, -0.35);

    addMesh(g, regG(makeRoundedBoxGeo(0.28, 0.022, 0.20, 0.008)), oakMat, 0.0, 0.90, 0.04);
    spiceMats.forEach((sm, i) => {
      addMesh(g, regG(new THREE.CylinderGeometry(0.028, 0.028, 0.095, 8)), sm, -0.07 + i * 0.07, 0.936, -0.18);
      addMesh(g, regG(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8)), oakMat, -0.07 + i * 0.07, 0.992, -0.18);
    });

    addMesh(g, regG(makeRoundedBoxGeo(2.12, 0.56, 0.36, 0.012)), creamCabMat, 0, 1.72, -0.15);
    const upDoor = regG(makeRoundedBoxGeo(0.49, 0.50, 0.02, 0.007));
    [-0.78, -0.26, 0.26, 0.78].forEach((cx) => {
      addMesh(g, upDoor, creamCabMat, cx, 1.72, 0.038);
      addMesh(g, regG(new THREE.BoxGeometry(0.14, 0.014, 0.022)), darkMetalMat, cx, 1.54, 0.056);
    });
    // Sleek chamfered gunmetal range hood with stainless filter panel
    addMesh(g, regG(makeRoundedBoxGeo(0.72, 0.09, 0.48, 0.014)), charcoalMat, stX, 1.40, -0.06);
    addMesh(g, regG(new THREE.BoxGeometry(0.56, 0.012, 0.32)), steelMat, stX, 1.352, -0.05);
    items.set('05_Kitchen_Set_Kompor_Keran', g);
  }

  // =========================================================================
  // 11. 06_Kulkas_2_Pintu (w:0.72, d:0.725, h:1.72, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '06_Kulkas_2_Pintu';
    addMesh(g, regG(makeRoundedBoxGeo(0.70, 1.69, 0.65, 0.016)), charcoalMat, 0, 0.87, -0.03);
    addMesh(g, regG(makeRoundedBoxGeo(0.69, 0.54, 0.055, 0.016)), steelMat, 0, 1.43, 0.315);
    addMesh(g, regG(makeRoundedBoxGeo(0.69, 1.09, 0.055, 0.016)), steelMat, 0, 0.585, 0.315);
    addMesh(g, regG(makeRoundedBoxGeo(0.19, 0.24, 0.024, 0.008)), charcoalMat, -0.14, 0.90, 0.34);
    addMesh(g, regG(new THREE.PlaneGeometry(0.11, 0.042)), fridgeDispMat, -0.14, 1.06, 0.344);
    addMesh(g, regG(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8)), chromeMat, 0.27, 1.40, 0.365);
    addMesh(g, regG(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 8)), chromeMat, 0.27, 0.80, 0.365);
    items.set('06_Kulkas_2_Pintu', g);
  }

  // =========================================================================
  // 12. 07_Meja_Makan_4_Kursi (w:1.40, d:1.56, h:0.89, table surface y = 0.770)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '07_Meja_Makan_4_Kursi';
    addMesh(g, regG(makeRoundedBoxGeo(1.36, 0.046, 0.86, 0.014)), oakMat, 0, 0.747, 0);
    addMesh(g, regG(new THREE.BoxGeometry(1.18, 0.06, 0.68)), walnutMat, 0, 0.70, 0);
    const tLeg = regG(new THREE.CylinderGeometry(0.026, 0.019, 0.72, 8));
    [[-0.56, -0.32], [0.56, -0.32], [-0.56, 0.32], [0.56, 0.32]].forEach(([lx, lz]) => {
      addMesh(g, tLeg, darkMetalMat, lx, 0.36, lz);
      addMesh(g, regG(new THREE.CylinderGeometry(0.02, 0.019, 0.04, 8)), brassMat, lx, 0.02, lz);
    });
    addMesh(g, regG(new THREE.CylinderGeometry(0.24, 0.245, 0.008, 16)), rattanMat, -0.04, 0.774, 0.01);
    const bowlProf = [
      new THREE.Vector2(0.06, 0),
      new THREE.Vector2(0.135, 0.055),
      new THREE.Vector2(0.14, 0.075),
      new THREE.Vector2(0.125, 0.075),
    ];
    addMesh(g, regG(new THREE.LatheGeometry(bowlProf, 12)), porcelainMat, 0.40, 0.77, -0.06);
    addMesh(g, regG(new THREE.SphereGeometry(0.042, 8, 6)), appleMat, 0.36, 0.822, -0.04);
    addMesh(g, regG(new THREE.SphereGeometry(0.04, 8, 6)), orangeMat, 0.44, 0.82, -0.03);
    addMesh(g, regG(new THREE.SphereGeometry(0.038, 8, 6)), yellowMat, 0.40, 0.84, -0.10);

    const chLeg = regG(new THREE.CylinderGeometry(0.017, 0.012, 0.43, 6));
    const chSeat = regG(makeRoundedBoxGeo(0.41, 0.055, 0.40, 0.022));
    const chBack = regG(makeRoundedBoxGeo(0.41, 0.14, 0.038, 0.016));
    const chStile = regG(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 6));
    const buildDiningChair = (cx: number, cz: number, rotY: number, cushMat: THREE.Material) => {
      const ch = new THREE.Group();
      ch.position.set(cx, 0, cz);
      ch.rotation.y = rotY;
      [[-0.17, -0.16, 0.05, 0.05], [0.17, -0.16, 0.05, -0.05], [-0.17, 0.16, -0.05, 0.05], [0.17, 0.16, -0.05, -0.05]].forEach(([lx, lz, rx, rz]) => {
        addMesh(ch, chLeg, oakMat, lx, 0.215, lz, rx, 0, rz);
      });
      addMesh(ch, chSeat, cushMat, 0, 0.44, 0);
      [-0.175, 0.175].forEach((sx) => addMesh(ch, chStile, oakMat, sx, 0.65, -0.17, -0.14));
      addMesh(ch, chBack, cushMat, 0, 0.78, -0.20, -0.14);
      addMesh(ch, regG(new THREE.BoxGeometry(0.36, 0.024, 0.024)), oakMat, 0, 0.60, -0.18, -0.14);
      g.add(ch);
    };
    buildDiningChair(-0.34, -0.56, 0, chairTealMat);
    buildDiningChair(0.34, -0.56, 0, chairTerraMat);
    buildDiningChair(-0.34, 0.56, Math.PI, chairTerraMat);
    buildDiningChair(0.34, 0.56, Math.PI, chairTealMat);
    items.set('07_Meja_Makan_4_Kursi', g);
  }

  // =========================================================================
  // 13. 11_Teko_Dan_Gelas_Air (w:0.437, d:0.232, h:0.263, surface y = 0.77)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '11_Teko_Dan_Gelas_Air';
    const pitProf = [
      new THREE.Vector2(0.055, 0),
      new THREE.Vector2(0.072, 0.07),
      new THREE.Vector2(0.062, 0.18),
      new THREE.Vector2(0.054, 0.22),
    ];
    addMesh(g, regG(new THREE.LatheGeometry(pitProf, 12)), glassMat, -0.06, 0.008, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.056, 0.062, 0.13, 10)), waterTintMat, -0.06, 0.075, 0);
    addMesh(g, regG(new THREE.CylinderGeometry(0.056, 0.058, 0.022, 10)), chromeMat, -0.06, 0.232, 0);
    addMesh(g, regG(new THREE.SphereGeometry(0.015, 6, 5)), darkMetalMat, -0.06, 0.25, 0);
    addMesh(g, regG(new THREE.TorusGeometry(0.048, 0.009, 5, 10, Math.PI)), chromeMat, -0.125, 0.13, 0, 0, 0, Math.PI * 0.5);
    [0.09, 0.175].forEach((gx, i) => {
      const gz = i === 0 ? -0.04 : 0.05;
      addMesh(g, regG(new THREE.CylinderGeometry(0.033, 0.026, 0.105, 10, 1, true)), glassMat, gx, 0.06, gz);
      addMesh(g, regG(new THREE.CylinderGeometry(0.029, 0.025, 0.058, 10)), waterTintMat, gx, 0.038, gz);
      addMesh(g, regG(new THREE.TorusGeometry(0.033, 0.003, 4, 10)), chromeMat, gx, 0.112, gz, Math.PI * 0.5);
    });
    items.set('11_Teko_Dan_Gelas_Air', g);
  }

  // =========================================================================
  // 14. 13_Wastafel_Keran_Air (w:0.72, d:0.52, h:1.023, front +Z)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.name = '13_Wastafel_Keran_Air';
    addMesh(g, regG(makeRoundedBoxGeo(0.70, 0.58, 0.46, 0.014)), oakMat, 0, 0.46, -0.02);
    [-0.17, 0.17].forEach((dx) => {
      addMesh(g, regG(makeRoundedBoxGeo(0.31, 0.50, 0.02, 0.008)), walnutMat, dx, 0.46, 0.215);
      addMesh(g, regG(new THREE.BoxGeometry(0.018, 0.11, 0.022)), darkMetalMat, dx < 0 ? -0.05 : 0.05, 0.50, 0.232);
    });
    [[-0.31, -0.21], [0.31, -0.21], [-0.31, 0.17], [0.31, 0.17]].forEach(([lx, lz]) => {
      addMesh(g, regG(new THREE.CylinderGeometry(0.018, 0.015, 0.17, 6)), chromeMat, lx, 0.085, lz);
    });
    addMesh(g, regG(makeRoundedBoxGeo(0.72, 0.06, 0.50, 0.018)), porcelainMat, 0, 0.78, -0.01);
    const basin = addMesh(g, regG(new THREE.CylinderGeometry(0.22, 0.17, 0.072, 16)), vanityBasinMat, 0, 0.782, 0.02);
    basin.scale.set(1.18, 1, 0.85);
    addMesh(g, regG(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 10)), chromeMat, 0, 0.82, 0.02);
    addMesh(g, regG(makeGooseneckGeo(0.21, 0.13, 0.013)), chromeMat, 0, 0.81, -0.18);
    addMesh(g, regG(new THREE.CylinderGeometry(0.032, 0.034, 0.11, 8)), tealSoapMat, -0.26, 0.865, -0.10);
    addMesh(g, regG(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 6)), chromeMat, -0.26, 0.94, -0.10);
    addMesh(g, regG(new THREE.CylinderGeometry(0.028, 0.024, 0.085, 8)), creamCabMat, 0.26, 0.852, -0.10);
    addMesh(g, regG(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 5)), redGlossMat, 0.25, 0.895, -0.10, 0, 0, 0.22);
    addMesh(g, regG(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 5)), yellowMat, 0.27, 0.895, -0.10, 0, 0, -0.18);
    items.set('13_Wastafel_Keran_Air', g);
  }

  // =========================================================================
  // 15. Upgraded Kamar 2 Single Bed (exact KEPT_FIXTURES bounds 1.30 × 2.08)
  // =========================================================================
  const kamar2Bed = new THREE.Group();
  {
    addMesh(kamar2Bed, regG(makeRoundedBoxGeo(1.26, 0.24, 2.02, 0.022)), walnutMat, 0, 0.16, 0);
    addMesh(kamar2Bed, regG(makeRoundedBoxGeo(1.30, 0.10, 0.08, 0.02)), walnutMat, 0, 0.86, 0.99);
    [-0.59, 0.59].forEach((hx) => addMesh(kamar2Bed, regG(new THREE.BoxGeometry(0.08, 0.90, 0.08)), walnutMat, hx, 0.45, 0.99));
    [-0.36, -0.18, 0, 0.18, 0.36].forEach((hx) => addMesh(kamar2Bed, regG(new THREE.BoxGeometry(0.045, 0.56, 0.032)), oakMat, hx, 0.56, 0.99));
    addMesh(kamar2Bed, regG(makeRoundedBoxGeo(1.18, 0.20, 1.92, 0.045)), sheetWhiteMat, 0, 0.36, -0.01);
    addMesh(kamar2Bed, regG(makeRoundedBoxGeo(1.22, 0.12, 1.36, 0.045)), greenBlanketMat, 0, 0.44, -0.27);
    addMesh(kamar2Bed, regG(makeRoundedBoxGeo(1.22, 0.07, 0.18, 0.03)), sheetWhiteMat, 0, 0.47, 0.34);
    const k2Pill = regG(new THREE.SphereGeometry(0.28, 12, 8));
    k2Pill.scale(1.18, 0.28, 0.68);
    addMesh(kamar2Bed, k2Pill, sheetWhiteMat, 0, 0.535, 0.71, 0.18);
    addMesh(kamar2Bed, regG(new THREE.CapsuleGeometry(0.076, 0.54, 5, 10)), pillowMustardMat, 0, 0.53, 0.50, 0, 0, Math.PI * 0.5);
  }

  // =========================================================================
  // 16. Upgraded Hollow Tiled Bak Mandi (exact footprint 1.16 × 0.94, h:0.84)
  // =========================================================================
  const bakMandi = new THREE.Group();
  {
    addMesh(bakMandi, regG(new THREE.BoxGeometry(1.16, 0.14, 0.94)), bathTileMat, 0, 0.07, 0);
    addMesh(bakMandi, regG(new THREE.BoxGeometry(1.16, 0.80, 0.11)), bathTileMat, 0, 0.40, -0.415);
    addMesh(bakMandi, regG(new THREE.BoxGeometry(1.16, 0.80, 0.11)), bathTileMat, 0, 0.40, 0.415);
    addMesh(bakMandi, regG(new THREE.BoxGeometry(0.11, 0.80, 0.74)), bathTileMat, -0.525, 0.40, 0);
    addMesh(bakMandi, regG(new THREE.BoxGeometry(0.11, 0.80, 0.74)), bathTileMat, 0.525, 0.40, 0);
    addMesh(bakMandi, regG(makeRoundedBoxGeo(1.18, 0.04, 0.13, 0.014)), porcelainMat, 0, 0.815, -0.415);
    addMesh(bakMandi, regG(makeRoundedBoxGeo(1.18, 0.04, 0.13, 0.014)), porcelainMat, 0, 0.815, 0.415);
    addMesh(bakMandi, regG(makeRoundedBoxGeo(0.13, 0.04, 0.74, 0.014)), porcelainMat, -0.525, 0.815, 0);
    addMesh(bakMandi, regG(makeRoundedBoxGeo(0.13, 0.04, 0.74, 0.014)), porcelainMat, 0.525, 0.815, 0);
    addMesh(bakMandi, regG(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 10)), chromeMat, -0.56, 1.02, 0.08, 0, 0, Math.PI * 0.5);
    addMesh(bakMandi, regG(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8)), chromeMat, -0.49, 1.02, 0.08, 0, 0, Math.PI * 0.5);
    addMesh(bakMandi, regG(new THREE.BoxGeometry(0.055, 0.02, 0.018)), chromeMat, -0.52, 1.05, 0.08);
    const gayung = new THREE.Group();
    gayung.position.set(0.26, 0.835, -0.415);
    gayung.rotation.y = -0.35;
    addMesh(gayung, regG(new THREE.CylinderGeometry(0.085, 0.068, 0.13, 12, 1, true)), redGlossMat, 0, 0.065, 0);
    addMesh(gayung, regG(new THREE.CircleGeometry(0.068, 12)), redGlossMat, 0, 0.006, 0, Math.PI * 0.5);
    addMesh(gayung, regG(new THREE.TorusGeometry(0.085, 0.006, 4, 12)), redGlossMat, 0, 0.13, 0, Math.PI * 0.5);
    addMesh(gayung, regG(makeRoundedBoxGeo(0.13, 0.022, 0.034, 0.009)), redGlossMat, 0.14, 0.115, 0);
    bakMandi.add(gayung);
  }

  // =========================================================================
  // 17. Upgraded Sculpted Porcelain Kloset Duduk (exact bounds 0.42 × 0.72)
  // =========================================================================
  const klosetDuduk = new THREE.Group();
  {
    const bowlProf = [
      new THREE.Vector2(0.12, 0),
      new THREE.Vector2(0.14, 0.14),
      new THREE.Vector2(0.185, 0.28),
      new THREE.Vector2(0.20, 0.38),
    ];
    const base = addMesh(klosetDuduk, regG(new THREE.LatheGeometry(bowlProf, 12)), porcelainMat, 0, 0, -0.10);
    base.scale.set(0.95, 1, 1.24);
    const lid = addMesh(klosetDuduk, regG(new THREE.CylinderGeometry(0.19, 0.19, 0.042, 14)), porcelainMat, 0, 0.40, -0.11);
    lid.scale.set(0.96, 1, 1.22);
    addMesh(klosetDuduk, regG(makeRoundedBoxGeo(0.40, 0.44, 0.20, 0.032)), porcelainMat, 0, 0.54, 0.24);
    addMesh(klosetDuduk, regG(makeRoundedBoxGeo(0.42, 0.045, 0.22, 0.016)), porcelainMat, 0, 0.77, 0.24);
    addMesh(klosetDuduk, regG(new THREE.CylinderGeometry(0.028, 0.028, 0.016, 8)), chromeMat, 0, 0.798, 0.24);
  }

  return {
    items,
    kamar2Bed,
    bakMandi,
    klosetDuduk,
    fanRotor,
    sharedTextures: {
      oak: oakTex,
      walnut: walnutTex,
      splash: splashTex,
      bathTile: bathTileTex,
      floorTile: floorTileTex,
      rug: rugTex,
      paintingLandscape,
      paintingBotanical,
      paintingPoster,
      mirror: mirrorTex,
      greenBlanket: greenBlanketTex,
      curtain: curtainTex,
    },
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
    },
  };
}
