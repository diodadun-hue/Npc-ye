import * as THREE from 'three';

/**
 * Pure helper converting continuous in-game hours (0..24) into clockwise Z-axis
 * hand rotations (radians) for a clock dial facing +Z in local space.
 *
 * Right-handed convention looking at +Z face:
 *   +Y = 12 o'clock (0 rad)
 *   +X =  3 o'clock (-Math.PI / 2 rad)
 *   -Y =  6 o'clock (-Math.PI rad)
 *   -X =  9 o'clock (-Math.PI * 1.5 rad)
 */
export interface ClockHandAngles {
  hourAngle: number;
  minuteAngle: number;
  secondAngle: number;
}

export function getClockHandAngles(gameHours: number): ClockHandAngles {
  const normalized = ((gameHours % 24) + 24) % 24;
  const hour12 = normalized % 12;
  const minutes = (normalized * 60) % 60;
  const seconds = (normalized * 3600) % 60;
  return {
    hourAngle: -(hour12 / 12) * Math.PI * 2,
    minuteAngle: -(minutes / 60) * Math.PI * 2,
    secondAngle: -(seconds / 60) * Math.PI * 2,
  };
}

function createClockDialCanvas(): HTMLCanvasElement {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const r = s * 0.5;

  // Crisp ivory clock face
  ctx.fillStyle = '#fbf8f1';
  ctx.beginPath();
  ctx.arc(r, r, r - 2, 0, Math.PI * 2);
  ctx.fill();

  // Subtle inner rim ring
  ctx.strokeStyle = '#d8d0c0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(r, r, r - 10, 0, Math.PI * 2);
  ctx.stroke();

  // 60 crisp tick marks (thicker every 5 minutes)
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI * 0.5;
    const isHour = i % 5 === 0;
    const outerR = r - 14;
    const innerR = isHour ? r - 28 : r - 21;
    ctx.strokeStyle = isHour ? '#221b15' : '#857d72';
    ctx.lineWidth = isHour ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(r + Math.cos(a) * innerR, r + Math.sin(a) * innerR);
    ctx.lineTo(r + Math.cos(a) * outerR, r + Math.sin(a) * outerR);
    ctx.stroke();
  }

  // Hour numbers 1..12
  ctx.fillStyle = '#1f1914';
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
    const tx = r + Math.cos(a) * (r - 48);
    const ty = r + Math.sin(a) * (r - 48);
    ctx.fillText(String(i), tx, ty);
  }

  return c;
}

/**
 * Lightweight reusable 3D analog wall clock synced with in-game time.
 * Local space: back face sits at z = -0.021, dial faces +Z, center at (0, 0, 0).
 * Mount flush against a wall by offsetting +0.022 along the wall's inward normal.
 */
export class WallClock {
  public readonly group = new THREE.Group();

  private readonly hourPivot = new THREE.Group();
  private readonly minutePivot = new THREE.Group();
  private readonly secondPivot = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly texture: THREE.CanvasTexture;
  private lastHours = -999;

  constructor(radius = 0.22, maxAniso = 4) {
    const addGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const addMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    this.texture = new THREE.CanvasTexture(createClockDialCanvas());
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(4, Math.max(1, maxAniso));
    this.texture.needsUpdate = true;

    const rimMat = addMat(new THREE.MeshLambertMaterial({ color: 0x3b2416 }));
    const dialMat = addMat(new THREE.MeshBasicMaterial({ map: this.texture }));
    const handDarkMat = addMat(new THREE.MeshBasicMaterial({ color: 0x181512 }));
    const handRedMat = addMat(new THREE.MeshBasicMaterial({ color: 0xd13426 }));

    // Dark-wood cylindrical frame (depth 0.042 => z: -0.021..+0.021)
    const body = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(radius, radius, 0.042, 20)), rimMat);
    body.rotation.x = Math.PI * 0.5;
    body.matrixAutoUpdate = false;
    body.updateMatrix();
    this.group.add(body);

    // Crisp dial face (faces +Z, clear of rim front)
    const dial = new THREE.Mesh(addGeo(new THREE.CircleGeometry(radius * 0.89, 20)), dialMat);
    dial.position.z = 0.023;
    dial.matrixAutoUpdate = false;
    dial.updateMatrix();
    this.group.add(dial);

    // Hour hand pivot
    this.hourPivot.position.z = 0.029;
    const hLen = radius * 0.48;
    const hMesh = new THREE.Mesh(addGeo(new THREE.BoxGeometry(radius * 0.085, hLen, 0.005)), handDarkMat);
    hMesh.position.y = hLen * 0.42;
    this.hourPivot.add(hMesh);
    this.group.add(this.hourPivot);

    // Minute hand pivot
    this.minutePivot.position.z = 0.035;
    const mLen = radius * 0.68;
    const mMesh = new THREE.Mesh(addGeo(new THREE.BoxGeometry(radius * 0.06, mLen, 0.005)), handDarkMat);
    mMesh.position.y = mLen * 0.44;
    this.minutePivot.add(mMesh);
    this.group.add(this.minutePivot);

    // Second hand pivot (bright red with tiny counterweight tail)
    this.secondPivot.position.z = 0.041;
    const sLen = radius * 0.78;
    const sMesh = new THREE.Mesh(addGeo(new THREE.BoxGeometry(radius * 0.03, sLen, 0.004)), handRedMat);
    sMesh.position.y = sLen * 0.34;
    this.secondPivot.add(sMesh);
    this.group.add(this.secondPivot);

    // Center cap pin
    const pin = new THREE.Mesh(addGeo(new THREE.CylinderGeometry(radius * 0.07, radius * 0.07, 0.012, 10)), handDarkMat);
    pin.rotation.x = Math.PI * 0.5;
    pin.position.z = 0.044;
    pin.matrixAutoUpdate = false;
    pin.updateMatrix();
    this.group.add(pin);
  }

  public update(gameHours: number): void {
    // Skip redundant writes if time hasn't visibly shifted
    if (Math.abs(gameHours - this.lastHours) < 0.00001) return;
    this.lastHours = gameHours;
    const { hourAngle, minuteAngle, secondAngle } = getClockHandAngles(gameHours);
    this.hourPivot.rotation.z = hourAngle;
    this.minutePivot.rotation.z = minuteAngle;
    this.secondPivot.rotation.z = secondAngle;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.texture.dispose();
  }
}
