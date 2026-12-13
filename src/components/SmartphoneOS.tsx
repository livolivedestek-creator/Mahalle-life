import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Building2,
  Car,
  CheckCircle2,
  Compass,
  CreditCard,
  Crosshair,
  Globe,
  Home,
  Lock,
  MessageSquare,
  Navigation,
  PhoneCall,
  Send,
  Settings,
  Shield,
  Sliders,
  Target,
  Trash2,
  TrendingUp,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { BUILDINGS, COASTLINE_Z, COLLECTIBLES, DISTRICTS, MISSIONS, ROAD_X, ROAD_Z, VEHICLE_CATALOG, createDefaultGangState } from '../data/worldData';
import { audioEngine } from '../engine/audio';
import { ChatMessage, mpClient } from '../engine/multiplayerClient';
import {
  DistrictId,
  GameSaveState,
  GangMember,
  HudSnapshot,
  NpcProfile,
  OnlinePlayerInfo,
  PartyInfo,
  RaceLobbyInfo,
  SeasonType,
  WeaponId,
  WeatherType,
} from '../types/game';

export type PhoneAppId =
  | 'home'
  | 'harita'
  | 'kisiler'
  | 'mesajlar'
  | 'banka'
  | 'galeri'
  | 'emlak'
  | 'gorevler'
  | 'isletme'
  | 'cete'
  | 'ayarlar'
  | 'istatistik'
  | 'cok_oyunculu';

interface SmartphoneOSProps {
  isOpen: boolean;
  initialApp?: PhoneAppId;
  gameState: GameSaveState;
  hud: HudSnapshot;
  onlinePlayers: OnlinePlayerInfo[];
  parties: PartyInfo[];
  races: RaceLobbyInfo[];
  chatMessages: ChatMessage[];
  friends: string[];
  friendRequests: string[];
  wsConnected: boolean;
  authToken: string | null;
  onClose: () => void;
  onUpdateState: (mutator: (prev: GameSaveState) => GameSaveState) => void;
  onSetWaypoint: (wp: { x: number; z: number; label: string } | null) => void;
  onFastTravel: (x: number, z: number, highAltitude?: boolean) => void;
  onCallVehicle: (uid: string) => void;
  onRecallGang?: () => void;
  onManualSave: () => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn' | 'cash' | 'crime') => void;
  onFriendsSync: (friends: string[], reqs: string[]) => void;
}

