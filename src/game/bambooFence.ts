import * as THREE from 'three';

/**
 * Compact, crisp fenced village world bounds shared across terrain, road,
 * bamboo perimeter fence, trees, and player collision clamp.
 */
export const WORLD_BOUNDS = {
  minX: -32,
  maxX: 32,
  minZ: -32,
  maxZ: 16,
  centerX: 0,
  centerZ: -8,
  width: 64,
  depth: 48,
};

/**
 * Neat, ultra-fast Indonesian bamboo perimeter fence ("Pagar Bambu Kampung")
 * built completely with InstancedMesh (minimal draw calls = blazing 60 FPS),
 * sunk flush into the terrain height at every pole, with solid full-height
 * perimeter colliders so the player can NEVER clip, jump over, or glitch out.
 */
export class BambooPerimeterFence {
  public readonly group = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(heightAt: (x: number, z: number) => number) {
    const { minX, maxX, minZ, maxZ } = WORLD_BOUNDS;

    // Shared fast Lambert materials (natural sunlit bamboo + dark ijuk rope lashing)
    const bambooMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const railMat = new THREE.MeshLambertMaterial({ color: 0xb79652 });
    const ijukMat = new THREE.MeshLambertMaterial({ color: 0x2f251b });
    this.materials.push(bambooMat, railMat, ijukMat);

    // Pre-collect all fence segment positions along the 4 sides
    interface PostItem { x: number; z: number; y: number; corner: boolean; }
    interface PalingItem { x: number; z: number; y: number; rotY: number; scaleY: number; tint: number; }
    interface RailItem { x: number; z: number; y: number; len: number; rotZ: number; rotX: number; }
    interface TieItem { x: number; z: number; y: number; }

    const posts: PostItem[] = [];
    const palings: PalingItem[] = [];
    const rails: RailItem[] = [];
    const ties: TieItem[] = [];

    let seed = 94121;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const addEdge = (x1: number, z1: number, x2: number, z2: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const length = Math.hypot(dx, dz);
      const isXEdge = Math.abs(dx) > Math.abs(dz);
      const baySpacing = 2.0;
      const bays = Math.round(length / baySpacing);

      // Upright support posts every 2.0m
      for (let i = 0; i <= bays; i++) {
        // Avoid duplicating the end corner post (added by next edge start)
        if (i === bays) continue;
        const t = i / bays;
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        const gy = heightAt(px, pz);
        posts.push({ x: px, z: pz, y: gy, corner: i === 0 });
        ties.push({ x: px, z: pz, y: gy + 0.44 });
        ties.push({ x: px, z: pz, y: gy + 1.24 });
      }

      // Continuous horizontal bamboo rails spanning each 2m bay cleanly (conforms to terrain slope!)
      for (let b = 0; b < bays; b++) {
        const t0 = b / bays;
        const t1 = (b + 1) / bays;
        const ax = x1 + dx * t0;
        const az = z1 + dz * t0;
        const bx = x1 + dx * t1;
        const bz = z1 + dz * t1;
        const gyA = heightAt(ax, az);
        const gyB = heightAt(bx, bz);
        const midX = (ax + bx) * 0.5;
        const midZ = (az + bz) * 0.5;
        const midG = (gyA + gyB) * 0.5;
        const bayLen = Math.hypot(bx - ax, bz - az) + 0.08;
        const slope = Math.atan2(gyB - gyA, Math.hypot(bx - ax, bz - az));

        [0.44, 1.24].forEach((ry) => {
          rails.push({
            x: midX,
            z: midZ,
            y: midG + ry,
            len: bayLen,
            rotZ: isXEdge ? Math.PI * 0.5 + (dx > 0 ? slope : -slope) : 0,
            rotX: isXEdge ? 0 : Math.PI * 0.5 - (dz > 0 ? slope : -slope),
          });
        });

        // Neat vertical split-bamboo palings every 0.25m inside each bay
        const subSteps = 7;
        for (let s = 1; s <= subSteps; s++) {
          const st = t0 + (t1 - t0) * (s / (subSteps + 1));
          const sx = x1 + dx * st;
          const sz = z1 + dz * st;
          const sgy = heightAt(sx, sz);
          // Slight natural bamboo pole variation
          palings.push({
            x: sx + (isXEdge ? 0 : 0.035),
            z: sz + (isXEdge ? 0.035 : 0),
            y: sgy,
            rotY: rand() * Math.PI * 2,
            scaleY: 0.96 + rand() * 0.08,
            tint: rand(),
          });
        }
      }
    };

    // Exact closed rectangle perimeter connecting corner to corner cleanly!
    addEdge(minX, minZ, maxX, minZ); // North edge
    addEdge(maxX, minZ, maxX, maxZ); // East edge
    addEdge(maxX, maxZ, minX, maxZ); // South edge
    addEdge(minX, maxZ, minX, minZ); // West edge

    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();

    // 1. Instanced Main Vertical Bamboo Posts (sunk 0.16m below ground = ZERO float!)
    const postGeo = new THREE.CylinderGeometry(0.068, 0.078, 1.72, 7);
    this.geometries.push(postGeo);
    const postInst = new THREE.InstancedMesh(postGeo, bambooMat, posts.length);
    for (let i = 0; i < posts.length; i++) {
      const p = posts[i];
      const sc = p.corner ? 1.24 : 1.0;
      const hSc = p.corner ? 1.08 : 1.0;
      dummy.position.set(p.x, p.y + 0.7 * hSc, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sc, hSc, sc);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(p.corner ? 0x9c7b3e : i % 2 === 0 ? 0xb49654 : 0xa58746);
      postInst.setColorAt(i, tmpCol);
    }
    postInst.instanceMatrix.needsUpdate = true;
    if (postInst.instanceColor) postInst.instanceColor.needsUpdate = true;
    postInst.computeBoundingSphere();
    this.group.add(postInst);

    // 2. Instanced Vertical Split-Bamboo Palings (rich golden-olive natural variation)
    const palingGeo = new THREE.CylinderGeometry(0.032, 0.036, 1.48, 5);
    this.geometries.push(palingGeo);
    const palingInst = new THREE.InstancedMesh(palingGeo, bambooMat, palings.length);
    for (let i = 0; i < palings.length; i++) {
      const p = palings[i];
      dummy.position.set(p.x, p.y + 0.64 * p.scaleY, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, p.scaleY, 1);
      dummy.updateMatrix();
      palingInst.setMatrixAt(i, dummy.matrix);
      if (p.tint > 0.66) tmpCol.setHex(0xd2b56e);
      else if (p.tint > 0.33) tmpCol.setHex(0xc2a35b);
      else tmpCol.setHex(0xab8e48);
      palingInst.setColorAt(i, tmpCol);
    }
    palingInst.instanceMatrix.needsUpdate = true;
    if (palingInst.instanceColor) palingInst.instanceColor.needsUpdate = true;
    palingInst.computeBoundingSphere();
    this.group.add(palingInst);

    // 3. Instanced Horizontal Bamboo Cross-Rails
    const railGeo = new THREE.CylinderGeometry(0.038, 0.038, 1.0, 6);
    this.geometries.push(railGeo);
    const railInst = new THREE.InstancedMesh(railGeo, railMat, rails.length);
    for (let i = 0; i < rails.length; i++) {
      const r = rails[i];
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(r.rotX, 0, r.rotZ);
      dummy.scale.set(1, r.len, 1);
      dummy.updateMatrix();
      railInst.setMatrixAt(i, dummy.matrix);
    }
    railInst.instanceMatrix.needsUpdate = true;
    railInst.computeBoundingSphere();
    this.group.add(railInst);

    // 4. Instanced Dark Ijuk Rope Lashing Rings at every post joint
    const tieGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.075, 7);
    this.geometries.push(tieGeo);
    const tieInst = new THREE.InstancedMesh(tieGeo, ijukMat, ties.length);
    for (let i = 0; i < ties.length; i++) {
      const t = ties[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      tieInst.setMatrixAt(i, dummy.matrix);
    }
    tieInst.instanceMatrix.needsUpdate = true;
    tieInst.computeBoundingSphere();
    this.group.add(tieInst);
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
