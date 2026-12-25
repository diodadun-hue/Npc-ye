import React, { useRef, useState } from 'react';
import type { InputState } from '../game/types';

interface AnalogJoystickProps {
  inputRef: React.MutableRefObject<InputState>;
  mirrorX: number;
  mirrorY: number;
}

const MAX_RADIUS = 40;
const DEADZONE = 0.08;

export const AnalogJoystick: React.FC<AnalogJoystickProps> = ({ inputRef, mirrorX, mirrorY }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const updateFromClient = (clientX: number, clientY: number) => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const angle = dist > 0 ? Math.atan2(dy, dx) : 0;
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    const normX = ox / MAX_RADIUS;
    const normY = -oy / MAX_RADIUS; // invert screen Y so up = forward (+1)
    const mag = Math.hypot(normX, normY);

    if (mag < DEADZONE) {
      inputRef.current.joyX = 0;
      inputRef.current.joyY = 0;
    } else {
      inputRef.current.joyX = normX;
      inputRef.current.joyY = normY;
    }
    setOffset({ x: ox, y: oy });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    centerRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    inputRef.current.joyActive = true;
    setDragging(true);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pointerIdRef.current = null;
    inputRef.current.joyActive = false;
    inputRef.current.joyX = 0;
    inputRef.current.joyY = 0;
    setDragging(false);
    setOffset({ x: 0, y: 0 });
  };

  const knobX = dragging ? offset.x : mirrorX * (MAX_RADIUS * 0.85);
  const knobY = dragging ? offset.y : -mirrorY * (MAX_RADIUS * 0.85);

  return (
    <div
      ref={baseRef}
      role="group"
      aria-label="Analog arah gerak"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      className="relative flex h-[126px] w-[126px] touch-none items-center justify-center rounded-full border-2 border-white/35 bg-[#1b1815]/48 shadow-lg transition-colors sm:h-[138px] sm:w-[138px]"
      style={{ touchAction: 'none' }}
    >
      {/* Subtle crosshairs & inner ring */}
      <div className="pointer-events-none absolute inset-4 rounded-full border border-white/15" />
      <div className="pointer-events-none absolute top-2.5 left-1/2 h-2 w-0.5 -translate-x-1/2 bg-white/35" />
      <div className="pointer-events-none absolute bottom-2.5 left-1/2 h-2 w-0.5 -translate-x-1/2 bg-white/35" />
      <div className="pointer-events-none absolute top-1/2 left-2.5 h-0.5 w-2 -translate-y-1/2 bg-white/35" />
      <div className="pointer-events-none absolute top-1/2 right-2.5 h-0.5 w-2 -translate-y-1/2 bg-white/35" />

      {/* Movable thumb knob */}
      <div
        className={`pointer-events-none h-14 w-14 rounded-full border-2 border-white/65 shadow-md ${
          dragging
            ? 'bg-[#e3a349]'
            : 'bg-[#f4efe4]/85 transition-transform duration-150 ease-out'
        }`}
        style={{
          transform: `translate3d(${knobX}px, ${knobY}px, 0)`,
        }}
      >
        <div className="h-full w-full rounded-full border border-black/15 bg-gradient-to-b from-white/40 to-transparent" />
      </div>
    </div>
  );
};