export const SmartphoneOS: React.FC<SmartphoneOSProps> = ({
  isOpen,
  initialApp = 'home',
  gameState,
  hud,
  onlinePlayers,
  parties,
  races,
  chatMessages,
  friends,
  friendRequests,
  wsConnected,
  authToken,
  onClose,
  onUpdateState,
  onSetWaypoint,
  onFastTravel,
  onCallVehicle,
  onRecallGang,
  onManualSave,
  onShowToast,
  onFriendsSync,
}) => {
  const [app, setApp] = useState<PhoneAppId>(initialApp);
  const [selectedNpc, setSelectedNpc] = useState<NpcProfile | null>(null);
  const [npcReply, setNpcReply] = useState<string | null>(null);
  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState<'global' | 'party'>('global');
  const [bankAmount, setBankAmount] = useState('1000');
  const [transferUser, setTransferUser] = useState('');
  const [partyName, setPartyName] = useState('Mahalle Ekibi');
  const [raceTitle, setRaceTitle] = useState('Şehir Hız Yarışı');
  const [friendInput, setFriendInput] = useState('');
  const [gangNameInput, setGangNameInput] = useState('Çınarlı Kartalları');
  const [gangTagInput, setGangTagInput] = useState('CNR');
  const [gangColorInput, setGangColorInput] = useState('#dc2626');
  const [gangMottoInput, setGangMottoInput] = useState('Mahalle Bizimdir');
  const [leaderboard, setLeaderboard] = useState<Array<{ username: string; level: number; money: number; online: boolean }>>([]);
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setApp(initialApp);
      audioEngine.playPhoneClick();
    }
  }, [isOpen, initialApp]);

  useEffect(() => {
    if (app === 'istatistik' && isOpen) {
      fetch('/api/leaderboard')
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.leaderboard)) setLeaderboard(d.leaderboard);
        })
        .catch(() => {});
    }
  }, [app, isOpen]);

  // Draw Full Interactive World Map
  useEffect(() => {
    if (!isOpen || app !== 'harita') return;
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const toPx = (wx: number, wz: number) => ({
      x: ((wx + 520) / 1040) * w,
      y: ((wz + 480) / 960) * h,
    });

    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 0, w, h);

    // Sea
    const seaTop = toPx(0, COASTLINE_Z).y;
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, seaTop, w, h - seaTop);

    // District Zones
    Object.values(DISTRICTS).forEach((d) => {
      const p = toPx(d.cx, d.cz);
      ctx.fillStyle = `${d.color}28`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d6d3d1';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.name.split('(')[0].trim(), p.x, p.y - 10);
    });

    // Mahalle Plaza & Airport Runway
    const plA = toPx(-56, -11);
    const plB = toPx(36, 11);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(plA.x, plA.y, plB.x - plA.x, plB.y - plA.y);

    const rwA = toPx(321, 122);
    const rwB = toPx(349, 297);
    ctx.fillStyle = '#334155';
    ctx.fillRect(rwA.x, rwA.y, rwB.x - rwA.x, rwB.y - rwA.y);

    // Roads
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 3;
    ROAD_Z.forEach((rz) => {
      const a = toPx(-260, rz);
      const b = toPx(330, rz);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });
    ROAD_X.forEach((rx) => {
      const a = toPx(rx, -175);
      const b = toPx(rx, 255);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    // Buildings
    BUILDINGS.forEach((b) => {
      const p = toPx(b.x, b.z);
      ctx.fillStyle = b.accentColor;
      ctx.fillRect(p.x - 3.5, p.y - 3.5, 7, 7);
    });

    // Online Players
    onlinePlayers.forEach((op) => {
      const p = toPx(op.x, op.z);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Waypoint
    if (hud.waypoint) {
      const wp = toPx(hud.waypoint.x, hud.waypoint.z);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active Dynamic City Event
    if (hud.activeEvent) {
      const ep = toPx(hud.activeEvent.x, hud.activeEvent.z);
      ctx.strokeStyle = '#fb7185';
      ctx.fillStyle = '#fb718544';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player
    const me = toPx(hud.playerX, hud.playerZ);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(me.x, me.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [isOpen, app, hud, onlinePlayers]);

  if (!isOpen) return null;

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const wx = Math.round(nx * 1040 - 520);
    const wz = Math.round(ny * 960 - 480);
    onSetWaypoint({ x: wx, z: wz, label: `Özel İşaret (${wx}, ${wz})` });
    onShowToast(`GPS rotası ayarlandı (${wx}, ${wz})`, 'info');
  };

  const appsGrid: Array<{ id: PhoneAppId; label: string; color: string; icon: React.ReactNode }> = [
    { id: 'harita', label: 'Harita & GPS', color: 'bg-sky-600', icon: <Compass className="w-6 h-6" /> },
    { id: 'gorevler', label: 'Görevler', color: 'bg-amber-600', icon: <Target className="w-6 h-6" /> },
    { id: 'banka', label: 'Banka & Borsa', color: 'bg-emerald-600', icon: <CreditCard className="w-6 h-6" /> },
    { id: 'galeri', label: 'Araç Galerisi', color: 'bg-rose-600', icon: <Car className="w-6 h-6" /> },
    { id: 'emlak', label: 'Emlak & Evler', color: 'bg-teal-600', icon: <Home className="w-6 h-6" /> },
    { id: 'isletme', label: 'İşletmelerim', color: 'bg-indigo-600', icon: <Building2 className="w-6 h-6" /> },
    { id: 'cete', label: 'Çete & Ekip', color: 'bg-red-700', icon: <Shield className="w-6 h-6" /> },
    { id: 'kisiler', label: 'Kişiler & Aile', color: 'bg-orange-600', icon: <Users className="w-6 h-6" /> },
    { id: 'mesajlar', label: 'Mesajlar', color: 'bg-blue-600', icon: <MessageSquare className="w-6 h-6" /> },
    { id: 'cok_oyunculu', label: 'Çok Oyunculu', color: 'bg-violet-600', icon: <Globe className="w-6 h-6" /> },
    { id: 'istatistik', label: 'Yetenek & Skor', color: 'bg-stone-700', icon: <Award className="w-6 h-6" /> },
    { id: 'ayarlar', label: 'Ayarlar & Kayıt', color: 'bg-zinc-700', icon: <Settings className="w-6 h-6" /> },
  ];

  const myParty = parties.find((p) => p.members.includes(mpClient.getSelfId()));

  const handleFriendAction = async (targetUsername: string, action: 'request' | 'accept' | 'remove') => {
    if (!authToken) {
      onShowToast('Arkadaşlık için giriş yapmış hesap gereklidir.', 'warn');
      return;
    }
    try {
      const res = await fetch('/api/social/friend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ targetUsername, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        onShowToast(data.error || 'İşlem başarısız', 'warn');
        return;
      }
      onFriendsSync(data.friends || [], data.friendRequests || []);
      onShowToast('Arkadaş listesi güncellendi.', 'info');
    } catch {
      onShowToast('Sunucu bağlantısı yok.', 'warn');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-3 sm:p-6">
      <div className="relative w-full max-w-[440px] h-[90vh] max-h-[760px] bg-stone-950 border-[3px] border-stone-700 rounded-[34px] shadow-2xl flex flex-col overflow-hidden">
        {/* Phone Top Status Notch */}
        <div className="flex items-center justify-between px-5 py-3 bg-stone-900 border-b border-stone-800 text-xs">
          <div className="flex items-center gap-2">
            {app !== 'home' && (
              <button
                onClick={() => {
                  setApp('home');
                  setSelectedNpc(null);
                  audioEngine.playPhoneClick();
                }}
                className="p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <span className="font-display font-bold text-amber-400">MAHALLE OS</span>
          </div>
          <div className="flex items-center gap-2 font-mono-hud text-stone-300">
            <span>{wsConnected ? 'Çevrimiçi' : 'Yerel'}</span>
            <button onClick={onClose} className="p-1 rounded-lg bg-stone-800 hover:bg-rose-600 text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Phone Body */}
        <div className="flex-1 overflow-y-auto mahalle-scroll p-4 space-y-4">
          {app === 'home' && (
            <>
              <div className="bg-stone-900 border border-stone-800 rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-stone-400">Hoş geldin, {gameState.username}</div>
                  <div className="font-mono-hud text-lg font-bold text-emerald-400">
                    {(gameState.cash + gameState.bank).toLocaleString('tr-TR')} ₺
                  </div>
                </div>
                <div className="text-right text-xs text-stone-300">
                  <div>Seviye {gameState.level}</div>
                  <div className="text-amber-400">Saygınlık: {gameState.respect}</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {appsGrid.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setApp(item.id);
                      audioEngine.playPhoneClick();
                    }}
                    className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-stone-900/90 hover:bg-stone-800 border border-stone-800 transition-colors"
                  >
                    <div className={`w-12 h-12 rounded-2xl ${item.color} text-white flex items-center justify-center shadow`}>
                      {item.icon}
                    </div>
                    <span className="text-[11px] font-medium text-stone-200 text-center leading-tight">{item.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* 1. HARİTA & GPS */}
          {app === 'harita' && (
            <div className="space-y-3">
              <div className="text-xs text-stone-400">Harita üzerine dokunarak GPS rotası oluştur veya aşağıdaki noktalara hızlı git.</div>
              <canvas
                ref={mapCanvasRef}
                width={380}
                height={320}
                onClick={handleMapClick}
                className="w-full rounded-xl border border-stone-700 cursor-crosshair"
              />
              {hud.waypoint && (
                <div className="flex items-center justify-between bg-amber-500/15 border border-amber-500/40 rounded-xl px-3 py-2 text-xs">
                  <span className="text-amber-300 font-medium">GPS: {hud.waypoint.label}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onFastTravel(hud.waypoint!.x, hud.waypoint!.z)}
                      className="px-2 py-1 rounded bg-amber-500 text-stone-950 font-semibold"
                    >
                      Git
                    </button>
                    <button onClick={() => onSetWaypoint(null)} className="px-2 py-1 rounded bg-stone-800 text-stone-300">
                      Sil
                    </button>
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-stone-300">Önemli Noktalar & Bölgeler</div>
                {BUILDINGS.map((b) => {
                  const doorOffset = b.depth * 0.5 + 4.2;
                  const doorX = Math.round(b.x + Math.sin(b.rotY) * doorOffset);
                  const doorZ = Math.round(b.z + Math.cos(b.rotY) * doorOffset);
                  return (
                    <div key={b.id} className="flex items-center justify-between bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs">
                      <div>
                        <div className="font-semibold text-stone-100">{b.name}</div>
                        <div className="text-[11px] text-stone-400">{DISTRICTS[b.district].name}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => {
                            onSetWaypoint({ x: doorX, z: doorZ, label: b.name });
                            onShowToast(`${b.name} için GPS ayarlandı.`, 'info');
                          }}
                          className="px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-sky-400 flex items-center gap-1"
                        >
                          <Navigation className="w-3 h-3" />
                          GPS
                        </button>
                        <button
                          onClick={() => {
                            onFastTravel(doorX, doorZ);
                            onClose();
                          }}
                          className="px-2 py-1 rounded-lg bg-amber-500 text-stone-950 font-semibold"
                        >
                          Işınlan
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. GÖREVLER */}
          {app === 'gorevler' && (
            <div className="space-y-2.5">
              <div className="text-xs text-stone-400">Ana hikâye zincirini, iş görevlerini ve takım operasyonlarını buradan yönet.</div>
              {MISSIONS.map((m) => {
                const done = gameState.completedMissions.includes(m.id);
                const active = gameState.activeMissionId === m.id;
                return (
                  <div key={m.id} className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-amber-400 font-semibold">{m.category.toUpperCase()} · {m.giverNpc}</div>
                        <div className="text-sm font-bold text-stone-100">{m.title}</div>
                      </div>
                      {done && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                    </div>
                    <p className="text-xs text-stone-300">{m.description}</p>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="font-mono-hud text-emerald-400">+{m.rewardCash.toLocaleString('tr-TR')} ₺ · +{m.rewardRespect} Saygınlık</span>
                      <button
                        onClick={() => {
                          onUpdateState((s) => ({ ...s, activeMissionId: m.id }));
                          onSetWaypoint({ x: m.targetX, z: m.targetZ, label: m.targetLabel });
                          onShowToast(`Görev seçildi: ${m.title}`, 'info');
                        }}
                        className={`px-3 py-1.5 rounded-lg font-semibold ${
                          active ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-stone-950'
                        }`}
                      >
                        {active ? 'Aktif (GPS Açık)' : done ? 'Tekrar Oyna' : 'Başlat'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. BANKA & BORSA */}
          {app === 'banka' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-stone-900 border border-stone-800 rounded-xl p-3">
                  <div className="text-[11px] text-stone-400">Nakit Cüzdan</div>
                  <div className="font-mono-hud text-base font-bold text-emerald-400">{gameState.cash.toLocaleString('tr-TR')} ₺</div>
                </div>
                <div className="bg-stone-900 border border-stone-800 rounded-xl p-3">
                  <div className="text-[11px] text-stone-400">Banka Hesabı</div>
                  <div className="font-mono-hud text-base font-bold text-sky-400">{gameState.bank.toLocaleString('tr-TR')} ₺</div>
                </div>
              </div>

              {gameState.debt > 0 && (
                <div className="bg-rose-950/60 border border-rose-700 rounded-xl p-3 flex items-center justify-between text-xs">
                  <span>Kredi Borcu: <strong className="font-mono-hud text-rose-300">{gameState.debt.toLocaleString('tr-TR')} ₺</strong></span>
                  <button
                    onClick={() => {
                      const pay = Math.min(gameState.debt, gameState.bank + gameState.cash);
                      onUpdateState((s) => {
                        const fromBank = Math.min(s.bank, pay);
                        const fromCash = pay - fromBank;
                        return { ...s, bank: s.bank - fromBank, cash: s.cash - fromCash, debt: s.debt - pay };
                      });
                      audioEngine.playCashChime();
                    }}
                    className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold"
                  >
                    Borcu Öde
                  </button>
                </div>
              )}

              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="text-xs font-semibold text-stone-200">ATM & Transfer İşlemleri</div>
                <input
                  type="number"
                  value={bankAmount}
                  onChange={(e) => setBankAmount(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-1.5 text-sm font-mono-hud text-white"
                  placeholder="Tutar (₺)"
                />
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <button
                    onClick={() => {
                      const amt = Math.max(0, Math.round(Number(bankAmount) || 0));
                      if (amt > gameState.cash || amt <= 0) return onShowToast('Yetersiz nakit.', 'warn');
                      onUpdateState((s) => ({
                        ...s,
                        cash: s.cash - amt,
                        bank: s.bank + amt,
                        transactions: [{ id: 'tx_' + Date.now(), title: 'ATM Para Yatırma', amount: amt, type: 'gelir', ts: Date.now() }, ...s.transactions.slice(0, 14)],
                      }));
                      audioEngine.playCashChime();
                    }}
                    className="py-2 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    Yatır
                  </button>
                  <button
                    onClick={() => {
                      const amt = Math.max(0, Math.round(Number(bankAmount) || 0));
                      if (amt > gameState.bank || amt <= 0) return onShowToast('Yetersiz banka bakiyesi.', 'warn');
                      onUpdateState((s) => ({
                        ...s,
                        cash: s.cash + amt,
                        bank: s.bank - amt,
                        transactions: [{ id: 'tx_' + Date.now(), title: 'ATM Para Çekme', amount: amt, type: 'gider', ts: Date.now() }, ...s.transactions.slice(0, 14)],
                      }));
                      audioEngine.playCashChime();
                    }}
                    className="py-2 rounded-lg bg-sky-600 text-white font-semibold"
                  >
                    Çek
                  </button>
                  <button
                    onClick={() => {
                      const amt = Math.max(1000, Math.min(50000, Math.round(Number(bankAmount) || 5000)));
                      onUpdateState((s) => ({
                        ...s,
                        bank: s.bank + amt,
                        debt: s.debt + Math.round(amt * 1.1),
                        transactions: [{ id: 'tx_' + Date.now(), title: 'Banka Kredisi', amount: amt, type: 'gelir', ts: Date.now() }, ...s.transactions.slice(0, 14)],
                      }));
                      onShowToast(`${amt.toLocaleString('tr-TR')} ₺ kredi çekildi.`, 'cash');
                    }}
                    className="py-2 rounded-lg bg-amber-600 text-stone-950 font-semibold"
                  >
                    Kredi Al
                  </button>
                </div>

                <div className="flex gap-2 pt-2 border-t border-stone-800">
                  <input
                    value={transferUser}
                    onChange={(e) => setTransferUser(e.target.value)}
                    placeholder="Oyuncu adı..."
                    className="flex-1 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    onClick={() => {
                      const amt = Math.max(0, Math.round(Number(bankAmount) || 0));
                      if (!transferUser.trim() || amt <= 0 || amt > gameState.bank) return onShowToast('Geçerli tutar ve oyuncu gir.', 'warn');
                      mpClient.send({ type: 'transfer:money', toUsername: transferUser.trim(), amount: amt });
                      onUpdateState((s) => ({
                        ...s,
                        bank: s.bank - amt,
                        transactions: [{ id: 'tx_' + Date.now(), title: `Transfer -> ${transferUser}`, amount: amt, type: 'transfer', ts: Date.now() }, ...s.transactions.slice(0, 14)],
                      }));
                      onShowToast(`${transferUser} oyuncusuna ${amt} ₺ gönderildi.`, 'cash');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold"
                  >
                    Havale
                  </button>
                </div>
              </div>

              {/* Yatırım & Borsa */}
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                  <TrendingUp className="w-4 h-4" />
                  Yatırım & Borsa Piyasası
                </div>
                {gameState.investments.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between text-xs py-1.5 border-b border-stone-800 last:border-0">
                    <div>
                      <div className="font-semibold text-stone-100">{inv.name}</div>
                      <div className="font-mono-hud text-stone-400">
                        {inv.price} ₺ · Hisse: {inv.shares}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => {
                          if (gameState.bank < inv.price) return onShowToast('Bankada bakiye yetersiz.', 'warn');
                          onUpdateState((s) => ({
                            ...s,
                            bank: s.bank - inv.price,
                            investments: s.investments.map((x) => (x.id === inv.id ? { ...x, shares: x.shares + 1 } : x)),
                          }));
                        }}
                        className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold"
                      >
                        Al
                      </button>
                      <button
                        onClick={() => {
                          if (inv.shares <= 0) return;
                          onUpdateState((s) => ({
                            ...s,
                            bank: s.bank + inv.price,
                            investments: s.investments.map((x) => (x.id === inv.id ? { ...x, shares: x.shares - 1 } : x)),
                          }));
                        }}
                        className="px-2 py-1 rounded bg-rose-600 text-white font-semibold"
                      >
                        Sat
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {gameState.transactions.length > 0 && (
                <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-1.5">
                  <div className="text-xs font-semibold text-stone-300">Son Hesap Hareketleri</div>
                  {gameState.transactions.slice(0, 6).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between text-[11px] py-1 border-b border-stone-800 last:border-0">
                      <span className="text-stone-300 truncate max-w-[200px]">{tx.title}</span>
                      <span className={`font-mono-hud font-semibold ${tx.type === 'gelir' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {tx.type === 'gelir' ? '+' : '-'}{tx.amount.toLocaleString('tr-TR')} ₺
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. ARAÇ GALERİSİ & GARAJ */}
          {app === 'galeri' && (() => {
            const totalGarageSlots = gameState.properties
              .filter((p) => p.owned || p.rented)
              .reduce((sum, p) => sum + p.garageSlots, 0);
            const storedVehicles = gameState.ownedVehicles.filter((v) => Boolean(v.inGaragePropertyId));
            const firstGarageProp = gameState.properties.find((p) => (p.owned || p.rented) && p.garageSlots > 0);
            return (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-400">Araçlarım ({gameState.ownedVehicles.length})</span>
                <span className="text-stone-400 font-mono-hud">Garaj Kapasitesi: {storedVehicles.length}/{totalGarageSlots}</span>
              </div>
              {gameState.ownedVehicles.map((ov) => (
                <div key={ov.uid} className="flex flex-col gap-2 bg-stone-900 border border-stone-800 rounded-xl p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-stone-100 flex items-center gap-1.5">
                        <span>{ov.name}</span>
                        {ov.inGaragePropertyId && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 text-[10px] font-medium">Garajda</span>
                        )}
                        {ov.locked && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 text-[10px] font-medium">Kilitli</span>
                        )}
                      </div>
                      <div className="text-stone-400">Motor Sv.{ov.engineLevel} · Yakıt %{Math.round(ov.fuel)} · Durum %{Math.round(ov.health)}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => {
                        onCallVehicle(ov.uid);
                        onClose();
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-stone-950 font-semibold"
                    >
                      {ov.inGaragePropertyId ? 'Garajdan Çıkar & Çağır' : 'Çağır'}
                    </button>
                    <button
                      onClick={() => {
                        const nextLocked = !ov.locked;
                        onUpdateState((s) => ({
                          ...s,
                          ownedVehicles: s.ownedVehicles.map((x) => (x.uid === ov.uid ? { ...x, locked: nextLocked } : x)),
                        }));
                        audioEngine.playLockBeep(nextLocked);
                        onShowToast(`${ov.name} ${nextLocked ? 'kilitlendi.' : 'kilidi açıldı.'}`, 'info');
                      }}
                      className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 ${
                        ov.locked ? 'bg-rose-950 border-rose-700 text-rose-300' : 'bg-stone-800 border-stone-700 text-stone-200'
                      }`}
                    >
                      {ov.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      {ov.locked ? 'Aç' : 'Kilitle'}
                    </button>
                    {!ov.inGaragePropertyId && firstGarageProp && storedVehicles.length < totalGarageSlots && (
                      <button
                        onClick={() => {
                          onUpdateState((s) => ({
                            ...s,
                            ownedVehicles: s.ownedVehicles.map((x) =>
                              x.uid === ov.uid ? { ...x, inGaragePropertyId: firstGarageProp.id } : x,
                            ),
                          }));
                          onShowToast(`${ov.name}, ${firstGarageProp.name} garajına park edildi.`, 'info');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white"
                      >
                        Garaja Çek
                      </button>
                    )}
                    {gameState.ownedVehicles.length > 1 && (
                      <button
                        onClick={() => {
                          const cat = VEHICLE_CATALOG.find((c) => c.id === ov.catalogId);
                          const sellPrice = Math.round((cat?.price || 20000) * 0.65);
                          onUpdateState((s) => ({
                            ...s,
                            cash: s.cash + sellPrice,
                            ownedVehicles: s.ownedVehicles.filter((x) => x.uid !== ov.uid),
                          }));
                          onShowToast(`${ov.name} satıldı (+${sellPrice.toLocaleString('tr-TR')} ₺)`, 'cash');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-700 text-white ml-auto"
                      >
                        Sat
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <div className="text-xs font-semibold text-sky-400 pt-2">Tüm Araç Kataloğu (Satın Al / Kirala)</div>
              {VEHICLE_CATALOG.map((vc) => (
                <div key={vc.id} className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-stone-100">{vc.name}</span>
                    <span className="font-mono-hud text-emerald-400">{vc.price.toLocaleString('tr-TR')} ₺</span>
                  </div>
                  <div className="text-stone-400">{vc.description}</div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-stone-400">Hız: {vc.maxSpeed} km/s</span>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => {
                          if (gameState.cash + gameState.bank < vc.rentPrice) return onShowToast('Bakiye yetersiz.', 'warn');
                          const uid = 'rent_' + Date.now();
                          onUpdateState((s) => {
                            const fromCash = Math.min(s.cash, vc.rentPrice);
                            const newVeh = {
                              uid,
                              catalogId: vc.id,
                              name: `${vc.name} (Kiralık)`,
                              category: vc.category,
                              color: vc.defaultColor,
                              wrap: 'duz' as const,
                              rimStyle: 'klasik' as const,
                              engineLevel: 1,
                              brakeLevel: 1,
                              speedLevel: 1,
                              fuel: 100,
                              health: 100,
                              parkedX: hud.playerX + 5,
                              parkedZ: hud.playerZ + 5,
                            };
                            return {
                              ...s,
                              cash: s.cash - fromCash,
                              bank: s.bank - (vc.rentPrice - fromCash),
                              ownedVehicles: [...s.ownedVehicles, newVeh],
                            };
                          });
                          setTimeout(() => onCallVehicle(uid), 50);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-sky-300"
                      >
                        Kirala ({vc.rentPrice.toLocaleString('tr-TR')} ₺)
                      </button>
                      <button
                        onClick={() => {
                          if (gameState.cash + gameState.bank < vc.price) return onShowToast('Bakiye yetersiz.', 'warn');
                          const uid = 'veh_' + Date.now();
                          onUpdateState((s) => {
                            const fromCash = Math.min(s.cash, vc.price);
                            const newVeh = {
                              uid,
                              catalogId: vc.id,
                              name: vc.name,
                              category: vc.category,
                              color: vc.defaultColor,
                              wrap: 'duz' as const,
                              rimStyle: 'klasik' as const,
                              engineLevel: 1,
                              brakeLevel: 1,
                              speedLevel: 1,
                              fuel: 100,
                              health: 100,
                              parkedX: hud.playerX + 5,
                              parkedZ: hud.playerZ + 5,
                            };
                            return {
                              ...s,
                              cash: s.cash - fromCash,
                              bank: s.bank - (vc.price - fromCash),
                              ownedVehicles: [...s.ownedVehicles, newVeh],
                            };
                          });
                          audioEngine.playCashChime();
                          setTimeout(() => onCallVehicle(uid), 50);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                      >
                        Satın Al
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            );
          })()}

          {/* 5. EMLAK & MÜLK */}
          {app === 'emlak' && (
            <div className="space-y-2.5">
              {gameState.properties.map((p) => (
                <div key={p.id} className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-stone-100">{p.name}</span>
                    <span className="text-amber-400">{DISTRICTS[p.district].name}</span>
                  </div>
                  <div className="text-stone-400">
                    Tip: {p.type.toUpperCase()} · Garaj: {p.garageSlots} Araç · Mobilya: {p.furniture.length}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    {p.owned || p.rented ? (
                      <>
                        <span className="text-emerald-400 font-semibold">{p.owned ? 'Sahibisin' : 'Kiralık'}</span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              onFastTravel(p.x, p.type === 'daire' ? p.z - 12 : p.z + 15);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-stone-950 font-semibold"
                          >
                            Eve Git
                          </button>
                          {p.owned && (
                            <button
                              onClick={() => {
                                const refund = Math.round(p.buyPrice * 0.75);
                                onUpdateState((s) => ({
                                  ...s,
                                  bank: s.bank + refund,
                                  properties: s.properties.map((x) => (x.id === p.id ? { ...x, owned: false } : x)),
                                }));
                                onShowToast(`${p.name} satıldı (+${refund.toLocaleString('tr-TR')} ₺)`, 'cash');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-700 text-white"
                            >
                              Sat
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="font-mono-hud text-emerald-400">{p.buyPrice.toLocaleString('tr-TR')} ₺</span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              if (gameState.cash + gameState.bank < p.rentPrice) return onShowToast('Yetersiz bakiye.', 'warn');
                              onUpdateState((s) => ({
                                ...s,
                                bank: s.bank - p.rentPrice,
                                properties: s.properties.map((x) => (x.id === p.id ? { ...x, rented: true } : x)),
                              }));
                              onShowToast(`${p.name} kiralandı!`, 'cash');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-stone-800 text-sky-300"
                          >
                            Kirala ({p.rentPrice} ₺)
                          </button>
                          <button
                            onClick={() => {
                              if (gameState.cash + gameState.bank < p.buyPrice) return onShowToast('Yetersiz bakiye.', 'warn');
                              onUpdateState((s) => {
                                const fromBank = Math.min(s.bank, p.buyPrice);
                                return {
                                  ...s,
                                  bank: s.bank - fromBank,
                                  cash: s.cash - (p.buyPrice - fromBank),
                                  properties: s.properties.map((x) => (x.id === p.id ? { ...x, owned: true, rented: false } : x)),
                                };
                              });
                              audioEngine.playCashChime();
                              onShowToast(`${p.name} satın alındı!`, 'cash');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                          >
                            Satın Al
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 6. İŞLETMELERİM */}
          {app === 'isletme' && (
            <div className="space-y-2.5">
              {gameState.businesses.map((biz) => {
                const netPerCycle = biz.baseIncome * biz.level + biz.staffCount * 450 - biz.expenses;
                return (
                  <div key={biz.id} className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-stone-100">{biz.name}</span>
                      <span className="text-amber-400">{DISTRICTS[biz.district].name}</span>
                    </div>
                    {biz.owned ? (
                      <>
                        <div className="grid grid-cols-3 gap-1 text-[11px] text-stone-300">
                          <div>Seviye: <strong className="text-white">{biz.level}</strong></div>
                          <div>Personel: <strong className="text-white">{biz.staffCount}</strong></div>
                          <div>Net: <strong className="text-emerald-400">+{netPerCycle} ₺</strong></div>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            onClick={() => {
                              const gain = Math.max(netPerCycle, biz.accumulatedIncome);
                              onUpdateState((s) => ({
                                ...s,
                                cash: s.cash + gain,
                                businesses: s.businesses.map((x) => (x.id === biz.id ? { ...x, accumulatedIncome: 0 } : x)),
                              }));
                              audioEngine.playCashChime();
                              onShowToast(`${biz.name} kazancı toplandı: +${gain.toLocaleString('tr-TR')} ₺`, 'cash');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                          >
                            Kazanç Topla ({Math.max(netPerCycle, biz.accumulatedIncome).toLocaleString('tr-TR')} ₺)
                          </button>
                          <button
                            onClick={() => {
                              const cost = 8000;
                              if (gameState.cash + gameState.bank < cost) return onShowToast('Yetersiz bakiye (8.000 ₺).', 'warn');
                              onUpdateState((s) => ({
                                ...s,
                                bank: s.bank >= cost ? s.bank - cost : s.bank,
                                cash: s.bank >= cost ? s.cash : s.cash - cost,
                                businesses: s.businesses.map((x) => (x.id === biz.id ? { ...x, staffCount: x.staffCount + 1 } : x)),
                              }));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-stone-800 text-sky-300"
                          >
                            +Personel (8K)
                          </button>
                          <button
                            onClick={() => {
                              const upg = biz.level * 25000;
                              if (gameState.cash + gameState.bank < upg) return onShowToast(`Yetersiz bakiye (${upg} ₺).`, 'warn');
                              onUpdateState((s) => ({
                                ...s,
                                bank: s.bank >= upg ? s.bank - upg : s.bank,
                                cash: s.bank >= upg ? s.cash : s.cash - upg,
                                businesses: s.businesses.map((x) => (x.id === biz.id ? { ...x, level: x.level + 1 } : x)),
                              }));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-stone-950 font-semibold"
                          >
                            Geliştir ({(biz.level * 25000).toLocaleString('tr-TR')} ₺)
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between">
                        <span className="text-stone-400">Tahmini Gelir: +{netPerCycle} ₺</span>
                        <button
                          onClick={() => {
                            if (gameState.cash + gameState.bank < biz.buyPrice) return onShowToast('Yetersiz bakiye.', 'warn');
                            onUpdateState((s) => {
                              const fromBank = Math.min(s.bank, biz.buyPrice);
                              return {
                                ...s,
                                bank: s.bank - fromBank,
                                cash: s.cash - (biz.buyPrice - fromBank),
                                businesses: s.businesses.map((x) => (x.id === biz.id ? { ...x, owned: true } : x)),
                              };
                            });
                            audioEngine.playCashChime();
                            onShowToast(`${biz.name} artık senin işletmen!`, 'cash');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                        >
                          Satın Al ({biz.buyPrice.toLocaleString('tr-TR')} ₺)
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 7. KİŞİLER & SOSYAL YAŞAM */}
          {app === 'kisiler' && (
            <div className="space-y-2.5">
              {selectedNpc ? (
                <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-base text-white">{selectedNpc.name}</div>
                      <div className="text-amber-400">{selectedNpc.role}</div>
                    </div>
                    <button onClick={() => { setSelectedNpc(null); setNpcReply(null); }} className="text-stone-400 hover:text-white">Geri</button>
                  </div>
                  <div className="text-stone-400">Rutin: {selectedNpc.scheduleText} · Yakınlık: %{selectedNpc.affinity}</div>
                  <div className="bg-stone-950 border border-stone-800 rounded-lg p-3 text-stone-200">
                    "{npcReply || selectedNpc.dialogues[0]?.prompt}"
                  </div>
                  <div className="space-y-1.5">
                    {selectedNpc.dialogues[0]?.options.map((opt, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setNpcReply(opt.reply);
                          onUpdateState((s) => ({
                            ...s,
                            npcs: s.npcs.map((n) =>
                              n.id === selectedNpc.id ? { ...n, affinity: Math.max(0, Math.min(100, n.affinity + opt.affinityDelta)) } : n,
                            ),
                          }));
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-100"
                      >
                        {opt.text}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                gameState.npcs.map((npc) => (
                  <div key={npc.id} className="flex items-center justify-between bg-stone-900 border border-stone-800 rounded-xl p-3 text-xs">
                    <div>
                      <div className="font-bold text-stone-100">{npc.name}</div>
                      <div className="text-stone-400">{npc.relationshipType.toUpperCase()} · Yakınlık %{npc.affinity}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => onSetWaypoint({ x: npc.homeX, z: npc.homeZ, label: npc.name })}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-800 text-sky-300"
                      >
                        Konum
                      </button>
                      <button
                        onClick={() => setSelectedNpc(npc)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white flex items-center gap-1"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        Ara
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 8. MESAJLAR & CANLI SOHBET */}
          {app === 'mesajlar' && (
            <div className="flex flex-col h-full min-h-[420px] gap-2.5">
              <div className="flex gap-1.5 bg-stone-900 p-1 rounded-xl text-xs">
                <button
                  onClick={() => setChatChannel('global')}
                  className={`flex-1 py-1.5 rounded-lg font-semibold ${chatChannel === 'global' ? 'bg-amber-500 text-stone-950' : 'text-stone-300'}`}
                >
                  Şehir Sohbeti
                </button>
                <button
                  onClick={() => setChatChannel('party')}
                  className={`flex-1 py-1.5 rounded-lg font-semibold ${chatChannel === 'party' ? 'bg-amber-500 text-stone-950' : 'text-stone-300'}`}
                >
                  Takım Sohbeti
                </button>
              </div>

              <div className="flex-1 bg-stone-900 border border-stone-800 rounded-xl p-3 overflow-y-auto mahalle-scroll space-y-2 text-xs">
                {chatMessages.length === 0 && (
                  <div className="text-stone-500 text-center py-6">Henüz mesaj yok. Diğer oyunculara selam ver!</div>
                )}
                {chatMessages.map((m) => (
                  <div key={m.id} className="bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5">
                    <span className="font-bold text-amber-400">{m.sender}: </span>
                    <span className="text-stone-200">{m.text}</span>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatText.trim()) return;
                  mpClient.send({ type: 'chat:send', text: chatText.trim(), channel: chatChannel });
                  setChatText('');
                }}
                className="flex gap-2"
              >
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Mesaj yaz..."
                  className="flex-1 bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
                <button type="submit" className="px-3.5 py-2 rounded-xl bg-amber-500 text-stone-950 font-semibold">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}

          {/* 9. ÇOK OYUNCULU SİSTEM (TAKIM, ARKADAŞ, YARIŞ) */}
          {app === 'cok_oyunculu' && (
            <div className="space-y-3 text-xs">
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="font-bold text-amber-400">Çevrimiçi Oyuncular ({onlinePlayers.length + 1})</div>
                <div className="text-stone-300">Sen: <strong>{gameState.username}</strong> ({hud.district})</div>
                {onlinePlayers.map((op) => (
                  <div key={op.id} className="flex items-center justify-between bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5">
                    <div>
                      <div className="font-semibold text-sky-300">{op.username}</div>
                      <div className="text-[10px] text-stone-400">{op.district}</div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => onSetWaypoint({ x: op.x, z: op.z, label: op.username })}
                        className="px-2 py-1 rounded bg-stone-800 text-amber-300"
                      >
                        GPS
                      </button>
                      <button
                        onClick={() => handleFriendAction(op.username, 'request')}
                        className="px-2 py-1 rounded bg-emerald-700 text-white"
                      >
                        Arkadaş Ekle
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Friends */}
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="font-bold text-emerald-400">Arkadaşlar ({friends.length})</div>
                <div className="flex gap-1.5">
                  <input
                    value={friendInput}
                    onChange={(e) => setFriendInput(e.target.value)}
                    placeholder="Kullanıcı adı ile ekle..."
                    className="flex-1 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1 text-white"
                  />
                  <button
                    onClick={() => {
                      if (friendInput.trim()) handleFriendAction(friendInput.trim(), 'request');
                      setFriendInput('');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    Ekle
                  </button>
                </div>
                {friendRequests.map((req) => (
                  <div key={req} className="flex items-center justify-between bg-amber-950/50 border border-amber-700 rounded-lg px-2.5 py-1">
                    <span>İstek: {req}</span>
                    <button onClick={() => handleFriendAction(req, 'accept')} className="px-2 py-0.5 rounded bg-emerald-600 text-white">Kabul Et</button>
                  </div>
                ))}
                {friends.length > 0 && <div className="text-stone-300">{friends.join(', ')}</div>}
              </div>

              {/* Party / Takım */}
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="font-bold text-violet-400">Takım & Ortak Görevler</div>
                {myParty ? (
                  <div className="space-y-2">
                    <div className="text-stone-200">Takımın: <strong>{myParty.name}</strong> ({myParty.members.length} üye)</div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => mpClient.send({ type: 'party:start_mission', missionId: 'm_takim_1' })}
                        className="flex-1 py-1.5 rounded-lg bg-amber-500 text-stone-950 font-semibold"
                      >
                        Ortak Konvoy Başlat
                      </button>
                      <button
                        onClick={() => mpClient.send({ type: 'party:leave' })}
                        className="px-3 py-1.5 rounded-lg bg-rose-700 text-white"
                      >
                        Ayrıl
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex gap-1.5">
                      <input
                        value={partyName}
                        onChange={(e) => setPartyName(e.target.value)}
                        className="flex-1 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1 text-white"
                      />
                      <button
                        onClick={() => mpClient.send({ type: 'party:create', name: partyName })}
                        className="px-3 py-1 rounded-lg bg-violet-600 text-white font-semibold"
                      >
                        Takım Kur
                      </button>
                    </div>
                    {parties.map((p) => (
                      <div key={p.id} className="flex items-center justify-between bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5">
                        <span>{p.name} ({p.members.length} üye)</span>
                        <button onClick={() => mpClient.send({ type: 'party:join', partyId: p.id })} className="px-2 py-0.5 rounded bg-violet-600 text-white">Katıl</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Online Races */}
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="font-bold text-cyan-400">Çevrimiçi Yarış Lobileri</div>
                <div className="flex gap-1.5">
                  <input
                    value={raceTitle}
                    onChange={(e) => setRaceTitle(e.target.value)}
                    className="flex-1 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1 text-white"
                  />
                  <button
                    onClick={() => mpClient.send({ type: 'race:create', title: raceTitle, entryFee: 2500 })}
                    className="px-3 py-1 rounded-lg bg-cyan-600 text-white font-semibold"
                  >
                    Yarış Aç
                  </button>
                </div>
                {races.map((r) => (
                  <div key={r.id} className="flex items-center justify-between bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5">
                    <div>
                      <div className="font-semibold text-stone-100">{r.title}</div>
                      <div className="text-[10px] text-stone-400">{r.participants.length} yarışçı · Durum: {r.status}</div>
                    </div>
                    <div className="flex gap-1">
                      {r.status === 'waiting' && (
                        <>
                          <button onClick={() => mpClient.send({ type: 'race:join', raceId: r.id })} className="px-2 py-1 rounded bg-stone-800 text-cyan-300">Katıl</button>
                          {r.hostId === mpClient.getSelfId() && (
                            <button onClick={() => mpClient.send({ type: 'race:start', raceId: r.id })} className="px-2 py-1 rounded bg-emerald-600 text-white">Başlat</button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9B. ÇETE KURMA & EKİP YÖNETİMİ */}
          {app === 'cete' && (() => {
            const gang = gameState.gang || createDefaultGangState();
            const maxMembers = 2 + gang.level;
            const crewNames = ['Kaya', 'Bora', 'Demir', 'Yavuz', 'Volkan', 'Tuna', 'Sarp', 'Alparslan'];
            const gangColors = ['#dc2626', '#2563eb', '#059669', '#d97706', '#7c3aed', '#18181b'];

            const hireMember = (role: GangMember['role'], weapon: WeaponId, cost: number) => {
              if (gang.members.length >= maxMembers) {
                onShowToast(`Maksimum ekip kapasitesine ulaşıldı (${maxMembers}). Çete seviyesini yükselt!`, 'warn');
                return;
              }
              if (gameState.cash < cost) {
                onShowToast(`Üye almak için ${cost.toLocaleString('tr-TR')} ₺ nakit gerekli.`, 'warn');
                return;
              }
              const usedNames = new Set(gang.members.map((m) => m.name));
              const nextName = crewNames.find((n) => !usedNames.has(n)) || `Fedai ${gang.members.length + 1}`;
              const newMember: GangMember = {
                id: `gm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: nextName,
                role,
                weapon,
                hp: 100 + gang.level * 15,
              };
              onUpdateState((s) => {
                const cur = s.gang || createDefaultGangState();
                return {
                  ...s,
                  cash: s.cash - cost,
                  respect: s.respect + 10,
                  gang: { ...cur, members: [...cur.members, newMember] },
                };
              });
              onShowToast(`${nextName} ekibe katıldı ve yanında belirdi!`, 'cash');
            };

            return (
              <div className="space-y-3 text-xs">
                {!gang.created ? (
                  <div className="bg-stone-900 border border-rose-500/40 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-rose-400 text-sm">
                      <Shield className="w-4 h-4" />
                      Kendi Çeteni Kur
                    </div>
                    <p className="text-stone-400 text-[11px]">
                      Mahallede ve şehirde kendi çeteni kur, silahlı ekip arkadaşları topla ve bölgeleri kontrol altına al!
                    </p>
                    <div className="space-y-2">
                      <div>
                        <label className="text-stone-400 text-[11px]">Çete Adı</label>
                        <input
                          value={gangNameInput}
                          onChange={(e) => setGangNameInput(e.target.value)}
                          maxLength={24}
                          className="w-full mt-0.5 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1.5 text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-stone-400 text-[11px]">Kısaltma Tag (2-4)</label>
                          <input
                            value={gangTagInput}
                            onChange={(e) => setGangTagInput(e.target.value.toUpperCase().slice(0, 4))}
                            maxLength={4}
                            className="w-full mt-0.5 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1.5 text-white font-mono-hud uppercase"
                          />
                        </div>
                        <div>
                          <label className="text-stone-400 text-[11px]">Çete Rengi</label>
                          <div className="flex items-center gap-1 mt-1">
                            {gangColors.map((col) => (
                              <button
                                key={col}
                                onClick={() => setGangColorInput(col)}
                                className={`w-5 h-5 rounded-full border-2 ${gangColorInput === col ? 'border-white scale-110' : 'border-stone-700'}`}
                                style={{ backgroundColor: col }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="text-stone-400 text-[11px]">Çete Sloganı</label>
                        <input
                          value={gangMottoInput}
                          onChange={(e) => setGangMottoInput(e.target.value)}
                          maxLength={36}
                          className="w-full mt-0.5 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1.5 text-white"
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        const cleanName = gangNameInput.trim();
                        const cleanTag = gangTagInput.trim().toUpperCase();
                        if (cleanName.length < 3 || cleanTag.length < 2) {
                          onShowToast('Geçerli bir çete adı ve 2-4 harfli tag gir.', 'warn');
                          return;
                        }
                        if (gameState.cash < 5000) {
                          onShowToast('Çete kurmak için 5.000 ₺ nakit gerekli.', 'warn');
                          return;
                        }
                        onUpdateState((s) => ({
                          ...s,
                          cash: s.cash - 5000,
                          respect: s.respect + 50,
                          gang: {
                            created: true,
                            name: cleanName,
                            tag: cleanTag,
                            color: gangColorInput,
                            motto: gangMottoInput.trim() || 'Mahalle Bizimdir',
                            level: 1,
                            treasury: 1000,
                            controlledDistricts: ['turk_mahallesi'],
                            members: [
                              { id: `gm_init_${Date.now()}`, name: 'Kaya', role: 'fedai', weapon: 'tabanca', hp: 115 },
                            ],
                          },
                        }));
                        audioEngine.playCashChime();
                        onShowToast(`[${cleanTag}] ${cleanName} kuruldu! İlk fedain Kaya yanına katıldı.`, 'cash');
                      }}
                      className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold"
                    >
                      Çeteyi Kur (5.000 ₺)
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Gang Header & Controls */}
                    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2.5" style={{ borderColor: gang.color }}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-mono-hud text-white"
                              style={{ backgroundColor: gang.color }}
                            >
                              {gang.tag}
                            </span>
                            {gang.name}
                          </div>
                          <div className="text-[11px] text-stone-400 italic mt-0.5">“{gang.motto}”</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
                          Sv.{gang.level}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-stone-950 rounded-lg p-2">
                        <div>
                          <div className="text-stone-400">Çete Kasası</div>
                          <div className="font-mono-hud text-emerald-400 font-bold text-sm">
                            {gang.treasury.toLocaleString('tr-TR')} ₺
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-400">Ekip / Bölge</div>
                          <div className="font-mono-hud text-stone-200 font-bold text-sm">
                            {gang.members.length}/{maxMembers} Üye · {gang.controlledDistricts.length} Bölge
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() => {
                            onRecallGang?.();
                            onClose();
                          }}
                          className="py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                        >
                          Ekibi Yanıma Çağır
                        </button>
                        <button
                          onClick={() => {
                            if (gang.treasury <= 0) return onShowToast('Çete kasası boş.', 'warn');
                            const amt = gang.treasury;
                            onUpdateState((s) => ({
                              ...s,
                              cash: s.cash + amt,
                              gang: { ...(s.gang || gang), treasury: 0 },
                            }));
                            audioEngine.playCashChime();
                            onShowToast(`Çete kasasından ${amt.toLocaleString('tr-TR')} ₺ çekildi!`, 'cash');
                          }}
                          className="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                        >
                          Kasayı Topla
                        </button>
                        <button
                          onClick={() => {
                            const upCost = gang.level * 10000;
                            if (gameState.cash < upCost) return onShowToast(`Seviye yükseltmek için ${upCost.toLocaleString('tr-TR')} ₺ nakit gerekli.`, 'warn');
                            onUpdateState((s) => {
                              const cur = s.gang || gang;
                              return {
                                ...s,
                                cash: s.cash - upCost,
                                respect: s.respect + 40,
                                gang: { ...cur, level: cur.level + 1 },
                              };
                            });
                            onShowToast(`Çete Seviye ${gang.level + 1} oldu! Kapasite ve hasar arttı.`, 'cash');
                          }}
                          className="py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold"
                        >
                          Seviye Atla ({(gang.level * 10000 / 1000).toFixed(0)}K ₺)
                        </button>
                        <button
                          onClick={() => {
                            onSetWaypoint({ x: -335, z: -275, label: 'Karanlık Vadi Rakip Çete' });
                            onRecallGang?.();
                            onClose();
                            onShowToast('Karanlık Vadi çete üssü GPS’e işaretlendi!', 'info');
                          }}
                          className="py-1.5 px-2 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-semibold"
                        >
                          Rakip Üsse Baskın GPS
                        </button>
                      </div>
                    </div>

                    {/* Recruit & Manage Crew */}
                    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-amber-400 flex items-center gap-1.5">
                          <UserPlus className="w-3.5 h-3.5" />
                          Ekip Üyeleri ({gang.members.length}/{maxMembers})
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          onClick={() => hireMember('fedai', 'tabanca', 2500)}
                          className="p-2 rounded-lg bg-stone-950 border border-stone-700 hover:border-amber-500 text-left"
                        >
                          <div className="font-semibold text-white">Fedai Al</div>
                          <div className="text-[10px] text-stone-400">Tabanca · 2.5K</div>
                        </button>
                        <button
                          onClick={() => hireMember('nisanci', 'tufek', 4500)}
                          className="p-2 rounded-lg bg-stone-950 border border-stone-700 hover:border-amber-500 text-left"
                        >
                          <div className="font-semibold text-white">Tüfekçi Al</div>
                          <div className="text-[10px] text-stone-400">Tüfek · 4.5K</div>
                        </button>
                        <button
                          onClick={() => hireMember('sofor', 'pompali', 4000)}
                          className="p-2 rounded-lg bg-stone-950 border border-stone-700 hover:border-amber-500 text-left"
                        >
                          <div className="font-semibold text-white">Ağır Koruma</div>
                          <div className="text-[10px] text-stone-400">Pompalı · 4K</div>
                        </button>
                      </div>

                      {gang.members.map((m) => (
                        <div key={m.id} className="flex items-center justify-between bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-2 gap-2">
                          <div>
                            <div className="font-semibold text-stone-100 flex items-center gap-1">
                              <Crosshair className="w-3 h-3 text-rose-400" />
                              {m.name}
                            </div>
                            <div className="text-[10px] text-stone-400 uppercase">{m.role}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={m.weapon}
                              onChange={(e) => {
                                const w = e.target.value as WeaponId;
                                onUpdateState((s) => {
                                  const cur = s.gang || gang;
                                  return {
                                    ...s,
                                    gang: {
                                      ...cur,
                                      members: cur.members.map((x) => (x.id === m.id ? { ...x, weapon: w } : x)),
                                    },
                                  };
                                });
                              }}
                              className="bg-stone-900 border border-stone-700 rounded px-1.5 py-1 text-[11px] text-white"
                            >
                              <option value="tabanca">Tabanca</option>
                              <option value="pompali">Pompalı</option>
                              <option value="tufek">Otomatik Tüfek</option>
                              <option value="keskin_nisanci">Keskin Nişancı</option>
                            </select>
                            <button
                              onClick={() =>
                                onUpdateState((s) => {
                                  const cur = s.gang || gang;
                                  return {
                                    ...s,
                                    gang: { ...cur, members: cur.members.filter((x) => x.id !== m.id) },
                                  };
                                })
                              }
                              className="p-1 rounded bg-stone-800 hover:bg-rose-700 text-stone-300 hover:text-white"
                              title="Ekipten Çıkar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* District Turf Control */}
                    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                      <div className="font-bold text-emerald-400">Bölge Hakimiyeti (Pasif Haraç Geliri)</div>
                      {(Object.keys(DISTRICTS) as DistrictId[]).map((dId) => {
                        const dist = DISTRICTS[dId];
                        const controlled = gang.controlledDistricts.includes(dId);
                        return (
                          <div key={dId} className="flex items-center justify-between bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5">
                            <div>
                              <div className="font-semibold text-stone-100">{dist.name}</div>
                              <div className="text-[10px] text-stone-400">
                                {controlled ? 'Hakimiyet Sende (+450 ₺/dk kasa)' : 'Kontrol Altında Değil'}
                              </div>
                            </div>
                            {controlled ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-600/25 text-emerald-300 font-semibold">
                                Hakim
                              </span>
                            ) : (
                              <button
                                onClick={() => {
                                  if (gameState.cash < 3500) return onShowToast('Bölge operasyonu için 3.500 ₺ nakit gerekli.', 'warn');
                                  onUpdateState((s) => {
                                    const cur = s.gang || gang;
                                    return {
                                      ...s,
                                      cash: s.cash - 3500,
                                      respect: s.respect + 25,
                                      gang: { ...cur, controlledDistricts: [...cur.controlledDistricts, dId] },
                                    };
                                  });
                                  audioEngine.playCashChime();
                                  onShowToast(`${dist.name} artık [${gang.tag}] kontrolünde!`, 'cash');
                                }}
                                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                              >
                                Ele Geçir (3.5K)
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          {/* 10. İSTATİSTİKLER, YETENEKLER & BAŞARIMLAR */}
          {app === 'istatistik' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-stone-900 border border-stone-800 rounded-xl p-2.5">
                  <div className="text-[11px] text-stone-400">Keşfedilen Bölgeler</div>
                  <div className="font-mono-hud text-base font-bold text-amber-400">
                    {(gameState.discoveredDistricts || ['turk_mahallesi']).length} / {Object.keys(DISTRICTS).length}
                  </div>
                </div>
                <div className="bg-stone-900 border border-stone-800 rounded-xl p-2.5">
                  <div className="text-[11px] text-stone-400">Gizli Paketler</div>
                  <div className="font-mono-hud text-base font-bold text-emerald-400">
                    {(gameState.collectedPackages || []).length} / {COLLECTIBLES.length}
                  </div>
                </div>
              </div>

              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="font-bold text-amber-400">Karakter Yetenekleri & Gelişim</div>
                {(Object.keys(gameState.skills) as Array<keyof typeof gameState.skills>).map((k) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="capitalize text-stone-300 w-24">{k}</span>
                    <div className="flex-1 h-2 bg-stone-800 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500" style={{ width: `${gameState.skills[k]}%` }} />
                    </div>
                    <span className="font-mono-hud w-7 text-right">{gameState.skills[k]}</span>
                    <button
                      onClick={() => {
                        if (gameState.cash < 1500 || gameState.skills[k] >= 100) return onShowToast('Eğitim için 1.500 ₺ nakit gerekli.', 'warn');
                        onUpdateState((s) => ({
                          ...s,
                          cash: s.cash - 1500,
                          skills: { ...s.skills, [k]: Math.min(100, s.skills[k] + 5) },
                        }));
                      }}
                      className="px-2 py-0.5 rounded bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-amber-400"
                    >
                      +5 (1.5K)
                    </button>
                  </div>
                ))}
              </div>

              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-1.5">
                <div className="font-bold text-emerald-400">Başarımlar</div>
                {gameState.achievements.map((a) => (
                  <div key={a.id} className="flex items-center justify-between py-1 border-b border-stone-800 last:border-0">
                    <div>
                      <div className={a.unlocked ? 'text-emerald-300 font-semibold' : 'text-stone-400'}>{a.title}</div>
                      <div className="text-[10px] text-stone-500">{a.description}</div>
                    </div>
                    <span className="font-mono-hud text-amber-400">{a.unlocked ? 'Açık' : `+${a.rewardCash} ₺`}</span>
                  </div>
                ))}
              </div>

              {leaderboard.length > 0 && (
                <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-1.5">
                  <div className="font-bold text-sky-400">Şehir Lider Tablosu</div>
                  {leaderboard.slice(0, 6).map((row, idx) => (
                    <div key={idx} className="flex justify-between text-stone-300">
                      <span>{idx + 1}. {row.username}</span>
                      <span className="font-mono-hud text-emerald-400">{row.money.toLocaleString('tr-TR')} ₺</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 11. AYARLAR, HAVA DURUMU, MOBİL KONTROLLER & KAYIT */}
          {app === 'ayarlar' && (
            <div className="space-y-3 text-xs">
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-amber-400">
                  <Sliders className="w-4 h-4" />
                  Hava, Mevsim & Zaman Kontrolü
                </div>
                <div>
                  <label className="text-stone-400">Saat: <span className="font-mono-hud text-white">{Math.floor(gameState.timeOfDay)}:00</span></label>
                  <input
                    type="range"
                    min={0}
                    max={23.5}
                    step={0.5}
                    value={gameState.timeOfDay}
                    onChange={(e) => onUpdateState((s) => ({ ...s, timeOfDay: Number(e.target.value) }))}
                    className="w-full accent-amber-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={gameState.weather}
                    onChange={(e) => onUpdateState((s) => ({ ...s, weather: e.target.value as WeatherType }))}
                    className="bg-stone-950 border border-stone-700 rounded-lg px-2 py-1.5 text-white"
                  >
                    <option value="gunesli">Güneşli</option>
                    <option value="yagmur">Yağmurlu</option>
                    <option value="firtina">Fırtına</option>
                    <option value="sis">Sisli</option>
                    <option value="kar">Karlı</option>
                  </select>
                  <select
                    value={gameState.season}
                    onChange={(e) => onUpdateState((s) => ({ ...s, season: e.target.value as SeasonType }))}
                    className="bg-stone-950 border border-stone-700 rounded-lg px-2 py-1.5 text-white"
                  >
                    <option value="ilkbahar">İlkbahar</option>
                    <option value="yaz">Yaz</option>
                    <option value="sonbahar">Sonbahar</option>
                    <option value="kis">Kış</option>
                  </select>
                </div>
              </div>

              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2.5">
                <div className="font-bold text-sky-400">Mobil Dokunmatik Kontroller</div>
                <label className="flex items-center justify-between">
                  <span>Dokunmatik Kontrolleri Göster</span>
                  <input
                    type="checkbox"
                    checked={gameState.mobileControls.enabled}
                    onChange={(e) =>
                      onUpdateState((s) => ({ ...s, mobileControls: { ...s.mobileControls, enabled: e.target.checked } }))
                    }
                    className="accent-amber-500"
                  />
                </label>
                <div>
                  <label className="text-stone-400">Buton Ölçeği ({gameState.mobileControls.buttonScale.toFixed(1)}x)</label>
                  <input
                    type="range"
                    min={0.8}
                    max={1.3}
                    step={0.1}
                    value={gameState.mobileControls.buttonScale}
                    onChange={(e) =>
                      onUpdateState((s) => ({ ...s, mobileControls: { ...s.mobileControls, buttonScale: Number(e.target.value) } }))
                    }
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <label className="text-stone-400">Düzen</label>
                  <select
                    value={gameState.mobileControls.layoutPreset}
                    onChange={(e) =>
                      onUpdateState((s) => ({
                        ...s,
                        mobileControls: { ...s.mobileControls, layoutPreset: e.target.value as 'varsayilan' | 'solak' | 'kompakt' },
                      }))
                    }
                    className="w-full mt-1 bg-stone-950 border border-stone-700 rounded-lg px-2 py-1.5 text-white"
                  >
                    <option value="varsayilan">Varsayılan (Sağ El)</option>
                    <option value="solak">Solak Düzen</option>
                    <option value="kompakt">Kompakt</option>
                  </select>
                </div>
              </div>

              <button
                onClick={onManualSave}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2"
              >
                <Briefcase className="w-4 h-4" />
                Oyunu Manuel Kaydet & Senkronize Et
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
