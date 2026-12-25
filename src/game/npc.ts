import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BoxCollider } from './warung';
import { groundHeightAt } from './terrain';
import { ROAD_LAYOUT } from './road';
import { POS_RONDA_PLACEMENT } from './posRonda';
import { RUMAH_PAK_RT_PLACEMENT } from './rumahPakRt';

interface BakedClipPayload {
  name: string;
  duration: number;
  seatedOffsetX: number;
  seatedOffsetZ: number;
  seatedHipY: number;
  standingHipY: number;
  times: number[];
  tracks: Array<{
    name: string;
    type: 'vector' | 'quaternion';
    values: number[];
  }>;
}

type NpcState =
  | 'sit'
  | 'standing_up'
  | 'walk_to_house'
  | 'idle_house'
  | 'walk_to_bench'
  | 'turning_to_sit'
  | 'sitting_down';

/**
 * Animated 3D NPC Pak RT loaded from the user's uploaded Avaturn GLB
 * (`public/assets/npc/model_npc.glb`) with the user's Mixamo `Sit To Stand.fbx`
 * baked & rest-pose-retargeted into a compact 87KB clip (`sit_to_stand.json`).
 *
 * Behavior cycle:
 *   Sits on the Pos Ronda West wooden bench -> plays `Sit To Stand` forward ->
 *   walks cleanly along the concrete road to Rumah Pak RT -> pauses in `Idle`
 *   facing his house -> walks back to the bench -> turns toward campfire ->
 *   plays `Sit To Stand` backward to sit flush back down on the wooden planks!
 *
 * Performance tuned for smooth mobile FPS close-up:
 * - Converts double-sided 1024px PBR/normal/AO materials into lightweight
 *   single-sided MeshLambertMaterial + compact 256-512px albedo maps.
 * - Uses alphaTest hair instead of expensive BLEND overdraw.
 * - Zero runtime FBXLoader overhead.
 */
export class VillageNpc {
  public readonly group = new THREE.Group();
  public readonly collider: BoxCollider = {
    minX: -9.45,
    maxX: -8.85,
    minZ: -8.35,
    maxZ: -7.75,
    topY: 1.9,
  };

  private readonly modelHolder = new THREE.Group();
  private readonly shadowMesh: THREE.Mesh;
  private readonly shadowGeo: THREE.BufferGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly shadowTex: THREE.CanvasTexture;
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly ownedTexs: THREE.Texture[] = [];

  private mixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;
  private walkAction: THREE.AnimationAction | null = null;
  private sitStandAction: THREE.AnimationAction | null = null;
  private sitStandDuration = 2.2667;
  private seatedOffsetZ = -0.4483;
  private currentClip: 'idle' | 'walk' | 'sitstand' | null = null;

  // Exact world coordinates derived from Pos Ronda & Rumah Pak RT placements
  private readonly fireWorldZ = POS_RONDA_PLACEMENT.z + 3.55; // -8.05
  private readonly benchCenterX = POS_RONDA_PLACEMENT.x - 1.55; // -9.15
  private readonly benchStandX = POS_RONDA_PLACEMENT.x - 1.55 + 0.45; // -8.70 (exact SitToStand exit)
  private readonly benchYaw = Math.PI * 0.5; // Facing +X toward Pos Ronda campfire

  private readonly routeToHouse: { x: number; z: number }[] = [
    { x: -8.28, z: -7.15 }, // Clear gap between campfire & log stool
    { x: -8.28, z: ROAD_LAYOUT.mainCenterZ }, // Wide concrete main road
    { x: RUMAH_PAK_RT_PLACEMENT.x, z: ROAD_LAYOUT.mainCenterZ }, // Outside Rumah Pak RT
  ];
  private readonly routeToBench: { x: number; z: number }[] = [
    { x: -8.28, z: ROAD_LAYOUT.mainCenterZ },
    { x: -8.28, z: -7.15 },
    { x: POS_RONDA_PLACEMENT.x - 1.55 + 0.45, z: POS_RONDA_PLACEMENT.z + 3.55 },
  ];

  private state: NpcState = 'sit';
  private routeIdx = 0;
  private px = -8.7;
  private pz = -8.05;
  private yaw = Math.PI * 0.5;
  private stateTimer = 4.0;
  private readonly walkSpeed = 1.05;
  private disposed = false;

