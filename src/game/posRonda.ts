import * as THREE from 'three';
import type { BoxCollider } from './warung';

export interface PosRondaPlacement {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  /** Raised timber deck height inside the gazebo */
  floorTopOffset: number;
  ceilingBottomOffset: number;
}

/**
 * Positioned neatly on the north side of the wide concrete village road,
 * to the left of Warung SATE with generous breathing room (~3.1m clearance)
 * and a spacious hangout yard facing the road.
 */
export const POS_RONDA_PLACEMENT: PosRondaPlacement = {
  x: -7.6,
  z: -11.6,
  halfW: 1.75,
  halfD: 1.55,
  floorTopOffset: 0.24,
  ceilingBottomOffset: 2.52,
};

interface ResidualSmokePuff {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
}

function createPosRondaSignTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Weathered dark forest-green & cream Indonesian neighborhood guardhouse signboard
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1f4a32');
  bg.addColorStop(1, '#153624');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Crisp double painted cream border
  ctx.strokeStyle = '#ece6d4';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  // Title text
  ctx.fillStyle = '#f9f5ea';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 104px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('POS RONDA', w / 2, h * 0.44);

  // Subtitle
  ctx.fillStyle = '#e5bc63';
  ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RT 02 / RW 01  •  JAGA MALAM', w / 2, h * 0.78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function createScheduleBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#25352d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#73502f';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, w - 18, h - 18);

  ctx.fillStyle = '#f4efe0';
  ctx.textAlign = 'center';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('JADWAL RONDA', w / 2, 56);

  ctx.strokeStyle = 'rgba(244, 239, 224, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 78);
  ctx.lineTo(w - 42, 78);
  ctx.stroke();

  const rows = [
    ['SENIN', 'Pak Budi • Andi • Dedi'],
    ['SELASA', 'Pak Joko • Riko • Slamet'],
    ['RABU', 'Pak Agus • Eko • Wahyu'],
    ['KAMIS', 'Pak Herman • Fajar • Tono'],
    ['JUMAT', 'Pak Yanto • Dimas • Ilham'],
    ['SABTU', 'Pak Darma • Yoga • Ardi'],
    ['MINGGU', 'Pak Surya • Bagus • Dani'],
  ];

  ctx.textAlign = 'left';
  rows.forEach(([day, names], idx) => {
    const y = 114 + idx * 36;
    ctx.fillStyle = '#e5bc63';
    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillText(day, 48, y);
    ctx.fillStyle = '#e8e4d8';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(names, 152, y);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function createWoodPlankTexture(
  maxAniso: number,
  baseHex: string,
  darkHex: string,
  lightHex: string,
  plankCount = 6
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 7319;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const plankH = size / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    // Subtle per-plank tone shift
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y0, size, plankH);

    // Grain streaks
    for (let g = 0; g < 18; g++) {
      const gy = y0 + rand() * plankH;
      ctx.strokeStyle = rand() > 0.45 ? darkHex : lightHex;
      ctx.globalAlpha = 0.14 + rand() * 0.16;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        size * 0.35,
        gy + (rand() - 0.5) * 6,
        size * 0.7,
        gy + (rand() - 0.5) * 6,
        size,
        gy
      );
      ctx.stroke();

      bCtx.strokeStyle = rand() > 0.5 ? '#666666' : '#969696';
      bCtx.globalAlpha = 0.25;
      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.lineTo(size, gy);
      bCtx.stroke();
    }
    ctx.globalAlpha = 1;
    bCtx.globalAlpha = 1;

    // Plank seam
    ctx.fillStyle = 'rgba(28, 16, 8, 0.58)';
    ctx.fillRect(0, y0, size, 3);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, y0, size, 4);
  }

  const color = new THREE.CanvasTexture(cCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.anisotropy = Math.min(8, Math.max(1, maxAniso));
  color.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = Math.min(8, Math.max(1, maxAniso));
  bump.needsUpdate = true;

  return { color, bump };
}

function createGentengTexture(maxAniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#7e361c';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);

  const cols = 10;
  const rows = 8;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * ch;
      const shade = ((r * 7 + c * 13) % 5) * 4 - 8;
      const g = ctx.createLinearGradient(x, y, x + cw, y);
      g.addColorStop(0, `rgb(${98 + shade}, ${42 + shade * 0.4}, ${22 + shade * 0.3})`);
      g.addColorStop(0.5, `rgb(${156 + shade}, ${72 + shade * 0.5}, ${38 + shade * 0.3})`);
      g.addColorStop(1, `rgb(${84 + shade}, ${34 + shade * 0.4}, ${18 + shade * 0.3})`);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, cw, ch - 2);

      // Horizontal lip shadow
      ctx.fillStyle = 'rgba(32, 12, 4, 0.48)';
      ctx.fillRect(x, y + ch - 6, cw, 6);

      const bg = bCtx.createLinearGradient(x, y, x + cw, y);
      bg.addColorStop(0, '#3a3a3a');
      bg.addColorStop(0.5, '#d8d8d8');
      bg.addColorStop(1, '#3a3a3a');
      bCtx.fillStyle = bg;
      bCtx.fillRect(x, y, cw, ch - 2);
      bCtx.fillStyle = '#181818';
      bCtx.fillRect(x, y + ch - 5, cw, 5);
    }
  }

  const color = new THREE.CanvasTexture(cCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(2.2, 1.4);
  color.anisotropy = Math.min(8, Math.max(1, maxAniso));
  color.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.2, 1.4);
  bump.anisotropy = Math.min(8, Math.max(1, maxAniso));
  bump.needsUpdate = true;

  return { color, bump };
}

function createTikarTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7f9c54';
  ctx.fillRect(0, 0, size, size);

  // Classic woven pandan mat stripes & cross-hatch
  const step = 16;
  for (let y = 0; y < size; y += step) {
    ctx.fillStyle = y % 32 === 0 ? '#698542' : '#96b369';
    ctx.fillRect(0, y, size, step);
  }
  for (let x = 0; x < size; x += step) {
    ctx.fillStyle = x % 32 === 0 ? 'rgba(64, 82, 32, 0.25)' : 'rgba(218, 224, 172, 0.22)';
    ctx.fillRect(x, 0, 4, size);
  }
  // Red & cream woven edge trim
  ctx.strokeStyle = '#9e3226';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.0, 1.0);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic radial wood-ash / scorched soil circle texture for the
 * extinguished campfire ("bekas bakaran api unggun") with alpha feathering.
 */
function createAshPitTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Outer scorched black-brown soil blending softly into yard earth
  const grad = ctx.createRadialGradient(c, c, size * 0.04, c, c, size * 0.49);
  grad.addColorStop(0.0, 'rgba(138, 134, 128, 0.98)'); // cool pale wood ash center
  grad.addColorStop(0.28, 'rgba(92, 88, 82, 0.98)');
  grad.addColorStop(0.55, 'rgba(34, 30, 26, 0.96)');  // thick dark soot ring
  grad.addColorStop(0.78, 'rgba(54, 38, 28, 0.78)');  // singed terracotta rim
  grad.addColorStop(1.0, 'rgba(84, 52, 34, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  let seed = 9157;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Fine pale ash specks & dark charcoal grit
  for (let i = 0; i < 2400; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * size * 0.44;
    const x = c + Math.cos(angle) * dist;
    const y = c + Math.sin(angle) * dist;
    const r = 1 + rand() * 3.5;
    if (dist < size * 0.24 && rand() > 0.35) {
      ctx.fillStyle = `rgba(${170 + Math.round(rand() * 55)}, ${166 + Math.round(rand() * 50)}, ${158 + Math.round(rand() * 48)}, 0.52)`;
    } else {
      ctx.fillStyle = `rgba(${22 + Math.round(rand() * 30)}, ${20 + Math.round(rand() * 26)}, ${18 + Math.round(rand() * 22)}, 0.58)`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a packed-gravel & swept-earth hangout yard pad texture.
 */
function createYardPadTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.16, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0.0, 'rgba(134, 114, 92, 0.92)');
  grad.addColorStop(0.68, 'rgba(128, 98, 74, 0.72)');
  grad.addColorStop(1.0, 'rgba(128, 92, 64, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  let seed = 4421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const dx = (x - size * 0.5) / (size * 0.48);
    const dy = (y - size * 0.5) / (size * 0.48);
    if (dx * dx + dy * dy > 0.94) continue;
    const v = rand();
    ctx.fillStyle =
      v > 0.6
        ? 'rgba(182, 168, 148, 0.34)'
        : v > 0.28
          ? 'rgba(108, 92, 76, 0.34)'
          : 'rgba(84, 68, 52, 0.28)';
    const s = 1 + rand() * 2.6;
    ctx.fillRect(x, y, s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Realistic, collision-solid Indonesian Pos Ronda (neighborhood watch gazebo)
 * with a packed-earth hangout yard ("tempat nongkrong"), wooden benches,
 * coffee side-table, log stools, hanging kentongan, notice board, and an
 * extinguished campfire ("bekas bakaran api unggun") with ring stones, ash bed,
 * charred crossed logs, scattered charcoal chunks, and gentle residual smoke.
 */
export class PosRonda {
  public readonly group = new THREE.Group();
  public readonly baseX = POS_RONDA_PLACEMENT.x;
  public readonly baseZ = POS_RONDA_PLACEMENT.z;
  public readonly baseY: number;
  public readonly colliders: BoxCollider[] = [];

  private readonly light: THREE.PointLight;
  private readonly bulbMat: THREE.MeshBasicMaterial;
  private readonly smokePuffs: ResidualSmokePuff[] = [];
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

    const makeBox = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0
    ): THREE.Mesh => {
      const m = new THREE.Mesh(addGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx, ry, rz);
      this.group.add(m);
      return m;
    };

    const addCollider = (lx1: number, lx2: number, lz1: number, lz2: number, topY = 3.2) => {
      this.colliders.push({
        minX: this.baseX + Math.min(lx1, lx2),
        maxX: this.baseX + Math.max(lx1, lx2),
        minZ: this.baseZ + Math.min(lz1, lz2),
        maxZ: this.baseZ + Math.max(lz1, lz2),
        topY,
      });
    };

    // --- Textures & Materials ---
    const woodMaps = createWoodPlankTexture(maxAniso, '#8a5934', '#4a2c16', '#b88254', 7);
    addTex(woodMaps.color);
    addTex(woodMaps.bump);

    const darkWoodMaps = createWoodPlankTexture(maxAniso, '#5c3a20', '#2b180b', '#7d5232', 4);
    addTex(darkWoodMaps.color);
    addTex(darkWoodMaps.bump);

    const roofMaps = createGentengTexture(maxAniso);
    addTex(roofMaps.color);
    addTex(roofMaps.bump);

    const signTex = addTex(createPosRondaSignTexture(maxAniso));
    const boardTex = addTex(createScheduleBoardTexture(maxAniso));
    const tikarTex = addTex(createTikarTexture(maxAniso));
    const ashTex = addTex(createAshPitTexture(maxAniso));
    const yardTex = addTex(createYardPadTexture(maxAniso));

    const concreteMat = addMat(new THREE.MeshLambertMaterial({ color: 0xa6a198 }));
    const brickTrimMat = addMat(new THREE.MeshLambertMaterial({ color: 0x8e563c }));
    const woodMat = addMat(new THREE.MeshLambertMaterial({
      map: woodMaps.color,
      bumpMap: woodMaps.bump,
      bumpScale: 0.035,
    }));
    const darkWoodMat = addMat(new THREE.MeshLambertMaterial({
      map: darkWoodMaps.color,
      bumpMap: darkWoodMaps.bump,
      bumpScale: 0.04,
    }));
    const bambooMat = addMat(new THREE.MeshLambertMaterial({ color: 0xc29e58 }));
    const roofMat = addMat(new THREE.MeshLambertMaterial({
      map: roofMaps.color,
      bumpMap: roofMaps.bump,
      bumpScale: 0.09,
      side: THREE.DoubleSide,
    }));
    const fasciaMat = addMat(new THREE.MeshLambertMaterial({ color: 0x3b2416 }));
    const tikarMat = addMat(new THREE.MeshLambertMaterial({ map: tikarTex }));
    const pillowMatA = addMat(new THREE.MeshLambertMaterial({ color: 0x8f3328 }));
    const pillowMatB = addMat(new THREE.MeshLambertMaterial({ color: 0x2c4e6b }));
    const signMat = addMat(new THREE.MeshLambertMaterial({ map: signTex }));
    const boardMat = addMat(new THREE.MeshLambertMaterial({ map: boardTex }));
    const metalBlackMat = addMat(new THREE.MeshLambertMaterial({ color: 0x222326 }));
    this.bulbMat = addMat(new THREE.MeshBasicMaterial({ color: 0xc9c6be }));
    const bulbMat = this.bulbMat;
    const cordMat = addMat(new THREE.MeshLambertMaterial({ color: 0x322820 }));
    const thermosMat = addMat(new THREE.MeshLambertMaterial({ color: 0xb8382c }));
    const mugMat = addMat(new THREE.MeshLambertMaterial({ color: 0xeae6dc }));
    const coffeeMat = addMat(new THREE.MeshLambertMaterial({ color: 0x26170e }));
    const charMat = addMat(new THREE.MeshLambertMaterial({ color: 0x1b1917 }));
    const charredLogMat = addMat(new THREE.MeshLambertMaterial({ color: 0x332820 }));
    const rawLogMat = addMat(new THREE.MeshLambertMaterial({ color: 0x6e4e34 }));
    const logTopMat = addMat(new THREE.MeshLambertMaterial({ color: 0xb89364 }));
    const stoneMat = addMat(new THREE.MeshLambertMaterial({ color: 0x6e6a64 }));
    const scorchedStoneMat = addMat(new THREE.MeshLambertMaterial({ color: 0x3a3733 }));
    const ashBedMat = addMat(new THREE.MeshLambertMaterial({
      map: ashTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }));
    const yardPadMat = addMat(new THREE.MeshLambertMaterial({
      map: yardTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));

    const fTop = POS_RONDA_PLACEMENT.floorTopOffset; // 0.24
    const hw = POS_RONDA_PLACEMENT.halfW; // 1.75
    const hd = POS_RONDA_PLACEMENT.halfD; // 1.55

    // =========================================================================
    // 1. PACKED-EARTH HANGOUT YARD ("Halaman Pos Ronda")
    // =========================================================================
    const yardPlane = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(6.8, 7.6)), yardPadMat);
    yardPlane.rotation.x = -Math.PI * 0.5;
    yardPlane.position.set(0, 0.016, 1.9);
    this.group.add(yardPlane);

    // =========================================================================
    // 2. POS RONDA FOUNDATION PLINTH, STEP & RAISED TIMBER DECK
    // =========================================================================
    // Concrete plinth sunk 0.45m below y=0 (zero floating gaps)
    makeBox(hw * 2, fTop + 0.45, hd * 2, concreteMat, 0, (fTop - 0.45) * 0.5, 0);
    // Crisp terracotta brick border band along bottom edge
    makeBox(hw * 2 + 0.06, 0.14, hd * 2 + 0.06, brickTrimMat, 0, 0.07, 0);
    // Raised wooden plank deck slightly above concrete (+0.008) for zero Z-fighting
    const deck = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(hw * 2 - 0.16, hd * 2 - 0.16)), woodMat);
    deck.rotation.x = -Math.PI * 0.5;
    deck.position.set(0, fTop + 0.008, 0);
    this.group.add(deck);

    // Front entry concrete step (centered on +Z)
    makeBox(1.82, fTop * 0.52 + 0.2, 0.54, concreteMat, 0, fTop * 0.26 - 0.1, hd + 0.26);

    // =========================================================================
    // 3. CORNER POSTS, UMPACKS (PEDESTALS), BEAMS & KNEE BRACES
    // =========================================================================
    const postH = 2.52;
    const postSize = 0.14;
    const pxOff = hw - 0.14;
    const pzOff = hd - 0.14;
    const corners: [number, number][] = [
      [-pxOff, -pzOff],
      [pxOff, -pzOff],
      [-pxOff, pzOff],
      [pxOff, pzOff],
    ];
    corners.forEach(([cx, cz]) => {
      // Concrete pedestal base ("umpak")
      makeBox(0.24, 0.18, 0.24, concreteMat, cx, fTop + 0.09, cz);
      // Solid timber pillar
      makeBox(postSize, postH, postSize, darkWoodMat, cx, fTop + postH * 0.5, cz);
    });

    const beamY = fTop + postH - 0.07;
    // Top ring perimeter beams
    makeBox(pxOff * 2 + postSize, 0.15, 0.13, darkWoodMat, 0, beamY, -pzOff);
    makeBox(pxOff * 2 + postSize, 0.15, 0.13, darkWoodMat, 0, beamY, pzOff);
    makeBox(0.13, 0.15, pzOff * 2 + postSize, darkWoodMat, -pxOff, beamY, 0);
    makeBox(0.13, 0.15, pzOff * 2 + postSize, darkWoodMat, pxOff, beamY, 0);

    // Diagonal timber knee braces ("skur kayu") for authentic carpentry
    [-1, 1].forEach((sx) => {
      makeBox(0.08, 0.52, 0.08, darkWoodMat, sx * (pxOff - 0.2), beamY - 0.22, pzOff, 0, 0, sx * 0.72);
      makeBox(0.08, 0.52, 0.08, darkWoodMat, sx * (pxOff - 0.2), beamY - 0.22, -pzOff, 0, 0, sx * 0.72);
      [-1, 1].forEach((sz) => {
        makeBox(0.08, 0.52, 0.08, darkWoodMat, sx * pxOff, beamY - 0.22, sz * (pzOff - 0.2), -sz * 0.72, 0, 0);
      });
    });

    // =========================================================================
    // 4. BACK, LEFT & RIGHT HALF-WALLS / RAILINGS + INNER BALE-BALE SEATING
    // =========================================================================
    // Back timber backrest planks (full span)
    makeBox(pxOff * 2, 0.96, 0.09, woodMat, 0, fTop + 0.56, -pzOff);
    makeBox(pxOff * 2 + 0.06, 0.08, 0.16, darkWoodMat, 0, fTop + 1.06, -pzOff);

    // Left & Right side railings (wood base panel + bamboo upper rail)
    [-1, 1].forEach((side) => {
      const rx = side * pxOff;
      makeBox(0.08, 0.86, pzOff * 2, woodMat, rx, fTop + 0.5, 0);
      makeBox(0.15, 0.08, pzOff * 2 + 0.06, darkWoodMat, rx, fTop + 0.95, 0);
      // Bamboo upper trim bar
      const rail = new THREE.Mesh(
        addGeo(new THREE.CylinderGeometry(0.032, 0.032, pzOff * 2 - 0.12, 8)),
        bambooMat
      );
      rail.rotation.x = Math.PI * 0.5;
      rail.position.set(rx, fTop + 1.24, 0);
      this.group.add(rail);
    });

    // Wide open front entrance frame (short cheek stubs on left & right edges only — 100% open center!)
    [-1, 1].forEach((side) => {
      makeBox(0.56, 0.86, 0.08, woodMat, side * (pxOff - 0.28), fTop + 0.5, pzOff);
      makeBox(0.6, 0.08, 0.15, darkWoodMat, side * (pxOff - 0.28), fTop + 0.95, pzOff);
    });

    // Cozy interior wooden bale-bale seating deck along back wall
    const seatH = 0.36;
    makeBox(pxOff * 2 - 0.12, 0.07, 1.08, woodMat, 0, fTop + seatH, -pzOff + 0.58);
    // Legs supporting the bale-bale
    [-1.25, 0, 1.25].forEach((lx) => {
      makeBox(0.09, seatH, 0.09, darkWoodMat, lx, fTop + seatH * 0.5, -pzOff + 1.02);
    });
    // Woven green pandan mat ("tikar") laid neatly on the bale-bale
    const tikar = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.65, 0.96)), tikarMat);
    tikar.rotation.x = -Math.PI * 0.5;
    tikar.position.set(0, fTop + seatH + 0.042, -pzOff + 0.58);
    this.group.add(tikar);

    // Two folded pillows/cushions on the mat
    makeBox(0.46, 0.11, 0.3, pillowMatA, -0.96, fTop + seatH + 0.095, -pzOff + 0.36, 0.12, 0.14, 0);
    makeBox(0.44, 0.11, 0.29, pillowMatB, 0.92, fTop + seatH + 0.095, -pzOff + 0.34, 0.08, -0.22, 0);

    // Back wall Jadwal Ronda notice board mounted solidly on vertical timber posts & upper slats (zero floating!)
    const upperStartY = fTop + 1.06;
    const upperSpanH = beamY - upperStartY + 0.02;
    const upperMidY = (upperStartY + beamY) * 0.5;
    // Two sturdy vertical studs framing the board from back rail straight into the top ring beam
    [-0.44, 0.44].forEach((sx) => {
      makeBox(0.08, upperSpanH, 0.09, darkWoodMat, sx, upperMidY, -pzOff);
    });
    // Solid backing board panel spanning cleanly between the vertical studs behind the Jadwal Ronda
    makeBox(0.96, upperSpanH, 0.06, woodMat, 0, upperMidY, -pzOff);
    // Horizontal cross-rail tying the board frame solidly to both left & right corner posts
    makeBox(pxOff * 2, 0.07, 0.07, darkWoodMat, 0, fTop + 2.02, -pzOff);
    makeBox(pxOff * 2, 0.07, 0.07, darkWoodMat, 0, fTop + 1.32, -pzOff);

    // Jadwal Ronda framed board mounted flush onto the solid backing panel (zero gap!)
    makeBox(0.92, 0.68, 0.04, darkWoodMat, 0, fTop + 1.66, -pzOff + 0.05);
    const boardFace = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(0.84, 0.6)), boardMat);
    boardFace.position.set(0, fTop + 1.66, -pzOff + 0.073);
    this.group.add(boardFace);

    // Small bamboo thermos & snack tin on corner shelf inside left post
    makeBox(0.44, 0.045, 0.26, darkWoodMat, -pxOff + 0.22, fTop + 1.08, -pzOff + 0.24);
    const thermos = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.068, 0.075, 0.28, 12)), thermosMat);
    thermos.position.set(-pxOff + 0.18, fTop + 1.24, -pzOff + 0.24);
    this.group.add(thermos);
    const tin = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 12)), mugMat);
    tin.position.set(-pxOff + 0.34, fTop + 1.165, -pzOff + 0.24);
    this.group.add(tin);

    // =========================================================================
    // 5. SIGNBOARD, KENTONGAN (SLIT DRUM), HANGING LAMP & GENTENG ROOF
    // =========================================================================
    // Front POS RONDA signboard fastened flush onto the front top beam
    makeBox(2.26, 0.56, 0.06, fasciaMat, 0, beamY - 0.16, pzOff + 0.095);
    const signFace = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.18, 0.5)), signMat);
    signFace.position.set(0, beamY - 0.16, pzOff + 0.128);
    this.group.add(signFace);

    // Traditional hanging bamboo/wood Kentongan on front-right beam
    const kx = pxOff - 0.24;
    const kz = pzOff + 0.04;
    const cord = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 6)), cordMat);
    cord.position.set(kx, beamY - 0.22, kz);
    this.group.add(cord);
    const kentongan = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.075, 0.082, 0.56, 12)), bambooMat);
    kentongan.position.set(kx, beamY - 0.64, kz);
    this.group.add(kentongan);
    // Dark acoustic slit carved on front face of kentongan
    makeBox(0.032, 0.38, 0.03, fasciaMat, kx, beamY - 0.64, kz + 0.072);
    // Striker stick tied beside kentongan
    const striker = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8)), darkWoodMat);
    striker.position.set(kx + 0.11, beamY - 0.68, kz + 0.02);
    striker.rotation.z = -0.18;
    this.group.add(striker);

    // Interior ceiling hanging bulb with conical shade
    const lampDrop = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 6)), metalBlackMat);
    lampDrop.position.set(0, beamY - 0.08, 0.1);
    this.group.add(lampDrop);
    const shade = new THREE.Mesh(addGeo(new THREE.ConeGeometry(0.18, 0.13, 16, 1, true)), metalBlackMat);
    shade.position.set(0, beamY - 0.27, 0.1);
    this.group.add(shade);
    const bulb = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.055, 10, 8)), bulbMat);
    bulb.position.set(0, beamY - 0.31, 0.1);
    this.group.add(bulb);

    this.light = new THREE.PointLight(0xffd796, 1.8, 11.5, 1.5);
    this.light.position.set(0, beamY - 0.38, 0.1);
    this.group.add(this.light);

    // Crisp pitched four-slope terracotta genteng roof ("atap limasan")
    const eaveY = beamY + 0.06;
    const roofPeakH = 1.28;
    const roofGeo = addGeo(new THREE.ConeGeometry(2.96, roofPeakH, 4, 1));
    roofGeo.rotateY(Math.PI * 0.25);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.scale.set(1.08, 1.0, 0.98);
    roof.position.set(0, eaveY + roofPeakH * 0.5, 0);
    this.group.add(roof);

    // Ceiling soffit panel closing the underside cleanly so no sky peeks through
    const soffit = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(hw * 2 + 0.6, hd * 2 + 0.5)), darkWoodMat);
    soffit.rotation.x = Math.PI * 0.5;
    soffit.position.set(0, eaveY + 0.02, 0);
    this.group.add(soffit);

    // Dark timber fascia trim around roof eaves
    makeBox(4.54, 0.12, 0.08, fasciaMat, 0, eaveY, 2.04);
    makeBox(4.54, 0.12, 0.08, fasciaMat, 0, eaveY, -2.04);
    makeBox(0.08, 0.12, 4.12, fasciaMat, -2.25, eaveY, 0);
    makeBox(0.08, 0.12, 4.12, fasciaMat, 2.25, eaveY, 0);
    // Roof peak crown cap ("wuwungan")
    makeBox(0.28, 0.14, 0.28, fasciaMat, 0, eaveY + roofPeakH - 0.04, 0);

    // Leaning bamboo sapu lidi outside left-front pillar
    const broomHandle = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.05, 6)), bambooMat);
    broomHandle.position.set(-hw - 0.16, 0.52, pzOff - 0.1);
    broomHandle.rotation.z = -0.14;
    this.group.add(broomHandle);

    // =========================================================================
    // 6. EXTINGUISHED CAMPFIRE ("Bekas Bakaran Api Unggun") IN THE FRONT YARD
    // =========================================================================
    const fireX = 0;
    const fireZ = 3.55; // world z = -8.05 (1.4m clear of steps, 2.09m clear of road curb!)

    // Radial wood-ash & scorched earth bed
    const ashBed = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(1.75, 1.75)), ashBedMat);
    ashBed.rotation.x = -Math.PI * 0.5;
    ashBed.position.set(fireX, 0.022, fireZ);
    this.group.add(ashBed);

    // Subtle mound of gray-white wood ash in center
    const ashMound = new THREE.Mesh(
      addGeo(new THREE.CylinderGeometry(0.26, 0.44, 0.065, 14)),
      addMat(new THREE.MeshLambertMaterial({ color: 0x7a766f }))
    );
    ashMound.position.set(fireX, 0.032, fireZ);
    this.group.add(ashMound);

    // Irregular ring of 14 river stones embedded firmly in soil (sunk halfway — zero float!)
    const stoneRingCount = 14;
    const baseRingR = 0.52;
    let stSeed = 3107;
    const stRand = () => {
      stSeed = (stSeed * 16807) % 2147483647;
      return (stSeed - 1) / 2147483646;
    };
    for (let i = 0; i < stoneRingCount; i++) {
      const ang = (i / stoneRingCount) * Math.PI * 2 + (stRand() - 0.5) * 0.16;
      const rad = baseRingR + (stRand() - 0.5) * 0.06;
      const sx = fireX + Math.cos(ang) * rad;
      const sz = fireZ + Math.sin(ang) * rad;
      const sGeo = addGeo(new THREE.DodecahedronGeometry(0.09 + stRand() * 0.04, 0));
      const sMesh = new THREE.Mesh(sGeo, i % 2 === 0 ? scorchedStoneMat : stoneMat);
      sMesh.scale.set(1.15 + stRand() * 0.35, 0.68 + stRand() * 0.25, 1.0 + stRand() * 0.3);
      sMesh.position.set(sx, 0.048, sz);
      sMesh.rotation.set(stRand() * 0.6, stRand() * Math.PI * 2, stRand() * 0.6);
      this.group.add(sMesh);
    }

    // 5 crossed half-burnt firewood logs (charred black ends + weathered wood outer ends)
    const logConfigs: [number, number, number, number, number, number][] = [
      [-0.08, 0.09, 0.02, 0.12, 0.35, 0.85],
      [0.12, 0.1, -0.05, -0.18, 2.05, 0.78],
      [0.02, 0.085, 0.12, 0.22, -1.12, 0.8],
      [-0.14, 0.125, -0.12, 0.3, 0.95, 0.68],
      [0.16, 0.075, 0.14, -0.08, -2.4, 0.62],
    ];
    logConfigs.forEach(([lx, ly, lz, pitch, yaw, len]) => {
      const grp = new THREE.Group();
      grp.position.set(fireX + lx, ly, fireZ + lz);
      grp.rotation.set(0, yaw, 0);

      // Outer unburnt bark half
      const outer = new THREE.Mesh(
        addGeo(new THREE.CylinderGeometry(0.042, 0.052, len * 0.56, 8)),
        charredLogMat
      );
      outer.rotation.z = Math.PI * 0.5 + pitch;
      outer.position.set(-len * 0.22, 0, 0);
      grp.add(outer);

      // Inner charred charcoal half
      const inner = new THREE.Mesh(
        addGeo(new THREE.CylinderGeometry(0.036, 0.044, len * 0.46, 8)),
        charMat
      );
      inner.rotation.z = Math.PI * 0.5 + pitch;
      inner.position.set(len * 0.2, 0.015, 0);
      grp.add(inner);

      this.group.add(grp);
    });

    // Instanced scattered charcoal lumps across the ash bed
    const coalGeo = addGeo(new THREE.DodecahedronGeometry(0.036, 0));
    const coalInst = new THREE.InstancedMesh(coalGeo, charMat, 28);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 28; i++) {
      const a = stRand() * Math.PI * 2;
      const r = Math.sqrt(stRand()) * 0.4;
      dummy.position.set(fireX + Math.cos(a) * r, 0.05 + stRand() * 0.025, fireZ + Math.sin(a) * r);
      dummy.rotation.set(stRand() * Math.PI, stRand() * Math.PI, stRand() * Math.PI);
      dummy.scale.set(0.7 + stRand() * 0.9, 0.5 + stRand() * 0.5, 0.7 + stRand() * 0.9);
      dummy.updateMatrix();
      coalInst.setMatrixAt(i, dummy.matrix);
    }
    coalInst.instanceMatrix.needsUpdate = true;
    coalInst.computeBoundingSphere();
    this.group.add(coalInst);

    // Subtle slow residual smoke wisps rising from the cool ash pile
    const smokeGeo = addGeo(new THREE.SphereGeometry(0.09, 8, 6));
    for (let i = 0; i < 5; i++) {
      const smMat = addMat(new THREE.MeshBasicMaterial({
        color: 0xd0ccc4,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      }));
      const puff = new THREE.Mesh(smokeGeo, smMat);
      puff.position.set(fireX, 0.18 + i * 0.16, fireZ);
      this.group.add(puff);
      this.smokePuffs.push({
        mesh: puff,
        baseX: fireX + (i % 2 === 0 ? -0.05 : 0.05),
        baseZ: fireZ + (i % 3 === 0 ? 0.04 : -0.04),
        phase: i * 0.2,
        speed: 0.18 + (i % 3) * 0.03,
      });
    }

    // =========================================================================
    // 7. HANGOUT AREA ("Tempat Nongkrong"): BENCHES, LOG STOOLS & COFFEE TABLE
    // =========================================================================
    const buildBench = (bx: number, bz: number) => {
      // Oriented parallel to Z axis facing the campfire
      const bLen = 1.66;
      const bDepth = 0.44;
      const seatY = 0.44;
      // Top wooden plank seat (2 slats for realistic carpentry)
      makeBox(0.2, 0.055, bLen, woodMat, bx - 0.105, seatY, bz);
      makeBox(0.2, 0.055, bLen, woodMat, bx + 0.105, seatY, bz);
      // Horizontal brace frame underneath
      makeBox(bDepth - 0.08, 0.06, bLen - 0.28, darkWoodMat, bx, seatY - 0.07, bz);
      // 4 sturdy timber legs sunk 0.04m into earth
      [-0.64, 0.64].forEach((lz) => {
        makeBox(0.08, seatY + 0.04, 0.08, darkWoodMat, bx - 0.14, (seatY - 0.04) * 0.5, bz + lz);
        makeBox(0.08, seatY + 0.04, 0.08, darkWoodMat, bx + 0.14, (seatY - 0.04) * 0.5, bz + lz);
      });
    };

    buildBench(-1.55, fireZ);
    buildBench(1.55, fireZ);

    // Two rustic cut-log stools on the south-west & south-east arcs of the campfire
    const buildLogStool = (lx: number, lz: number, h: number) => {
      const trunk = new THREE.Mesh(
        addGeo(new THREE.CylinderGeometry(0.185, 0.205, h + 0.04, 12)),
        rawLogMat
      );
      trunk.position.set(lx, (h - 0.04) * 0.5, lz);
      this.group.add(trunk);
      const top = new THREE.Mesh(addGeo(new THREE.CircleGeometry(0.182, 12)), logTopMat);
      top.rotation.x = -Math.PI * 0.5;
      top.position.set(lx, h + 0.002, lz);
      this.group.add(top);
    };
    buildLogStool(-1.12, fireZ + 1.18, 0.36);
    buildLogStool(1.12, fireZ + 1.18, 0.38);

    // Low wooden hangout coffee table beside the East bench with kopi hitam mugs & thermos
    const tx = 2.08;
    const tz = fireZ - 1.48;
    const tH = 0.5;
    makeBox(0.76, 0.055, 0.56, woodMat, tx, tH, tz);
    [
      [-0.31, -0.21],
      [0.31, -0.21],
      [-0.31, 0.21],
      [0.31, 0.21],
    ].forEach(([lx, lz]) => {
      makeBox(0.06, tH + 0.04, 0.06, darkWoodMat, tx + lx, (tH - 0.04) * 0.5, tz + lz);
    });
    // Red thermos & two enamel mugs of kopi hitam on the hangout table
    const yardThermos = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.065, 0.072, 0.26, 12)), thermosMat);
    yardThermos.position.set(tx - 0.16, tH + 0.155, tz - 0.08);
    this.group.add(yardThermos);
    [
      [0.14, 0.08],
      [0.2, -0.14],
    ].forEach(([mx, mz]) => {
      const mug = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.044, 0.042, 0.09, 10)), mugMat);
      mug.position.set(tx + mx, tH + 0.072, tz + mz);
      this.group.add(mug);
      const liquid = new THREE.Mesh(addGeo(new THREE.CircleGeometry(0.036, 10)), coffeeMat);
      liquid.rotation.x = -Math.PI * 0.5;
      liquid.position.set(tx + mx, tH + 0.118, tz + mz);
      this.group.add(liquid);
    });

    // =========================================================================
    // 8. PRECISE SOLID WORLD-SPACE AABB COLLIDERS (ZERO CLIPPING / GLITCHES!)
    // =========================================================================
    // Pos Ronda structural walls & railings (front center -0.95..+0.95 wide open!)
    addCollider(-hw - 0.04, hw + 0.04, -hd - 0.04, -hd + 0.22, 3.2);        // Back wall
    addCollider(-hw - 0.04, -hw + 0.24, -hd - 0.04, hd + 0.04, 3.2);        // Left rail/wall
    addCollider(hw - 0.24, hw + 0.04, -hd - 0.04, hd + 0.04, 3.2);          // Right rail/wall
    addCollider(-hw - 0.04, -hw + 0.72, hd - 0.24, hd + 0.04, 3.2);         // Front-left cheek & post
    addCollider(hw - 0.72, hw + 0.04, hd - 0.24, hd + 0.04, 3.2);           // Front-right cheek & post
    // Interior bale-bale seat bench (solid so you walk around in front, not inside planks)
    addCollider(-hw + 0.14, hw - 0.14, -hd + 0.2, -hd + 1.18, fTop + 0.42);
    // Extinguished campfire stone ring (keep player outside the ash/charcoal bed)
    addCollider(fireX - 0.48, fireX + 0.48, fireZ - 0.48, fireZ + 0.48, 0.45);
    // Hangout wooden benches
    addCollider(-1.55 - 0.24, -1.55 + 0.24, fireZ - 0.85, fireZ + 0.85, 0.52);
    addCollider(1.55 - 0.24, 1.55 + 0.24, fireZ - 0.85, fireZ + 0.85, 0.52);
    // Hangout coffee table
    addCollider(tx - 0.4, tx + 0.4, tz - 0.3, tz + 0.3, 0.58);
    // Log stools
    addCollider(-1.12 - 0.21, -1.12 + 0.21, fireZ + 1.18 - 0.21, fireZ + 1.18 + 0.21, 0.42);
    addCollider(1.12 - 0.21, 1.12 + 0.21, fireZ + 1.18 - 0.21, fireZ + 1.18 + 0.21, 0.44);
  }

  public isInsideFootprint(wx: number, wz: number): boolean {
    return (
      Math.abs(wx - this.baseX) <= POS_RONDA_PLACEMENT.halfW - 0.04 &&
      Math.abs(wz - this.baseZ) <= POS_RONDA_PLACEMENT.halfD - 0.04
    );
  }

  public update(dt: number, elapsedTime: number, lampFactor: number): void {
    // Strictly ON at 18:00, OFF automatically at 07:00
    this.light.intensity = lampFactor * 4.2;
    this.bulbMat.color.setHex(lampFactor > 0.1 ? 0xffeeb5 : 0xc9c6be);

    // Gentle, faint wisps of residual smoke rising slowly from the cooled campfire ash
    for (const puff of this.smokePuffs) {
      puff.phase = (puff.phase + dt * puff.speed) % 1;
      const t = puff.phase;
      puff.mesh.position.set(
        puff.baseX + Math.sin(elapsedTime * 1.1 + t * 4.5) * 0.14 * t,
        0.16 + t * 1.25,
        puff.baseZ + Math.cos(elapsedTime * 0.9 + t * 3.8) * 0.09 * t
      );
      const s = 0.55 + t * 1.45;
      puff.mesh.scale.set(s, s * 0.85, s);
      (puff.mesh.material as THREE.MeshBasicMaterial).opacity =
        Math.sin(t * Math.PI) * (0.14 - t * 0.04);
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
