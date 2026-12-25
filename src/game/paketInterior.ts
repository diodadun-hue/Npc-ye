import * as THREE from 'three';

/**
 * Lightweight, zero-dependency loader for Paket_Interior_Rumah_Modern_3D_Lengkap_711d49f5.json.
 *
 * Optimizations ("ringankan"):
 * - Module-level single cached parse promise so JSON/base64 is decoded once.
 * - Uses lightweight MeshLambertMaterial (matching the game engine's lighting pipeline)
 *   instead of heavy PBR MeshStandardMaterial + PMREM overhead.
 * - Shares decoded embedded textures and materials across all 14 furniture objects.
 * - Splits node 09_AC_Dinding_Standing_Lamp cleanly into 09_AC_Dinding and 09_Standing_Lamp.
 * - Normalizes every object's pivot strictly to bottom-center (cx, minY, cz) for flush grounding.
 */

export const PAKET_INTERIOR_URL = '/assets/aistudio/Paket_Interior_Rumah_Modern_3D_Lengkap_711d49f5.json';

interface GltfAccessor {
  bufferView: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4';
  min?: number[];
  max?: number[];
}

interface GltfBufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
}

interface GltfPrimitive {
  attributes: {
    POSITION: number;
    NORMAL?: number;
    TEXCOORD_0?: number;
  };
  indices?: number;
  material?: number;
}

interface GltfMaterial {
  name?: string;
  alphaMode?: string;
  emissiveFactor?: [number, number, number];
  doubleSided?: boolean;
  pbrMetallicRoughness?: {
    baseColorFactor?: [number, number, number, number];
    baseColorTexture?: { index: number };
    metallicFactor?: number;
    roughnessFactor?: number;
  };
}

interface GltfDocument {
  buffers: { uri: string; byteLength: number }[];
  bufferViews: GltfBufferView[];
  accessors: GltfAccessor[];
  images?: { uri: string; mimeType?: string }[];
  textures?: { source: number }[];
  materials?: GltfMaterial[];
  meshes: { name: string; primitives: GltfPrimitive[] }[];
  nodes: { name: string; mesh: number }[];
}

export interface LoadedPaketInterior {
  /** Map of normalized node id -> bottom-center-pivoted THREE.Group (clone-safe via share) */
  items: Map<string, THREE.Group>;
  /** Owned GPU resources for deterministic disposal */
  dispose: () => void;
}

