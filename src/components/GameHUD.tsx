import React, { useEffect, useRef } from 'react';
import {
  Briefcase,
  Camera,
  Car,
  Clock,
  Compass,
  Crosshair,
  Flame,
  Gamepad2,
  Heart,
  Lightbulb,
  Lock,
  Menu,
  Phone,
  Radio,
  RotateCw,
  Shield,
  Smartphone,
  Star,
  Unlock,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BUILDINGS, COASTLINE_Z, MISSIONS, ROAD_X, ROAD_Z } from '../data/worldData';
import { RADIO_STATIONS } from '../engine/audio';
import { GameSaveState, HudSnapshot, OnlinePlayerInfo, WeaponId } from '../types/game';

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
  onToggleMobileControls: () => void;
  onCycleWeapon: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onReloadWeapon: () => void;
  onToggleVehicleLock: () => void;
  onTriggerInteract: () => void;
  onTriggerVehicle: () => void;
  onTriggerAttack: () => void;
  onTriggerHorn: () => void;
  onToggleHeadlights: () => void;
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
  onToggleMobileControls,
  onCycleWeapon,
  onSelectWeapon,
  onReloadWeapon,
  onToggleVehicleLock,
  onTriggerInteract,
  onTriggerVehicle,
  onTriggerAttack,
  onTriggerHorn,
  onToggleHeadlights,
  onParachuteDrop,
}) => {
  const miniMapRef = useRef<HTMLCanvasElement | null>(null);
  const activeMission = MISSIONS.find((m) => m.id === gameState.activeMissionId);
  const station = RADIO_STATIONS.find((r) => r.id === gameState.radioStation) || RADIO_STATIONS[0];
  const touchEnabled = gameState.mobileControls.enabled;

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
    const scale = 0.23;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);

    const seaY = (COASTLINE_Z - hud.playerZ) * scale;
    if (seaY < half) {
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(-half, seaY, size, half - seaY + 20);
    }

    ctx.fillStyle = '#52525b';
    ctx.fillRect((-56 - hud.playerX) * scale, (-11 - hud.playerZ) * scale, 92 * scale, 22 * scale);
    ctx.fillRect((321 - hud.playerX) * scale, (122 - hud.playerZ) * scale, 28 * scale, 175 * scale);

    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 3.5;
    ROAD_Z.forEach((rz) => {
      const y = (rz - hud.playerZ) * scale;
      ctx.beginPath();
      ctx.moveTo((-260 - hud.playerX) * scale, y);
      ctx.lineTo((330 - hud.playerX) * scale, y);
      ctx.stroke();
    });
    ROAD_X.forEach((rx) => {
      const x = (rx - hud.playerX) * scale;
      ctx.beginPath();
      ctx.moveTo(x, (-175 - hud.playerZ) * scale);
      ctx.lineTo(x, (255 - hud.playerZ) * scale);
      ctx.stroke();
    });

    BUILDINGS.forEach((b) => {
      const bx = (b.x - hud.playerX) * scale;
      const bz = (b.z - hud.playerZ) * scale;
      if (Math.abs(bx) < half + 10 && Math.abs(bz) < half + 10) {
        ctx.fillStyle = b.accentColor;
        ctx.fillRect(bx - 2.5, bz - 2.5, 5, 5);
      }
    });

    onlinePlayers.forEach((op) => {
      const ox = (op.x - hud.playerX) * scale;
      const oz = (op.z - hud.playerZ) * scale;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ox, oz, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    if (hud.waypoint) {
      const wx = (hud.waypoint.x - hud.playerX) * scale;
      const wz = (hud.waypoint.z - hud.playerZ) * scale;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(wx, wz, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hud.activeRaceCheckpoint) {
      const cx = (hud.activeRaceCheckpoint.x - hud.playerX) * scale;
      const cz = (hud.activeRaceCheckpoint.z - hud.playerZ) * scale;
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(cx, cz, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hud.activeEvent) {
      const ex = (hud.activeEvent.x - hud.playerX) * scale;
      const ez = (hud.activeEvent.z - hud.playerZ) * scale;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(ex, ez, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Accurate world heading on North-up mini-map
    ctx.rotate(Math.PI - hud.playerRotY);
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

  const vehicleGaugeCard = hud.vehicleName ? (
    <div className="bg-stone-950/92 border border-stone-700 rounded-xl px-3.5 py-2 shadow-xl min-w-[175px]">
      <div className="flex items-center justify-between gap-2 text-xs text-stone-300">
        <div className="flex items-center gap-1.5 min-w-0">
          <Car className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-semibold truncate max-w-[115px]">{hud.vehicleName}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onToggleVehicleLock}
            className={`p-1 rounded ${hud.activeVehicleLocked ? 'text-rose-400' : 'text-emerald-400 hover:text-emerald-300'}`}
            title="Araç Kilidi (U)"
          >
            {hud.activeVehicleLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onToggleHeadlights}
            className={`p-1 rounded ${hud.headlightsOn ? 'text-amber-300' : 'text-stone-500 hover:text-stone-300'}`}
            title="Far (L)"
          >
            <Lightbulb className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onTriggerHorn}
            className="p-1 rounded text-stone-400 hover:text-amber-300"
            title="Korna (H)"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-2 mt-0.5">
        <div className="font-mono-hud text-xl sm:text-2xl font-bold text-white">
          {hud.speedKmh} <span className="text-[11px] font-normal text-stone-400">km/s</span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-stone-400">
          <span>
            Yakıt <span className={`font-mono-hud ${hud.vehicleFuel < 20 ? 'text-rose-400 font-bold' : 'text-amber-400'}`}>%{hud.vehicleFuel}</span>
          </span>
          <span>
            Durum <span className="font-mono-hud text-emerald-400">%{hud.vehicleHealth}</span>
          </span>
        </div>
      </div>
      {hud.vehicleCategory !== 'bisiklet' && (
        <div className="flex items-center gap-1.5 mt-1">
          <Flame className="w-3 h-3 text-sky-400 shrink-0" />
          <div className="h-1.5 flex-1 bg-stone-800 rounded-full overflow-hidden">
            <div className="h-full bg-sky-400 transition-all duration-100" style={{ width: `${hud.vehicleNitro}%` }} />
          </div>
          <span className="font-mono-hud text-[9px] text-sky-300">N2O</span>
        </div>
      )}
    </div>
  ) : null;

  const showReticle = !hud.vehicleName && !hud.inInterior && hud.activeWeapon.category !== 'yakin';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {showReticle && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative w-4 h-4 flex items-center justify-center opacity-75">
            <div className="w-1 h-1 rounded-full bg-amber-300 shadow" />
            <div className="absolute top-0 w-[1.5px] h-1 bg-white/80" />
            <div className="absolute bottom-0 w-[1.5px] h-1 bg-white/80" />
            <div className="absolute left-0 h-[1.5px] w-1 bg-white/80" />
            <div className="absolute right-0 h-[1.5px] w-1 bg-white/80" />
          </div>
        </div>
      )}
      {/* TOP BAR CLUSTER */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Harmonized Mini-Map + Vitals Cluster (no overlap with mobile touch controls!) */}
        <div className="pointer-events-auto flex flex-col sm:flex-row items-start gap-2">
          {/* Mini-Map */}
          <div className="flex flex-col gap-1">
            <div className="relative rounded-xl overflow-hidden border-2 border-stone-700 bg-stone-950 shadow-xl w-[96px] h-[96px] sm:w-[138px] sm:h-[138px]">
              <canvas ref={miniMapRef} width={138} height={138} className="w-full h-full block" />
              <button
                onClick={() => onOpenPhone('harita')}
                className="absolute bottom-1 right-1 bg-stone-950/90 border border-stone-700 rounded px-1.5 py-0.5 text-[10px] text-amber-400 flex items-center gap-1"
              >
                <Compass className="w-2.5 h-2.5" />
                Harita
              </button>
            </div>
            {gameState.radioStation > 0 && (
              <div className="hidden sm:flex bg-stone-950/90 border border-stone-800 rounded-lg px-2 py-0.5 text-[10px] text-stone-300 items-center gap-1.5 max-w-[138px]">
                <Radio className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate">{station.name}</span>
              </div>
            )}
          </div>

          {/* Vitals & District Card */}
          <div className="flex flex-col gap-1.5 bg-stone-950/90 border border-stone-800 rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5 shadow-lg w-[162px] sm:w-[215px]">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-stone-300">
              <span className="font-display font-bold text-amber-400 truncate">{hud.district}</span>
              <span className="font-mono-hud text-stone-400 shrink-0">{formatTime(hud.timeOfDay)}</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-stone-400">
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

            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <Heart className="w-3 h-3 text-rose-500 shrink-0" />
                <div className="h-1.5 flex-1 bg-stone-800 rounded-full overflow-hidden">
                  <div className="h-full bg-rose-500 transition-all duration-150" style={{ width: `${hud.health}%` }} />
                </div>
                <span className="font-mono-hud text-[10px] w-6 text-right text-stone-200">{hud.health}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Shield className="w-3 h-3 text-sky-400 shrink-0" />
                <div className="h-1.5 flex-1 bg-stone-800 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${hud.armor}%` }} />
                </div>
                <span className="font-mono-hud text-[10px] w-6 text-right text-stone-300">{hud.armor}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Zap className="w-3 h-3 text-amber-400 shrink-0" />
                <div className="h-1.5 flex-1 bg-stone-800 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${hud.stamina}%` }} />
                </div>
                <span className="font-mono-hud text-[10px] w-6 text-right text-stone-300">{hud.stamina}</span>
              </div>
            </div>

            {hud.wantedLevel > 0 && (
              <div className="flex items-center gap-0.5 pt-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${i < hud.wantedLevel ? 'text-amber-400 fill-amber-400' : 'text-stone-700'}`}
                  />
                ))}
                <span className={`text-[10px] font-semibold ml-1 ${hud.policeSearchState === 'searching' ? 'text-amber-300' : 'text-rose-400'}`}>
                  {hud.policeSearchState === 'searching' ? `Arıyor (${hud.policeSearchTimer}s)` : 'Takip'}
                </span>
              </div>
            )}

            <button
              onClick={() => onOpenPhone('cete')}
              className="mt-0.5 flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-800 text-[10px] text-stone-200 transition-colors"
            >
              {gameState.gang?.created ? (
                <>
                  <span className="flex items-center gap-1 truncate">
                    <span
                      className="px-1 py-0.2 rounded font-mono-hud font-bold text-white"
                      style={{ backgroundColor: gameState.gang.color }}
                    >
                      {gameState.gang.tag}
                    </span>
                    <span className="truncate">{gameState.gang.name}</span>
                  </span>
                  <span className="font-mono-hud text-amber-300 shrink-0">{gameState.gang.members.length} Üye</span>
                </>
              ) : (
                <span className="text-rose-400 font-semibold w-full text-center">+ Çete Kur & Ekip Topla</span>
              )}
            </button>
          </div>
        </div>

        {/* Top-Center: Active Mission, Countdown, Event & Race Progress */}
        <div className="hidden md:flex flex-col items-center gap-1.5">
          {activeMission && (
            <div className="pointer-events-auto bg-stone-950/90 border border-stone-800 rounded-xl px-4 py-2 text-center shadow-lg max-w-sm">
              <div className="flex items-center justify-center gap-2 text-[11px] text-amber-400 font-semibold">
                <span>Aktif Görev · {activeMission.title}</span>
                {hud.missionTimeLeft !== null && hud.missionTimeLeft !== undefined && (
                  <span className={`font-mono-hud flex items-center gap-0.5 px-1.5 py-0.5 rounded ${hud.missionTimeLeft <= 20 ? 'bg-rose-600 text-white' : 'bg-stone-800 text-amber-300'}`}>
                    <Clock className="w-3 h-3" />
                    {hud.missionTimeLeft}s
                  </span>
                )}
              </div>
              <div className="text-xs text-stone-200 truncate">{activeMission.description}</div>
              <div className="text-[11px] text-stone-400 mt-0.5">
                Hedef: {activeMission.targetLabel} ({Math.round(Math.hypot(activeMission.targetX - hud.playerX, activeMission.targetZ - hud.playerZ))}m)
              </div>
            </div>
          )}
          {hud.activeEvent && (
            <div className="bg-rose-950/90 border border-rose-500/60 rounded-lg px-3 py-1 text-[11px] text-rose-200 font-medium">
              Etkinlik: {hud.activeEvent.title} ({Math.round(Math.hypot(hud.activeEvent.x - hud.playerX, hud.activeEvent.z - hud.playerZ))}m)
            </div>
          )}
          {hud.activeRaceCheckpoint && (
            <div className="bg-cyan-950/90 border border-cyan-500/50 rounded-lg px-3.5 py-1 text-xs font-mono-hud text-cyan-200">
              Yarış Kontrol Noktası: {hud.activeRaceCheckpoint.idx} / {hud.activeRaceCheckpoint.total}
            </div>
          )}
        </div>

        {/* Top-Right: Money, Weapon, Unified Toolbar */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="bg-stone-950/90 border border-stone-800 rounded-xl px-3 py-2 shadow-lg text-right max-w-[178px] sm:max-w-none">
            <div className="font-mono-hud text-sm sm:text-base font-bold text-emerald-400">
              {hud.cash.toLocaleString('tr-TR')} ₺
            </div>
            <div className="font-mono-hud text-[10px] sm:text-[11px] text-stone-400">
              Banka: {hud.bank.toLocaleString('tr-TR')} ₺
            </div>
            <div className="flex items-center justify-end gap-1.5 mt-1 pt-1 border-t border-stone-800 text-[11px] sm:text-xs">
              <button
                onClick={onCycleWeapon}
                className="flex items-center gap-1 text-stone-200 hover:text-amber-400 transition-colors"
                title="Silah Değiştir (Tab / 1-6)"
              >
                <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-medium truncate max-w-[85px] sm:max-w-[125px]">{hud.activeWeapon.name}</span>
                {hud.activeWeapon.category !== 'yakin' && (
                  <span className="font-mono-hud text-amber-300">
                    ({hud.activeWeapon.magAmmo ?? hud.activeWeapon.ammo}/{hud.activeWeapon.ammo})
                  </span>
                )}
              </button>
              {hud.activeWeapon.category !== 'yakin' && (
                <button
                  onClick={onReloadWeapon}
                  className={`p-1 rounded bg-stone-800 hover:bg-stone-700 text-[10px] ${hud.reloading ? 'text-amber-400' : 'text-stone-300'}`}
                  title="Şarjör Değiştir (R)"
                >
                  <RotateCw className={`w-3 h-3 ${hud.reloading ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>
            <div className="hidden sm:flex items-center justify-end gap-1 mt-1.5">
              {(['yumruk', 'sopa', 'tabanca', 'pompali', 'tufek', 'keskin_nisanci'] as WeaponId[]).map((wid, idx) => {
                const w = gameState.weapons[wid];
                if (!w?.owned) return null;
                const active = hud.activeWeapon.id === wid;
                return (
                  <button
                    key={wid}
                    onClick={() => onSelectWeapon(wid)}
                    title={w.name}
                    className={`w-6 h-5 rounded text-[10px] font-mono-hud font-bold transition-colors ${
                      active
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified Single Action Toolbar */}
          <div className="flex flex-wrap justify-end items-center gap-1 bg-stone-950/90 border border-stone-800 rounded-xl p-1 shadow-lg max-w-[186px] sm:max-w-none">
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
              onClick={onToggleMobileControls}
              className={`p-2 rounded-lg transition-colors ${
                touchEnabled ? 'bg-emerald-600 text-white' : 'bg-stone-900 hover:bg-stone-800 text-stone-400'
              }`}
              title={touchEnabled ? 'Dokunmatik Kontroller Açık' : 'Dokunmatik Kontrolleri Aç'}
            >
              <Gamepad2 className="w-4 h-4" />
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

      {/* BOTTOM CLUSTER — Cleanly non-overlapping with MobileControls */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left spacer when touch controls are enabled, or online status pill when desktop */}
        <div className="pointer-events-auto">
          {!touchEnabled && (
            <button
              onClick={() => onOpenPhone('cok_oyunculu')}
              className="bg-stone-950/90 border border-stone-800 hover:border-amber-500/60 rounded-xl px-3.5 py-2 text-xs text-stone-200 flex items-center gap-2 shadow-lg transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono-hud">{onlinePlayers.length + 1}</span>
              <span>Çevrimiçi</span>
            </button>
          )}
        </div>

        {/* Bottom-Center: Nearby Prompt + Vehicle Gauge (when touch enabled so corners stay free) + Desktop Hints */}
        <div
          className={`pointer-events-auto flex flex-col items-center gap-2 ${
            touchEnabled ? 'mb-36 sm:mb-2' : 'mb-1'
          }`}
        >
          {touchEnabled && vehicleGaugeCard}

          {hud.nearbyPrompt && (
            <button
              onClick={() => (hud.nearbyPrompt?.actionType === 'building' ? onTriggerInteract() : onTriggerVehicle())}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs sm:text-sm shadow-xl transition-transform active:scale-95"
            >
              {hud.nearbyPrompt.label}
            </button>
          )}

          {!touchEnabled && (
            <div className="hidden md:flex items-center gap-2 bg-stone-950/90 border border-stone-800 rounded-xl px-3 py-1.5 text-[11px] text-stone-300">
              <button onClick={onTriggerAttack} className="hover:text-amber-400">Sağ Tık: Ateş</button>
              <span aria-hidden="true">·</span>
              <button onClick={onTriggerVehicle} className="hover:text-amber-400">F: Araç</button>
              <span aria-hidden="true">·</span>
              <button onClick={onTriggerInteract} className="hover:text-amber-400">E: Gir</button>
              <span aria-hidden="true">·</span>
              <span>Shift: Nitro / Koş</span>
              <span aria-hidden="true">·</span>
              <span>R: Şarjör · U: Kilit · L: Far · H: Korna</span>
              <span aria-hidden="true">·</span>
              <button onClick={onParachuteDrop} className="text-sky-400 hover:text-sky-300">Paraşüt Atlayışı</button>
            </div>
          )}
        </div>

        {/* Bottom-Right: Vehicle Gauge when Desktop (touch disabled) */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {!touchEnabled && vehicleGaugeCard}
        </div>
      </div>
    </div>
  );
};