  constructor(
    maxAniso: number,
    modelUrl = '/assets/npc/model_npc.glb',
    sitToStandUrl = '/assets/npc/sit_to_stand.json',
  ) {
    this.group.name = 'VillageNpc_PakRT';
    this.px = this.benchStandX;
    this.pz = this.fireWorldZ;
    this.yaw = this.benchYaw;
    const startY = Math.max(groundHeightAt(this.px, this.pz), 0.025);
    this.group.position.set(this.px, startY, this.pz);
    this.group.rotation.y = this.yaw;

    // Soft radial contact shadow decal grounding shoes cleanly on earth/concrete
    const sCanvas = document.createElement('canvas');
    sCanvas.width = 64;
    sCanvas.height = 64;
    const sCtx = sCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(10, 12, 16, 0.42)');
    grad.addColorStop(0.55, 'rgba(10, 12, 16, 0.18)');
    grad.addColorStop(1, 'rgba(10, 12, 16, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 64, 64);

    this.shadowTex = new THREE.CanvasTexture(sCanvas);
    this.shadowGeo = new THREE.CircleGeometry(0.42, 16);
    this.shadowGeo.rotateX(-Math.PI * 0.5);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.shadowMesh = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    this.shadowMesh.position.y = 0.008;
    this.group.add(this.shadowMesh);
    this.group.add(this.modelHolder);

    this.updateCollider();
    this.loadAssets(modelUrl, sitToStandUrl, maxAniso);
  }

  private downscaleTexture(tex: THREE.Texture, maxSize: number, aniso: number): THREE.Texture {
    const img = tex.image as
      | HTMLImageElement
      | HTMLCanvasElement
      | ImageBitmap
      | undefined;
    if (!img || typeof (img as HTMLImageElement).width !== 'number') {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = aniso;
      return tex;
    }
    const w = (img as HTMLImageElement).width;
    const h = (img as HTMLImageElement).height;
    if (w <= maxSize && h <= maxSize) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = aniso;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      return tex;
    }
    const scale = maxSize / Math.max(w, h);
    const nw = Math.max(1, Math.round(w * scale));
    const nh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = aniso;
      return tex;
    }
    ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
    const lightTex = new THREE.CanvasTexture(canvas);
    lightTex.colorSpace = THREE.SRGBColorSpace;
    lightTex.flipY = tex.flipY;
    lightTex.wrapS = tex.wrapS;
    lightTex.wrapT = tex.wrapT;
    lightTex.anisotropy = aniso;
    lightTex.minFilter = THREE.LinearMipmapLinearFilter;
    lightTex.magFilter = THREE.LinearFilter;
    lightTex.needsUpdate = true;
    tex.dispose();
    return lightTex;
  }

  private convertToLightweightMaterial(
    m: THREE.Material,
    meshName: string,
    aniso: number,
  ): THREE.Material {
    if (!(m instanceof THREE.MeshStandardMaterial)) {
      return m;
    }

    const isHair = /hair/i.test(meshName) || /hair/i.test(m.name);
    const isLens = /glasses_1/i.test(meshName) || /glasses_1/i.test(m.name);

    // Free heavy unused PBR secondary maps immediately (normal/MR/AO crush mobile fill-rate!)
    m.normalMap?.dispose();
    m.roughnessMap?.dispose();
    m.metalnessMap?.dispose();
    m.aoMap?.dispose();
    m.emissiveMap?.dispose();

    const maxTexSize = isHair ? 512 : /body/i.test(meshName) ? 512 : 256;
    const colorMap = m.map ? this.downscaleTexture(m.map, maxTexSize, aniso) : null;
    if (colorMap) this.ownedTexs.push(colorMap);

    const baseColor = m.color ? m.color.clone() : new THREE.Color(0xffffff);
    const baseOpacity = m.opacity;
    m.dispose();

    if (isLens) {
      return new THREE.MeshPhongMaterial({
        color: baseColor,
        transparent: true,
        opacity: Math.min(0.45, Math.max(0.28, baseOpacity)),
        shininess: 95,
        specular: 0xdff2ff,
        depthWrite: false,
        side: THREE.FrontSide,
      });
    }

    if (isHair) {
      // Crisp alphaTest avoids expensive BLEND overdraw stalls when standing right next to NPC!
      return new THREE.MeshLambertMaterial({
        color: baseColor,
        map: colorMap,
        alphaTest: 0.42,
        transparent: false,
        depthWrite: true,
        side: THREE.DoubleSide,
      });
    }

    return new THREE.MeshLambertMaterial({
      color: baseColor,
      map: colorMap,
      side: THREE.FrontSide,
    });
  }

  private refineMouthProfile(geometry: THREE.BufferGeometry): void {
    const pos = geometry.getAttribute('position');
    const norm = geometry.getAttribute('normal');
    const index = geometry.getIndex();
    if (!pos || !norm) return;

    const smoothstep = (e0: number, e1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    const count = pos.count;
    const moved = new Uint8Array(count);
    let movedCount = 0;

    // Retract the protruding upper/lower lip bulge (~4.6mm peak) and softly balance
    // the upper chin (~1.2mm) purely along -Z in Head-weighted bind space so the side
    // profile sits naturally along the nose-to-chin line across every animation state.
    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (z < 0.068 || y < 1.631 || y > 1.676 || Math.abs(x) > 0.042) continue;

      const wz = smoothstep(0.068, 0.078, z);

      const wxLip = 1 - smoothstep(0.01, 0.039, Math.abs(x));
      const wyLipTop = 1 - smoothstep(1.661, 1.675, y);
      const wyLipBot = smoothstep(1.642, 1.656, y);
      const lipDz = -0.0046 * wxLip * wyLipTop * wyLipBot;

      const wxChin = 1 - smoothstep(0.008, 0.03, Math.abs(x));
      const wyChinTop = 1 - smoothstep(1.641, 1.65, y);
      const wyChinBot = smoothstep(1.631, 1.64, y);
      const chinDz = -0.0012 * wxChin * wyChinTop * wyChinBot;

      const dz = (lipDz + chinDz) * wz;
      if (Math.abs(dz) > 1e-6) {
        pos.setZ(i, z + dz);
        moved[i] = 1;
        movedCount++;
      }
    }

    if (movedCount === 0) return;
    pos.needsUpdate = true;

    // Recompute smooth area-weighted normals strictly for moved vertices so authored
    // normals across the rest of the head, neck, and seams stay untouched.
    if (!index) return;
    const accX = new Float32Array(count);
    const accY = new Float32Array(count);
    const accZ = new Float32Array(count);

    for (let t = 0; t < index.count; t += 3) {
      const i0 = index.getX(t);
      const i1 = index.getX(t + 1);
      const i2 = index.getX(t + 2);
      if (!moved[i0] && !moved[i1] && !moved[i2]) continue;

      const ax = pos.getX(i0);
      const ay = pos.getY(i0);
      const az = pos.getZ(i0);
      const ux = pos.getX(i1) - ax;
      const uy = pos.getY(i1) - ay;
      const uz = pos.getZ(i1) - az;
      const vx = pos.getX(i2) - ax;
      const vy = pos.getY(i2) - ay;
      const vz = pos.getZ(i2) - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;

      if (moved[i0]) {
        accX[i0] += nx;
        accY[i0] += ny;
        accZ[i0] += nz;
      }
      if (moved[i1]) {
        accX[i1] += nx;
        accY[i1] += ny;
        accZ[i1] += nz;
      }
      if (moved[i2]) {
        accX[i2] += nx;
        accY[i2] += ny;
        accZ[i2] += nz;
      }
    }

    for (let i = 0; i < count; i++) {
      if (!moved[i]) continue;
      const len = Math.hypot(accX[i], accY[i], accZ[i]);
      if (len > 1e-8) {
        norm.setXYZ(i, accX[i] / len, accY[i] / len, accZ[i] / len);
      }
    }
    norm.needsUpdate = true;
  }

  private buildClipFromJson(data: BakedClipPayload): THREE.AnimationClip {
    const tracks: THREE.KeyframeTrack[] = [];
    for (const tr of data.tracks) {
      if (tr.type === 'vector') {
        tracks.push(new THREE.VectorKeyframeTrack(tr.name, data.times, tr.values));
      } else {
        tracks.push(new THREE.QuaternionKeyframeTrack(tr.name, data.times, tr.values));
      }
    }
    return new THREE.AnimationClip(data.name, data.duration, tracks);
  }

  private loadAssets(modelUrl: string, sitToStandUrl: string, maxAniso: number): void {
    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (this.disposed) {
          this.disposeObject(gltf.scene);
          return;
        }
        const root = gltf.scene;
        const aniso = Math.min(2, Math.max(1, maxAniso));

        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          obj.frustumCulled = false;
          obj.castShadow = false;
          obj.receiveShadow = false;
          if (/avaturn_body/i.test(obj.name)) {
            this.refineMouthProfile(obj.geometry);
          }
          this.ownedGeos.push(obj.geometry);

          if (Array.isArray(obj.material)) {
            const converted = obj.material.map((mat) =>
              this.convertToLightweightMaterial(mat, obj.name, aniso),
            );
            converted.forEach((cm) => this.ownedMats.push(cm));
            obj.material = converted;
          } else {
            const converted = this.convertToLightweightMaterial(obj.material, obj.name, aniso);
            this.ownedMats.push(converted);
            obj.material = converted;
          }
        });

        // Precisely seat bottom of shoes at local y = 0 (zero floating/sinking!)
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        if (Number.isFinite(box.min.y)) {
          root.position.y -= box.min.y;
        }
        this.modelHolder.add(root);

        if (gltf.animations && gltf.animations.length > 0) {
          this.mixer = new THREE.AnimationMixer(root);
          const idleClip =
            gltf.animations.find((c) => /idle/i.test(c.name)) ?? gltf.animations[0];
          const walkClip =
            gltf.animations.find((c) => /walk/i.test(c.name)) ?? null;

          this.idleAction = this.mixer.clipAction(idleClip);
          this.idleAction.enabled = true;
          if (walkClip && walkClip !== idleClip) {
            this.walkAction = this.mixer.clipAction(walkClip);
            this.walkAction.enabled = true;
            this.walkAction.timeScale = 0.92;
          }
          this.playSimpleClip('idle', true);
        }

        // Load compact baked Sit-to-Stand animation (87KB JSON, zero runtime FBXLoader bloat!)
        fetch(sitToStandUrl)
          .then((res) => (res.ok ? res.json() : null))
          .then((json: BakedClipPayload | null) => {
            if (!json || this.disposed || !this.mixer) return;
            const clip = this.buildClipFromJson(json);
            this.sitStandDuration = json.duration;
            this.seatedOffsetZ = json.seatedOffsetZ;
            this.sitStandAction = this.mixer.clipAction(clip);
            this.sitStandAction.setLoop(THREE.LoopOnce, 1);
            this.sitStandAction.clampWhenFinished = true;
            this.sitStandAction.enabled = true;

            // Start seated cleanly on the Pos Ronda West wooden bench!
            if (this.state === 'sit') {
              this.enterSitPose();
            }
          })
          .catch(() => {
            // Gracefully fall back to idle/walk if sit_to_stand.json is unavailable
            if (this.state === 'sit') {
              this.state = 'walk_to_house';
              this.routeIdx = 0;
            }
          });
      },
      undefined,
      () => {
        // Silently ignore missing model in degraded environments
      },
    );
  }

  private playSimpleClip(mode: 'idle' | 'walk', instant = false): void {
    if (this.currentClip === mode) return;
    const next = mode === 'walk' && this.walkAction ? this.walkAction : this.idleAction;
    if (!next) return;
    const prev = this.getActiveAction();
    next.reset().setEffectiveWeight(1).play();
    if (prev && prev !== next && !instant) {
      prev.crossFadeTo(next, 0.25, false);
    } else if (prev && prev !== next) {
      prev.stop();
    }
    this.currentClip = mode;
  }

  private getActiveAction(): THREE.AnimationAction | null {
    if (this.currentClip === 'walk') return this.walkAction;
    if (this.currentClip === 'idle') return this.idleAction;
    if (this.currentClip === 'sitstand') return this.sitStandAction;
    return null;
  }

  private enterSitPose(): void {
    if (!this.sitStandAction || !this.mixer) return;
    const prev = this.getActiveAction();
    if (prev && prev !== this.sitStandAction) prev.stop();
    this.sitStandAction.reset();
    this.sitStandAction.timeScale = 0;
    this.sitStandAction.time = 0;
    this.sitStandAction.setEffectiveWeight(1).play();
    this.mixer.update(0);
    this.currentClip = 'sitstand';
  }

  private startStandUp(): void {
    if (!this.sitStandAction) {
      this.state = 'walk_to_house';
      this.routeIdx = 0;
      return;
    }
    const prev = this.getActiveAction();
    if (prev && prev !== this.sitStandAction) prev.stop();
    this.sitStandAction.reset();
    this.sitStandAction.timeScale = 1.0;
    this.sitStandAction.time = 0;
    this.sitStandAction.setEffectiveWeight(1).play();
    this.currentClip = 'sitstand';
    this.state = 'standing_up';
    this.stateTimer = this.sitStandDuration;
  }

  private startSitDown(): void {
    if (!this.sitStandAction) {
      this.state = 'sit';
      this.stateTimer = 4.5;
      return;
    }
    const prev = this.getActiveAction();
    this.sitStandAction.reset();
    this.sitStandAction.timeScale = -1.0;
    this.sitStandAction.time = this.sitStandDuration;
    this.sitStandAction.setEffectiveWeight(1).play();
    if (prev && prev !== this.sitStandAction) {
      prev.crossFadeTo(this.sitStandAction, 0.22, false);
    }
    this.currentClip = 'sitstand';
    this.state = 'sitting_down';
    this.stateTimer = this.sitStandDuration;
  }

  private shortestAngleDiff(from: number, to: number): number {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  private updateCollider(): void {
    // Shift collider slightly back onto the bench center while seated
    const isSeated = this.state === 'sit';
    const cx = isSeated ? this.benchCenterX : this.px;
    const r = 0.30;
    this.collider.minX = cx - r;
    this.collider.maxX = cx + r;
    this.collider.minZ = this.pz - r;
    this.collider.maxZ = this.pz + r;
    // Keep contact shadow beneath Pak RT's shoes/body
    this.shadowMesh.position.z = isSeated ? this.seatedOffsetZ : 0;
  }

  private stepWalkRoute(dt: number, route: { x: number; z: number }[]): boolean {
    const wp = route[this.routeIdx];
    const dx = wp.x - this.px;
    const dz = wp.z - this.pz;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.1) {
      this.px = wp.x;
      this.pz = wp.z;
      this.routeIdx += 1;
      return this.routeIdx >= route.length;
    }
    const step = Math.min(dist, this.walkSpeed * dt);
    this.px += (dx / dist) * step;
    this.pz += (dz / dist) * step;
    const targetYaw = Math.atan2(dx, dz);
    this.yaw += this.shortestAngleDiff(this.yaw, targetYaw) * Math.min(1, dt * 5.2);
    this.playSimpleClip('walk');
    return false;
  }

  public getPosition(): { x: number; y: number; z: number } {
    return { x: this.px, y: this.group.position.y, z: this.pz };
  }

  public update(dt: number): void {
    if (this.state === 'sit') {
      this.px = this.benchStandX;
      this.pz = this.fireWorldZ;
      this.yaw = this.benchYaw;
      this.stateTimer -= dt;
      if (this.stateTimer <= 0 && this.sitStandAction) {
        this.startStandUp();
      }
    } else if (this.state === 'standing_up') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'walk_to_house';
        this.routeIdx = 0;
        this.playSimpleClip('walk');
      }
    } else if (this.state === 'walk_to_house') {
      const done = this.stepWalkRoute(dt, this.routeToHouse);
      if (done) {
        this.state = 'idle_house';
        this.stateTimer = 4.2;
        this.playSimpleClip('idle');
      }
    } else if (this.state === 'idle_house') {
      // Face +Z straight toward Rumah Pak RT's front door!
      this.yaw += this.shortestAngleDiff(this.yaw, 0) * Math.min(1, dt * 4.5);
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'walk_to_bench';
        this.routeIdx = 0;
        this.playSimpleClip('walk');
      }
    } else if (this.state === 'walk_to_bench') {
      const done = this.stepWalkRoute(dt, this.routeToBench);
      if (done) {
        this.state = 'turning_to_sit';
        this.playSimpleClip('idle');
      }
    } else if (this.state === 'turning_to_sit') {
      const diff = this.shortestAngleDiff(this.yaw, this.benchYaw);
      this.yaw += diff * Math.min(1, dt * 6.0);
      if (Math.abs(diff) < 0.06) {
        this.yaw = this.benchYaw;
        this.startSitDown();
      }
    } else if (this.state === 'sitting_down') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'sit';
        this.stateTimer = 5.2;
        this.enterSitPose();
      }
    }

    // Main concrete road sits slightly raised at y = 0.025; packed earth at y = groundHeightAt
    const onMainRoad = Math.abs(this.pz - ROAD_LAYOUT.mainCenterZ) <= ROAD_LAYOUT.mainWidth * 0.5;
    const baseGroundY = groundHeightAt(this.px, this.pz);
    const gy = onMainRoad ? Math.max(baseGroundY, 0.025) : baseGroundY;
    this.group.position.set(this.px, gy, this.pz);
    this.group.rotation.y = this.yaw;
    this.updateCollider();

    if (this.mixer) {
      this.mixer.update(dt);
    }
  }

  private disposeObject(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.map?.dispose();
          m.normalMap?.dispose();
          m.roughnessMap?.dispose();
          m.metalnessMap?.dispose();
        }
        m.dispose();
      });
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.shadowTex.dispose();
    this.ownedGeos.forEach((g) => g.dispose());
    this.ownedMats.forEach((m) => m.dispose());
    this.ownedTexs.forEach((t) => t.dispose());
  }
}
