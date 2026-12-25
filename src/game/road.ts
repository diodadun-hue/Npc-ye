import * as THREE from 'three';

export const ROAD_LAYOUT = {
  mainCenterZ: -3.2,
  mainWidth: 5.4,
  mainLength: 64.2,
  branchCenterX: 4.55,
  branchWidth: 3.1,
  branchStartZ: -5.9, // joins flush against main road north edge (-3.2 - 2.7 = -5.9)
  branchEndZ: -12.92, // tucks cleanly beneath carport apron (-11.85) and meets door walkway (-12.97)
};

function createConcreteCoranTexture(
  maxAniso: number,
  repeatX: number,
  repeatY: number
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

  // Crisp realistic light-warm village poured concrete base
  ctx.fillStyle = '#b9b5ad';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 20261;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle poured-concrete trowel/broom variation clouds
  for (let i = 0; i < 48; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 36 + rand() * 72;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const lighter = rand() > 0.5;
    g.addColorStop(0, lighter ? 'rgba(218, 214, 206, 0.24)' : 'rgba(130, 126, 118, 0.22)');
    g.addColorStop(1, 'rgba(185, 181, 173, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine sand & gravel aggregate speckles (authentic Indonesian coran look)
  for (let i = 0; i < 7200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const sz = 1 + rand() * 2.1;
    const v = rand();
    if (v > 0.65) {
      ctx.fillStyle = 'rgba(232, 228, 220, 0.34)';
      bCtx.fillStyle = 'rgba(210, 210, 210, 0.4)';
    } else if (v > 0.3) {
      ctx.fillStyle = 'rgba(134, 130, 122, 0.32)';
      bCtx.fillStyle = 'rgba(92, 92, 92, 0.4)';
    } else {
      ctx.fillStyle = 'rgba(96, 92, 86, 0.3)';
      bCtx.fillStyle = 'rgba(65, 65, 65, 0.4)';
    }
    ctx.fillRect(x, y, sz, sz);
    bCtx.fillRect(x, y, sz, sz);
  }

  // Subtle horizontal broom finish lines (sapu lidi texture typical of village concrete roads)
  for (let y = 0; y < size; y += 3) {
    const alpha = 0.04 + rand() * 0.06;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(80,76,70,${alpha})`;
    ctx.fillRect(0, y, size, 1);
  }

  // Soft tire-track lanes running along X
  [size * 0.28, size * 0.72].forEach((ly) => {
    const tg = ctx.createLinearGradient(0, ly - 38, 0, ly + 38);
    tg.addColorStop(0, 'rgba(120, 114, 106, 0)');
    tg.addColorStop(0.5, 'rgba(104, 98, 90, 0.16)');
    tg.addColorStop(1, 'rgba(120, 114, 106, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(0, ly - 38, size, 76);
  });

  // Gentle terracotta soil dust wear along top & bottom edges of the road
  const topDust = ctx.createLinearGradient(0, 0, 0, 42);
  topDust.addColorStop(0, 'rgba(156, 96, 58, 0.48)');
  topDust.addColorStop(1, 'rgba(156, 96, 58, 0)');
  ctx.fillStyle = topDust;
  ctx.fillRect(0, 0, size, 42);

  const botDust = ctx.createLinearGradient(0, size - 42, 0, size);
  botDust.addColorStop(0, 'rgba(156, 96, 58, 0)');
  botDust.addColorStop(1, 'rgba(156, 96, 58, 0.48)');
  ctx.fillStyle = botDust;
  ctx.fillRect(0, size - 42, size, 42);

  // Precision poured-concrete expansion joint grooves (nad coran tiap petak)
  ctx.fillStyle = 'rgba(72, 68, 62, 0.65)';
  ctx.fillRect(0, 0, 4, size);
  ctx.fillStyle = 'rgba(232, 228, 220, 0.35)';
  ctx.fillRect(4, 0, 2, size);

  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, 4, size);

  // Subtle center longitudinal control joint line
  ctx.fillStyle = 'rgba(84, 80, 74, 0.38)';
  ctx.fillRect(0, size * 0.5 - 1, size, 2.5);
  bCtx.fillStyle = '#484848';
  bCtx.fillRect(0, size * 0.5 - 1, size, 2.5);

  const color = new THREE.CanvasTexture(cCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(repeatX, repeatY);
  color.magFilter = THREE.LinearFilter;
  color.minFilter = THREE.LinearMipmapLinearFilter;
  color.anisotropy = Math.min(8, Math.max(1, maxAniso));
  color.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(repeatX, repeatY);
  bump.magFilter = THREE.LinearFilter;
  bump.minFilter = THREE.LinearMipmapLinearFilter;
  bump.anisotropy = Math.min(8, Math.max(1, maxAniso));
  bump.needsUpdate = true;

  return { color, bump };
}

/**
 * Neat, wide Indonesian village poured-concrete road ("Jalan Kampung Coran")
 * connecting cleanly past the Warung SATE and branching straight into the
 * Rumah Minimalis driveway with precision raised curbs & zero Z-fighting.
 */
export class VillageRoad {
  public readonly group = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  constructor(maxAniso: number) {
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

    // Main East-West road maps (4.8m poured slab segments)
    const mainMaps = createConcreteCoranTexture(maxAniso, ROAD_LAYOUT.mainLength / 4.8, 1);
    addTex(mainMaps.color);
    addTex(mainMaps.bump);

    const mainRoadMat = addMat(new THREE.MeshLambertMaterial({
      map: mainMaps.color,
      bumpMap: mainMaps.bump,
      bumpScale: 0.045,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));

    // Branch concrete driveway road connecting main road -> house carport
    const branchLen = Math.abs(ROAD_LAYOUT.branchEndZ - ROAD_LAYOUT.branchStartZ);
    const branchMaps = createConcreteCoranTexture(maxAniso, branchLen / 3.4, 1);
    addTex(branchMaps.color);
    addTex(branchMaps.bump);
    const branchRoadMat = addMat(new THREE.MeshLambertMaterial({
      map: branchMaps.color,
      bumpMap: branchMaps.bump,
      bumpScale: 0.042,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));

    // Clean concrete edge curbs (lis pinggir jalan coran)
    const curbMat = addMat(new THREE.MeshLambertMaterial({
      color: 0xa29e95,
    }));

    // Soft packed-soil shoulder strips framing the outer road edges
    const shoulderMat = addMat(new THREE.MeshLambertMaterial({
      color: 0x8f6241,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }));

    // 1. Wide Main Village Road (5.4m wide × 240m long)
    const mainGeo = addGeo(new THREE.PlaneGeometry(ROAD_LAYOUT.mainLength, ROAD_LAYOUT.mainWidth));
    mainGeo.rotateX(-Math.PI * 0.5);
    const mainMesh = new THREE.Mesh(mainGeo, mainRoadMat);
    mainMesh.position.set(0, 0.025, ROAD_LAYOUT.mainCenterZ);
    this.group.add(mainMesh);

    // Subtle packed-soil shoulders on both outer edges of main road
    const halfMain = ROAD_LAYOUT.mainWidth * 0.5;
    const shGeo = addGeo(new THREE.PlaneGeometry(ROAD_LAYOUT.mainLength, 0.85));
    shGeo.rotateX(-Math.PI * 0.5);
    [-1, 1].forEach((side) => {
      const sh = new THREE.Mesh(shGeo, shoulderMat);
      sh.position.set(0, 0.012, ROAD_LAYOUT.mainCenterZ + side * (halfMain + 0.48));
      this.group.add(sh);
    });

    // Neat low beveled concrete curb on South edge (full length)
    const southCurb = new THREE.Mesh(
      addGeo(new THREE.BoxGeometry(ROAD_LAYOUT.mainLength, 0.075, 0.22)),
      curbMat
    );
    southCurb.position.set(0, 0.02, ROAD_LAYOUT.mainCenterZ + halfMain + 0.06);
    this.group.add(southCurb);

    // North curb split precisely around the branch lane opening so you can drive straight in!
    const northZ = ROAD_LAYOUT.mainCenterZ - halfMain - 0.06;
    const gapMinX = ROAD_LAYOUT.branchCenterX - ROAD_LAYOUT.branchWidth * 0.5;
    const gapMaxX = ROAD_LAYOUT.branchCenterX + ROAD_LAYOUT.branchWidth * 0.5;
    const leftLen = gapMinX - (-ROAD_LAYOUT.mainLength * 0.5);
    const rightLen = ROAD_LAYOUT.mainLength * 0.5 - gapMaxX;

    const northLeft = new THREE.Mesh(addGeo(new THREE.BoxGeometry(leftLen, 0.075, 0.22)), curbMat);
    northLeft.position.set(-ROAD_LAYOUT.mainLength * 0.5 + leftLen * 0.5, 0.02, northZ);
    this.group.add(northLeft);

    const northRight = new THREE.Mesh(addGeo(new THREE.BoxGeometry(rightLen, 0.075, 0.22)), curbMat);
    northRight.position.set(gapMaxX + rightLen * 0.5, 0.02, northZ);
    this.group.add(northRight);

    // 2. Branch Village Lane leading seamlessly into Rumah Minimalis carport
    const branchGeo = addGeo(new THREE.PlaneGeometry(branchLen, ROAD_LAYOUT.branchWidth));
    branchGeo.rotateX(-Math.PI * 0.5);
    branchGeo.rotateY(Math.PI * 0.5);
    const branchMesh = new THREE.Mesh(branchGeo, branchRoadMat);
    branchMesh.position.set(
      ROAD_LAYOUT.branchCenterX,
      0.023,
      (ROAD_LAYOUT.branchStartZ + ROAD_LAYOUT.branchEndZ) * 0.5
    );
    this.group.add(branchMesh);

    // Neat low side curbs framing the branch lane (stopping flush at carport apron & garden curb)
    const leftCurbEndZ = -11.85;
    const leftCurbLen = Math.abs(leftCurbEndZ - ROAD_LAYOUT.branchStartZ);
    const leftCurb = new THREE.Mesh(
      addGeo(new THREE.BoxGeometry(0.18, 0.07, leftCurbLen)),
      curbMat
    );
    leftCurb.position.set(
      ROAD_LAYOUT.branchCenterX - (ROAD_LAYOUT.branchWidth * 0.5 + 0.05),
      0.018,
      (ROAD_LAYOUT.branchStartZ + leftCurbEndZ) * 0.5
    );
    this.group.add(leftCurb);

    const rightCurbEndZ = -12.89;
    const rightCurbLen = Math.abs(rightCurbEndZ - ROAD_LAYOUT.branchStartZ);
    const rightCurb = new THREE.Mesh(
      addGeo(new THREE.BoxGeometry(0.18, 0.07, rightCurbLen)),
      curbMat
    );
    rightCurb.position.set(
      ROAD_LAYOUT.branchCenterX + (ROAD_LAYOUT.branchWidth * 0.5 + 0.05),
      0.018,
      (ROAD_LAYOUT.branchStartZ + rightCurbEndZ) * 0.5
    );
    this.group.add(rightCurb);
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
