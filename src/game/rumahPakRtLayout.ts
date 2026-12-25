/**
 * Pure, framework-free layout specification and collision math for placing
 * the 13 glTF furniture items (with 09 split into wall AC + standing lamp = 14 items)
 * cleanly inside Rumah Pak RT with zero wall clipping, zero overlaps, and clear doorways.
 */

export interface BoundsXZ {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoomSpec {
  id: string;
  bounds: BoundsXZ;
}

export interface FurnitureDimensions {
  /** Width along local X axis (meters) */
  w: number;
  /** Depth along local Z axis (meters) */
  d: number;
  /** Height along local Y axis (meters) */
  h: number;
}

export interface FurniturePlacement {
  /** Node id matching paketInterior.ts map */
  id: string;
  /** Human label for test diagnostics */
  label: string;
  /** Assigned room id */
  room: string;
  /** Intrinsic glTF bounding size after bottom-center pivot normalization */
  dims: FurnitureDimensions;
  /** Local X inside RumahPakRt group */
  x: number;
  /** Local Z inside RumahPakRt group */
  z: number;
  /** Y offset above the room floor surface (0 for floor-grounded items) */
  yOffset: number;
  /** Yaw rotation around Y axis (radians) */
  rotY: number;
  /** Whether the player should collide against this piece */
  solid: boolean;
  /** Whether this piece sits on a wall / surface instead of floor */
  mount: 'floor' | 'wall' | 'surface';
  /** If mount === 'surface', id of the supporting item */
  supportedBy?: string;
}

export interface PlacedAabb extends BoundsXZ {
  id: string;
  label: string;
  room: string;
  minY: number;
  maxY: number;
  solid: boolean;
  mount: 'floor' | 'wall' | 'surface';
  supportedBy?: string;
}

export interface ClearZone extends BoundsXZ {
  id: string;
  label: string;
}

/** Exact inner wall faces of Rumah Pak RT (local coordinates). */
export const RUMAH_PAK_RT_ROOMS: Record<string, RoomSpec> = {
  living: {
    id: 'living',
    bounds: { minX: -5.04, maxX: 1.53, minZ: -3.94, maxZ: 0.33 },
  },
  bedroom1: {
    id: 'bedroom1',
    bounds: { minX: 1.67, maxX: 5.04, minZ: -3.94, maxZ: 0.13 },
  },
  bedroom2: {
    id: 'bedroom2',
    bounds: { minX: 1.67, maxX: 5.04, minZ: 0.27, maxZ: 3.94 },
  },
  kitchen: {
    id: 'kitchen',
    bounds: { minX: -2.23, maxX: 1.53, minZ: 0.47, maxZ: 3.94 },
  },
  bathroom: {
    id: 'bathroom',
    bounds: { minX: -5.04, maxX: -2.37, minZ: 0.47, maxZ: 3.94 },
  },
};

/** Local floor surface height inside Rumah Pak RT (main floor plane is fTop + 0.008). */
export const MAIN_FLOOR_LOCAL_Y = 0.28 + 0.008;
export const BATH_FLOOR_LOCAL_Y = 0.28 + 0.014;
export const CEILING_CLEAR_LOCAL_Y = 2.96; // relative to floor (wallH 3.04 - 0.08)

/** Existing structural fixtures kept inside Rumah Pak RT (for overlap tests). */
export const KEPT_FIXTURES: PlacedAabb[] = [
  {
    id: 'kamar2_bed',
    label: 'Kasur Kamar 2 (existing)',
    room: 'bedroom2',
    minX: 3.60,
    maxX: 4.90,
    minZ: 1.70,
    maxZ: 3.83,
    minY: 0,
    maxY: 0.92,
    solid: true,
    mount: 'floor',
  },
  {
    id: 'bak_mandi',
    label: 'Bak Mandi (existing)',
    room: 'bathroom',
    minX: -5.00,
    maxX: -3.84,
    minZ: 2.97,
    maxZ: 3.91,
    minY: 0,
    maxY: 0.92,
    solid: true,
    mount: 'floor',
  },
  {
    id: 'kloset_duduk',
    label: 'Kloset Duduk (existing)',
    room: 'bathroom',
    minX: -3.33,
    maxX: -2.91,
    minZ: 3.11,
    maxZ: 3.85,
    minY: 0,
    maxY: 0.85,
    solid: true,
    mount: 'floor',
  },
];

/** Doorway & inward front-door swing zones that MUST stay 100% clear. */
export const CLEAR_ZONES: ClearZone[] = [
  { id: 'front_door_swing', label: 'Ayunan pintu depan', minX: -2.80, maxX: -1.60, minZ: -3.94, maxZ: -2.75 },
  { id: 'front_entry_path', label: 'Jalur masuk depan', minX: -2.72, maxX: -1.68, minZ: -3.94, maxZ: -1.20 },
  { id: 'archway', label: 'Lengkungan Ruang Tamu - Dapur', minX: -1.26, maxX: 0.96, minZ: -0.25, maxZ: 0.95 },
  { id: 'kamar1_door', label: 'Pintu Kamar 1', minX: 0.95, maxX: 2.35, minZ: -1.88, maxZ: -0.72 },
  { id: 'kamar2_door', label: 'Pintu Kamar 2', minX: 0.95, maxX: 2.35, minZ: 1.52, maxZ: 2.68 },
  { id: 'bath_door', label: 'Pintu Kamar Mandi', minX: -3.00, maxX: -1.65, minZ: 1.32, maxZ: 2.43 },
];

/**
 * Exact intrinsic dimensions measured from Paket_Interior_Rumah_Modern_3D_Lengkap_711d49f5.json.
 * Note: front of every item faces +Z in glTF (except 07 which is symmetric).
 */
export const PAKET_INTERIOR_LAYOUT: FurniturePlacement[] = [
  // ---- A. RUANG TAMU (Living Room: x -5.04..1.53, z -3.94..0.33) ----
  {
    id: '01_Sofa_L_Meja_Tamu',
    label: 'Sofa L & Meja Tamu Marmer',
    room: 'living',
    dims: { w: 2.20, d: 1.615, h: 0.81 },
    // Right edge at -2.81 cleanly clears front door opening (-2.80..-1.60);
    // back at -2.65 clears inward door swing (-3.94..-2.75) & faces TV straight on (+Z).
    x: -3.91,
    z: -1.8425,
    yOffset: 0,
    rotY: 0,
    solid: true,
    mount: 'floor',
  },
  {
    id: '02_Smart_TV_Rak_Modern',
    label: 'Smart TV & Rak Dinding Oak',
    room: 'living',
    dims: { w: 1.80, d: 0.435, h: 1.09 },
    // Back flush against rear living wall (z = 0.33), facing -Z toward L-sofa.
    // Floating modern TV console mounted 0.25m above floor.
    x: -3.91,
    z: 0.105,
    yOffset: 0.25,
    rotY: Math.PI,
    solid: true,
    mount: 'wall',
  },
  {
    id: '09_AC_Dinding',
    label: 'AC Split Dinding',
    room: 'living',
    dims: { w: 0.86, d: 0.21, h: 0.28 },
    // Centered cleanly high above TV on rear living wall (z = 0.33), facing -Z.
    x: -3.91,
    z: 0.218,
    yOffset: 2.28,
    rotY: Math.PI,
    solid: false,
    mount: 'wall',
  },
  {
    id: '09_Standing_Lamp',
    label: 'Standing Lamp Modern',
    room: 'living',
    dims: { w: 0.30, d: 0.30, h: 1.735 },
    // Grounded cleanly beside the TV console on the solid living room wall.
    x: -2.42,
    z: 0.11,
    yOffset: 0,
    rotY: 0,
    solid: true,
    mount: 'floor',
  },
  {
    id: '10_Rak_Buku_Tanaman',
    label: 'Rak Buku & Tanaman Hias',
    room: 'living',
    dims: { w: 1.345, d: 0.38, h: 1.76 },
    // Flush against east bedroom partition (x = 1.53), solid segment z = -3.94..-1.90.
    x: 1.33,
    z: -2.96,
    yOffset: 0,
    rotY: -Math.PI * 0.5,
    solid: true,
    mount: 'floor',
  },
  {
    id: '12_Kipas_Angin_Berdiri',
    label: 'Kipas Angin Berdiri',
    room: 'living',
    dims: { w: 0.46, d: 0.394, h: 1.348 },
    // Tucked neatly in east living corner between archway and Kamar 1 door, aimed at sofa.
    x: 1.24,
    z: -0.04,
    yOffset: 0,
    rotY: -Math.PI * 0.68,
    solid: true,
    mount: 'floor',
  },

  // ---- B. KAMAR TIDUR 1 (Master: x 1.67..5.04, z -3.94..0.13) ----
  {
    id: '03_Tempat_Tidur_Bantal_Selimut',
    label: 'Tempat Tidur Master & 2 Nakas',
    room: 'bedroom1',
    dims: { w: 2.81, d: 2.125, h: 1.07 },
    // Headboard flush against east exterior wall (x = 5.04), facing -X into room.
    x: 3.9675,
    z: -2.45,
    yOffset: 0,
    rotY: -Math.PI * 0.5,
    solid: true,
    mount: 'floor',
  },
  {
    id: '04_Lemari_Sliding',
    label: 'Lemari Sliding Cermin',
    room: 'bedroom1',
    dims: { w: 1.50, d: 0.64, h: 2.08 },
    // Back flush against Kamar 1/2 divider wall (z = 0.13), mirror doors facing -Z.
    x: 3.92,
    z: -0.20,
    yOffset: 0,
    rotY: Math.PI,
    solid: true,
    mount: 'floor',
  },

  // ---- C. KAMAR TIDUR 2 (Second Bedroom: x 1.67..5.04, z 0.27..3.94) ----
  {
    id: '08_Meja_Kerja_Laptop',
    label: 'Meja Kerja Laptop & Kursi',
    room: 'bedroom2',
    dims: { w: 1.25, d: 1.15, h: 0.98 },
    // Back flush against north divider wall (z = 0.27), facing +Z; clears doorway (z:1.5..2.7).
    x: 2.75,
    z: 0.855,
    yOffset: 0,
    rotY: 0,
    solid: true,
    mount: 'floor',
  },

  // ---- D. DAPUR & RUANG MAKAN (x -2.23..1.53, z 0.47..3.94) ----
  {
    id: '05_Kitchen_Set_Kompor_Keran',
    label: 'Kitchen Set Kompor & Keran',
    room: 'kitchen',
    dims: { w: 2.14, d: 0.67, h: 2.01 },
    // Back flush against south wall (z = 3.94), front facing -Z.
    x: -0.71,
    z: 3.595,
    yOffset: 0,
    rotY: Math.PI,
    solid: true,
    mount: 'floor',
  },
  {
    id: '06_Kulkas_2_Pintu',
    label: 'Kulkas 2 Pintu Stainless',
    room: 'kitchen',
    dims: { w: 0.72, d: 0.725, h: 1.72 },
    // Right beside kitchen set against south wall (z = 3.94), handles facing -Z.
    x: 0.92,
    z: 3.5675,
    yOffset: 0,
    rotY: Math.PI,
    solid: true,
    mount: 'floor',
  },
  {
    id: '07_Meja_Makan_4_Kursi',
    label: 'Meja Makan Oak & 4 Kursi',
    room: 'kitchen',
    dims: { w: 1.40, d: 1.56, h: 0.89 },
    // Centered cleanly between archway, bath door, Kamar 2 door, and kitchen counter.
    x: -0.35,
    z: 1.76,
    yOffset: 0,
    rotY: 0,
    solid: true,
    mount: 'floor',
  },
  {
    id: '11_Teko_Dan_Gelas_Air',
    label: 'Teko & Gelas Air (atas meja makan)',
    room: 'kitchen',
    dims: { w: 0.437, d: 0.232, h: 0.263 },
    // Exact original glTF relationship to 07_Meja_Makan_4_Kursi (top surface y = 0.770).
    x: -0.386,
    z: 1.775,
    yOffset: 0.77,
    rotY: 0,
    solid: false,
    mount: 'surface',
    supportedBy: '07_Meja_Makan_4_Kursi',
  },

  // ---- E. KAMAR MANDI (x -5.04..-2.37, z 0.47..3.94) ----
  {
    id: '13_Wastafel_Keran_Air',
    label: 'Wastafel Kabinet & Keran Air',
    room: 'bathroom',
    dims: { w: 0.72, d: 0.52, h: 1.023 },
    // Faucet wall-edge (-Z) flush against north bathroom wall (z = 0.47), basin facing +Z.
    x: -3.72,
    z: 0.74,
    yOffset: 0,
    rotY: 0,
    solid: true,
    mount: 'floor',
  },
];

/** Compute conservative axis-aligned bounding box for a rotated placement. */
export function getPlacedAabb(item: FurniturePlacement): PlacedAabb {
  const c = Math.abs(Math.cos(item.rotY));
  const s = Math.abs(Math.sin(item.rotY));
  const halfX = (item.dims.w * c + item.dims.d * s) * 0.5;
  const halfZ = (item.dims.w * s + item.dims.d * c) * 0.5;
  return {
    id: item.id,
    label: item.label,
    room: item.room,
    minX: item.x - halfX,
    maxX: item.x + halfX,
    minZ: item.z - halfZ,
    maxZ: item.z + halfZ,
    minY: item.yOffset,
    maxY: item.yOffset + item.dims.h,
    solid: item.solid,
    mount: item.mount,
    supportedBy: item.supportedBy,
  };
}

export function aabbOverlapXZ(a: BoundsXZ, b: BoundsXZ, eps = 0.005): boolean {
  return (
    a.minX < b.maxX - eps &&
    a.maxX > b.minX + eps &&
    a.minZ < b.maxZ - eps &&
    a.maxZ > b.minZ + eps
  );
}

export function aabbOverlap3D(a: PlacedAabb, b: PlacedAabb, eps = 0.005): boolean {
  return (
    aabbOverlapXZ(a, b, eps) &&
    a.minY < b.maxY - eps &&
    a.maxY > b.minY + eps
  );
}

/** Validate the entire layout and return a list of human-readable issues (empty = perfect). */
export function validateLayout(
  items: FurniturePlacement[] = PAKET_INTERIOR_LAYOUT,
  fixtures: PlacedAabb[] = KEPT_FIXTURES,
  clearZones: ClearZone[] = CLEAR_ZONES,
): string[] {
  const issues: string[] = [];
  const placed = items.map(getPlacedAabb);
  const byId = new Map(placed.map((p) => [p.id, p]));

  // 1. Every item strictly inside its room's inner wall bounds and ceiling height.
  for (const p of placed) {
    const room = RUMAH_PAK_RT_ROOMS[p.room];
    if (!room) {
      issues.push(`Unknown room "${p.room}" for ${p.id}`);
      continue;
    }
    const b = room.bounds;
    if (p.minX < b.minX - 0.002) issues.push(`${p.id} clips WEST wall (${p.minX.toFixed(3)} < ${b.minX})`);
    if (p.maxX > b.maxX + 0.002) issues.push(`${p.id} clips EAST wall (${p.maxX.toFixed(3)} > ${b.maxX})`);
    if (p.minZ < b.minZ - 0.002) issues.push(`${p.id} clips NORTH wall (${p.minZ.toFixed(3)} < ${b.minZ})`);
    if (p.maxZ > b.maxZ + 0.002) issues.push(`${p.id} clips SOUTH wall (${p.maxZ.toFixed(3)} > ${b.maxZ})`);
    if (p.minY < -0.001) issues.push(`${p.id} sinks below floor (${p.minY.toFixed(3)})`);
    if (p.maxY > CEILING_CLEAR_LOCAL_Y) issues.push(`${p.id} clips ceiling (${p.maxY.toFixed(3)} > ${CEILING_CLEAR_LOCAL_Y})`);
    if (p.mount === 'floor' && Math.abs(p.minY) > 0.001) {
      issues.push(`${p.id} is marked floor-mounted but minY=${p.minY}`);
    }
    if (p.mount === 'surface') {
      const sup = p.supportedBy ? byId.get(p.supportedBy) : undefined;
      if (!sup) {
        issues.push(`${p.id} missing support "${p.supportedBy}"`);
      } else if (
        p.minX < sup.minX ||
        p.maxX > sup.maxX ||
        p.minZ < sup.minZ ||
        p.maxZ > sup.maxZ
      ) {
        issues.push(`${p.id} extends beyond supporting surface ${sup.id}`);
      }
    }
  }

  // 2. Zero 3D overlap between any two furniture items (ignoring item vs its own support).
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i];
      const b = placed[j];
      if (a.supportedBy === b.id || b.supportedBy === a.id) continue;
      if (aabbOverlap3D(a, b, 0.01)) {
        issues.push(`Overlap 3D: ${a.id} <-> ${b.id}`);
      }
    }
  }

  // 3. Zero overlap between placed furniture and kept existing fixtures.
  for (const p of placed) {
    for (const f of fixtures) {
      if (aabbOverlap3D(p, f, 0.01)) {
        issues.push(`Overlap with fixture: ${p.id} <-> ${f.id}`);
      }
    }
  }

  // 4. All doorways, archway, and front door swing arc completely clear of floor/wall obstacles below head height.
  for (const p of placed) {
    if (p.minY >= 2.05) continue; // High wall AC sits safely above head height
    for (const zone of clearZones) {
      if (aabbOverlapXZ(p, zone, 0.01)) {
        issues.push(`${p.id} blocks clear zone "${zone.id}" (${zone.label})`);
      }
    }
  }

  return issues;
}