function decodeBase64ToBytes(dataUri: string): Uint8Array {
  const comma = dataUri.indexOf(',');
  const b64 = comma >= 0 ? dataUri.slice(comma + 1) : dataUri;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function componentCount(type: GltfAccessor['type']): number {
  switch (type) {
    case 'VEC2':
      return 2;
    case 'VEC3':
      return 3;
    case 'VEC4':
      return 4;
    default:
      return 1;
  }
}

function readFloatArray(doc: GltfDocument, bytes: Uint8Array, accIdx: number): Float32Array {
  const acc = doc.accessors[accIdx];
  const bv = doc.bufferViews[acc.bufferView];
  const offset = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const count = acc.count * componentCount(acc.type);
  const ab = bytes.buffer.slice(bytes.byteOffset + offset, bytes.byteOffset + offset + count * 4);
  return new Float32Array(ab);
}

function readIndexArray(doc: GltfDocument, bytes: Uint8Array, accIdx: number): Uint16Array | Uint32Array {
  const acc = doc.accessors[accIdx];
  const bv = doc.bufferViews[acc.bufferView];
  const offset = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  if (acc.componentType === 5123) {
    const ab = bytes.buffer.slice(bytes.byteOffset + offset, bytes.byteOffset + offset + acc.count * 2);
    return new Uint16Array(ab);
  }
  if (acc.componentType === 5125) {
    const ab = bytes.buffer.slice(bytes.byteOffset + offset, bytes.byteOffset + offset + acc.count * 4);
    return new Uint32Array(ab);
  }
  // Fallback for UNSIGNED_BYTE (5121)
  const out = new Uint16Array(acc.count);
  for (let i = 0; i < acc.count; i++) out[i] = bytes[offset + i];
  return out;
}

function buildGeometryFromPrimitive(
  doc: GltfDocument,
  bytes: Uint8Array,
  prim: GltfPrimitive,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const pos = readFloatArray(doc, bytes, prim.attributes.POSITION);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

  if (prim.attributes.NORMAL !== undefined) {
    geo.setAttribute('normal', new THREE.BufferAttribute(readFloatArray(doc, bytes, prim.attributes.NORMAL), 3));
  } else {
    geo.computeVertexNormals();
  }

  if (prim.attributes.TEXCOORD_0 !== undefined) {
    geo.setAttribute('uv', new THREE.BufferAttribute(readFloatArray(doc, bytes, prim.attributes.TEXCOORD_0), 2));
  }

  if (prim.indices !== undefined) {
    const idx = readIndexArray(doc, bytes, prim.indices);
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  return geo;
}

/** Split an indexed primitive's triangles into two lightweight BufferGeometries by triangle centroid X threshold. */
function splitGeometryByX(
  src: THREE.BufferGeometry,
  thresholdX: number,
): { left: THREE.BufferGeometry | null; right: THREE.BufferGeometry | null } {
  const pos = src.getAttribute('position') as THREE.BufferAttribute;
  const norm = src.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uv = src.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const index = src.getIndex();

  const buildSubset = (keepLeft: boolean): THREE.BufferGeometry | null => {
    const outPos: number[] = [];
    const outNorm: number[] = [];
    const outUv: number[] = [];
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);

    for (let t = 0; t < triCount; t++) {
      const a = index ? index.getX(t * 3) : t * 3;
      const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
      if (keepLeft ? cx < thresholdX : cx >= thresholdX) {
        for (const v of [a, b, c]) {
          outPos.push(pos.getX(v), pos.getY(v), pos.getZ(v));
          if (norm) outNorm.push(norm.getX(v), norm.getY(v), norm.getZ(v));
          if (uv) outUv.push(uv.getX(v), uv.getY(v));
        }
      }
    }
    if (outPos.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
    if (norm && outNorm.length === outPos.length) {
      g.setAttribute('normal', new THREE.Float32BufferAttribute(outNorm, 3));
    } else {
      g.computeVertexNormals();
    }
    if (uv && outUv.length > 0) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
    }
    return g;
  };

  return {
    left: buildSubset(true),
    right: buildSubset(false),
  };
}

/** Shift every mesh inside group so group's bounding box bottom-center sits at (0, 0, 0). */
function normalizePivotBottomCenter(group: THREE.Group): void {
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  group.children.forEach((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.computeBoundingBox();
      if (child.geometry.boundingBox) {
        tmp.copy(child.geometry.boundingBox).translate(child.position);
        box.union(tmp);
      }
    }
  });
  if (box.isEmpty()) return;
  const cx = (box.min.x + box.max.x) * 0.5;
  const cz = (box.min.z + box.max.z) * 0.5;
  const minY = box.min.y;
  group.children.forEach((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.translate(-cx, -minY, -cz);
      child.geometry.computeBoundingBox();
      child.geometry.computeBoundingSphere();
      child.matrixAutoUpdate = false;
      child.updateMatrix();
    }
  });
}

