import * as THREE from 'three';
import type { BoxCollider } from './warung';
import { WallClock } from './wallClock';

/**
 * Placed cleanly across the wide poured-concrete road from Rumah Pak RT
 * at the user's exact reference coordinate (X -19.4, Z -9.9), facing +Z
 * toward Rumah Pak RT & the village road.
 */
export const WARUNG_24_PLACEMENT = {
  x: -19.4,
  z: -9.9,
  halfW: 2.3,
  halfD: 1.6,
  floorTopOffset: 0.14,
  ceilingBottomOffset: 2.38,
};

type WarungSpriteKey =
  | 'susu_renteng'
  | 'permen_renteng'
  | 'kacang_renteng'
  | 'kerupuk_merah_bag'
  | 'roti_bag'
  | 'sabun_renteng'
  | 'saus_renteng'
  | 'kopi_renteng'
  | 'segar_renteng'
  | 'chiki_renteng'
  | 'wafer_renteng'
  | 'kerupuk_putih_bag'
  | 'rambak_bag'
  | 'shampoo_renteng'
  | 'mieremes_renteng'
  | 'toples_kerupuk'
  | 'telur_rak'
  | 'mie_tumpuk'
  | 'minyak_kecap'
  | 'rokok_korek'
  | 'teh_air'
  | 'beras_gula'
  | 'kaleng_biru';

interface SpritePlacement {
  key: WarungSpriteKey;
  x: number;
  y: number;
  z: number;
  height: number;
  anchor: 'top' | 'bottom';
  rotY?: number;
  rotZ?: number;
  swayPhase?: number;
  translucent?: boolean;
}

function makeTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repX = 1,
  repY = 1,
  alpha = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repX > 1 && !alpha ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repY > 1 && !alpha ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(4, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/** Weathered rustic vertical/horizontal wooden planks matching the attached warung photo. */
function createWeatheredWoodTex(maxAniso: number, horizontal = false, repX = 2, repY = 1): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7e5f43';
  ctx.fillRect(0, 0, s, s);

  let seed = horizontal ? 4219 : 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const count = 8;
  const step = s / count;
  for (let i = 0; i < count; i++) {
    const shade = Math.round((rand() - 0.5) * 32);
    const r = 132 + shade;
    const g = 102 + Math.round(shade * 0.8);
    const b = 74 + Math.round(shade * 0.65);

    if (horizontal) {
      const y = i * step;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, y, s, step);
      for (let k = 0; k < 22; k++) {
        ctx.fillStyle = rand() > 0.45 ? 'rgba(56,38,24,0.16)' : 'rgba(196,162,126,0.12)';
        ctx.fillRect(0, y + rand() * step, s, 1 + rand() * 3);
      }
      if (rand() > 0.45) {
        ctx.fillStyle = 'rgba(62,40,22,0.28)';
        ctx.beginPath();
        ctx.ellipse(rand() * s, y + step * 0.5, 10 + rand() * 8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#3c2918';
      ctx.fillRect(0, y, s, 4);
      ctx.fillStyle = 'rgba(205,178,144,0.18)';
      ctx.fillRect(0, y + 4, s, 2);
      ctx.fillStyle = '#2d2016';
      ctx.fillRect(18, y + step * 0.3, 4, 4);
      ctx.fillRect(18, y + step * 0.72, 4, 4);
      ctx.fillRect(s - 22, y + step * 0.3, 4, 4);
      ctx.fillRect(s - 22, y + step * 0.72, 4, 4);
    } else {
      const x = i * step;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, 0, step, s);
      for (let k = 0; k < 22; k++) {
        ctx.fillStyle = rand() > 0.45 ? 'rgba(56,38,24,0.16)' : 'rgba(196,162,126,0.12)';
        ctx.fillRect(x + rand() * step, 0, 1 + rand() * 3, s);
      }
      if (rand() > 0.5) {
        ctx.fillStyle = 'rgba(62,40,22,0.28)';
        ctx.beginPath();
        ctx.ellipse(x + step * 0.5, rand() * s, 5, 12 + rand() * 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#3c2918';
      ctx.fillRect(x, 0, 4, s);
      ctx.fillStyle = 'rgba(205,178,144,0.18)';
      ctx.fillRect(x + 4, 0, 2, s);
    }
  }
  return makeTex(c, maxAniso, repX, repY);
}

/** Realistic weathered corrugated rusted-tin ("seng karatan") roof texture. */
function createRustedZincTex(maxAniso: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const ribW = 16;
  for (let x = 0; x < s; x += ribW) {
    const g = ctx.createLinearGradient(x, 0, x + ribW, 0);
    g.addColorStop(0, '#5a6066');
    g.addColorStop(0.32, '#c5ccd1');
    g.addColorStop(0.56, '#a5adb3');
    g.addColorStop(0.85, '#686e73');
    g.addColorStop(1, '#4c5156');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, ribW, s);
  }
  let seed = 8841;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 65; i++) {
    const rx = rand() * s;
    const ry = rand() * s;
    const rw = 8 + rand() * 34;
    const rh = 30 + rand() * 140;
    const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, Math.max(rw, rh) * 0.65);
    rg.addColorStop(0, `rgba(128, 66, 36, ${0.42 + rand() * 0.34})`);
    rg.addColorStop(0.6, `rgba(108, 58, 34, ${0.22 + rand() * 0.2})`);
    rg.addColorStop(1, 'rgba(92, 48, 28, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(rx - rw, ry - rh * 0.6, rw * 2, rh * 1.2);
  }
  ctx.fillStyle = 'rgba(40, 32, 26, 0.42)';
  ctx.fillRect(0, s * 0.52, s, 4);
  return makeTex(c, maxAniso, 2.2, 1.4);
}

/** Rustic weathered whitewash wooden plank signboard reading "WARUNG / BUKA 24 JAM". */
function createWarung24SignTex(maxAniso: number): THREE.CanvasTexture {
  const w = 640;
  const h = 224;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ddd3c2';
  ctx.fillRect(0, 0, w, h);
  let seed = 1093;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(130, 102, 74, 0.16)' : 'rgba(255, 250, 240, 0.22)';
    ctx.fillRect(rand() * w * 0.4, rand() * h, 140 + rand() * 340, 2 + rand() * 6);
  }
  ctx.fillStyle = 'rgba(72, 52, 34, 0.45)';
  ctx.fillRect(0, h * 0.48, w, 4);
  ctx.fillRect(0, h * 0.96, w, 4);
  ctx.strokeStyle = 'rgba(74, 54, 36, 0.42)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = '#2d2824';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 84px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('WARUNG', w / 2, h * 0.3);
  ctx.font = '800 62px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BUKA 24 JAM', w / 2, h * 0.74);
  return makeTex(c, maxAniso);
}

