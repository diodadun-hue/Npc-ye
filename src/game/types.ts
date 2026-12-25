export type DayPeriod = 'Pagi' | 'Siang' | 'Sore' | 'Malam';

export interface HudSnapshot {
  muted: boolean;
  dayPeriod: DayPeriod;
  dayProgress: number; // 0..1 within current day
  clockText: string; // HH:MM game clock (lamps ON 18:00, OFF 07:00)
  isCrouching: boolean;
  isSprinting: boolean;
  sprintToggled: boolean;
  crouchToggled: boolean;
  isGrounded: boolean;
  joyVisualX: number; // -1..1 for keyboard mirroring
  joyVisualY: number; // -1..1
  nearDoor: boolean;
  doorOpen: boolean;
  posX: number;
  posY: number;
  posZ: number;
  webglUnavailable: boolean;
}

export interface InputState {
  moveX: number; // -1 (left) to 1 (right)
  moveY: number; // -1 (backward) to 1 (forward)
  jumpHeld: boolean;
  jumpBuffered: number; // seconds remaining
  sprintHeld: boolean;
  sprintToggled: boolean;
  crouchHeld: boolean;
  crouchToggled: boolean;
  keyForward: boolean;
  keyBack: boolean;
  keyLeft: boolean;
  keyRight: boolean;
  keyJump: boolean;
  keySprint: boolean;
  keyCrouch: boolean;
  joyX: number;
  joyY: number;
  joyActive: boolean;
  camYawDelta: number;
  camPitchDelta: number;
}

export const DAY_DURATION_SEC = 600; // 1 full 24h game day = 10 real minutes (25s per game hour)

export const TIME_PRESET_HOURS: Record<DayPeriod, number> = {
  Pagi: 7.5,  // 07:30 — crisp sunlit morning
  Siang: 12,  // 12:00 — bright tropical midday
  Sore: 16.5, // 16:30 — warm golden afternoon
  Malam: 20.5, // 20:30 — moonlit night with village lamps ON
};

export function getClockHourFromProgress(progress: number): number {
  const p = ((progress % 1) + 1) % 1;
  return p * 24;
}

export function getProgressFromClockHour(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  return h / 24;
}

export function getDayPeriodFromHour(hour: number): DayPeriod {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 6 && h < 11) return 'Pagi';
  if (h >= 11 && h < 15) return 'Siang';
  if (h >= 15 && h < 18) return 'Sore';
  return 'Malam';
}

export function formatClockText(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const totalMin = Math.floor(h * 60 + 1e-6) % 1440;
  const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function createInitialInput(): InputState {
  return {
    moveX: 0,
    moveY: 0,
    jumpHeld: false,
    jumpBuffered: 0,
    sprintHeld: false,
    sprintToggled: false,
    crouchHeld: false,
    crouchToggled: false,
    keyForward: false,
    keyBack: false,
    keyLeft: false,
    keyRight: false,
    keyJump: false,
    keySprint: false,
    keyCrouch: false,
    joyX: 0,
    joyY: 0,
    joyActive: false,
    camYawDelta: 0,
    camPitchDelta: 0,
  };
}
