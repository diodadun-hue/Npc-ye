import assert from 'node:assert/strict';
import test from 'node:test';
import {
  KEPT_FIXTURES,
  PAKET_INTERIOR_LAYOUT,
  RUMAH_PAK_RT_ROOMS,
  getPlacedAabb,
  validateLayout,
} from './rumahPakRtLayout.ts';

test('all 14 modern interior items are placed with zero layout issues', () => {
  assert.equal(PAKET_INTERIOR_LAYOUT.length, 14);
  const issues = validateLayout();
  assert.deepEqual(issues, [], `Unexpected layout issues:\n${issues.join('\n')}`);
});

test('teko & gelas sit flush on top of the dining table surface', () => {
  const table = PAKET_INTERIOR_LAYOUT.find((i) => i.id === '07_Meja_Makan_4_Kursi');
  const teapot = PAKET_INTERIOR_LAYOUT.find((i) => i.id === '11_Teko_Dan_Gelas_Air');
  assert.ok(table && teapot);
  assert.equal(teapot.yOffset, 0.77);
  const ta = getPlacedAabb(table);
  const pa = getPlacedAabb(teapot);
  assert.ok(pa.minX >= ta.minX && pa.maxX <= ta.maxX);
  assert.ok(pa.minZ >= ta.minZ && pa.maxZ <= ta.maxZ);
});

test('AC split unit mounts high above the TV without blocking head height', () => {
  const tv = PAKET_INTERIOR_LAYOUT.find((i) => i.id === '02_Smart_TV_Rak_Modern');
  const ac = PAKET_INTERIOR_LAYOUT.find((i) => i.id === '09_AC_Dinding');
  assert.ok(tv && ac);
  const tva = getPlacedAabb(tv);
  const aca = getPlacedAabb(ac);
  assert.ok(aca.minY > tva.maxY + 0.5, 'AC must sit well above the TV screen');
  assert.ok(aca.minY >= 2.1, 'AC must stay above doorway/head height');
  assert.equal(ac.solid, false);
});

test('wall-backed furniture rests flush against walls (<= 0.025m gap)', () => {
  const tv = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '02_Smart_TV_Rak_Modern')!);
  assert.ok(Math.abs(tv.maxZ - RUMAH_PAK_RT_ROOMS.living.bounds.maxZ) <= 0.025);

  const bed = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '03_Tempat_Tidur_Bantal_Selimut')!);
  assert.ok(Math.abs(bed.maxX - RUMAH_PAK_RT_ROOMS.bedroom1.bounds.maxX) <= 0.025);

  const wardrobe = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '04_Lemari_Sliding')!);
  assert.ok(Math.abs(wardrobe.maxZ - RUMAH_PAK_RT_ROOMS.bedroom1.bounds.maxZ) <= 0.025);

  const kitchen = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '05_Kitchen_Set_Kompor_Keran')!);
  assert.ok(Math.abs(kitchen.maxZ - RUMAH_PAK_RT_ROOMS.kitchen.bounds.maxZ) <= 0.025);

  const fridge = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '06_Kulkas_2_Pintu')!);
  assert.ok(Math.abs(fridge.maxZ - RUMAH_PAK_RT_ROOMS.kitchen.bounds.maxZ) <= 0.025);

  const desk = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '08_Meja_Kerja_Laptop')!);
  assert.ok(Math.abs(desk.minZ - RUMAH_PAK_RT_ROOMS.bedroom2.bounds.minZ) <= 0.025);

  const shelf = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '10_Rak_Buku_Tanaman')!);
  assert.ok(Math.abs(shelf.maxX - RUMAH_PAK_RT_ROOMS.living.bounds.maxX) <= 0.025);

  const sink = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '13_Wastafel_Keran_Air')!);
  assert.ok(Math.abs(sink.minZ - RUMAH_PAK_RT_ROOMS.bathroom.bounds.minZ) <= 0.025);
});

test('bathroom fixtures remain unobstructed with comfortable walkway', () => {
  const sink = getPlacedAabb(PAKET_INTERIOR_LAYOUT.find((i) => i.id === '13_Wastafel_Keran_Air')!);
  const bak = KEPT_FIXTURES.find((f) => f.id === 'bak_mandi')!;
  const toilet = KEPT_FIXTURES.find((f) => f.id === 'kloset_duduk')!;
  assert.ok(bak.minZ - sink.maxZ >= 1.5);
  assert.ok(toilet.minZ - sink.maxZ >= 1.5);
});
