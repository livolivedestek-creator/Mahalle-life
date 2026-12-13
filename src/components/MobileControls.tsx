import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Car,
  Crosshair,
  Flame,
  Hand,
  Lightbulb,
  Lock,
  Repeat,
  RotateCw,
  Unlock,
  Volume2,
  Zap,
} from 'lucide-react';
import { MobileControlSettings, PlayerPosture, VehicleCategory } from '../types/game';

interface MobileControlsProps {
  settings: MobileControlSettings;
  inVehicle: boolean;
  vehicleCategory: VehicleCategory | null;
  headlightsOn: boolean;
  vehicleLocked?: boolean;
  isFirearm?: boolean;
  reloading?: boolean;
  posture: PlayerPosture;
  altitude: number;
  isParachuting: boolean;
  nearbyActionType: string | null;
  onMoveInput: (x: number, y: number, sprint: boolean) => void;
  onDriveInput: (steer: number, gas: boolean, brake: boolean, handbrake: boolean, turbo: boolean) => void;
  onJump: () => void;
  onCrouchToggle: () => void;
  onInteract: () => void;
  onVehicleToggle: () => void;
  onAttack: () => void;
  onCycleWeapon: () => void;
  onReload?: () => void;
  onHorn: () => void;
  onToggleHeadlights: () => void;
  onToggleVehicleLock?: () => void;
}

type PedalKey = 'gas' | 'brake' | 'handbrake' | 'turbo';

