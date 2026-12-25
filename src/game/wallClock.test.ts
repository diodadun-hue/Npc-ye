import assert from 'node:assert/strict';
import test from 'node:test';
import { getClockHandAngles } from './wallClock.ts';

const approx = (a: number, b: number, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) <= eps, `expected ${a} ≈ ${b}`);

test('12:00 places all hands straight up (0 rad)', () => {
  const a = getClockHandAngles(12);
  approx(a.hourAngle, 0);
  approx(a.minuteAngle, 0);
  approx(a.secondAngle, 0);
});

test('3:00 places hour hand clockwise at -PI/2 (3 o clock)', () => {
  const a = getClockHandAngles(3);
  approx(a.hourAngle, -Math.PI * 0.5);
  approx(a.minuteAngle, 0);
});

test('6:30 places hour halfway past 6 and minute straight down', () => {
  const a = getClockHandAngles(6.5);
  approx(a.hourAngle, -(6.5 / 12) * Math.PI * 2);
  approx(a.minuteAngle, -Math.PI);
  approx(a.secondAngle, 0);
});

test('18:15 wraps 24h cleanly into 12h clock dial', () => {
  const a = getClockHandAngles(18.25);
  approx(a.hourAngle, -(6.25 / 12) * Math.PI * 2);
  approx(a.minuteAngle, -Math.PI * 0.5);
});

test('negative hours normalize safely without NaN', () => {
  const a = getClockHandAngles(-3);
  approx(a.hourAngle, -(9 / 12) * Math.PI * 2);
  approx(a.minuteAngle, 0);
  approx(a.secondAngle, 0);
});
