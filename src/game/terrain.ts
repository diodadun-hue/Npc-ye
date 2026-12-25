import * as THREE from 'three';
import type { LowlandTextureSet } from './textures';

import { WARUNG_PLACEMENT } from './warung';
import { HOUSE_PLACEMENT } from './rumah';
import { ROAD_LAYOUT } from './road';
import { POS_RONDA_PLACEMENT } from './posRonda';
import { RUMAH_PAK_RT_PLACEMENT } from './rumahPakRt';

/**
 * Smooth, broad flat lowland terrain.
 * Smoothly flattens to y = 0 around the village concrete road, Warung Sate,
 * Rumah Minimalis, Pos Ronda, and Rumah Pak RT sites so everything sits flush.
 */
export function groundHeightAt(x: number, z: number): number {
  const wave1 = Math.sin(x * 0.032) * Math.cos(z * 0.028) * 0.26;
  const wave2 = Math.sin((x + z) * 0.055 + 1.2) * 0.1;
  const raw = wave1 + wave2;

  const wDx = Math.max(0, Math.abs(x - WARUNG_PLACEMENT.x) - (WARUNG_PLACEMENT.halfW + 1.4));
  const wDz = Math.max(0, Math.abs(z - WARUNG_PLACEMENT.z) - (WARUNG_PLACEMENT.halfD + 1.4));
  const wBlend = THREE.MathUtils.smoothstep(Math.hypot(wDx, wDz), 0, 5.5);

  // Extended forward pad covers carport, steps, lawn & pebbles
  const hDx = Math.max(0, Math.abs(x - HOUSE_PLACEMENT.x) - (HOUSE_PLACEMENT.halfW + 1.4));
  const hDz = Math.max(0, Math.abs(z - (HOUSE_PLACEMENT.z + 1.8)) - (HOUSE_PLACEMENT.halfD + 3.2));
  const hBlend = THREE.MathUtils.smoothstep(Math.hypot(hDx, hDz), 0, 5.5);

  // Pos Ronda & front hangout yard (benches + campfire remains)
  const pDx = Math.max(0, Math.abs(x - POS_RONDA_PLACEMENT.x) - (POS_RONDA_PLACEMENT.halfW + 2.1));
  const pDz = Math.max(0, Math.abs(z - (POS_RONDA_PLACEMENT.z + 1.9)) - (POS_RONDA_PLACEMENT.halfD + 2.7));
  const pBlend = THREE.MathUtils.smoothstep(Math.hypot(pDx, pDz), 0, 5.0);

  // Rumah Pak RT & clean swept-earth courtyard facing the main road
  const rtDx = Math.max(0, Math.abs(x - RUMAH_PAK_RT_PLACEMENT.x) - (RUMAH_PAK_RT_PLACEMENT.halfW + 2.6));
  const rtDz = Math.max(0, Math.abs(z - (RUMAH_PAK_RT_PLACEMENT.z - 1.5)) - (RUMAH_PAK_RT_PLACEMENT.halfD + 3.8));
  const rtBlend = THREE.MathUtils.smoothstep(Math.hypot(rtDx, rtDz), 0, 4.5);

  // Wide main village road corridor stays perfectly level
  const rMainDist = Math.max(0, Math.abs(z - ROAD_LAYOUT.mainCenterZ) - (ROAD_LAYOUT.mainWidth * 0.5 + 1.2));
  const rMainBlend = THREE.MathUtils.smoothstep(rMainDist, 0, 4.5);

  // Branch concrete lane corridor connecting main road to house carport
  const bCenterZ = (ROAD_LAYOUT.branchStartZ + ROAD_LAYOUT.branchEndZ) * 0.5;
  const bHalfZ = Math.abs(ROAD_LAYOUT.branchEndZ - ROAD_LAYOUT.branchStartZ) * 0.5;
  const bDx = Math.max(0, Math.abs(x - ROAD_LAYOUT.branchCenterX) - (ROAD_LAYOUT.branchWidth * 0.5 + 1.0));
  const bDz = Math.max(0, Math.abs(z - bCenterZ) - (bHalfZ + 1.0));
  const rBranchBlend = THREE.MathUtils.smoothstep(Math.hypot(bDx, bDz), 0, 4.0);

  return raw * Math.min(wBlend, hBlend, pBlend, rtBlend, rMainBlend, rBranchBlend);
}

const TERRAIN_SPAN = 140;
const TERRAIN_SEGMENTS = 44;
const TEXTURE_TILE_WORLD = 6.0; // meters per UV repeat

/**
 * Compact static smooth lowland ground plane centered on the fenced village.
 * Eliminates runtime vertex-normal recompute stutters and keeps FPS silky smooth.
 */
export class LowlandTerrain {
  public readonly group = new THREE.Group();
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly mesh: THREE.Mesh;

  constructor(textures: LowlandTextureSet) {
    this.geometry = new THREE.PlaneGeometry(TERRAIN_SPAN, TERRAIN_SPAN, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
    this.geometry.rotateX(-Math.PI / 2);

    // Repeat matched to span / tile size for sharp natural soil pebbles
    const repeats = TERRAIN_SPAN / TEXTURE_TILE_WORLD;
    textures.groundMap.repeat.set(repeats, repeats);

    this.material = new THREE.MeshLambertMaterial({
      map: textures.groundMap,
      color: 0xc29e80,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.position.set(0, 0, -8);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.group.add(this.mesh);

    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < posAttr.count; i++) {
      const wx = arr[i * 3];
      const wz = arr[i * 3 + 2] - 8;
      arr[i * 3 + 1] = groundHeightAt(wx, wz);
    }
    posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  public applyMaps(albedo: THREE.Texture, bump: THREE.Texture): void {
    const repeats = TERRAIN_SPAN / TEXTURE_TILE_WORLD;
    albedo.repeat.set(repeats, repeats);
    bump.repeat.set(repeats, repeats);
    this.material.map = albedo;
    this.material.bumpMap = bump;
    this.material.bumpScale = 0.09;
    this.material.needsUpdate = true;
  }

  public updateCenter(_worldX: number, _worldZ: number): void {
    // Fixed compact map never shifts or recomputes normals at runtime!
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