/** Soft dark-brown swept-earth ground apron under the warung bench & doorway. */
function createApronDirtTex(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.18, s * 0.5, s * 0.5, s * 0.5);
  g.addColorStop(0, 'rgba(98, 72, 48, 0.85)');
  g.addColorStop(0.7, 'rgba(92, 66, 44, 0.52)');
  g.addColorStop(1, 'rgba(84, 58, 38, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return makeTex(c, maxAniso, 1, 1, true);
}

/**
 * Realistic Indonesian wooden roadside shop ("Warung Buka 24 Jam") stocked with
 * the user's 23 real, tightly-cropped, ultra-lightweight WebP warung sprites
 * (296KB total — down from 4.8MB!) arranged cleanly across hanging front wires,
 * doorway wires, front counter ledge, aluminum glass display case, and 4 back
 * shelf tiers, plus a wooden shopkeeper chair, splayed-leg bench, gallons, LPG
 * tanks, and strict 18:00-07:00 automatic lamp switching.
 */
export class WarungBuka24Jam {
  public readonly group = new THREE.Group();
  public readonly baseX = WARUNG_24_PLACEMENT.x;
  public readonly baseZ = WARUNG_24_PLACEMENT.z;
  public readonly baseY: number;
  public readonly colliders: BoxCollider[] = [];

  private readonly bulbLight: THREE.PointLight;
  private readonly bulbMat: THREE.MeshBasicMaterial;
  private readonly wallClock: WallClock;
  private readonly hangingGroups: { group: THREE.Group; phase: number }[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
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

    const addCol = (lx1: number, lx2: number, lz1: number, lz2: number, topY = 3.2) => {
      this.colliders.push({
        minX: this.baseX + Math.min(lx1, lx2),
        maxX: this.baseX + Math.max(lx1, lx2),
        minZ: this.baseZ + Math.min(lz1, lz2),
        maxZ: this.baseZ + Math.max(lz1, lz2),
        topY,
      });
    };

    // --- Fast Sharp Lambert Materials ---
    const woodVertTex = addTex(createWeatheredWoodTex(maxAniso, false, 2, 1));
    const woodHorizTex = addTex(createWeatheredWoodTex(maxAniso, true, 1.8, 1.2));
    const zincTex = addTex(createRustedZincTex(maxAniso));
    const signTex = addTex(createWarung24SignTex(maxAniso));
    const apronTex = addTex(createApronDirtTex(maxAniso));

    const woodVertMat = addMat(new THREE.MeshLambertMaterial({ map: woodVertTex }));
    const woodHorizMat = addMat(new THREE.MeshLambertMaterial({ map: woodHorizTex }));
    const woodTimberMat = addMat(new THREE.MeshLambertMaterial({ color: 0x705136 }));
    const woodDarkMat = addMat(new THREE.MeshLambertMaterial({ color: 0x4f3825 }));
    const woodBenchMat = addMat(new THREE.MeshLambertMaterial({ color: 0x997856 }));
    const woodChairMat = addMat(new THREE.MeshLambertMaterial({ color: 0x875d39 }));
    const concreteMat = addMat(new THREE.MeshLambertMaterial({ color: 0x9c9a92 }));
    const roofMat = addMat(new THREE.MeshLambertMaterial({ map: zincTex, side: THREE.DoubleSide }));
    const alumMat = addMat(new THREE.MeshLambertMaterial({ color: 0xc8ced4 }));
    const glassMat = addMat(new THREE.MeshLambertMaterial({ color: 0xdff2fa, transparent: true, opacity: 0.2, depthWrite: false }));
    const gallonMat = addMat(new THREE.MeshLambertMaterial({ color: 0x2a69ab }));
    const gallonCapMat = addMat(new THREE.MeshLambertMaterial({ color: 0x1d4d82 }));
    const gasMat = addMat(new THREE.MeshLambertMaterial({ color: 0x6ca83a }));
    const brassMat = addMat(new THREE.MeshLambertMaterial({ color: 0xc9a04a }));
    const cordMat = addMat(new THREE.MeshLambertMaterial({ color: 0x1e1d1c }));
    this.bulbMat = addMat(new THREE.MeshBasicMaterial({ color: 0xc9c6be }));
    const signMat = addMat(new THREE.MeshLambertMaterial({ map: signTex }));
    const apronMat = addMat(new THREE.MeshLambertMaterial({
      map: apronTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));

    const fTop = WARUNG_24_PLACEMENT.floorTopOffset; // 0.14
    const hw = WARUNG_24_PLACEMENT.halfW; // 2.3
    const hd = WARUNG_24_PLACEMENT.halfD; // 1.6
    const wt = 0.11;
    const wallH = 2.42;

    // =========================================================================
    // 1. SWEPT-EARTH APRON & CONCRETE FOUNDATION SLAB
    // =========================================================================
    const apron = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(7.2, 6.4)), apronMat);
    apron.rotation.x = -Math.PI * 0.5;
    apron.position.set(0.25, 0.015, 0.75);
    this.group.add(apron);

    makeBox(hw * 2, fTop + 0.3, hd * 2, concreteMat, 0, (fTop - 0.3) * 0.5, 0);

    // =========================================================================
    // 2. RUSTIC WEATHERED TIMBER WALLS & WIDE RIGHT-SIDE WALK-IN DOORWAY
    // =========================================================================
    makeBox(hw * 2, wallH, wt, woodHorizMat, 0, fTop + wallH * 0.5, -hd + wt * 0.5);
    makeBox(wt, wallH, hd * 2, woodHorizMat, -hw + wt * 0.5, fTop + wallH * 0.5, 0);
    makeBox(wt, wallH, 1.78, woodHorizMat, hw - wt * 0.5, fTop + wallH * 0.5, -hd + 0.89);
    makeBox(wt, 0.34, hd * 2 - 1.78, woodHorizMat, hw - wt * 0.5, fTop + wallH - 0.17, 0.89);

    const postPositions: [number, number][] = [
      [-hw + 0.06, -hd + 0.06],
      [hw - 0.06, -hd + 0.06],
      [-hw + 0.06, hd - 0.06],
      [0.82, hd - 0.06],
      [hw - 0.06, hd - 0.06],
    ];
    postPositions.forEach(([px, pz]) => {
      makeBox(0.13, wallH, 0.13, woodTimberMat, px, fTop + wallH * 0.5, pz);
    });
    makeBox(0.075, 0.11, 0.035, concreteMat, 0.89, fTop + 1.48, hd + 0.01);