export const MobileControls: React.FC<MobileControlsProps> = ({
  settings,
  inVehicle,
  vehicleCategory,
  headlightsOn,
  vehicleLocked,
  isFirearm,
  reloading,
  posture,
  altitude,
  isParachuting,
  nearbyActionType,
  onMoveInput,
  onDriveInput,
  onJump,
  onCrouchToggle,
  onInteract,
  onVehicleToggle,
  onAttack,
  onCycleWeapon,
  onReload,
  onHorn,
  onToggleHeadlights,
  onToggleVehicleLock,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);
  const [activePedals, setActivePedals] = useState<Record<PedalKey, boolean>>({
    gas: false,
    brake: false,
    handbrake: false,
    turbo: false,
  });
  const [activeSteer, setActiveSteer] = useState(0);

  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const joyVectorRef = useRef({ x: 0, y: 0, autoSprint: false });

  const steerPointersRef = useRef(new Map<number, number>());
  const pedalPointersRef = useRef(new Map<number, PedalKey>());
  const fireIntervalRef = useRef<number | null>(null);
  const firePointerIdRef = useRef<number | null>(null);

  const stopAutoFire = () => {
    if (fireIntervalRef.current !== null) {
      window.clearInterval(fireIntervalRef.current);
      fireIntervalRef.current = null;
    }
    firePointerIdRef.current = null;
  };

  useEffect(() => {
    // Clear active inputs cleanly when switching between on-foot and driving
    joyPointerIdRef.current = null;
    steerPointersRef.current.clear();
    pedalPointersRef.current.clear();
    stopAutoFire();
    setKnob({ x: 0, y: 0 });
    setActiveSteer(0);
    setActivePedals({ gas: false, brake: false, handbrake: false, turbo: false });
    onMoveInput(0, 0, false);
    onDriveInput(0, false, false, false, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inVehicle, settings.enabled]);

  useEffect(() => {
    return () => stopAutoFire();
  }, []);

  if (!settings.enabled) return null;

  const isLeftHanded = settings.layoutPreset === 'solak';
  const scale = settings.buttonScale;
  const isTwoWheeler = vehicleCategory === 'motosiklet' || vehicleCategory === 'bisiklet';
  const canOpenChute = altitude > 8 && !isParachuting;

  const syncDriveState = () => {
    let steer = 0;
    steerPointersRef.current.forEach((val) => {
      steer += val;
    });
    steer = Math.max(-1, Math.min(1, steer));

    let gas = false;
    let brake = false;
    let handbrake = false;
    let turbo = false;
    pedalPointersRef.current.forEach((kind) => {
      if (kind === 'gas') gas = true;
      if (kind === 'brake') brake = true;
      if (kind === 'handbrake') handbrake = true;
      if (kind === 'turbo') turbo = true;
    });

    setActiveSteer(steer);
    setActivePedals({ gas, brake, handbrake, turbo });
    onDriveInput(steer, gas, brake, handbrake, turbo);
  };

  const handleSteerDown = (dir: number, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    steerPointersRef.current.set(e.pointerId, dir);
    syncDriveState();
  };

  const handleSteerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    steerPointersRef.current.delete(e.pointerId);
    syncDriveState();
  };

  const handlePedalDown = (kind: PedalKey, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pedalPointersRef.current.set(e.pointerId, kind);
    syncDriveState();
  };

  const handlePedalUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    pedalPointersRef.current.delete(e.pointerId);
    syncDriveState();
  };

  const updateJoystickFromPoint = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = -dy / maxR;
    const autoSprint = dist / maxR > 0.82;
    joyVectorRef.current = { x: nx, y: ny, autoSprint };
    setKnob({ x: dx, y: dy });
    onMoveInput(nx, ny, sprintLocked || autoSprint);
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    joyVectorRef.current = { x: 0, y: 0, autoSprint: false };
    setKnob({ x: 0, y: 0 });
    onMoveInput(0, 0, sprintLocked);
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-3 pb-3 sm:px-5 sm:pb-5"
      style={{ opacity: settings.opacity }}
    >
      {/* Movement / Steering Side (Left by default, Right for left-handed preset) */}
      <div
        className={`pointer-events-auto touch-none select-none ${isLeftHanded ? 'order-2' : 'order-1'}`}
        style={{ transform: `scale(${scale})`, transformOrigin: isLeftHanded ? 'bottom right' : 'bottom left' }}
      >
        {inVehicle ? (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onPointerDown={(e) => handleSteerDown(1, e)}
              onPointerUp={handleSteerUp}
              onPointerCancel={handleSteerUp}
              className={`w-16 h-16 rounded-2xl border-2 font-bold text-2xl flex items-center justify-center touch-none select-none transition-colors ${
                activeSteer > 0
                  ? 'bg-amber-500 border-amber-200 text-stone-950'
                  : 'bg-stone-900/90 border-stone-600 text-white'
              }`}
              aria-label="Sola Dön"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={(e) => handleSteerDown(-1, e)}
              onPointerUp={handleSteerUp}
              onPointerCancel={handleSteerUp}
              className={`w-16 h-16 rounded-2xl border-2 font-bold text-2xl flex items-center justify-center touch-none select-none transition-colors ${
                activeSteer < 0
                  ? 'bg-amber-500 border-amber-200 text-stone-950'
                  : 'bg-stone-900/90 border-stone-600 text-white'
              }`}
              aria-label="Sağa Dön"
            >
              ▶
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <div
              ref={joyRef}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (joyPointerIdRef.current !== null) return;
                joyPointerIdRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateJoystickFromPoint(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.pointerId !== joyPointerIdRef.current) return;
                e.stopPropagation();
                updateJoystickFromPoint(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (e.pointerId !== joyPointerIdRef.current) return;
                e.stopPropagation();
                resetJoystick();
              }}
              onPointerCancel={(e) => {
                if (e.pointerId !== joyPointerIdRef.current) return;
                e.stopPropagation();
                resetJoystick();
              }}
              className="relative w-32 h-32 rounded-full bg-stone-900/80 border-2 border-stone-500/80 touch-none select-none flex items-center justify-center shadow-xl"
            >
              <div className="absolute inset-3 rounded-full border border-dashed border-stone-600/70 pointer-events-none" />
              <div
                className="w-13 h-13 rounded-full bg-amber-500 shadow-lg border-2 border-amber-200 pointer-events-none"
                style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Action / Pedals Side */}
      <div
        className={`pointer-events-auto touch-none select-none flex flex-col gap-2 ${
          isLeftHanded ? 'order-1 items-start' : 'order-2 items-end'
        }`}
        style={{ transform: `scale(${scale})`, transformOrigin: isLeftHanded ? 'bottom left' : 'bottom right' }}
      >
        {inVehicle ? (
          <>
            {/* Quick Vehicle Controls Row */}
            <div className="flex items-center gap-2">
              {onToggleVehicleLock && (
                <button
                  type="button"
                  onClick={onToggleVehicleLock}
                  className={`min-w-[44px] h-11 px-2.5 rounded-xl border flex items-center justify-center gap-1 text-[11px] font-bold transition-colors ${
                    vehicleLocked
                      ? 'bg-rose-700 border-rose-400 text-white'
                      : 'bg-stone-900/90 border-stone-600 text-emerald-400'
                  }`}
                  title="Araç Kilidi (U)"
                >
                  {vehicleLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={onHorn}
                className="min-w-[44px] h-11 px-2.5 rounded-xl bg-stone-900/90 border border-stone-600 text-stone-200 active:bg-amber-500 active:text-stone-950 flex items-center justify-center gap-1 text-[11px] font-bold"
                title="Korna (H)"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleHeadlights}
                className={`min-w-[44px] h-11 px-2.5 rounded-xl border flex items-center justify-center gap-1 text-[11px] font-bold transition-colors ${
                  headlightsOn
                    ? 'bg-amber-500 border-amber-200 text-stone-950'
                    : 'bg-stone-900/90 border-stone-600 text-stone-200'
                }`}
                title="Far (L)"
              >
                <Lightbulb className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onVehicleToggle}
                className="min-w-[52px] h-11 px-3 rounded-xl bg-stone-900/90 border border-amber-500/70 text-amber-300 font-bold text-xs flex items-center justify-center gap-1"
                title="Araçtan İn (F)"
              >
                <Car className="w-4 h-4" />
                İN
              </button>
            </div>

            {/* Driving Pedals */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                onPointerDown={(e) => handlePedalDown('handbrake', e)}
                onPointerUp={handlePedalUp}
                onPointerCancel={handlePedalUp}
                className={`w-13 h-14 rounded-2xl border-2 flex flex-col items-center justify-center text-[10px] font-bold touch-none select-none ${
                  activePedals.handbrake
                    ? 'bg-amber-500 border-amber-200 text-stone-950'
                    : 'bg-stone-900/90 border-stone-600 text-amber-300'
                }`}
              >
                DRİFT
              </button>
              <button
                type="button"
                onPointerDown={(e) => handlePedalDown('brake', e)}
                onPointerUp={handlePedalUp}
                onPointerCancel={handlePedalUp}
                className={`w-14 h-16 rounded-2xl border-2 flex flex-col items-center justify-center text-[11px] font-bold touch-none select-none ${
                  activePedals.brake
                    ? 'bg-rose-500 border-rose-200 text-white'
                    : 'bg-rose-800/90 border-rose-400 text-white'
                }`}
              >
                <ArrowDown className="w-5 h-5" />
                FREN
              </button>
              <button
                type="button"
                onPointerDown={(e) => handlePedalDown('turbo', e)}
                onPointerUp={handlePedalUp}
                onPointerCancel={handlePedalUp}
                className={`w-14 h-16 rounded-2xl border-2 flex flex-col items-center justify-center text-[10px] font-bold text-center leading-tight touch-none select-none ${
                  activePedals.turbo
                    ? 'bg-sky-400 border-white text-stone-950'
                    : 'bg-sky-700/90 border-sky-400 text-white'
                }`}
              >
                <Flame className="w-4 h-4" />
                {isTwoWheeler ? 'ÖN KALDIR' : 'TURBO'}
              </button>
              <button
                type="button"
                onPointerDown={(e) => handlePedalDown('gas', e)}
                onPointerUp={handlePedalUp}
                onPointerCancel={handlePedalUp}
                className={`w-15 h-22 rounded-2xl border-2 flex flex-col items-center justify-center text-xs font-bold touch-none select-none ${
                  activePedals.gas
                    ? 'bg-emerald-400 border-white text-stone-950'
                    : 'bg-emerald-600/95 border-emerald-300 text-white'
                }`}
              >
                <ArrowUp className="w-5 h-5" />
                GAZ
              </button>
            </div>
          </>
        ) : (
          /* Harmonized On-Foot Grid */
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !sprintLocked;
                setSprintLocked(next);
                onMoveInput(joyVectorRef.current.x, joyVectorRef.current.y, next || joyVectorRef.current.autoSprint);
              }}
              className={`w-12 h-12 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] font-bold transition-colors ${
                sprintLocked ? 'bg-amber-500 border-amber-200 text-stone-950' : 'bg-stone-900/90 border-stone-600 text-stone-200'
              }`}
              title="Koşmayı Kilitle"
            >
              <Zap className="w-4 h-4" />
              KOŞ
            </button>
            <button
              type="button"
              onClick={onCrouchToggle}
              className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center text-[11px] font-bold transition-colors ${
                posture === 'crouch'
                  ? 'bg-amber-500 border-amber-200 text-stone-950'
                  : 'bg-stone-900/90 border-stone-600 text-stone-200'
              }`}
            >
              EĞİL
            </button>
            <button
              type="button"
              onClick={onCycleWeapon}
              className="w-12 h-12 rounded-xl bg-stone-900/90 border-2 border-stone-600 text-amber-300 text-[10px] font-bold flex flex-col items-center justify-center"
            >
              <Repeat className="w-4 h-4" />
              SİLAH
            </button>

            <button
              type="button"
              onClick={onInteract}
              className={`w-12 h-12 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] font-bold transition-colors ${
                nearbyActionType === 'building'
                  ? 'bg-emerald-500 border-emerald-200 text-stone-950'
                  : 'bg-stone-900/90 border-stone-600 text-emerald-400'
              }`}
            >
              <Hand className="w-4 h-4" />
              GİR
            </button>
            <button
              type="button"
              onClick={onVehicleToggle}
              className={`w-12 h-12 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] font-bold transition-colors ${
                nearbyActionType === 'vehicle'
                  ? 'bg-sky-400 border-sky-100 text-stone-950'
                  : 'bg-stone-900/90 border-stone-600 text-sky-400'
              }`}
            >
              <Car className="w-4 h-4" />
              BİN
            </button>
            <button
              type="button"
              onClick={onJump}
              className={`w-12 h-12 rounded-xl border-2 font-bold text-[11px] flex items-center justify-center transition-colors ${
                canOpenChute
                  ? 'bg-orange-500 border-orange-200 text-stone-950'
                  : 'bg-stone-900/90 border-stone-600 text-white'
              }`}
            >
              {canOpenChute ? 'PARAŞÜT' : 'ZIPLA'}
            </button>

            <div className="col-span-3 flex items-center gap-2">
              {isFirearm && onReload && (
                <button
                  type="button"
                  onClick={onReload}
                  className={`w-13 h-13 rounded-2xl border-2 flex flex-col items-center justify-center text-[9px] font-bold shrink-0 ${
                    reloading
                      ? 'bg-amber-500 border-amber-200 text-stone-950'
                      : 'bg-stone-900/90 border-stone-600 text-amber-300'
                  }`}
                  title="Şarjör Değiştir"
                >
                  <RotateCw className={`w-4 h-4 ${reloading ? 'animate-spin' : ''}`} />
                  ŞARJÖR
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  firePointerIdRef.current = e.pointerId;
                  onAttack();
                  stopAutoFire();
                  fireIntervalRef.current = window.setInterval(onAttack, 160);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  stopAutoFire();
                }}
                onPointerCancel={(e) => {
                  e.stopPropagation();
                  stopAutoFire();
                }}
                className="flex-1 h-13 rounded-2xl bg-rose-600/95 active:bg-rose-500 border-2 border-rose-300 text-white font-bold text-xs flex items-center justify-center gap-2 touch-none select-none shadow-lg"
              >
                <Crosshair className="w-5 h-5" />
                ATEŞ / DÖVÜŞ
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
