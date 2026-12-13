import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Car,
  Crosshair,
  Hand,
  MapPin,
  Menu,
  Smartphone,
  Zap,
} from 'lucide-react';
import { MobileControlSettings } from '../types/game';

interface MobileControlsProps {
  settings: MobileControlSettings;
  inVehicle: boolean;
  onMoveInput: (x: number, y: number, sprint: boolean) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onJump: () => void;
  onInteract: () => void;
  onVehicleToggle: () => void;
  onAttack: () => void;
  onOpenPhone: (tab?: string) => void;
  onOpenMenu: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  settings,
  inVehicle,
  onMoveInput,
  onCameraDrag,
  onJump,
  onInteract,
  onVehicleToggle,
  onAttack,
  onOpenPhone,
  onOpenMenu,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprintActive, setSprintActive] = useState(false);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const camDragRef = useRef<{ x: number; y: number } | null>(null);

  if (!settings.enabled) return null;

  const isLeftHanded = settings.layoutPreset === 'solak';
  const scale = settings.buttonScale;

  const handleJoystickMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMoveInput(dx / maxR, -dy / maxR, sprintActive);
  };

  const resetJoystick = () => {
    setKnob({ x: 0, y: 0 });
    onMoveInput(0, 0, sprintActive);
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex items-end justify-between p-4 pb-20 sm:pb-6"
      style={{ opacity: settings.opacity }}
    >
      {/* Right-side invisible camera look touch zone */}
      <div
        className="pointer-events-auto fixed top-20 right-0 w-1/2 h-1/2 touch-none"
        onTouchStart={(e) => {
          const t = e.touches[0];
          camDragRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchMove={(e) => {
          if (!camDragRef.current) return;
          const t = e.touches[0];
          onCameraDrag(t.clientX - camDragRef.current.x, t.clientY - camDragRef.current.y);
          camDragRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={() => {
          camDragRef.current = null;
        }}
      />

      {/* Movement Side (Left by default, Right if left-handed) */}
      <div
        className={`pointer-events-auto flex flex-col gap-3 ${isLeftHanded ? 'order-2' : 'order-1'}`}
        style={{ transform: `scale(${scale})`, transformOrigin: isLeftHanded ? 'bottom right' : 'bottom left' }}
      >
        {inVehicle ? (
          /* Steering Left/Right Buttons for Vehicle */
          <div className="flex items-center gap-3">
            <button
              onTouchStart={() => onMoveInput(-1, 0, false)}
              onTouchEnd={() => onMoveInput(0, 0, false)}
              onMouseDown={() => onMoveInput(-1, 0, false)}
              onMouseUp={() => onMoveInput(0, 0, false)}
              className="w-16 h-16 rounded-2xl bg-stone-900/90 border border-stone-600 text-white font-bold text-xl flex items-center justify-center active:bg-amber-500 active:text-stone-950"
            >
              ◀
            </button>
            <button
              onTouchStart={() => onMoveInput(1, 0, false)}
              onTouchEnd={() => onMoveInput(0, 0, false)}
              onMouseDown={() => onMoveInput(1, 0, false)}
              onMouseUp={() => onMoveInput(0, 0, false)}
              className="w-16 h-16 rounded-2xl bg-stone-900/90 border border-stone-600 text-white font-bold text-xl flex items-center justify-center active:bg-amber-500 active:text-stone-950"
            >
              ▶
            </button>
          </div>
        ) : (
          /* Virtual Analog Joystick */
          <div
            ref={joyRef}
            className="relative w-28 h-28 rounded-full bg-stone-900/80 border-2 border-stone-600 touch-none flex items-center justify-center"
            onTouchStart={(e) => {
              e.stopPropagation();
              handleJoystickMove(e.touches[0].clientX, e.touches[0].clientY);
            }}
            onTouchMove={(e) => {
              e.stopPropagation();
              handleJoystickMove(e.touches[0].clientX, e.touches[0].clientY);
            }}
            onTouchEnd={() => resetJoystick()}
          >
            <div
              className="w-12 h-12 rounded-full bg-amber-500 shadow-lg border-2 border-amber-200"
              style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            />
          </div>
        )}
      </div>

      {/* Action Side */}
      <div
        className={`pointer-events-auto flex flex-col items-end gap-2.5 ${isLeftHanded ? 'order-1 items-start' : 'order-2'}`}
        style={{ transform: `scale(${scale})`, transformOrigin: isLeftHanded ? 'bottom left' : 'bottom right' }}
      >
        {/* Top utility row: Phone, Map, Menu */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onOpenPhone()}
            className="w-11 h-11 rounded-xl bg-stone-900/90 border border-stone-700 text-amber-400 flex items-center justify-center"
          >
            <Smartphone className="w-5 h-5" />
          </button>
          <button
            onClick={() => onOpenPhone('harita')}
            className="w-11 h-11 rounded-xl bg-stone-900/90 border border-stone-700 text-sky-400 flex items-center justify-center"
          >
            <MapPin className="w-5 h-5" />
          </button>
          <button
            onClick={onOpenMenu}
            className="w-11 h-11 rounded-xl bg-stone-900/90 border border-stone-700 text-stone-200 flex items-center justify-center"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {inVehicle ? (
          /* Vehicle Gas / Brake / Exit */
          <div className="flex items-end gap-2.5">
            <button
              onClick={onVehicleToggle}
              className="w-12 h-12 rounded-xl bg-stone-900/90 border border-stone-600 text-amber-400 flex items-center justify-center"
            >
              <Car className="w-5 h-5" />
            </button>
            <button
              onTouchStart={() => onMoveInput(0, -1, false)}
              onTouchEnd={() => onMoveInput(0, 0, false)}
              onMouseDown={() => onMoveInput(0, -1, false)}
              onMouseUp={() => onMoveInput(0, 0, false)}
              className="w-14 h-16 rounded-2xl bg-rose-700/90 border border-rose-400 text-white flex flex-col items-center justify-center text-[11px] font-bold"
            >
              <ArrowDown className="w-5 h-5" />
              FREN
            </button>
            <button
              onTouchStart={() => onMoveInput(0, 1, false)}
              onTouchEnd={() => onMoveInput(0, 0, false)}
              onMouseDown={() => onMoveInput(0, 1, false)}
              onMouseUp={() => onMoveInput(0, 0, false)}
              className="w-14 h-20 rounded-2xl bg-emerald-600/90 border border-emerald-400 text-white flex flex-col items-center justify-center text-[11px] font-bold"
            >
              <ArrowUp className="w-5 h-5" />
              GAZ
            </button>
          </div>
        ) : (
          /* On-Foot Combat, Jump, Sprint, Interact, Vehicle */
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => {
                const next = !sprintActive;
                setSprintActive(next);
                onMoveInput(knob.x / 40, -knob.y / 40, next);
              }}
              className={`w-12 h-12 rounded-xl border flex items-center justify-center ${
                sprintActive ? 'bg-amber-500 border-amber-300 text-stone-950' : 'bg-stone-900/90 border-stone-600 text-stone-200'
              }`}
            >
              <Zap className="w-5 h-5" />
            </button>
            <button
              onClick={onInteract}
              className="w-12 h-12 rounded-xl bg-stone-900/90 border border-stone-600 text-emerald-400 flex items-center justify-center"
            >
              <Hand className="w-5 h-5" />
            </button>
            <button
              onClick={onVehicleToggle}
              className="w-12 h-12 rounded-xl bg-stone-900/90 border border-stone-600 text-sky-400 flex items-center justify-center"
            >
              <Car className="w-5 h-5" />
            </button>
            <button
              onClick={onJump}
              className="w-12 h-12 rounded-xl bg-stone-900/90 border border-stone-600 text-white font-bold text-xs flex items-center justify-center"
            >
              ZIPLA
            </button>
            <button
              onClick={onAttack}
              className="col-span-2 h-12 rounded-xl bg-rose-600/90 border border-rose-400 text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <Crosshair className="w-4 h-4" />
              ATEŞ / DÖVÜŞ
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
