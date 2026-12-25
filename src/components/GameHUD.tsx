import React, { useRef } from 'react';
import {
  ArrowDownToLine,
  ArrowUp,
  DoorClosed,
  DoorOpen,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { DayPeriod, HudSnapshot, InputState } from '../game/types';
import { AnalogJoystick } from './AnalogJoystick';

interface GameHUDProps {
  hud: HudSnapshot;
  inputRef: React.MutableRefObject<InputState>;
  onToggleMute: () => void;
  onJump: () => void;
  onToggleSprint: () => void;
  onToggleCrouch: () => void;
  onToggleDoor: () => void;
  onSetTime: (period: DayPeriod) => void;
}

const TIME_BUTTONS: {
  period: DayPeriod;
  icon: React.FC<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    period: 'Pagi',
    icon: Sunrise,
    activeClass: 'border-[#ffd996] bg-[#d4822e]/90 text-[#fffaf2]',
  },
  {
    period: 'Siang',
    icon: Sun,
    activeClass: 'border-[#fff2a8] bg-[#2a8be0]/90 text-[#ffffff]',
  },
  {
    period: 'Sore',
    icon: Sunset,
    activeClass: 'border-[#ffc296] bg-[#c95b36]/92 text-[#fffaf2]',
  },
  {
    period: 'Malam',
    icon: Moon,
    activeClass: 'border-[#9ec4ff] bg-[#1f3469]/92 text-[#f0f6ff]',
  },
];

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  inputRef,
  onToggleMute,
  onJump,
  onToggleSprint,
  onToggleCrouch,
  onToggleDoor,
  onSetTime,
}) => {
  const sprintTapRef = useRef(0);
  const crouchTapRef = useRef(0);

  if (hud.webglUnavailable) {
    return (
      <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center bg-[#2e3a4a] p-6 text-center text-[#f7f2e8]">
        <div className="max-w-sm rounded-xl border border-white/15 bg-[#1b222c]/90 p-6 shadow-2xl">
          <h1 className="font-display text-2xl font-bold">Dataran</h1>
          <p className="mt-2 text-sm text-[#cbd5e1]">
            Perangkat ini belum mengaktifkan grafis 3D WebGL. Aktifkan akselerasi perangkat keras atau buka di browser modern untuk bermain.
          </p>
        </div>
      </div>
    );
  }

  const postureText = hud.isCrouching ? 'Jongkok' : hud.isSprinting ? 'Lari' : !hud.isGrounded ? 'Lompat' : '';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Minimal top strip: quiet sky period + time presets + mute button */}
      <div className="flex flex-col gap-2 px-4 pt-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:pt-5">
        <div className="flex items-start justify-between gap-3">
          <div
            className="flex flex-col gap-0.5 font-mono text-[#faf6ef]"
            style={{ textShadow: '0 1px 6px rgba(18, 14, 10, 0.78)' }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
              <span>{hud.dayPeriod}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{hud.clockText}</span>
              {postureText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{postureText}</span>
                </>
              )}
            </div>
            <div className="tabular-nums text-[11px] font-medium tracking-tight text-[#fff8ea]/92 sm:text-xs">
              X {hud.posX.toFixed(1)} &nbsp;Y {hud.posY.toFixed(1)} &nbsp;Z {hud.posZ.toFixed(1)}
            </div>
          </div>

          {/* Mobile mute button aligned right on row 1 */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Aktifkan suara' : 'Bisukan suara'}
            className="pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-[#1b1713]/45 text-[#faf6ef] transition-colors hover:bg-[#1b1713]/70 active:scale-95 cursor-pointer sm:hidden"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>

        {/* Right cluster: Pagi / Siang / Sore / Malam buttons + desktop mute button */}
        <div className="flex items-center gap-2">
          <div
            className="pointer-events-auto flex w-fit items-center gap-1 rounded-xl border border-white/20 bg-[#1b1713]/45 p-1 shadow-md"
            role="group"
            aria-label="Pilih waktu hari"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {TIME_BUTTONS.map(({ period, icon: Icon, activeClass }) => {
              const active = hud.dayPeriod === period;
              return (
                <button
                  key={period}
                  type="button"
                  aria-pressed={active}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onSetTime(period)}
                  className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-colors active:scale-95 whitespace-nowrap cursor-pointer sm:px-3 sm:text-xs ${
                    active
                      ? activeClass
                      : 'border-transparent bg-transparent text-[#faf6ef]/88 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{period}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Aktifkan suara' : 'Bisukan suara'}
            className="pointer-events-auto hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-[#1b1713]/45 text-[#faf6ef] transition-colors hover:bg-[#1b1713]/70 active:scale-95 cursor-pointer sm:flex"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Contextual Door Toggle Button when approaching Rumah door */}
      {hud.nearDoor && (
        <div className="pointer-events-auto absolute bottom-[164px] left-1/2 -translate-x-1/2 sm:bottom-9">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onToggleDoor}
            className="flex min-h-[46px] items-center gap-2 rounded-xl border-2 border-[#ffe2aa]/80 bg-[#8a4c22]/92 px-5 py-2.5 text-sm font-bold text-[#fffaf2] shadow-xl transition-transform duration-100 hover:bg-[#753e19] active:scale-95 whitespace-nowrap cursor-pointer"
          >
            {hud.doorOpen ? <DoorClosed className="h-5 w-5" /> : <DoorOpen className="h-5 w-5" />}
            <span>{hud.doorOpen ? 'Tutup Pintu' : 'Buka Pintu'}</span>
          </button>
        </div>
      )}

      {/* Bottom-left: Analog Joystick */}
      <div className="pointer-events-auto absolute bottom-5 left-5 sm:bottom-7 sm:left-8">
        <AnalogJoystick
          inputRef={inputRef}
          mirrorX={hud.joyVisualX}
          mirrorY={hud.joyVisualY}
        />
      </div>

      {/* Bottom-right: Jump, Run, Crouch action buttons */}
      <div
        className="pointer-events-auto absolute right-5 bottom-5 flex items-end gap-3 sm:right-8 sm:bottom-7 sm:gap-3.5"
        style={{ touchAction: 'none' }}
      >
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            aria-label="Lari"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              sprintTapRef.current = performance.now();
              inputRef.current.sprintHeld = true;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              inputRef.current.sprintHeld = false;
              if (performance.now() - sprintTapRef.current < 210) {
                onToggleSprint();
              }
            }}
            onPointerCancel={() => {
              inputRef.current.sprintHeld = false;
            }}
            className={`flex h-14 w-[76px] flex-col items-center justify-center rounded-xl border-2 text-[11px] font-bold shadow-lg transition-transform duration-100 active:scale-95 sm:h-16 sm:w-[84px] sm:text-xs cursor-pointer ${
              hud.isSprinting || hud.sprintToggled
                ? 'border-[#ffe29a] bg-[#d98a26] text-[#fffaf2]'
                : 'border-white/35 bg-[#1b1713]/52 text-[#faf6ef] hover:bg-[#1b1713]/70'
            }`}
          >
            <Wind className="h-5 w-5" />
            <span>Lari</span>
          </button>

          <button
            type="button"
            aria-label="Jongkok"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              crouchTapRef.current = performance.now();
              inputRef.current.crouchHeld = true;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              inputRef.current.crouchHeld = false;
              if (performance.now() - crouchTapRef.current < 210) {
                onToggleCrouch();
              }
            }}
            onPointerCancel={() => {
              inputRef.current.crouchHeld = false;
            }}
            className={`flex h-14 w-[76px] flex-col items-center justify-center rounded-xl border-2 text-[11px] font-bold shadow-lg transition-transform duration-100 active:scale-95 sm:h-16 sm:w-[84px] sm:text-xs cursor-pointer ${
              hud.isCrouching || hud.crouchToggled
                ? 'border-[#9ce4f2] bg-[#2a7b8a] text-[#f5fdff]'
                : 'border-white/35 bg-[#1b1713]/52 text-[#faf6ef] hover:bg-[#1b1713]/70'
            }`}
          >
            <ArrowDownToLine className="h-5 w-5" />
            <span>Jongkok</span>
          </button>
        </div>

        <button
          type="button"
          aria-label="Lompat"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            inputRef.current.jumpHeld = true;
            onJump();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            inputRef.current.jumpHeld = false;
          }}
          onPointerCancel={() => {
            inputRef.current.jumpHeld = false;
          }}
          className="flex h-[96px] w-[96px] flex-col items-center justify-center rounded-full border-2 border-[#ffe2aa]/80 bg-[#d97c2f]/90 text-xs font-bold text-[#fffaf2] shadow-xl transition-transform duration-100 hover:bg-[#c86c22] active:scale-92 sm:h-[108px] sm:w-[108px] sm:text-sm cursor-pointer"
        >
          <ArrowUp className="h-8 w-8 stroke-[2.5]" />
          <span>Lompat</span>
        </button>
      </div>
    </div>
  );
};
