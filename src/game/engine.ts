import * as THREE from 'three';
import { SoundEngine } from './audio';
import { groundHeightAt, LowlandTerrain } from './terrain';
import { createLowlandTextures, type LowlandTextureSet } from './textures';
import { WARUNG_PLACEMENT, WarungSate } from './warung';
import { HOUSE_PLACEMENT, RumahMinimalis } from './rumah';
import { VillageRoad } from './road';
import { POS_RONDA_PLACEMENT, PosRonda } from './posRonda';
import { VillageTrees } from './trees';
import { BambooPerimeterFence, WORLD_BOUNDS } from './bambooFence';
import { RUMAH_PAK_RT_PLACEMENT, RumahPakRt } from './rumahPakRt';
import { WARUNG_24_PLACEMENT, WarungBuka24Jam } from './warung24';
import { VillageNpc } from './npc';
import {
  DAY_DURATION_SEC,
  TIME_PRESET_HOURS,
  formatClockText,
  getClockHourFromProgress,
  getDayPeriodFromHour,
  getProgressFromClockHour,
  type DayPeriod,
  type HudSnapshot,
  type InputState,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  gravity: number;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpColorC = new THREE.Color();
const _dummy = new THREE.Object3D();

// Realistic 24-hour tropical sky cycle mapped linearly over p = clockHour / 24 (1 day = 600s = 10 min)
// 00:00 (0.000) -> 06:00 sunrise (0.250) -> 12:00 noon (0.500) -> 18:00 sunset (0.750) -> 24:00 (1.000)
const SKY_KEYS = [
  { t: 0.0,   top: 0x02050d, mid: 0x050d1c, hor: 0x0a172b, fog: 0x060e1b, fogD: 0.0108, sun: 0xa6c6f2, sunI: 0.48, hemiSky: 0x1a2e52, hemiGnd: 0x090705, hemiI: 0.22 },
  { t: 0.19,  top: 0x030816, mid: 0x08132b, hor: 0x111f38, fog: 0x091324, fogD: 0.011,  sun: 0x9abbe8, sunI: 0.45, hemiSky: 0x1d3157, hemiGnd: 0x0c0907, hemiI: 0.23 },
  { t: 0.232, top: 0x0d1b3d, mid: 0x22325e, hor: 0x6b4a58, fog: 0x3b2e40, fogD: 0.0116, sun: 0xffa67a, sunI: 0.65, hemiSky: 0x4c5d8a, hemiGnd: 0x291a14, hemiI: 0.36 },
  { t: 0.26,  top: 0x1f53a3, mid: 0x6ea9e6, hor: 0xffbe7d, fog: 0xf4c394, fogD: 0.0114, sun: 0xffcf8f, sunI: 1.75, hemiSky: 0x99ccfa, hemiGnd: 0x7d492c, hemiI: 0.8 },
  { t: 0.3125,top: 0x1462c7, mid: 0x4fb0f8, hor: 0xd9ecff, fog: 0xcbe5fc, fogD: 0.0104, sun: 0xffe8bd, sunI: 2.38, hemiSky: 0x9bd2ff, hemiGnd: 0x8f5232, hemiI: 0.99 },
  { t: 0.44,  top: 0x0d5ad0, mid: 0x38a3fc, hor: 0xaddfff, fog: 0xaddffc, fogD: 0.0098, sun: 0xfff6e0, sunI: 2.75, hemiSky: 0x8cceff, hemiGnd: 0x965734, hemiI: 1.06 },
  { t: 0.5,   top: 0x0b58d1, mid: 0x33a1fd, hor: 0xa2dcff, fog: 0xa6defc, fogD: 0.0096, sun: 0xfff9e6, sunI: 2.85, hemiSky: 0x86cbff, hemiGnd: 0x995936, hemiI: 1.08 },
  { t: 0.625, top: 0x125bc7, mid: 0x42a3f5, hor: 0xcce4f7, fog: 0xcbe0f2, fogD: 0.01,   sun: 0xfff0d4, sunI: 2.6,  hemiSky: 0x90cbff, hemiGnd: 0x915332, hemiI: 1.0 },
  { t: 0.6875,top: 0x264899, mid: 0xde824c, hor: 0xffcf7a, fog: 0xf5be79, fogD: 0.0112, sun: 0xffb55a, sunI: 2.3,  hemiSky: 0xffb98a, hemiGnd: 0x7c4325, hemiI: 0.88 },
  { t: 0.728, top: 0x202b6b, mid: 0xc95a45, hor: 0xff9e4f, fog: 0xd97d56, fogD: 0.0116, sun: 0xff8c3f, sunI: 1.65, hemiSky: 0xe69578, hemiGnd: 0x5c301c, hemiI: 0.66 },
  { t: 0.764, top: 0x0c1a3a, mid: 0x23335d, hor: 0x5c3f52, fog: 0x2b283d, fogD: 0.0112, sun: 0xffa073, sunI: 0.66, hemiSky: 0x465884, hemiGnd: 0x241814, hemiI: 0.35 },
  { t: 0.815, top: 0x020611, mid: 0x061024, hor: 0x0d1b33, fog: 0x071020, fogD: 0.0108, sun: 0x9bbce8, sunI: 0.46, hemiSky: 0x182b4f, hemiGnd: 0x0a0706, hemiI: 0.22 },
  { t: 1.0,   top: 0x02050d, mid: 0x050d1c, hor: 0x0a172b, fog: 0x060e1b, fogD: 0.0108, sun: 0xa6c6f2, sunI: 0.48, hemiSky: 0x1a2e52, hemiGnd: 0x090705, hemiI: 0.22 },
];

export class DataranGameEngine {
  private readonly mountEl: HTMLElement;
  private readonly input: InputState;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly audio = new SoundEngine();

  private renderer: THREE.WebGLRenderer | null = null;
  private isSoftwareGl = false;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: LowlandTextureSet;
  private terrain!: LowlandTerrain;
  private road!: VillageRoad;
  private warung!: WarungSate;
  private house!: RumahMinimalis;
  private posRonda!: PosRonda;
  private trees!: VillageTrees;
  private fence!: BambooPerimeterFence;
  private rumahPakRt!: RumahPakRt;
  private warung24!: WarungBuka24Jam;
  private npc!: VillageNpc;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;

  private skyMat!: THREE.ShaderMaterial;
  private skyMesh!: THREE.Mesh;
  private sunDisc!: THREE.Mesh;
  private sunDiscMat!: THREE.MeshBasicMaterial;
  private moonDisc!: THREE.Mesh;
  private moonHalo!: THREE.Mesh;
  private moonHaloMat!: THREE.MeshBasicMaterial;
  private moonGlowTex!: THREE.CanvasTexture;
  private cloudMat!: THREE.MeshBasicMaterial;
  private stars!: THREE.Points;
  private cloudGroup = new THREE.Group();
  private cloudItems: { group: THREE.Group; speed: number; offsetX: number; offsetZ: number }[] = [];

  // Smooth dust puff particle pool
  private readonly maxParticles = 48;
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];

  private readonly poolGeos: THREE.BufferGeometry[] = [];
  private readonly poolMats: THREE.Material[] = [];

  // Peaceful free-roam state
  private dayTime = getProgressFromClockHour(11.4) * DAY_DURATION_SEC; // Launch right into bright sunlit Siang (~11:24)
  private px = 0;
  private py = 0;
  private pz = -1.6;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private isCrouching = false;
  private isSprinting = false;
  private stepAccum = 0;

  // Full-screen first-person camera state
  private camYaw = 0;
  private camPitch = 0.02;
  private eyeHeightCurrent = 1.62;
  private bobPhase = 0;
  private bobAmount = 0;
  private landDip = 0;
  private currentFov = 68;

  private elapsedTime = 0;
  private nightFactor = 0;
  private clockHour = 11.4;
  private lampFactor = 0;
  private hudEmitAccum = 0;
  private lastHudKey = '';
  private maxPixelRatio = 1;
  private currentPixelRatio = 1;
  private fpsAccumTime = 0;
  private fpsAccumFrames = 0;
  private frameId = 0;
  private lastTs = 0;
  private disposed = false;
  private webglUnavailable = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(mountEl: HTMLElement, input: InputState, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.mountEl = mountEl;
    this.input = input;
    this.onHudUpdate = onHudUpdate;

    this.initScene();
    if (!this.webglUnavailable) {
      this.bindResize();
      this.lastTs = performance.now();
      this.loop(this.lastTs);
    }
    this.emitHud();
  }

  private detectSoftwareGl(): boolean {
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch {
      this.webglUnavailable = true;
      return;
    }

    const width = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
    const height = Math.max(1, this.mountEl.clientHeight || window.innerHeight);

    this.maxPixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.currentPixelRatio = this.maxPixelRatio;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = false;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.mountEl.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xa6defc, 0.0108);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xa6defc);

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 185);
    this.camera.rotation.order = 'YXZ';

    // Crisp sunlit hemisphere + strong warm sun key (no heavy PMREM overhead!)
    this.hemiLight = new THREE.HemisphereLight(0x86cbff, 0x995936, 1.18);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff9e6, 2.85);
    this.sunLight.position.set(22, 34, 14);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Smooth vivid sky dome, round sun/moon, stars, and soft puff clouds
    this.buildSky();

    // User-attached soil texture with seamless mirrored tiling & bump relief (anisotropy capped at 4 for mobile FPS)
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createLowlandTextures(maxAniso, ({ albedo, bump }) => {
      if (!this.disposed) {
        this.terrain.applyMaps(albedo, bump);
      }
    });
    this.terrain = new LowlandTerrain(this.textures);
    this.scene.add(this.terrain.group);

    // Wide poured-concrete village road connecting Warung SATE and Rumah Minimalis
    this.road = new VillageRoad(maxAniso);
    this.scene.add(this.road.group);

    // Grounded 3D Warung SATE directly ahead of spawn with exact solid colliders
    const stallBaseY = groundHeightAt(WARUNG_PLACEMENT.x, WARUNG_PLACEMENT.z);
    this.warung = new WarungSate(stallBaseY, maxAniso);
    this.scene.add(this.warung.group);

    // Grounded 3D Rumah Minimalis behind Warung SATE slightly to the right
    const houseBaseY = groundHeightAt(HOUSE_PLACEMENT.x, HOUSE_PLACEMENT.z);
    this.house = new RumahMinimalis(houseBaseY, maxAniso);
    this.scene.add(this.house.group);

    // Grounded 3D Pos Ronda with hangout yard & extinguished campfire beside the road
    const posRondaBaseY = groundHeightAt(POS_RONDA_PLACEMENT.x, POS_RONDA_PLACEMENT.z);
    this.posRonda = new PosRonda(posRondaBaseY, maxAniso);
    this.scene.add(this.posRonda.group);

    // Photorealistic scattered Oak, Pine, Banana & Trembesi trees
    this.trees = new VillageTrees(maxAniso);
    this.scene.add(this.trees.group);

    // Neat instanced bamboo perimeter fence sealing the compact 64m × 48m village
    this.fence = new BambooPerimeterFence(groundHeightAt);
    this.scene.add(this.fence.group);

    // Spacious realistic Rumah Pak RT with full 5-room furnished interior & dirt yard
    const rtBaseY = groundHeightAt(RUMAH_PAK_RT_PLACEMENT.x, RUMAH_PAK_RT_PLACEMENT.z);
    this.rumahPakRt = new RumahPakRt(rtBaseY, maxAniso);
    this.scene.add(this.rumahPakRt.group);

    // Rustic wooden Warung Buka 24 Jam across the road from Rumah Pak RT
    const w24BaseY = groundHeightAt(WARUNG_24_PLACEMENT.x, WARUNG_24_PLACEMENT.z);
    this.warung24 = new WarungBuka24Jam(w24BaseY, maxAniso);
    this.scene.add(this.warung24.group);

    // Animated village NPC loaded from user's uploaded Avaturn GLB (`public/assets/npc/model_npc.glb`)
    this.npc = new VillageNpc(maxAniso);
    this.scene.add(this.npc.group);

    this.initParticles();

    // Place player cleanly on the wide poured-concrete road facing Warung SATE
    this.px = 0;
    this.pz = -1.6;
    this.py = groundHeightAt(this.px, this.pz);
    this.camYaw = 0;
    this.camPitch = 0.03;
    this.updateSkyCycle(0);
    this.updateCamera(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildSky(): void {
    const skyGeo = new THREE.SphereGeometry(280, 32, 20);
    this.poolGeos.push(skyGeo);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x0b58d1) },
        uMidColor: { value: new THREE.Color(0x33a1fd) },
        uHorizonColor: { value: new THREE.Color(0xa2dcff) },
        uSunDir: { value: new THREE.Vector3(0, 1, -0.5).normalize() },
        uSunGlowColor: { value: new THREE.Color(0xffe6b0) },
        uSunGlowStrength: { value: 0.3 },
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunGlowColor;
        uniform float uSunGlowStrength;
        varying vec3 vLocalDir;
        void main() {
          vec3 dir = normalize(vLocalDir);
          float h = dir.y;
          float t1 = smoothstep(-0.04, 0.24, h);
          float t2 = smoothstep(0.18, 0.80, h);
          vec3 col = mix(uHorizonColor, uMidColor, t1);
          col = mix(col, uTopColor, t2);
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 7.0) * uSunGlowStrength;
          col += uSunGlowColor * halo * smoothstep(-0.1, 0.15, h + 0.08);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.poolMats.push(this.skyMat);
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyMesh);

    // Smooth round sun disc (dynamically tinted by sky cycle!)
    const sunGeo = new THREE.CircleGeometry(10.5, 48);
    this.sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff6c7, fog: false });
    this.poolGeos.push(sunGeo);
    this.poolMats.push(this.sunDiscMat);
    this.sunDisc = new THREE.Mesh(sunGeo, this.sunDiscMat);
    this.scene.add(this.sunDisc);

    // Smooth round moon disc with soft luminous atmospheric glow halo
    const moonGeo = new THREE.CircleGeometry(7.6, 48);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, fog: false });
    this.poolGeos.push(moonGeo);
    this.poolMats.push(moonMat);
    this.moonDisc = new THREE.Mesh(moonGeo, moonMat);
    this.scene.add(this.moonDisc);

    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const gCtx = glowCanvas.getContext('2d')!;
    const rg = gCtx.createRadialGradient(64, 64, 12, 64, 64, 64);
    rg.addColorStop(0, 'rgba(205, 224, 255, 0.72)');
    rg.addColorStop(0.35, 'rgba(130, 170, 235, 0.28)');
    rg.addColorStop(1, 'rgba(80, 120, 200, 0.0)');
    gCtx.fillStyle = rg;
    gCtx.fillRect(0, 0, 128, 128);
    this.moonGlowTex = new THREE.CanvasTexture(glowCanvas);
    this.moonGlowTex.colorSpace = THREE.SRGBColorSpace;
    this.moonHaloMat = new THREE.MeshBasicMaterial({
      map: this.moonGlowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const haloGeo = new THREE.PlaneGeometry(54, 54);
    this.poolGeos.push(haloGeo);
    this.poolMats.push(this.moonHaloMat);
    this.moonHalo = new THREE.Mesh(haloGeo, this.moonHaloMat);
    this.scene.add(this.moonHalo);

    // Crisp night stars scattered richly across the dark sky dome
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44 + 0.06;
      const r = 210;
      starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      starPos[i * 3 + 1] = Math.sin(phi) * r;
      starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 2.0,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.0,
      fog: false,
    });
    this.poolGeos.push(starGeo);
    this.poolMats.push(starMat);
    this.stars = new THREE.Points(starGeo, starMat);
    this.scene.add(this.stars);

    // Smooth rounded cumulus cloud puffs (dimmed smoothly at night!)
    this.cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      fog: true,
    });
    const cloudMat = this.cloudMat;
    const puffGeo = new THREE.SphereGeometry(1, 14, 10);
    this.poolGeos.push(puffGeo);
    this.poolMats.push(cloudMat);

    for (let i = 0; i < 16; i++) {
      const g = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        const rx = 5.5 + Math.random() * 4.2;
        const ry = 1.9 + Math.random() * 1.4;
        const rz = 3.8 + Math.random() * 2.8;
        m.scale.set(rx, ry, rz);
        m.position.set((p - (puffs - 1) * 0.5) * 5.2, Math.random() * 1.1, (Math.random() - 0.5) * 2.2);
        g.add(m);
      }
      const ox = (Math.random() - 0.5) * 190;
      const oz = (Math.random() - 0.5) * 190;
      const oy = 32 + Math.random() * 18;
      g.position.set(ox, oy, oz);
      this.cloudGroup.add(g);
      this.cloudItems.push({
        group: g,
        speed: 0.9 + Math.random() * 1.1,
        offsetX: ox,
        offsetZ: oz,
      });
    }
    this.scene.add(this.cloudGroup);
  }

  private initParticles(): void {
    // Small smooth rounded earth dust specks
    const pGeo = new THREE.SphereGeometry(0.11, 8, 6);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xc9885b,
      transparent: true,
      opacity: 0.68,
    });
    this.poolGeos.push(pGeo);
    this.poolMats.push(pMat);

    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        gravity: 7.5,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private spawnDust(x: number, y: number, z: number, count: number, speed = 1.8, scale = 0.85): void {
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        const angle = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.65) * speed;
        p.active = true;
        p.x = x + (Math.random() - 0.5) * 0.5;
        p.y = y + Math.random() * 0.12;
        p.z = z + (Math.random() - 0.5) * 0.5;
        p.vx = Math.cos(angle) * spd;
        p.vy = 0.65 + Math.random() * spd * 0.55;
        p.vz = Math.sin(angle) * spd;
        p.scale = scale * (0.65 + Math.random() * 0.6);
        p.life = 0;
        p.maxLife = 0.3 + Math.random() * 0.22;
        p.gravity = 7.0;
        spawned++;
      }
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public triggerJump(): void {
    this.audio.unlock();
    this.input.jumpBuffered = 0.16;
  }

  public toggleSprint(): void {
    this.audio.unlock();
    this.input.sprintToggled = !this.input.sprintToggled;
    if (this.input.sprintToggled) {
      this.input.crouchToggled = false;
    }
    this.emitHud();
  }

  public toggleCrouch(): void {
    this.audio.unlock();
    this.input.crouchToggled = !this.input.crouchToggled;
    if (this.input.crouchToggled) {
      this.input.sprintToggled = false;
    }
    this.audio.playCrouchToggle(this.input.crouchToggled);
    this.emitHud();
  }

  public toggleDoor(): void {
    if (this.house?.isNearDoor(this.px, this.pz)) {
      this.audio.unlock();
      const opened = this.house.toggleDoor();
      this.audio.playDoorToggle(opened);
      this.emitHud();
      return;
    }
    if (this.rumahPakRt?.isNearDoor(this.px, this.pz)) {
      this.audio.unlock();
      const opened = this.rumahPakRt.toggleDoor();
      this.audio.playDoorToggle(opened);
      this.emitHud();
    }
  }

  public setTimeOfDay(period: DayPeriod): void {
    const targetHour = TIME_PRESET_HOURS[period];
    this.dayTime = getProgressFromClockHour(targetHour) * DAY_DURATION_SEC;
    this.updateSkyCycle(0);
    // Sync lamps, village lights, and all 3D wall clocks immediately
    this.warung?.update(0, this.elapsedTime, this.lampFactor, this.clockHour);
    this.house?.update(0, this.lampFactor, this.clockHour);
    this.posRonda?.update(0, this.elapsedTime, this.lampFactor);
    this.rumahPakRt?.update(0, this.lampFactor, this.clockHour);
    this.warung24?.update(0, this.elapsedTime, this.lampFactor, this.clockHour);
    this.emitHud(true);
  }

  private getClockHour(progress: number): number {
    return getClockHourFromProgress(progress);
  }

  private getDayPeriod(progress: number): DayPeriod {
    return getDayPeriodFromHour(this.getClockHour(progress));
  }

  private updateSkyCycle(dt: number): void {
    this.dayTime = (this.dayTime + dt) % DAY_DURATION_SEC;
    const p = this.dayTime / DAY_DURATION_SEC;
    this.clockHour = this.getClockHour(p);
    // Strict automatic village lamp timer: ON at 18:00, OFF at 07:00!
    this.lampFactor = this.clockHour >= 18 || this.clockHour < 7 ? 1 : 0;

    let k0 = SKY_KEYS[0];
    let k1 = SKY_KEYS[SKY_KEYS.length - 1];
    for (let i = 0; i < SKY_KEYS.length - 1; i++) {
      if (p >= SKY_KEYS[i].t && p <= SKY_KEYS[i + 1].t) {
        k0 = SKY_KEYS[i];
        k1 = SKY_KEYS[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, k1.t - k0.t);
    const t = THREE.MathUtils.smoothstep(p, k0.t, k0.t + span);

    _tmpColorA.setHex(k0.top).lerp(_tmpColorB.setHex(k1.top), t);
    this.skyMat.uniforms.uTopColor.value.copy(_tmpColorA);

    _tmpColorA.setHex(k0.mid).lerp(_tmpColorB.setHex(k1.mid), t);
    this.skyMat.uniforms.uMidColor.value.copy(_tmpColorA);

    _tmpColorA.setHex(k0.hor).lerp(_tmpColorB.setHex(k1.hor), t);
    this.skyMat.uniforms.uHorizonColor.value.copy(_tmpColorA);

    _tmpColorC.setHex(k0.fog).lerp(_tmpColorB.setHex(k1.fog), t);
    this.fog.color.copy(_tmpColorC);
    this.fog.density = THREE.MathUtils.lerp(k0.fogD, k1.fogD, t);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_tmpColorC);
    }

    this.skyMesh.position.set(this.px, 0, this.pz);

    // Physical 24-hour sun arc: rises East at 06:00, zenith at 12:00, sets West at 18:00, nadir at 00:00
    const sunAngle = ((this.clockHour - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunHoriz = Math.cos(sunAngle);
    const sunLocalX = sunHoriz * 155;
    const sunLocalY = sunElev * 124;
    const sunLocalZ = -110;

    this.sunDisc.position.set(this.px + sunLocalX, Math.max(-36, sunLocalY), this.pz + sunLocalZ);
    this.sunDisc.visible = sunElev > -0.14;
    this.sunDisc.lookAt(this.px, this.py, this.pz);
    _tmpColorA.setHex(k0.sun).lerp(_tmpColorB.setHex(k1.sun), t);
    this.sunDiscMat.color.copy(_tmpColorA);

    // Atmospheric solar scatter glow around sun direction (strongest at sunrise & sunset)
    this.skyMat.uniforms.uSunDir.value.set(sunLocalX, sunLocalY, sunLocalZ).normalize();
    this.skyMat.uniforms.uSunGlowColor.value.copy(_tmpColorA);
    const horizonGlowBoost = 1 - THREE.MathUtils.clamp(Math.abs(sunElev) * 1.4, 0, 1);
    const daylightVis = THREE.MathUtils.clamp((sunElev + 0.14) / 0.28, 0, 1);
    this.skyMat.uniforms.uSunGlowStrength.value = daylightVis * (0.22 + horizonGlowBoost * 0.42);

    // Moon sits opposite the sun: rises at 18:00, peaks at 00:00, sets at 06:00
    const moonX = this.px - sunHoriz * 155;
    const moonY = Math.max(-36, -sunElev * 124);
    const moonZ = this.pz - 110;
    this.moonDisc.position.set(moonX, moonY, moonZ);
    this.moonDisc.visible = -sunElev > -0.12;
    this.moonDisc.lookAt(this.px, this.py, this.pz);
    this.moonHalo.position.set(moonX, moonY, moonZ);
    this.moonHalo.visible = this.moonDisc.visible;
    this.moonHalo.lookAt(this.px, this.py, this.pz);

    const starOpacity = THREE.MathUtils.clamp((-sunElev + 0.04) * 1.85, 0, 0.96);
    this.nightFactor = starOpacity;
    this.moonHaloMat.opacity = THREE.MathUtils.clamp(starOpacity * 1.05, 0, 0.92);
    (this.stars.material as THREE.PointsMaterial).opacity = starOpacity;
    this.stars.position.set(this.px, 0, this.pz);

    // Dim clouds smoothly at night and catch warm peach/amber tint at sunrise & sunset
    const sunsetTint = daylightVis * horizonGlowBoost;
    _tmpColorA.setHex(0xffffff).lerp(_tmpColorB.setHex(0xffc99e), sunsetTint * 0.55);
    _tmpColorA.lerp(_tmpColorB.setHex(0x132036), starOpacity);
    this.cloudMat.color.copy(_tmpColorA);
    this.cloudMat.opacity = THREE.MathUtils.lerp(0.92, 0.36, starOpacity);

    // Align directional key directly with the visible Sun by day and visible Moon by night!
    const isNight = sunElev < 0;
    const lightDirX = isNight ? -sunHoriz : sunHoriz;
    const lightElev = isNight ? Math.max(0.28, -sunElev) : Math.max(0.24, sunElev);
    this.sunLight.position.set(this.px + lightDirX * 32, this.py + lightElev * 42 + 8, this.pz - 22);
    this.sunLight.target.position.set(this.px, this.py, this.pz);
    this.sunLight.target.updateMatrixWorld();

    this.sunLight.color.setHex(k0.sun).lerp(_tmpColorB.setHex(k1.sun), t);
    this.sunLight.intensity = THREE.MathUtils.lerp(k0.sunI, k1.sunI, t);
    this.hemiLight.color.setHex(k0.hemiSky).lerp(_tmpColorB.setHex(k1.hemiSky), t);
    this.hemiLight.groundColor.setHex(k0.hemiGnd).lerp(_tmpColorB.setHex(k1.hemiGnd), t);
    this.hemiLight.intensity = THREE.MathUtils.lerp(k0.hemiI, k1.hemiI, t);

    for (const c of this.cloudItems) {
      c.offsetX += c.speed * dt;
      if (c.offsetX > 96) c.offsetX = -96;
      c.group.position.x = this.px + c.offsetX;
      c.group.position.z = this.pz + c.offsetZ;
    }
  }

  private updatePlayer(dt: number): void {
    let kx = (this.input.keyRight ? 1 : 0) - (this.input.keyLeft ? 1 : 0);
    let ky = (this.input.keyForward ? 1 : 0) - (this.input.keyBack ? 1 : 0);
    const kLen = Math.hypot(kx, ky);
    if (kLen > 1) {
      kx /= kLen;
      ky /= kLen;
    }

    let inX = this.input.joyActive ? this.input.joyX : kx;
    let inY = this.input.joyActive ? this.input.joyY : ky;
    const inLen = Math.hypot(inX, inY);
    if (inLen > 1) {
      inX /= inLen;
      inY /= inLen;
    }
    this.input.moveX = inX;
    this.input.moveY = inY;

    if (this.input.camYawDelta !== 0 || this.input.camPitchDelta !== 0) {
      this.camYaw -= this.input.camYawDelta;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - this.input.camPitchDelta, -1.18, 1.18);
      this.input.camYawDelta = 0;
      this.input.camPitchDelta = 0;
    }

    this.isCrouching = this.input.crouchHeld || this.input.crouchToggled || this.input.keyCrouch;
    const wantSprint = !this.isCrouching && (this.input.sprintHeld || this.input.sprintToggled || this.input.keySprint);
    this.isSprinting = wantSprint && inLen > 0.1;

    const forwardX = -Math.sin(this.camYaw);
    const forwardZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    const worldDirX = rightX * inX + forwardX * inY;
    const worldDirZ = rightZ * inX + forwardZ * inY;
    const maxSpeed = this.isCrouching ? 3.2 : this.isSprinting ? 10.2 : 5.8;

    const accel = this.isGrounded ? 13 : 5.5;
    this.vx = THREE.MathUtils.damp(this.vx, worldDirX * maxSpeed, accel, dt);
    this.vz = THREE.MathUtils.damp(this.vz, worldDirZ * maxSpeed, accel, dt);

    // Move and resolve exact circle-vs-AABB collisions against the Warung SATE
    this.px += this.vx * dt;
    this.pz += this.vz * dt;
    this.resolveCollisions();

    if (this.isGrounded) {
      this.coyoteTimer = 0.14;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.input.jumpBuffered > 0) {
      this.input.jumpBuffered = Math.max(0, this.input.jumpBuffered - dt);
      if (this.coyoteTimer > 0) {
        this.vy = this.isCrouching ? 7.8 : 9.1;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.input.jumpBuffered = 0;
        this.audio.playJump();
        this.spawnDust(this.px, this.py + 0.08, this.pz, 4, 1.6, 0.8);
      }
    }

    // Walkable elevated plinth floor inside the Warung SATE + smooth lowland terrain outside
    const gnd = this.getWalkableGroundY(this.px, this.pz);
    if (!this.isGrounded || this.py > gnd + 0.04) {
      this.vy -= 23.5 * dt;
      this.py += this.vy * dt;

      // Prevent jumping straight through either the Warung SATE or Rumah ceiling!
      const eyeH = this.isCrouching ? 0.88 : 1.62;
      if (this.warung.isInsideFootprint(this.px, this.pz)) {
        const maxFeetY = this.warung.baseY + WARUNG_PLACEMENT.ceilingBottomOffset - eyeH + 0.12;
        if (this.py > maxFeetY && this.vy > 0) {
          this.py = maxFeetY;
          this.vy = 0;
        }
      } else if (this.house.isInsideFootprint(this.px, this.pz)) {
        const maxFeetY = this.house.baseY + HOUSE_PLACEMENT.ceilingBottomOffset - eyeH + 0.12;
        if (this.py > maxFeetY && this.vy > 0) {
          this.py = maxFeetY;
          this.vy = 0;
        }
      } else if (this.posRonda.isInsideFootprint(this.px, this.pz)) {
        const maxFeetY = this.posRonda.baseY + POS_RONDA_PLACEMENT.ceilingBottomOffset - eyeH + 0.12;
        if (this.py > maxFeetY && this.vy > 0) {
          this.py = maxFeetY;
          this.vy = 0;
        }
      } else if (this.rumahPakRt.isInsideFootprint(this.px, this.pz)) {
        const maxFeetY = this.rumahPakRt.baseY + RUMAH_PAK_RT_PLACEMENT.ceilingBottomOffset - eyeH + 0.12;
        if (this.py > maxFeetY && this.vy > 0) {
          this.py = maxFeetY;
          this.vy = 0;
        }
      } else if (this.warung24.isInsideFootprint(this.px, this.pz)) {
        const maxFeetY = this.warung24.baseY + WARUNG_24_PLACEMENT.ceilingBottomOffset - eyeH + 0.12;
        if (this.py > maxFeetY && this.vy > 0) {
          this.py = maxFeetY;
          this.vy = 0;
        }
      }

      if (this.py <= gnd) {
        const impactVel = Math.abs(this.vy);
        this.py = gnd;
        if (!this.isGrounded && impactVel > 2.5) {
          this.landDip = Math.min(0.24, impactVel * 0.018);
          this.audio.playLand(impactVel / 14);
          this.spawnDust(this.px, this.py + 0.08, this.pz, 5, 2.0, 0.82);
        }
        this.vy = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }
    } else {
      // Smooth step up/down onto the tiled Warung plinth with zero snap glitch
      this.py = THREE.MathUtils.damp(this.py, gnd, 18, dt);
      this.isGrounded = true;
    }

    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (this.isGrounded && horizSpeed > 0.6) {
      const rate = this.isCrouching ? 5.6 : this.isSprinting ? 12.2 : 8.2;
      this.bobPhase += dt * rate;
      this.bobAmount = THREE.MathUtils.damp(this.bobAmount, this.isSprinting ? 0.072 : this.isCrouching ? 0.026 : 0.042, 10, dt);

      this.stepAccum += horizSpeed * dt;
      const stepDist = this.isSprinting ? 2.2 : this.isCrouching ? 1.5 : 1.9;
      if (this.stepAccum >= stepDist) {
        this.stepAccum = 0;
        this.audio.playStep(this.isSprinting, this.isCrouching);
      }
    } else {
      this.bobAmount = THREE.MathUtils.damp(this.bobAmount, 0, 10, dt);
    }

    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 12, dt);
    this.terrain.updateCenter(this.px, this.pz);
  }

  private updateCamera(dt: number): void {
    const targetEye = this.isCrouching ? 0.88 : 1.62;
    this.eyeHeightCurrent = THREE.MathUtils.damp(this.eyeHeightCurrent, targetEye, 12, dt);

    const bobY = Math.sin(this.bobPhase) * this.bobAmount;
    const bobX = Math.cos(this.bobPhase * 0.5) * this.bobAmount * 0.4;

    const targetFov = this.isSprinting ? 74 : this.isCrouching ? 65 : 68;
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    this.camera.position.set(
      this.px + rightX * bobX,
      this.py + this.eyeHeightCurrent + bobY - this.landDip,
      this.pz + rightZ * bobX
    );
    this.camera.rotation.set(this.camPitch, this.camYaw, 0, 'YXZ');
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const gnd = groundHeightAt(p.x, p.z);
      if (p.y < gnd + 0.05) {
        p.y = gnd + 0.05;
        p.vy *= -0.2;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const fade = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.scale * fade);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private emitHud(force = false): void {
    const dayProgress = this.dayTime / DAY_DURATION_SEC;
    const dayPeriod = this.getDayPeriod(dayProgress);
    const clockText = formatClockText(this.clockHour);
    const muted = this.audio.isMuted();
    const nearHouseDoor = this.house ? this.house.isNearDoor(this.px, this.pz) : false;
    const nearRtDoor = this.rumahPakRt ? this.rumahPakRt.isNearDoor(this.px, this.pz) : false;
    const nearDoor = nearHouseDoor || nearRtDoor;
    const doorOpen = nearHouseDoor
      ? this.house.isDoorOpen()
      : nearRtDoor
        ? this.rumahPakRt.isDoorOpen()
        : false;
    const rx = Math.round(this.px * 10) / 10;
    const ry = Math.round(this.py * 10) / 10;
    const rz = Math.round(this.pz * 10) / 10;
    const jx = Math.round(this.input.moveX * 20) / 20;
    const jy = Math.round(this.input.moveY * 20) / 20;

    const key = `${muted}|${dayPeriod}|${clockText}|${this.isCrouching}|${this.isSprinting}|${this.input.sprintToggled}|${this.input.crouchToggled}|${this.isGrounded}|${nearDoor}|${doorOpen}|${rx}|${ry}|${rz}|${jx}|${jy}|${this.webglUnavailable}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.onHudUpdate({
      muted,
      dayPeriod,
      dayProgress,
      clockText,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      sprintToggled: this.input.sprintToggled,
      crouchToggled: this.input.crouchToggled,
      isGrounded: this.isGrounded,
      joyVisualX: this.input.moveX,
      joyVisualY: this.input.moveY,
      nearDoor,
      doorOpen,
      posX: rx,
      posY: ry,
      posZ: rz,
      webglUnavailable: this.webglUnavailable,
    });
  }

  private afterDraw(cb: () => void): void {
    if (!this.renderer || this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private getWalkableGroundY(wx: number, wz: number): number {
    let best = groundHeightAt(wx, wz);
    if (this.warung.isInsideFootprint(wx, wz)) {
      best = Math.max(best, this.warung.baseY + WARUNG_PLACEMENT.floorTopOffset);
    }
    if (this.house.isInsideFootprint(wx, wz)) {
      best = Math.max(best, this.house.baseY + HOUSE_PLACEMENT.floorTopOffset);
    } else if (
      Math.abs(wx - (this.house.baseX - 0.03)) <= 0.82 &&
      wz > this.house.baseZ + 2.7 &&
      wz <= this.house.baseZ + 3.45
    ) {
      // Smooth porch step right in front of the house door
      best = Math.max(best, this.house.baseY + HOUSE_PLACEMENT.floorTopOffset * 0.52);
    }
    if (this.posRonda.isInsideFootprint(wx, wz)) {
      best = Math.max(best, this.posRonda.baseY + POS_RONDA_PLACEMENT.floorTopOffset);
    } else if (
      Math.abs(wx - this.posRonda.baseX) <= 0.94 &&
      wz > this.posRonda.baseZ + POS_RONDA_PLACEMENT.halfD - 0.04 &&
      wz <= this.posRonda.baseZ + POS_RONDA_PLACEMENT.halfD + 0.56
    ) {
      // Smooth front entry step into the Pos Ronda deck
      best = Math.max(best, this.posRonda.baseY + POS_RONDA_PLACEMENT.floorTopOffset * 0.52);
    }
    if (this.rumahPakRt.isInsideFootprint(wx, wz)) {
      best = Math.max(best, this.rumahPakRt.baseY + RUMAH_PAK_RT_PLACEMENT.floorTopOffset);
    } else if (
      Math.abs(wx - (this.rumahPakRt.baseX - 2.2)) <= 1.15 &&
      wz < this.rumahPakRt.baseZ - RUMAH_PAK_RT_PLACEMENT.halfD - 2.05 &&
      wz >= this.rumahPakRt.baseZ - RUMAH_PAK_RT_PLACEMENT.halfD - 2.75
    ) {
      // Smooth front entry step into Rumah Pak RT porch
      best = Math.max(best, this.rumahPakRt.baseY + RUMAH_PAK_RT_PLACEMENT.floorTopOffset * 0.5);
    }
    if (this.warung24.isInsideFootprint(wx, wz)) {
      best = Math.max(best, this.warung24.baseY + WARUNG_24_PLACEMENT.floorTopOffset);
    }
    return best;
  }

  /**
   * Robust zero-allocation iterative circle-vs-AABB collision solver across
   * Warung SATE, Rumah Minimalis (including dynamic openable front door), and Pos Ronda.
   */
  private resolveColliderList(list: { minX: number; maxX: number; minZ: number; maxZ: number; topY: number }[], radius: number): void {
    const radiusSq = radius * radius;
    for (let i = 0; i < list.length; i++) {
      const box = list[i];
      if (this.py > box.topY + 0.05) continue;

      const closestX = THREE.MathUtils.clamp(this.px, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(this.pz, box.minZ, box.maxZ);
      const dx = this.px - closestX;
      const dz = this.pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radiusSq) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          this.px += (dx / dist) * push;
          this.pz += (dz / dist) * push;
        } else {
          const left = Math.abs(this.px - box.minX);
          const right = Math.abs(box.maxX - this.px);
          const back = Math.abs(this.pz - box.minZ);
          const front = Math.abs(box.maxZ - this.pz);
          const m = Math.min(left, right, back, front);
          if (m === left) this.px = box.minX - radius;
          else if (m === right) this.px = box.maxX + radius;
          else if (m === back) this.pz = box.minZ - radius;
          else this.pz = box.maxZ + radius;
        }
      }
    }
  }

  private resolveCollisions(): void {
    const radius = 0.38;
    const houseColliders = this.house.getActiveColliders();
    const rtColliders = this.rumahPakRt.getActiveColliders();
    for (let iter = 0; iter < 4; iter++) {
      this.resolveColliderList(this.warung.colliders, radius);
      this.resolveColliderList(houseColliders, radius);
      this.resolveColliderList(this.posRonda.colliders, radius);
      this.resolveColliderList(this.trees.colliders, radius);
      this.resolveColliderList(rtColliders, radius);
      this.resolveColliderList(this.warung24.colliders, radius);
      this.resolveColliderList([this.npc.collider], radius);
    }

    // Hard world-space clamp inside the bamboo perimeter fence (100% impossible to clip or jump out!)
    const pad = 0.62;
    const minX = WORLD_BOUNDS.minX + pad;
    const maxX = WORLD_BOUNDS.maxX - pad;
    const minZ = WORLD_BOUNDS.minZ + pad;
    const maxZ = WORLD_BOUNDS.maxZ - pad;
    if (this.px < minX) {
      this.px = minX;
      if (this.vx < 0) this.vx = 0;
    } else if (this.px > maxX) {
      this.px = maxX;
      if (this.vx > 0) this.vx = 0;
    }
    if (this.pz < minZ) {
      this.pz = minZ;
      if (this.vz < 0) this.vz = 0;
    } else if (this.pz > maxZ) {
      this.pz = maxZ;
      if (this.vz > 0) this.vz = 0;
    }
  }

  private updateAdaptiveResolution(rawDt: number): void {
    if (this.isSoftwareGl || !this.renderer) return;
    if (rawDt <= 0 || rawDt > 0.25) return;
    this.fpsAccumTime += rawDt;
    this.fpsAccumFrames += 1;
    if (this.fpsAccumTime < 1.2) return;

    const avgFps = this.fpsAccumFrames / this.fpsAccumTime;
    this.fpsAccumTime = 0;
    this.fpsAccumFrames = 0;

    let next = this.currentPixelRatio;
    if (avgFps < 42 && next > 0.85) {
      next = Math.max(0.85, Math.round((next - 0.15) * 20) / 20);
    } else if (avgFps > 56 && next < this.maxPixelRatio) {
      next = Math.min(this.maxPixelRatio, Math.round((next + 0.1) * 20) / 20);
    }
    if (Math.abs(next - this.currentPixelRatio) > 0.04) {
      this.currentPixelRatio = next;
      this.renderer.setPixelRatio(next);
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const rawDt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (!this.contextLost && this.renderer) {
      this.updateAdaptiveResolution(rawDt);
      this.elapsedTime += dt;
      this.updateSkyCycle(dt);
      this.updatePlayer(dt);
      this.warung.update(dt, this.elapsedTime, this.lampFactor, this.clockHour);
      this.house.update(dt, this.lampFactor, this.clockHour);
      this.posRonda.update(dt, this.elapsedTime, this.lampFactor);
      this.rumahPakRt.update(dt, this.lampFactor, this.clockHour);
      this.warung24.update(dt, this.elapsedTime, this.lampFactor, this.clockHour);
      this.npc.update(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private bindResize(): void {
    this.resizeObserver = new ResizeObserver(() => {
      if (!this.renderer || this.disposed) return;
      const w = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
      const h = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this.resizeObserver.observe(this.mountEl);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.audio.dispose();

    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener('webglcontextlost', this.handleContextLost);
      canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
      canvas.remove();
      this.renderer.dispose();
    }

    this.terrain?.dispose();
    this.road?.dispose();
    this.warung?.dispose();
    this.house?.dispose();
    this.posRonda?.dispose();
    this.trees?.dispose();
    this.fence?.dispose();
    this.rumahPakRt?.dispose();
    this.warung24?.dispose();
    this.npc?.dispose();
    this.textures?.dispose();
    this.moonGlowTex?.dispose();
    this.poolGeos.forEach((g) => g.dispose());
    this.poolMats.forEach((m) => m.dispose());
  }
}