function makeMaterial(
  matDef: GltfMaterial | undefined,
  textures: THREE.Texture[],
): THREE.Material {
  if (!matDef) {
    return new THREE.MeshLambertMaterial({ color: 0xd0d0d0 });
  }
  const name = matDef.name ?? '';
  const pbr = matDef.pbrMetallicRoughness;
  const cf = pbr?.baseColorFactor ?? [1, 1, 1, 1];
  const color = new THREE.Color().setRGB(cf[0], cf[1], cf[2]);
  const texIdx = pbr?.baseColorTexture?.index;
  const map = texIdx !== undefined ? textures[texIdx] : undefined;

  // Lightweight unlit materials for glowing gas flames and sleek dark LED screen
  if (name === 'ApiGasBiru') {
    return new THREE.MeshBasicMaterial({ color: 0x38b6ff, side: THREE.DoubleSide });
  }
  if (name === 'LayarLED') {
    return new THREE.MeshLambertMaterial({
      color: 0x101824,
      emissive: new THREE.Color(0x0b1628),
      emissiveIntensity: 0.9,
      side: THREE.DoubleSide,
    });
  }
  if (name === 'KacaCermin') {
    return new THREE.MeshLambertMaterial({
      color: 0xd4e6f0,
      emissive: new THREE.Color(0x1f303a),
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    });
  }
  if (matDef.alphaMode === 'BLEND' || cf[3] < 0.99) {
    return new THREE.MeshLambertMaterial({
      color,
      transparent: true,
      opacity: cf[3],
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  // Only include map when present so Three.js never warns about undefined map,
  // and use DoubleSide so curved cylinders (faucets, teapot, fan guard) shade solidly.
  const params: THREE.MeshLambertMaterialParameters = {
    color: map ? 0xffffff : color,
    side: THREE.DoubleSide,
  };
  if (map) params.map = map;
  return new THREE.MeshLambertMaterial(params);
}

let cachedDocPromise: Promise<GltfDocument> | null = null;

function fetchDocument(url: string): Promise<GltfDocument> {
  if (!cachedDocPromise) {
    cachedDocPromise = fetch(url).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
      return res.json() as Promise<GltfDocument>;
    });
  }
  return cachedDocPromise;
}

export async function loadPaketInterior(maxAniso = 4): Promise<LoadedPaketInterior> {
  const doc = await fetchDocument(PAKET_INTERIOR_URL);
  const binBytes = decodeBase64ToBytes(doc.buffers[0].uri);

  const ownedTextures: THREE.Texture[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const ownedGeometries: THREE.BufferGeometry[] = [];

  // Load 3 shared embedded base64 JPEG textures using native Image + Texture (zero extra loaders)
  const texLoader = new THREE.TextureLoader();
  const images = doc.images ?? [];
  const texturesByImage: THREE.Texture[] = images.map((img) => {
    const tex = texLoader.load(img.uri);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.flipY = false; // glTF UV origin is top-left!
    tex.anisotropy = Math.min(maxAniso, 4);
    tex.needsUpdate = true;
    ownedTextures.push(tex);
    return tex;
  });

  const gltfTextures: THREE.Texture[] = (doc.textures ?? []).map((t) => texturesByImage[t.source]);
  const materials: THREE.Material[] = (doc.materials ?? []).map((m) => {
    const mat = makeMaterial(m, gltfTextures);
    ownedMaterials.push(mat);
    return mat;
  });

  const items = new Map<string, THREE.Group>();

  const fanGuardMat = new THREE.MeshLambertMaterial({ color: 0xc7ced6, side: THREE.FrontSide });
  ownedMaterials.push(fanGuardMat);

  for (const node of doc.nodes) {
    const meshDef = doc.meshes[node.mesh];

    // Split 09_AC_Dinding_Standing_Lamp cleanly into wall AC unit & floor standing lamp
    if (node.name === '09_AC_Dinding_Standing_Lamp') {
      const acGroup = new THREE.Group();
      acGroup.name = '09_AC_Dinding';
      const lampGroup = new THREE.Group();
      lampGroup.name = '09_Standing_Lamp';

      for (const prim of meshDef.primitives) {
        const mat = prim.material !== undefined ? materials[prim.material] : materials[0];
        const geo = buildGeometryFromPrimitive(doc, binBytes, prim);
        const { left, right } = splitGeometryByX(geo, 3.49);
        geo.dispose();
        if (left) {
          ownedGeometries.push(left);
          const m = new THREE.Mesh(left, mat);
          acGroup.add(m);
        }
        if (right) {
          ownedGeometries.push(right);
          const m = new THREE.Mesh(right, mat);
          lampGroup.add(m);
        }
      }
      normalizePivotBottomCenter(acGroup);
      normalizePivotBottomCenter(lampGroup);
      items.set('09_AC_Dinding', acGroup);
      items.set('09_Standing_Lamp', lampGroup);
      continue;
    }

    const group = new THREE.Group();
    group.name = node.name;
    for (const prim of meshDef.primitives) {
      const matDef = prim.material !== undefined ? doc.materials?.[prim.material] : undefined;
      // Keep the standing fan's solid metal shroud front-culled so the blades & hub stay visible inside the cage
      const mat =
        node.name === '12_Kipas_Angin_Berdiri' && matDef?.name === 'StainlessSteel'
          ? fanGuardMat
          : prim.material !== undefined
            ? materials[prim.material]
            : materials[0];
      const geo = buildGeometryFromPrimitive(doc, binBytes, prim);
      ownedGeometries.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);
    }
    normalizePivotBottomCenter(group);
    items.set(node.name, group);
  }

  return {
    items,
    dispose: () => {
      ownedGeometries.forEach((g) => g.dispose());
      ownedMaterials.forEach((m) => m.dispose());
      ownedTextures.forEach((t) => t.dispose());
    },
  };
}
