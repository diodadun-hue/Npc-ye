/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { DataranGameEngine } from './game/engine';
import { createInitialInput, type HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  muted: false,
  dayPeriod: 'Siang',
  dayProgress: 11.4 / 24,
  clockText: '11:24',
  isCrouching: false,
  isSprinting: false,
  sprintToggled: false,
  crouchToggled: false,
  isGrounded: true,
  joyVisualX: 0,
  joyVisualY: 0,
  nearDoor: false,
  doorOpen: false,
  posX: 0,
  posY: 0,
  posZ: -1.6,
  webglUnavailable: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DataranGameEngine | null>(null);
  const inputRef = useRef(createInitialInput());
  const lookPointerRef = useRef<{ id: number; lastX: number; lastY: number } | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const engine = new DataranGameEngine(mountEl, inputRef.current, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const inp = inputRef.current;
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          inp.keyForward = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inp.keyBack = true;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          inp.keyLeft = true;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inp.keyRight = true;
          break;
        case 'Space':
          if (!e.repeat) engine.triggerJump();
          inp.keyJump = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          inp.keySprint = true;
          break;
        case 'KeyC':
        case 'ControlLeft':
        case 'ControlRight':
          inp.keyCrouch = true;
          break;
        case 'KeyM':
          if (!e.repeat) engine.toggleMute();
          break;
        case 'KeyE':
        case 'KeyF':
          if (!e.repeat) engine.toggleDoor();
          break;
        default:
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const inp = inputRef.current;
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          inp.keyForward = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inp.keyBack = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          inp.keyLeft = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inp.keyRight = false;
          break;
        case 'Space':
          inp.keyJump = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          inp.keySprint = false;
          break;
        case 'KeyC':
        case 'ControlLeft':
        case 'ControlRight':
          inp.keyCrouch = false;
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Drag anywhere on the open screen to look around in first-person
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current !== null) return;
    lookPointerRef.current = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = lookPointerRef.current;
    if (!active || active.id !== e.pointerId) return;
    const dx = e.clientX - active.lastX;
    const dy = e.clientY - active.lastY;
    active.lastX = e.clientX;
    active.lastY = e.clientY;
    inputRef.current.camYawDelta += dx * 0.0065;
    inputRef.current.camPitchDelta += dy * 0.005;
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = lookPointerRef.current;
    if (!active || active.id !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    lookPointerRef.current = null;
  };

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden bg-[#33a1fd]"
      onPointerDown={handleLookDown}
      onPointerMove={handleLookMove}
      onPointerUp={handleLookUp}
      onPointerCancel={handleLookUp}
      onLostPointerCapture={handleLookUp}
    >
      {/* Full-screen first-person WebGL viewport */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Minimal touch & keyboard HUD */}
      <GameHUD
        hud={hud}
        inputRef={inputRef}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onJump={() => engineRef.current?.triggerJump()}
        onToggleSprint={() => engineRef.current?.toggleSprint()}
        onToggleCrouch={() => engineRef.current?.toggleCrouch()}
        onToggleDoor={() => engineRef.current?.toggleDoor()}
        onSetTime={(period) => engineRef.current?.setTimeOfDay(period)}
      />
    </div>
  );
}
