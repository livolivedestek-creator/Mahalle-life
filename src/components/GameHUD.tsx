import React, { useEffect, useRef } from 'react';
import {
  Briefcase,
  Camera,
  Car,
  Compass,
  Menu,
  Phone,
  Radio,
  Shield,
  Smartphone,
  Star,
  Volume2,
  VolumeX,
  Crosshair,
  Heart,
} from 'lucide-react';
import { BUILDINGS, MISSIONS } from '../data/worldData';
import { RADIO_STATIONS } from '../engine/audio';
import { GameSaveState, HudSnapshot, OnlinePlayerInfo } from '../types/game';

interface GameHUDProps {
  hud: HudSnapshot;
  gameState: GameSaveState;
  onlinePlayers: OnlinePlayerInfo[];
  onOpenPhone: (initialTab?: string) => void;
  onOpenMenu: () => void;
  onOpenInventory: () => void;
  onToggleMute: () => void;
  onCycleRadio: () => void;
  onToggleCamera: () => void;
  onCycleWeapon: () => void;
  onTriggerInteract: () => void;
  onTriggerVehicle: () => void;
  onTriggerAttack: () => void;
  onParachuteDrop: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  gameState,
  onlinePlayers,
  onOpenPhone,
  onOpenMenu,
  onOpenInventory,
  onToggleMute,
  onCycleRadio,
  onToggleCamera,
  onCycleWeapon,
  onTriggerInteract,
  onTriggerVehicle,
  onTriggerAttack,
  onParachuteDrop,
}) => {
  const miniMapRef = useRef<HTMLCanvasElement | null>(null);
  const activeMission = MISSIONS.find((m) => m.id === gameState.activeMissionId);
  const station = RADIO_STATIONS.find((r) => r.id === gameState.radioStation) || RADIO_STATIONS[0];

  const formatTime = (t: number) => {
    const hrs = Math.floor(t) % 24;
    const mins = Math.floor((t % 1) * 60);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  };

  const weatherLabel: Record<string, string> = {
    gunesli: 'Güneşli',
    yagmur: 'Yağmurlu',
    firtina: 'Fırtına',
    sis: 'Sisli',
    kar: 'Karlı',
  };

  const seasonLabel: Record<string, string> = {
    ilkbahar: 'İlkbahar',
    yaz: 'Yaz',
    sonbahar: 'Sonbahar',
    kis: 'Kış',
  };

  useEffect(() => {
    const canvas = miniMapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = 0.24; // world units -> pixels

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);

    // Draw Sea area
    const seaY = (310 - hud.playerZ) * scale;
    if (seaY < half) {
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(-half, seaY, size, half - seaY + 20);
    }

    // Draw Road Grid lines relative to player
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 4;
    [-130, 0, 120, 225].forEach((rz) => {
      const y = (rz - hud.playerZ) * scale;
      ctx.beginPath();
      ctx.moveTo(-half, y);
      ctx.lineTo(half, y);
      ctx.stroke();
    });
    [-205, -60, 65, 180, 260].forEach((rx) => {
      const x = (rx - hud.playerX) * scale;
      ctx.beginPath();
      ctx.moveTo(x, -half);
      ctx.lineTo(x, half);
      ctx.stroke();
    });

    // Draw Buildings
    BUILDINGS.forEach((b) => {
      const bx = (b.x - hud.playerX) * scale;
      const bz = (b.z - hud.playerZ) * scale;
      if (Math.abs(bx) < half + 10 && Math.abs(bz) < half + 10) {
        ctx.fillStyle = b.accentColor;
        ctx.fillRect(bx - 3, bz - 3, 6, 6);
      }
    });

    // Draw Online Multiplayer Players
    onlinePlayers.forEach((op) => {
      const ox = (op.x - hud.playerX) * scale;
      const oz = (op.z - hud.playerZ) * scale;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ox, oz, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw Waypoint / Mission target
    if (hud.waypoint) {
      const wx = (hud.waypoint.x - hud.playerX) * scale;
      const wz = (hud.waypoint.z - hud.playerZ) * scale;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(wx, wz, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hud.activeRaceCheckpoint) {
      const cx = (hud.activeRaceCheckpoint.x - hud.playerX) * scale;
      const cz = (hud.activeRaceCheckpoint.z - hud.playerZ) * scale;
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(cx, cz, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Arrow at Center
    ctx.rotate(-hud.playerRotY);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, [hud, onlinePlayers]);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR CLUSTER */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: District, Health, Armor, Stamina, Wanted */}
        <div className="pointer-events-auto flex flex-col gap-2 bg-stone-950/88 border border-stone-800 rounded-xl px-3.5 py-2.5 shadow-lg max-w-[260px]">
          <div className="flex items-center justify-between gap-2 text-xs text-stone-300">
            <span className="font-display font-bold text-amber-400 truncate">{hud.district}</span>
            <span className="font-mono-hud text-stone-400 shrink-0">{formatTime(hud.timeOfDay)}</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-stone-400">
            <span>{seasonLabel[hud.season]}</span>
            <span aria-hidden="true">·</span>
            <span>{weatherLabel[hud.weather]}</span>
            {hud.isParachuting && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400 font-semibold">Paraşüt ({hud.altitude}m)</span>
              </>
            )}
          </div>

          {/* Bars */}
          <div className="space-y-1.5 mt-0.5">
            <div className="flex items-center gap-2">
              <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <div className="h-2 flex-1 bg-stone-800 rounded-full overflow-hidden">
                <div className="h-full bg-rose-500 transition-all duration-150" style={{ width: `${hud.health}%` }} />
              </div>
              <span className="font-mono-hud text-[11px] w-7 text-right text-stone-200">{hud.health}</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <div className="h-1.5 flex-1 bg-stone-800 rounded-full overflow-hidden">
                <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${hud.armor}%` }} />
              </div>
              <span className="font-mono-hud text-[11px] w-7 text-right text-stone-300">{hud.armor}</span>
            </div>
          </div>

          {/* Wanted Stars */}
          {hud.wantedLevel > 0 && (
            <div className="flex items-center gap-1 pt-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${i < hud.wantedLevel ? 'text-amber-400 fill-amber-400' : 'text-stone-700'}`}
                />
              ))}
              <span className="text-[11px] font-semibold text-rose-400 ml-1">Aranıyor</span>
            </div>
          )}
        </div>

        {/* Top-Center: Active Mission & Race Progress */}
        <div className="hidden md:flex flex-col items-center gap-1.5">
          {activeMission && (
            <div className="pointer-events-auto bg-stone-950/88 border border-stone-800 rounded-xl px-4 py-2 text-center shadow-lg max-w-md">
              <div className="text-[11px] text-amber-400 font-semibold">Aktif Görev · {activeMission.title}</div>
              <div className="text-xs text-stone-200 truncate">{activeMission.description}</div>
              <div className="text-[11px] text-stone-400 mt-0.5">
                Hedef: {activeMission.targetLabel} ({Math.round(Math.hypot(activeMission.targetX - hud.playerX, activeMission.targetZ - hud.playerZ))}m)
              </div>
            </div>
          )}
          {hud.activeRaceCheckpoint && (
            <div className="bg-cyan-950/90 border border-cyan-500/50 rounded-lg px-3.5 py-1 text-xs font-mono-hud text-cyan-200">
              Yarış Kontrol Noktası: {hud.activeRaceCheckpoint.idx} / {hud.activeRaceCheckpoint.total}
            </div>
          )}
        </div>

        {/* Top-Right: Money, Weapon, Quick Toolbar */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="bg-stone-950/88 border border-stone-800 rounded-xl px-3.5 py-2.5 shadow-lg text-right">
            <div className="font-mono-hud text-base font-bold text-emerald-400">
              {hud.cash.toLocaleString('tr-TR')} ₺
            </div>
            <div className="font-mono-hud text-[11px] text-stone-400">
              Banka: {hud.bank.toLocaleString('tr-TR')} ₺
            </div>
            <div className="flex items-center justify-end gap-2 mt-1.5 pt-1.5 border-t border-stone-800 text-xs">
              <button
                onClick={onCycleWeapon}
                className="flex items-center gap-1.5 text-stone-200 hover:text-amber-400 transition-colors"
                title="Silah Değiştir (Tab)"
              >
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-medium truncate max-w-[130px]">{hud.activeWeapon.name}</span>
                {hud.activeWeapon.category !== 'yakin' && (
                  <span className="font-mono-hud text-amber-300">({hud.activeWeapon.ammo})</span>
                )}
              </button>
            </div>
          </div>

          {/* Compact Action Strip */}
          <div className="flex items-center gap-1.5 bg-stone-950/88 border border-stone-800 rounded-xl p-1.5 shadow-lg">
            <button
              onClick={() => onOpenPhone('harita')}
              className="p-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 transition-colors"
              title="Telefon & Harita (P)"
            >
              <Smartphone className="w-4 h-4 text-amber-400" />
            </button>
            <button
              onClick={onOpenInventory}
              className="p-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 transition-colors"
              title="Çanta & Envanter (I)"
            >
              <Briefcase className="w-4 h-4 text-emerald-400" />
            </button>
            <button
              onClick={onToggleCamera}
              className="p-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 transition-colors"
              title="Kamera Modu (K)"
            >
              <Camera className="w-4 h-4 text-sky-400" />
            </button>
            <button
              onClick={onCycleRadio}
              className="p-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 transition-colors"
              title={`Radyo: ${station.name}`}
            >
              <Radio className={`w-4 h-4 ${gameState.radioStation > 0 ? 'text-rose-400' : 'text-stone-400'}`} />
            </button>
            <button
              onClick={onToggleMute}
              className="p-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 transition-colors"
              title="Sesi Aç/Kapat"
            >
              {gameState.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-stone-200" />}
            </button>
            <button
              onClick={onOpenMenu}
              className="p-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors"
              title="Oyun Menüsü (Esc)"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* CENTER-BOTTOM PROMPT & BOTTOM ROW */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Mini-Map */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="relative rounded-xl overflow-hidden border-2 border-stone-700 bg-stone-950 shadow-xl w-[124px] h-[124px] sm:w-[148px] sm:h-[148px]">
            <canvas ref={miniMapRef} width={148} height={148} className="w-full h-full block" />
            <button
              onClick={() => onOpenPhone('harita')}
              className="absolute bottom-1 right-1 bg-stone-950/90 border border-stone-700 rounded px-1.5 py-0.5 text-[10px] text-amber-400 flex items-center gap-1"
            >
              <Compass className="w-3 h-3" />
              Harita
            </button>
          </div>
          {gameState.radioStation > 0 && (
            <div className="bg-stone-950/88 border border-stone-800 rounded-lg px-2.5 py-1 text-[11px] text-stone-300 flex items-center gap-1.5">
              <Radio className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="truncate max-w-[130px]">{station.name}</span>
            </div>
          )}
        </div>

        {/* Center-Bottom: Contextual Prompt & Quick Actions */}
        <div className="pointer-events-auto flex flex-col items-center gap-2 mb-1">
          {hud.nearbyPrompt && (
            <button
              onClick={() => (hud.nearbyPrompt?.actionType === 'building' ? onTriggerInteract() : onTriggerVehicle())}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs sm:text-sm shadow-xl transition-transform active:scale-95"
            >
              {hud.nearbyPrompt.label}
            </button>
          )}
          <div className="hidden sm:flex items-center gap-2 bg-stone-950/88 border border-stone-800 rounded-xl px-3 py-1.5 text-[11px] text-stone-300">
            <button onClick={onTriggerAttack} className="hover:text-amber-400">Sağ Tık: Ateş</button>
            <span aria-hidden="true">·</span>
            <button onClick={onTriggerVehicle} className="hover:text-amber-400">F: Araç</button>
            <span aria-hidden="true">·</span>
            <button onClick={onTriggerInteract} className="hover:text-amber-400">E: Gir</button>
            <span aria-hidden="true">·</span>
            <button onClick={() => onOpenPhone()} className="hover:text-amber-400">P: Telefon</button>
            <span aria-hidden="true">·</span>
            <button onClick={onParachuteDrop} className="text-sky-400 hover:text-sky-300">Paraşüt Atlayışı</button>
          </div>
        </div>

        {/* Bottom-Right: Vehicle Gauge or Online Count */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {hud.vehicleName ? (
            <div className="bg-stone-950/90 border border-stone-800 rounded-xl px-4 py-2.5 shadow-xl min-w-[165px]">
              <div className="flex items-center justify-between gap-2 text-xs text-stone-300">
                <Car className="w-4 h-4 text-amber-400" />
                <span className="font-semibold truncate max-w-[115px]">{hud.vehicleName}</span>
              </div>
              <div className="font-mono-hud text-2xl font-bold text-white mt-0.5">
                {hud.speedKmh} <span className="text-xs font-normal text-stone-400">km/s</span>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-1.5 text-[10px] text-stone-400">
                <div>
                  Yakıt: <span className="font-mono-hud text-amber-400">%{hud.vehicleFuel}</span>
                </div>
                <div>
                  Durum: <span className="font-mono-hud text-emerald-400">%{hud.vehicleHealth}</span>
                </div>
              </div>
            </div>
          ) : (
            <button
              onClick={() => onOpenPhone('cok_oyunculu')}
              className="bg-stone-950/88 border border-stone-800 hover:border-amber-500/60 rounded-xl px-3.5 py-2 text-xs text-stone-200 flex items-center gap-2 shadow-lg transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono-hud">{onlinePlayers.length + 1}</span>
              <span>Çevrimiçi</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