    // Front lower counter wall & short side return
    makeBox(3.0, 0.92, 0.11, woodVertMat, -0.74, fTop + 0.46, hd - 0.055);
    makeBox(0.11, 0.92, 0.48, woodVertMat, 0.78, fTop + 0.46, hd - 0.28);
    makeBox(hw * 2, 0.26, 0.12, woodHorizMat, 0, fTop + wallH - 0.13, hd - 0.06);

    // Protruding front wooden serving counter ledge + 3 angled brackets
    makeBox(3.46, 0.065, 0.62, woodBenchMat, -0.68, fTop + 0.95, hd + 0.22);
    [-1.92, -0.72, 0.46].forEach((bx) => {
      const brace = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.07, 0.42, 0.07)), woodTimberMat);
      brace.rotation.x = 0.72;
      brace.position.set(bx, fTop + 0.74, hd + 0.18);
      this.group.add(brace);
    });

    // =========================================================================
    // 3. MAIN GABLED CORRUGATED RUSTED-TIN ROOF & SLOPING FRONT AWNING
    // =========================================================================
    const eaveY = fTop + wallH;
    const roofW = hw * 2 + 0.9;
    const slopeLen = 2.48;
    const roofAng = 0.46;
    const ridgeY = eaveY + 1.12;

    const backSlope = new THREE.Mesh(addGeo(new THREE.BoxGeometry(roofW, 0.075, slopeLen)), roofMat);
    backSlope.position.set(0, ridgeY - 0.56, -1.04);
    backSlope.rotation.x = -roofAng;
    this.group.add(backSlope);
    const frontSlope = new THREE.Mesh(addGeo(new THREE.BoxGeometry(roofW, 0.075, slopeLen)), roofMat);
    frontSlope.position.set(0, ridgeY - 0.56, 1.04);
    frontSlope.rotation.x = roofAng;
    this.group.add(frontSlope);

    makeBox(roofW + 0.06, 0.12, 0.22, woodDarkMat, 0, ridgeY + 0.03, 0);
    for (let rx = -2.2; rx <= 2.2; rx += 0.73) {
      const rF = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.07, 0.09, 0.46)), woodTimberMat);
      rF.position.set(rx, eaveY - 0.02, hd + 0.16);
      rF.rotation.x = roofAng;
      this.group.add(rF);
    }

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-hd + 0.02, 0);
    gableShape.lineTo(hd - 0.02, 0);
    gableShape.lineTo(0, 1.08);
    gableShape.closePath();
    const gableGeo = addGeo(new THREE.ShapeGeometry(gableShape));
    [-hw + wt * 0.5, hw - wt * 0.5].forEach((gx, i) => {
      const gm = new THREE.Mesh(gableGeo, woodVertMat);
      gm.rotation.y = i === 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      gm.position.set(gx, eaveY - 0.02, 0);
      this.group.add(gm);
    });

    const awning = new THREE.Mesh(addGeo(new THREE.BoxGeometry(roofW - 0.2, 0.065, 1.48)), roofMat);
    awning.position.set(0, eaveY - 0.2, hd + 0.58);
    awning.rotation.x = 0.28;
    this.group.add(awning);

    [-hw + 0.06, 0.82].forEach((bx) => {
      const strut = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.08, 0.82, 0.08)), woodTimberMat);
      strut.position.set(bx, eaveY - 0.44, hd + 0.34);
      strut.rotation.x = 0.78;
      this.group.add(strut);
    });

    makeBox(2.38, 0.84, 0.06, woodDarkMat, -0.35, eaveY + 0.54, hd + 0.42);
    const signFace = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(2.32, 0.78)), signMat);
    signFace.position.set(-0.35, eaveY + 0.54, hd + 0.455);
    this.group.add(signFace);
    [-1.12, 0.42].forEach((sx) =>
      makeBox(0.07, 0.45, 0.06, woodDarkMat, sx, eaveY + 0.16, hd + 0.38)
    );

    // Warm hanging bulb (automatically ON at 18:00, OFF at 07:00!)
    makeBox(0.025, 0.38, 0.025, cordMat, -0.68, eaveY - 0.26, hd - 0.25);
    const bulb = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.075, 10, 8)), this.bulbMat);
    bulb.position.set(-0.68, eaveY - 0.47, hd - 0.25);
    this.group.add(bulb);
    this.bulbLight = new THREE.PointLight(0xffd58a, 0, 14.0, 1.25);
    this.bulbLight.position.set(-0.68, eaveY - 0.58, hd + 0.05);
    this.group.add(this.bulbLight);

    // =========================================================================
    // 4. REALISTIC SPLAYED-LEG WOODEN BENCH ("Bangku Panjang") IN FRONT
    // =========================================================================
    const bz = hd + 0.94;
    const bx = -0.68;
    makeBox(2.36, 0.055, 0.2, woodBenchMat, bx, 0.47, bz - 0.11);
    makeBox(2.36, 0.055, 0.2, woodBenchMat, bx, 0.47, bz + 0.11);
    [-0.94, 0.94].forEach((lx) => {
      [-0.12, 0.12].forEach((lz, zi) => {
        const leg = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.065, 0.5, 0.065)), woodTimberMat);
        leg.position.set(bx + lx, 0.23, bz + lz * 1.15);
        leg.rotation.x = zi === 0 ? 0.16 : -0.16;
        leg.rotation.z = lx < 0 ? -0.11 : 0.11;
        this.group.add(leg);
      });
      makeBox(0.06, 0.06, 0.34, woodTimberMat, bx + lx, 0.16, bz);
    });
    makeBox(1.94, 0.055, 0.055, woodTimberMat, bx, 0.17, bz);
    const benchDiag = new THREE.Mesh(addGeo(new THREE.BoxGeometry(1.08, 0.05, 0.05)), woodDarkMat);
    benchDiag.position.set(bx - 0.44, 0.31, bz);
    benchDiag.rotation.z = 0.27;
    this.group.add(benchDiag);
    const benchDiagR = new THREE.Mesh(addGeo(new THREE.BoxGeometry(1.08, 0.05, 0.05)), woodDarkMat);
    benchDiagR.position.set(bx + 0.44, 0.31, bz);
    benchDiagR.rotation.z = -0.27;
    this.group.add(benchDiagR);

    // =========================================================================
    // 5. REALISTIC SHOPKEEPER CHAIR ("Kursi Tukang Warung") BEHIND COUNTER
    // =========================================================================
    const chX = -0.68;
    const chZ = -0.18;
    const chGrp = new THREE.Group();
    chGrp.position.set(chX, fTop, chZ);
    [-0.13, 0, 0.13].forEach((sz) => {
      const plank = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.46, 0.036, 0.125)), woodChairMat);
      plank.position.set(0, 0.46, sz);
      chGrp.add(plank);
    });
    [
      [0, 0.425, 0.18, 0.41, 0.04, 0.03],
      [0, 0.425, -0.18, 0.41, 0.04, 0.03],
      [-0.19, 0.425, 0, 0.03, 0.04, 0.36],
      [0.19, 0.425, 0, 0.03, 0.04, 0.36],
    ].forEach(([px, py, pz, w, h, d]) => {
      const r = new THREE.Mesh(addGeo(new THREE.BoxGeometry(w, h, d)), woodDarkMat);
      r.position.set(px, py, pz);
      chGrp.add(r);
    });
    [
      [-0.19, 0.18, -0.05, -0.04],
      [0.19, 0.18, -0.05, 0.04],
      [-0.19, -0.18, 0.05, -0.04],
      [0.19, -0.18, 0.05, 0.04],
    ].forEach(([lx, lz, rx, rz]) => {
      const leg = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.024, 0.019, 0.455, 8)), woodDarkMat);
      leg.position.set(lx, 0.227, lz);
      leg.rotation.set(rx, 0, rz);
      chGrp.add(leg);
    });
    const rungL = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.028, 0.028, 0.36)), woodTimberMat);
    rungL.position.set(-0.195, 0.15, 0);
    chGrp.add(rungL);
    const rungR = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.028, 0.028, 0.36)), woodTimberMat);
    rungR.position.set(0.195, 0.15, 0);
    chGrp.add(rungR);
    const rungMid = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.39, 0.028, 0.028)), woodTimberMat);
    rungMid.position.set(0, 0.15, 0);
    chGrp.add(rungMid);
    const backGrp = new THREE.Group();
    backGrp.position.set(0, 0.47, -0.195);
    backGrp.rotation.x = -0.11;
    [-0.19, 0.19].forEach((sx) => {
      const stile = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.036, 0.49, 0.036)), woodDarkMat);
      stile.position.set(sx, 0.245, 0);
      backGrp.add(stile);
    });
    const crest = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.43, 0.075, 0.036)), woodChairMat);
    crest.position.set(0, 0.455, 0);
    backGrp.add(crest);
    const midRail = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.39, 0.032, 0.028)), woodDarkMat);
    midRail.position.set(0, 0.1, 0);
    backGrp.add(midRail);
    [-0.1, 0, 0.1].forEach((bxS) => {
      const slat = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.038, 0.32, 0.018)), woodChairMat);
      slat.position.set(bxS, 0.275, 0);
      backGrp.add(slat);
    });
    chGrp.add(backGrp);
    this.group.add(chGrp);

    // =========================================================================
    // 6. ALUMINUM GLASS DISPLAY CASE ("Etalase Kaca") FRAME
    // =========================================================================
    const eX = -0.68;
    const eZ = hd + 0.08;
    const eW = 2.26;
    const eH = 0.68;
    const eD = 0.42;
    const eBaseY = fTop + 0.985;
    const midShelfTopY = eBaseY + eH * 0.5 + 0.01;
    const botShelfTopY = eBaseY + 0.03;

    makeBox(eW, 0.03, 0.03, alumMat, eX, eBaseY + 0.015, eZ + eD * 0.5);
    makeBox(eW, 0.03, 0.03, alumMat, eX, eBaseY + eH - 0.015, eZ + eD * 0.5);
    makeBox(eW, 0.03, 0.03, alumMat, eX, eBaseY + 0.015, eZ - eD * 0.5);
    makeBox(eW, 0.03, 0.03, alumMat, eX, eBaseY + eH - 0.015, eZ - eD * 0.5);
    [-eW * 0.5, 0, eW * 0.5].forEach((ox) => {
      makeBox(0.03, eH, 0.03, alumMat, eX + ox, eBaseY + eH * 0.5, eZ + eD * 0.5);
      makeBox(0.03, eH, 0.03, alumMat, eX + ox, eBaseY + eH * 0.5, eZ - eD * 0.5);
    });
    makeBox(eW - 0.04, 0.02, eD - 0.04, alumMat, eX, eBaseY + eH * 0.5, eZ);

    const gFront = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(eW - 0.04, eH - 0.04)), glassMat);
    gFront.position.set(eX, eBaseY + eH * 0.5, eZ + eD * 0.5 + 0.006);
    gFront.renderOrder = 2;
    this.group.add(gFront);
    const gTop = new THREE.Mesh(addGeo(new THREE.PlaneGeometry(eW - 0.04, eD - 0.04)), glassMat);
    gTop.rotation.x = -Math.PI * 0.5;
    gTop.position.set(eX, eBaseY + eH + 0.006, eZ);
    gTop.renderOrder = 2;
    this.group.add(gTop);

    // Back wooden shelves (4 tiers visible through serving window & open doorway!)
    const shZ = -hd + 0.34;
    [-2.08, -0.35, 1.38, 2.08].forEach((ux) =>
      makeBox(0.06, 2.05, 0.36, woodTimberMat, ux, fTop + 1.025, shZ)
    );
    const shTops = [0.58, 1.02, 1.46, 1.9].map((sy) => {
      makeBox(4.2, 0.045, 0.36, woodHorizMat, 0, fTop + sy, shZ);
      return fTop + sy + 0.023;
    });

    // Hanging wires (front window & right walk-in doorway!)
    const wireY = eaveY - 0.3;
    makeBox(3.15, 0.012, 0.012, cordMat, -0.7, wireY, hd + 0.16);
    makeBox(1.12, 0.012, 0.012, cordMat, 1.48, wireY - 0.04, hd - 0.12);

    // Live animated Wall Clock mounted on the open west interior wall above the coffee side table (faces +X)
    this.wallClock = new WallClock(0.21, maxAniso);
    this.wallClock.group.rotation.y = Math.PI * 0.5;
    this.wallClock.group.position.set(-hw + wt + 0.022, fTop + 1.88, 0.42);
    this.group.add(this.wallClock.group);

    // =========================================================================
    // 7. USER'S 23 REAL OPTIMIZED WEBP WARUNG SPRITES (296KB TOTAL!)
    // =========================================================================
    const placements: SpritePlacement[] = [
      // --- Front window hanging curtain: left rentengan cluster ---
      { key: 'kopi_renteng', x: -2.06, y: wireY, z: hd + 0.16, height: 0.72, anchor: 'top', rotZ: -0.04, swayPhase: 0.2 },
      { key: 'susu_renteng', x: -1.86, y: wireY, z: hd + 0.175, height: 0.7, anchor: 'top', rotZ: 0.03, swayPhase: 0.9 },
      { key: 'chiki_renteng', x: -1.64, y: wireY, z: hd + 0.155, height: 0.74, anchor: 'top', rotZ: -0.03, swayPhase: 1.5 },
      { key: 'wafer_renteng', x: -1.42, y: wireY, z: hd + 0.175, height: 0.7, anchor: 'top', rotZ: 0.04, swayPhase: 2.2 },
      { key: 'kacang_renteng', x: -1.2, y: wireY, z: hd + 0.16, height: 0.7, anchor: 'top', rotZ: -0.02, swayPhase: 2.9 },

      // --- Front window center hanging kerupuk & mini-bread bags (high enough to clear etalase!) ---
      { key: 'kerupuk_merah_bag', x: -0.96, y: wireY, z: hd + 0.165, height: 0.44, anchor: 'top', rotZ: -0.05, swayPhase: 3.4, translucent: true },
      { key: 'kerupuk_putih_bag', x: -0.42, y: wireY, z: hd + 0.165, height: 0.46, anchor: 'top', rotZ: 0.04, swayPhase: 4.1, translucent: true },
      { key: 'rambak_bag', x: -0.14, y: wireY, z: hd + 0.15, height: 0.42, anchor: 'top', rotZ: -0.03, swayPhase: 4.8, translucent: true },
      { key: 'roti_bag', x: 0.12, y: wireY, z: hd + 0.165, height: 0.43, anchor: 'top', rotZ: 0.05, swayPhase: 5.5, translucent: true },

      // --- Front window hanging curtain: right rentengan cluster ---
      { key: 'mieremes_renteng', x: 0.36, y: wireY, z: hd + 0.16, height: 0.68, anchor: 'top', rotZ: -0.03, swayPhase: 1.1 },
      { key: 'segar_renteng', x: 0.54, y: wireY, z: hd + 0.175, height: 0.7, anchor: 'top', rotZ: 0.04, swayPhase: 2.6 },
      { key: 'permen_renteng', x: 0.7, y: wireY, z: hd + 0.16, height: 0.68, anchor: 'top', rotZ: -0.04, swayPhase: 3.9 },
      { key: 'saus_renteng', x: 0.85, y: wireY, z: hd + 0.175, height: 0.66, anchor: 'top', rotZ: 0.02, swayPhase: 5.1 },

      // --- Walk-in doorway side wire: household soap & shampoo/jamu rentengan ---
      { key: 'sabun_renteng', x: 1.15, y: wireY - 0.04, z: hd - 0.12, height: 0.76, anchor: 'top', rotZ: -0.03, swayPhase: 0.7 },
      { key: 'shampoo_renteng', x: 1.38, y: wireY - 0.04, z: hd - 0.12, height: 0.74, anchor: 'top', rotZ: 0.03, swayPhase: 1.9 },

      // --- On top of wooden front counter ledge beside glass display case ---
      { key: 'kaleng_biru', x: -2.08, y: eBaseY, z: hd + 0.22, height: 0.36, anchor: 'bottom', rotY: 0.18 },
      { key: 'toples_kerupuk', x: 0.7, y: eBaseY, z: hd + 0.22, height: 0.3, anchor: 'bottom', rotY: -0.15 },

      // --- Inside Aluminum Glass Display Case ("Etalase Kaca") ---
      // Upper bay: cigarettes/lighters, instant noodles, white kerupuk jar
      { key: 'rokok_korek', x: eX - 0.76, y: midShelfTopY, z: eZ + 0.04, height: 0.27, anchor: 'bottom' },
      { key: 'mie_tumpuk', x: eX - 0.22, y: midShelfTopY, z: eZ + 0.03, height: 0.27, anchor: 'bottom' },
      { key: 'toples_kerupuk', x: eX + 0.26, y: midShelfTopY, z: eZ + 0.03, height: 0.28, anchor: 'bottom' },
      { key: 'kaleng_biru', x: eX + 0.56, y: midShelfTopY, z: eZ + 0.02, height: 0.29, anchor: 'bottom' },
      { key: 'rokok_korek', x: eX + 0.9, y: midShelfTopY, z: eZ + 0.04, height: 0.25, anchor: 'bottom' },
      // Lower bay: egg tray, cooking oil/kecap/saus, tea & water bottles, rice & sugar
      { key: 'telur_rak', x: eX - 0.76, y: botShelfTopY, z: eZ + 0.05, height: 0.23, anchor: 'bottom' },
      { key: 'beras_gula', x: eX - 0.22, y: botShelfTopY, z: eZ + 0.04, height: 0.26, anchor: 'bottom' },
      { key: 'minyak_kecap', x: eX + 0.28, y: botShelfTopY, z: eZ + 0.04, height: 0.28, anchor: 'bottom' },
      { key: 'teh_air', x: eX + 0.78, y: botShelfTopY, z: eZ + 0.04, height: 0.28, anchor: 'bottom' },

      // --- Interior Back Wooden Shelf Tier 0 (bottom heavy staples) ---
      { key: 'beras_gula', x: -1.68, y: shTops[0], z: shZ + 0.08, height: 0.34, anchor: 'bottom' },
      { key: 'beras_gula', x: -1.24, y: shTops[0], z: shZ + 0.06, height: 0.34, anchor: 'bottom' },
      { key: 'minyak_kecap', x: -0.78, y: shTops[0], z: shZ + 0.07, height: 0.36, anchor: 'bottom' },
      { key: 'teh_air', x: 0.06, y: shTops[0], z: shZ + 0.08, height: 0.36, anchor: 'bottom' },
      { key: 'mie_tumpuk', x: 0.62, y: shTops[0], z: shZ + 0.06, height: 0.32, anchor: 'bottom' },
      { key: 'telur_rak', x: 1.08, y: shTops[0], z: shZ + 0.08, height: 0.26, anchor: 'bottom' },
      { key: 'beras_gula', x: 1.72, y: shTops[0], z: shZ + 0.08, height: 0.34, anchor: 'bottom' },

      // --- Interior Back Wooden Shelf Tier 1 ---
      { key: 'mie_tumpuk', x: -1.62, y: shTops[1], z: shZ + 0.07, height: 0.33, anchor: 'bottom' },
      { key: 'minyak_kecap', x: -1.08, y: shTops[1], z: shZ + 0.08, height: 0.36, anchor: 'bottom' },
      { key: 'toples_kerupuk', x: -0.66, y: shTops[1], z: shZ + 0.08, height: 0.34, anchor: 'bottom' },
      { key: 'rokok_korek', x: 0.08, y: shTops[1], z: shZ + 0.08, height: 0.28, anchor: 'bottom' },
      { key: 'teh_air', x: 0.62, y: shTops[1], z: shZ + 0.08, height: 0.36, anchor: 'bottom' },
      { key: 'mie_tumpuk', x: 1.08, y: shTops[1], z: shZ + 0.07, height: 0.3, anchor: 'bottom' },
      { key: 'teh_air', x: 1.72, y: shTops[1], z: shZ + 0.08, height: 0.35, anchor: 'bottom' },

      // --- Interior Back Wooden Shelf Tier 2 ---
      { key: 'teh_air', x: -1.68, y: shTops[2], z: shZ + 0.08, height: 0.36, anchor: 'bottom' },
      { key: 'kaleng_biru', x: -1.24, y: shTops[2], z: shZ + 0.07, height: 0.37, anchor: 'bottom' },
      { key: 'telur_rak', x: -0.76, y: shTops[2], z: shZ + 0.08, height: 0.27, anchor: 'bottom' },
      { key: 'minyak_kecap', x: 0.06, y: shTops[2], z: shZ + 0.08, height: 0.36, anchor: 'bottom' },
      { key: 'toples_kerupuk', x: 0.56, y: shTops[2], z: shZ + 0.08, height: 0.34, anchor: 'bottom' },
      { key: 'kaleng_biru', x: 1.04, y: shTops[2], z: shZ + 0.07, height: 0.37, anchor: 'bottom' },
      { key: 'minyak_kecap', x: 1.72, y: shTops[2], z: shZ + 0.08, height: 0.35, anchor: 'bottom' },

      // --- Interior Back Wooden Shelf Tier 3 (top row) ---
      { key: 'kaleng_biru', x: -1.66, y: shTops[3], z: shZ + 0.08, height: 0.38, anchor: 'bottom' },
      { key: 'mie_tumpuk', x: -1.08, y: shTops[3], z: shZ + 0.07, height: 0.34, anchor: 'bottom' },
      { key: 'beras_gula', x: 0.06, y: shTops[3], z: shZ + 0.08, height: 0.35, anchor: 'bottom' },
      { key: 'teh_air', x: 0.58, y: shTops[3], z: shZ + 0.08, height: 0.36, anchor: 'bottom' },
      { key: 'toples_kerupuk', x: 1.06, y: shTops[3], z: shZ + 0.08, height: 0.34, anchor: 'bottom' },
      { key: 'kaleng_biru', x: 1.72, y: shTops[3], z: shZ + 0.08, height: 0.36, anchor: 'bottom' },
    ];

    // Load each unique WebP sprite ONCE and share across all its placements (fast & zero bloat!)
    const byKey = new Map<WarungSpriteKey, SpritePlacement[]>();
    for (const p of placements) {
      const list = byKey.get(p.key);
      if (list) list.push(p);
      else byKey.set(p.key, [p]);
    }

    const loader = new THREE.TextureLoader();
    byKey.forEach((items, key) => {
      loader.load(`/assets/warung/${key}.webp`, (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.anisotropy = Math.min(4, Math.max(1, maxAniso));
        tex.needsUpdate = true;
        this.textures.push(tex);

        const img = tex.image as HTMLImageElement;
        const aspect = Math.max(0.1, (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1));
        const isTranslucent = Boolean(items[0].translucent);
        const mat = addMat(
          new THREE.MeshLambertMaterial({
            map: tex,
            alphaTest: isTranslucent ? 0.12 : 0.38,
            transparent: isTranslucent,
            side: THREE.DoubleSide,
          })
        );

        for (const p of items) {
          const w = p.height * aspect;
          const geo = addGeo(new THREE.PlaneGeometry(w, p.height));
          const mesh = new THREE.Mesh(geo, mat);
          if (p.anchor === 'top') {
            const pivot = new THREE.Group();
            pivot.position.set(p.x, p.y, p.z);
            pivot.rotation.z = p.rotZ ?? 0;
            mesh.position.y = -p.height * 0.5;
            pivot.add(mesh);
            this.group.add(pivot);
            this.hangingGroups.push({ group: pivot, phase: p.swayPhase ?? 0 });
          } else {
            mesh.position.set(p.x, p.y + p.height * 0.5, p.z);
            mesh.rotation.y = p.rotY ?? 0;
            this.group.add(mesh);
          }
        }
      });
    });

    // =========================================================================
    // 8a. MEJA SEDUH KOPI (SIDE TABLE, THERMOS, PLASTIC CUPS, SUGAR JAR, SCISSORS)
    // =========================================================================
    // Placed cleanly on the west interior side next to the shopkeeper chair
    // (4cm off west wall, 0.65m clear to chair, 1.25m to back shelves, doorway wide open)
    const mtX = -1.86;
    const mtZ = 0.56;
    const mtW = 0.58;
    const mtD = 0.78;
    const mtH = 0.72;
    const mtGrp = new THREE.Group();
    mtGrp.position.set(mtX, fTop, mtZ);

    // Table materials (fast Lambert, tracked for dispose)
    const thermosRedMat = addMat(new THREE.MeshLambertMaterial({ color: 0xb82924 }));
    const thermosCreamMat = addMat(new THREE.MeshLambertMaterial({ color: 0xefe6d5 }));
    const cupPlasticMat = addMat(
      new THREE.MeshLambertMaterial({
        color: 0xe6f2f5,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const cupRimMat = addMat(
      new THREE.MeshLambertMaterial({
        color: 0xf4fafc,
        transparent: true,
        opacity: 0.78,
      })
    );
    const coffeeBlackMat = addMat(new THREE.MeshLambertMaterial({ color: 0x3b200f }));
    const coffeeMilkMat = addMat(new THREE.MeshLambertMaterial({ color: 0x92643d }));
    const sugarMat = addMat(new THREE.MeshLambertMaterial({ color: 0xf6f3ec }));
    const scissorHandleMat = addMat(new THREE.MeshLambertMaterial({ color: 0x222428 }));

    // Tabletop (top surface sits precisely at local y = mtH)
    const topPlank = new THREE.Mesh(addGeo(new THREE.BoxGeometry(mtW, 0.04, mtD)), woodBenchMat);
    topPlank.position.set(0, mtH - 0.02, 0);
    mtGrp.add(topPlank);

    // Subtle apron frame rails under tabletop
    const apronY = mtH - 0.075;
    [-mtD * 0.5 + 0.045, mtD * 0.5 - 0.045].forEach((az) => {
      const rail = new THREE.Mesh(addGeo(new THREE.BoxGeometry(mtW - 0.09, 0.07, 0.024)), woodTimberMat);
      rail.position.set(0, apronY, az);
      mtGrp.add(rail);
    });
    [-mtW * 0.5 + 0.045, mtW * 0.5 - 0.045].forEach((ax) => {
      const rail = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.024, 0.07, mtD - 0.09)), woodTimberMat);
      rail.position.set(ax, apronY, 0);
      mtGrp.add(rail);
    });

    // 4 solid legs grounded strictly on y = 0
    const legH = mtH - 0.04;
    const legGeo = addGeo(new THREE.BoxGeometry(0.044, legH, 0.044));
    [
      [-mtW * 0.5 + 0.045, -mtD * 0.5 + 0.045],
      [mtW * 0.5 - 0.045, -mtD * 0.5 + 0.045],
      [-mtW * 0.5 + 0.045, mtD * 0.5 - 0.045],
      [mtW * 0.5 - 0.045, mtD * 0.5 - 0.045],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, woodDarkMat);
      leg.position.set(lx, legH * 0.5, lz);
      mtGrp.add(leg);
    });

    // Lower utility shelf
    const lowShelf = new THREE.Mesh(addGeo(new THREE.BoxGeometry(mtW - 0.1, 0.024, mtD - 0.1)), woodHorizMat);
    lowShelf.position.set(0, 0.2, 0);
    mtGrp.add(lowShelf);

    // --- 1. Classic Indonesian Hot-Water Thermos ("Termos Air Panas") ---
    const thGrp = new THREE.Group();
    thGrp.position.set(-0.11, mtH, -0.19);
    const thBase = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.02, 14)), thermosCreamMat);
    thBase.position.y = 0.01;
    thGrp.add(thBase);
    const thBody = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.084, 0.085, 0.225, 14)), thermosRedMat);
    thBody.position.y = 0.132;
    thGrp.add(thBody);
    const thBand = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.0855, 0.0855, 0.052, 14)), thermosCreamMat);
    thBand.position.y = 0.145;
    thGrp.add(thBand);
    const thShoulder = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.052, 0.084, 0.048, 14)), thermosCreamMat);
    thShoulder.position.y = 0.268;
    thGrp.add(thShoulder);
    const thNeck = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.046, 0.05, 0.026, 12)), thermosRedMat);
    thNeck.position.y = 0.304;
    thGrp.add(thNeck);
    const thCap = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.052, 0.054, 0.038, 12)), thermosRedMat);
    thCap.position.y = 0.334;
    thGrp.add(thCap);
    const thKnob = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.014, 10)), thermosCreamMat);
    thKnob.position.y = 0.358;
    thGrp.add(thKnob);
    // Curved C-handle on left (-X) side and spout on right (+X) facing the cups
    const thHandle = new THREE.Mesh(addGeo(new THREE.TorusGeometry(0.056, 0.011, 7, 12, Math.PI * 1.1)), thermosCreamMat);
    thHandle.position.set(-0.08, 0.17, 0);
    thHandle.rotation.z = Math.PI * 0.45;
    thGrp.add(thHandle);
    const thSpout = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.038, 0.02, 0.022)), thermosCreamMat);
    thSpout.position.set(0.068, 0.275, 0);
    thSpout.rotation.z = 0.28;
    thGrp.add(thSpout);
    mtGrp.add(thGrp);

    // --- 2. Small Glass Sugar Jar ("Toples Gula Kecil") ---
    const sjGrp = new THREE.Group();
    sjGrp.position.set(0.13, mtH, -0.22);
    const sjFill = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.072, 12)), sugarMat);
    sjFill.position.y = 0.04;
    sjGrp.add(sjFill);
    const sjBody = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.051, 0.051, 0.108, 12)), cupPlasticMat);
    sjBody.position.y = 0.054;
    sjBody.renderOrder = 2;
    sjGrp.add(sjBody);
    const sjLid = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.049, 0.051, 0.024, 12)), thermosRedMat);
    sjLid.position.y = 0.118;
    sjGrp.add(sjLid);
    mtGrp.add(sjGrp);

    // --- 3. Translucent Plastic Coffee Cups (3 upright + 1 nested spare stack) ---
    const cupWallGeo = addGeo(new THREE.CylinderGeometry(0.036, 0.025, 0.095, 10, 1, true));
    const cupBottomGeo = addGeo(new THREE.CircleGeometry(0.025, 10));
    const cupRimGeo = addGeo(new THREE.TorusGeometry(0.036, 0.0026, 6, 12));

    const addPlasticCup = (cx: number, cz: number, fillMat?: THREE.Material, fillRatio = 0.7, withSpoon = false) => {
      const cGrp = new THREE.Group();
      cGrp.position.set(cx, mtH, cz);
      const bottom = new THREE.Mesh(cupBottomGeo, cupRimMat);
      bottom.rotation.x = -Math.PI * 0.5;
      bottom.position.y = 0.002;
      cGrp.add(bottom);
      if (fillMat) {
        const fh = 0.088 * fillRatio;
        const topR = 0.025 + (0.036 - 0.025) * fillRatio;
        const liq = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(topR - 0.002, 0.023, fh, 10)), fillMat);
        liq.position.y = 0.004 + fh * 0.5;
        cGrp.add(liq);
      }
      const wall = new THREE.Mesh(cupWallGeo, cupPlasticMat);
      wall.position.y = 0.0475;
      wall.renderOrder = 2;
      cGrp.add(wall);
      const rim = new THREE.Mesh(cupRimGeo, cupRimMat);
      rim.rotation.x = Math.PI * 0.5;
      rim.position.y = 0.095;
      cGrp.add(rim);
      if (withSpoon) {
        const spoon = new THREE.Mesh(addGeo(new THREE.BoxGeometry(0.006, 0.118, 0.0025)), alumMat);
        spoon.position.set(0.015, 0.072, 0.004);
        spoon.rotation.z = -0.34;
        cGrp.add(spoon);
      }
      mtGrp.add(cGrp);
    };

    // Cup 1: black coffee with metal stirring spoon
    addPlasticCup(0.11, -0.02, coffeeBlackMat, 0.72, true);
    // Cup 2: creamy kopi susu
    addPlasticCup(0.14, 0.13, coffeeMilkMat, 0.68, false);
    // Cup 3: empty cup ready to brew
    addPlasticCup(-0.01, 0.08);

    // Nested stack of 4 spare translucent plastic cups
    const stGrp = new THREE.Group();
    stGrp.position.set(-0.14, mtH, 0.15);
    for (let i = 0; i < 4; i++) {
      const sy = i * 0.018;
      const w = new THREE.Mesh(cupWallGeo, cupPlasticMat);
      w.position.y = sy + 0.0475;
      w.renderOrder = 2;
      stGrp.add(w);
      const r = new THREE.Mesh(cupRimGeo, cupRimMat);
      r.rotation.x = Math.PI * 0.5;
      r.position.y = sy + 0.095;
      stGrp.add(r);
    }
    const stBot = new THREE.Mesh(cupBottomGeo, cupRimMat);
    stBot.rotation.x = -Math.PI * 0.5;
    stBot.position.y = 0.002;
    stGrp.add(stBot);
    mtGrp.add(stGrp);

    // --- 4. Realistic Stainless-Steel Scissors ("Gunting") ---
    const scGrp = new THREE.Group();
    scGrp.position.set(0.03, mtH + 0.006, 0.27);
    scGrp.rotation.y = -0.42;

    const bladeGeo = addGeo(new THREE.BoxGeometry(0.108, 0.003, 0.01));
    const tangGeo = addGeo(new THREE.BoxGeometry(0.044, 0.004, 0.007));
    const loopGeo = addGeo(new THREE.TorusGeometry(0.017, 0.0042, 6, 12));

    // Each half pivots directly around the central brass rivet at (0, 0, 0)
    [
      { angle: 0.14, yOff: 0.0018, loopZ: -0.016 },
      { angle: -0.14, yOff: -0.0012, loopZ: 0.016 },
    ].forEach(({ angle, yOff, loopZ }) => {
      const half = new THREE.Group();
      half.position.y = yOff;
      half.rotation.y = angle;
      const blade = new THREE.Mesh(bladeGeo, alumMat);
      blade.position.set(0.044, 0, 0);
      half.add(blade);
      const tang = new THREE.Mesh(tangGeo, alumMat);
      tang.position.set(-0.022, 0, loopZ * 0.42);
      tang.rotation.y = loopZ > 0 ? -0.34 : 0.34;
      half.add(tang);
      const loop = new THREE.Mesh(loopGeo, scissorHandleMat);
      loop.rotation.x = Math.PI * 0.5;
      loop.scale.set(1.24, 0.9, 1);
      loop.position.set(-0.056, 0, loopZ * 1.15);
      half.add(loop);
      scGrp.add(half);
    });

    // Central brass pivot rivet
    const rivet = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.0085, 8)), brassMat);
    scGrp.add(rivet);
    mtGrp.add(scGrp);

    this.group.add(mtGrp);

    // =========================================================================
    // 8. FLOOR PROPS: 2 BLUE WATER GALLONS & 2 GREEN 3KG LPG TANKS
    // =========================================================================
    [
      [1.82, -0.18],
      [1.86, -0.62],
    ].forEach(([gx, gz]) => {
      const body = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.38, 12)), gallonMat);
      body.position.set(gx, fTop + 0.19, gz);
      this.group.add(body);
      const shoulder = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.06, 0.145, 0.12, 12)), gallonMat);
      shoulder.position.set(gx, fTop + 0.44, gz);
      this.group.add(shoulder);
      const neck = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10)), gallonCapMat);
      neck.position.set(gx, fTop + 0.52, gz);
      this.group.add(neck);
    });

    [
      [hw + 0.24, -0.35],
      [hw + 0.28, -0.78],
    ].forEach(([tx, tz]) => {
      const baseRing = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.125, 0.135, 0.05, 12)), gasMat);
      baseRing.position.set(tx, 0.025, tz);
      this.group.add(baseRing);
      const belly = new THREE.Mesh(addGeo(new THREE.SphereGeometry(0.165, 12, 10)), gasMat);
      belly.scale.set(1, 0.96, 1);
      belly.position.set(tx, 0.19, tz);
      this.group.add(belly);
      const collar = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 12, 1, true)), gasMat);
      collar.position.set(tx, 0.36, tz);
      this.group.add(collar);
      const valve = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.06, 8)), brassMat);
      valve.position.set(tx, 0.35, tz);
      this.group.add(valve);
    });

    // =========================================================================
    // 9. EXACT SOLID AABB COLLIDERS (Right-side doorway wide open!)
    // =========================================================================
    addCol(-hw - 0.04, hw + 0.04, -hd - 0.04, -hd + 0.56);
    addCol(-hw - 0.04, -hw + 0.16, -hd - 0.04, hd + 0.04);
    addCol(hw - 0.16, hw + 0.04, -hd - 0.04, 0.18);
    addCol(hw - 0.16, hw + 0.04, hd - 0.16, hd + 0.04);
    addCol(-hw - 0.04, 0.88, hd - 0.24, hd + 0.54, fTop + 1.72);
    addCol(0.72, 0.9, hd - 0.52, hd + 0.04, fTop + 1.0);
    addCol(bx - 1.2, bx + 1.2, bz - 0.28, bz + 0.28, 0.54);
    addCol(chX - 0.24, chX + 0.24, chZ - 0.26, chZ + 0.24, fTop + 0.96);
    addCol(mtX - mtW * 0.5 - 0.01, mtX + mtW * 0.5 + 0.01, mtZ - mtD * 0.5 - 0.01, mtZ + mtD * 0.5 + 0.01, fTop + mtH + 0.36);
    addCol(1.62, 2.08, -0.82, 0.02, fTop + 0.58);
    addCol(hw + 0.04, hw + 0.46, -0.96, -0.16, 0.45);
  }

  public isInsideFootprint(wx: number, wz: number): boolean {
    return (
      Math.abs(wx - this.baseX) <= WARUNG_24_PLACEMENT.halfW &&
      Math.abs(wz - this.baseZ) <= WARUNG_24_PLACEMENT.halfD
    );
  }

  public update(_dt: number, elapsedTime: number, lampFactor: number, clockHour = 12): void {
    this.wallClock.update(clockHour);
    // Strictly ON from 18:00 to 07:00, OFF automatically at 07:00!
    this.bulbLight.intensity = lampFactor * 4.4;
    this.bulbMat.color.setHex(lampFactor > 0.1 ? 0xfff2b8 : 0xc9c6be);
    for (let i = 0; i < this.hangingGroups.length; i++) {
      const h = this.hangingGroups[i];
      h.group.rotation.x = Math.sin(elapsedTime * 1.45 + h.phase) * 0.04;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.wallClock.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
