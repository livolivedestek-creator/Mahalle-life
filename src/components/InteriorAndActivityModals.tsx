import React from 'react';
import {
  Bed,
  Briefcase,
  Car,
  Crosshair,
  Heart,
  Home,
  Scissors,
  Shield,
  ShoppingBag,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { BUILDINGS, MISSIONS } from '../data/worldData';
import { audioEngine } from '../engine/audio';
import {
  CharacterAppearance,
  GameSaveState,
  MinigameId,
  MissionDef,
  WeaponId,
} from '../types/game';

interface InteriorModalProps {
  buildingId: string | null;
  gameState: GameSaveState;
  onClose: () => void;
  onUpdateState: (mutator: (prev: GameSaveState) => GameSaveState) => void;
  onAppearanceUpdate: (app: CharacterAppearance) => void;
  onStartMinigame: (id: MinigameId) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn' | 'cash' | 'crime') => void;
  onOpenPhoneTab: (tab: string) => void;
}

export const InteriorModal: React.FC<InteriorModalProps> = ({
  buildingId,
  gameState,
  onClose,
  onUpdateState,
  onAppearanceUpdate,
  onStartMinigame,
  onShowToast,
  onOpenPhoneTab,
}) => {
  const [selectedVehUid, setSelectedVehUid] = React.useState<string>('');
  const [stashClaimed, setStashClaimed] = React.useState(false);

  if (!buildingId) return null;
  const b = BUILDINGS.find((x) => x.id === buildingId);
  if (!b) return null;

  const activeVeh =
    gameState.ownedVehicles.find((v) => v.uid === selectedVehUid) ||
    gameState.ownedVehicles.find((v) => v.uid === gameState.activeVehicleUid) ||
    gameState.ownedVehicles[0];

  const spendMoney = (amount: number, action: (s: GameSaveState) => GameSaveState, successMsg: string) => {
    if (gameState.cash + gameState.bank < amount) {
      onShowToast('Yetersiz bakiye!', 'warn');
      return;
    }
    onUpdateState((s) => {
      const fromCash = Math.min(s.cash, amount);
      const next = action({
        ...s,
        cash: s.cash - fromCash,
        bank: s.bank - (amount - fromCash),
      });
      return next;
    });
    audioEngine.playCashChime();
    onShowToast(successMsg, 'cash');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl max-h-[88vh] bg-stone-950 border border-stone-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-stone-900 border-b border-stone-800">
          <div>
            <div className="text-xs text-amber-400 font-semibold">{b.type.replace('_', ' ').toUpperCase()}</div>
            <h2 className="font-display font-bold text-xl text-white">{b.name}</h2>
          </div>
          <button onClick={onClose} className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1">
            <X className="w-4 h-4" />
            Dışarı Çık
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto mahalle-scroll p-5 space-y-4 text-xs">
          <p className="text-stone-300 text-sm">{b.description}</p>

          {b.minigame && (
            <button
              onClick={() => {
                onClose();
                onStartMinigame(b.minigame!);
              }}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2"
            >
              <Trophy className="w-5 h-5" />
              Spor & Mini Oyunu Başlat ({b.minigame.toUpperCase()})
            </button>
          )}

          {/* Market / Bakkal / Restoran / Kahvehane */}
          {(b.type === 'bakkal' || b.type === 'restoran' || b.type === 'kahvehane' || b.type === 'avm' || b.type === 'sinema' || b.type === 'gece_kulubu') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { id: 'item_simit', name: 'Taze Simit & Çay', price: 60, heal: 25 },
                { id: 'item_iskender', name: 'Sıcak Kebap Menü', price: 320, heal: 55 },
                { id: 'item_kahve', name: 'Özel Türk Kahvesi (+Enerji)', price: 90, heal: 20 },
                { id: 'item_ilk_yardim', name: 'İlk Yardım Çantası', price: 850, heal: 75 },
              ].map((item) => (
                <div key={item.id} className="bg-stone-900 border border-stone-800 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-stone-100">{item.name}</div>
                    <div className="text-emerald-400">+{item.heal} Sağlık · {item.price} ₺</div>
                  </div>
                  <button
                    onClick={() =>
                      spendMoney(
                        item.price,
                        (s) => ({
                          ...s,
                          health: Math.min(100, s.health + item.heal),
                          stamina: 100,
                          inventory: [
                            ...s.inventory.filter((i) => i.id !== item.id),
                            {
                              id: item.id,
                              name: item.name,
                              quantity: (s.inventory.find((i) => i.id === item.id)?.quantity || 0) + 1,
                              healAmount: item.heal,
                            },
                          ],
                        }),
                        `${item.name} satın alındı!`,
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Al
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* AVM Moda & Kıyafet Mağazası */}
          {b.type === 'avm' && (
            <div className="bg-stone-900 border border-stone-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2 font-bold text-amber-400">
                <ShoppingBag className="w-4 h-4" />
                Moda Butiği — Kıyafet, Şapka & Gözlük
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'mahalle_ceket', label: 'Mahalle Ceket', price: 900 },
                    { id: 'takim_elbise', label: 'Takım Elbise', price: 2400 },
                    { id: 'esofman', label: 'Spor Eşofman', price: 750 },
                    { id: 'deri_mont', label: 'Deri Mont', price: 1850 },
                    { id: 'yazlik', label: 'Yazlık Kombin', price: 650 },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    onClick={() =>
                      spendMoney(
                        item.price,
                        (s) => {
                          const nextApp = { ...s.appearance, outfitStyle: item.id };
                          onAppearanceUpdate(nextApp);
                          return { ...s, appearance: nextApp };
                        },
                        `${item.label} satın alındı ve giyildi!`,
                      )
                    }
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      gameState.appearance.outfitStyle === item.id
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-stone-950 border-stone-800 text-stone-200 hover:border-stone-600'
                    }`}
                  >
                    <div className="font-semibold">{item.label}</div>
                    <div className="text-[11px] text-emerald-400">{item.price.toLocaleString('tr-TR')} ₺</div>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <select
                  value={gameState.appearance.hat}
                  onChange={(e) => onAppearanceUpdate({ ...gameState.appearance, hat: e.target.value as CharacterAppearance['hat'] })}
                  className="bg-stone-950 border border-stone-700 rounded-lg p-2 text-white"
                >
                  <option value="yok">Şapka Yok</option>
                  <option value="kep">Kep Şapka</option>
                  <option value="bere">Bere</option>
                  <option value="fodra">Fötr Şapka</option>
                </select>
                <select
                  value={gameState.appearance.glasses}
                  onChange={(e) => onAppearanceUpdate({ ...gameState.appearance, glasses: e.target.value as CharacterAppearance['glasses'] })}
                  className="bg-stone-950 border border-stone-700 rounded-lg p-2 text-white"
                >
                  <option value="yok">Gözlük Yok</option>
                  <option value="gunes">Güneş Gözlüğü</option>
                  <option value="numarali">Klasik Gözlük</option>
                </select>
                <input
                  type="color"
                  value={gameState.appearance.outfitColor}
                  onChange={(e) => onAppearanceUpdate({ ...gameState.appearance, outfitColor: e.target.value })}
                  className="w-full h-9 bg-stone-950 border border-stone-700 rounded-lg cursor-pointer"
                  title="Kıyafet Rengi"
                />
              </div>
            </div>
          )}

          {/* Hastane */}
          {b.type === 'hastane' && (
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() =>
                  spendMoney(500, (s) => ({ ...s, health: 100, stamina: 100 }), 'Sağlık tamamen yenilendi!')
                }
                className="p-4 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold flex items-center justify-center gap-2"
              >
                <Heart className="w-5 h-5" />
                Tam Tedavi (500 ₺)
              </button>
              <button
                onClick={() =>
                  spendMoney(1800, (s) => ({ ...s, armor: 100 }), 'Çelik yelek zırhı yenilendi!')
                }
                className="p-4 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-bold flex items-center justify-center gap-2"
              >
                <Shield className="w-5 h-5" />
                Çelik Zırh Al (1.800 ₺)
              </button>
            </div>
          )}

          {/* Polis Merkezi */}
          {b.type === 'polis' && (
            <div className="space-y-3">
              <button
                onClick={() =>
                  spendMoney(
                    Math.max(1000, gameState.wantedLevel * 1500),
                    (s) => ({ ...s, wantedLevel: 0 }),
                    'Tüm cezalar ödendi, aranma seviyesi sıfırlandı!',
                  )
                }
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold"
              >
                Trafik ve Sabıka Cezalarını Öde ({Math.max(1000, gameState.wantedLevel * 1500).toLocaleString('tr-TR')} ₺)
              </button>
            </div>
          )}

          {/* Benzinlik */}
          {b.type === 'benzinlik' && activeVeh && (
            <button
              onClick={() =>
                spendMoney(
                  450,
                  (s) => ({
                    ...s,
                    ownedVehicles: s.ownedVehicles.map((v) =>
                      v.uid === activeVeh.uid ? { ...v, fuel: 100 } : v,
                    ),
                  }),
                  `${activeVeh.name} deposu tamamen dolduruldu!`,
                )
              }
              className="w-full py-3 rounded-xl bg-amber-500 text-stone-950 font-bold"
            >
              {activeVeh.name} Yakıtını Doldur (450 ₺)
            </button>
          )}

          {/* Tamirhane & Modifiye */}
          {b.type === 'tamirhane' && activeVeh && (
            <div className="bg-stone-900 border border-stone-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-amber-400">
                  <Wrench className="w-4 h-4" />
                  Araç Modifiye & Tamir: {activeVeh.name}
                </div>
                {gameState.ownedVehicles.length > 1 && (
                  <select
                    value={activeVeh.uid}
                    onChange={(e) => setSelectedVehUid(e.target.value)}
                    className="bg-stone-950 border border-stone-700 rounded-lg px-2 py-1 text-xs text-white"
                  >
                    {gameState.ownedVehicles.map((ov) => (
                      <option key={ov.uid} value={ov.uid}>
                        {ov.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  onClick={() =>
                    spendMoney(
                      1200,
                      (s) => ({
                        ...s,
                        ownedVehicles: s.ownedVehicles.map((v) =>
                          v.uid === activeVeh.uid ? { ...v, health: 100, fuel: 100 } : v,
                        ),
                      }),
                      'Araç tamir edildi!',
                    )
                  }
                  className="p-2.5 rounded-lg bg-emerald-600 text-white font-semibold"
                >
                  Tam Tamir (1.200 ₺)
                </button>
                <button
                  onClick={() =>
                    spendMoney(
                      6500,
                      (s) => ({
                        ...s,
                        ownedVehicles: s.ownedVehicles.map((v) =>
                          v.uid === activeVeh.uid ? { ...v, engineLevel: Math.min(5, v.engineLevel + 1) } : v,
                        ),
                      }),
                      'Motor gücü artırıldı!',
                    )
                  }
                  className="p-2.5 rounded-lg bg-stone-800 text-amber-300 font-semibold"
                >
                  Motor Sv.+1 (6.5K)
                </button>
                <button
                  onClick={() =>
                    spendMoney(
                      4500,
                      (s) => ({
                        ...s,
                        ownedVehicles: s.ownedVehicles.map((v) =>
                          v.uid === activeVeh.uid ? { ...v, brakeLevel: Math.min(5, v.brakeLevel + 1) } : v,
                        ),
                      }),
                      'Fren sistemi geliştirildi!',
                    )
                  }
                  className="p-2.5 rounded-lg bg-stone-800 text-sky-300 font-semibold"
                >
                  Fren Sv.+1 (4.5K)
                </button>
                <button
                  onClick={() =>
                    spendMoney(
                      7000,
                      (s) => ({
                        ...s,
                        ownedVehicles: s.ownedVehicles.map((v) =>
                          v.uid === activeVeh.uid ? { ...v, speedLevel: Math.min(5, v.speedLevel + 1) } : v,
                        ),
                      }),
                      'Azami hız yükseltildi!',
                    )
                  }
                  className="p-2.5 rounded-lg bg-stone-800 text-rose-300 font-semibold"
                >
                  Hız Sv.+1 (7K)
                </button>
                <select
                  value={activeVeh.rimStyle}
                  onChange={(e) =>
                    onUpdateState((s) => ({
                      ...s,
                      ownedVehicles: s.ownedVehicles.map((v) =>
                        v.uid === activeVeh.uid ? { ...v, rimStyle: e.target.value as typeof v.rimStyle } : v,
                      ),
                    }))
                  }
                  className="bg-stone-950 border border-stone-700 rounded-lg p-2 text-white"
                >
                  <option value="klasik">Klasik Jant</option>
                  <option value="spor_yildiz">Spor Yıldız Jant</option>
                  <option value="altin_jant">Altın Jant</option>
                  <option value="offroad">Offroad Jant</option>
                </select>
                <select
                  value={activeVeh.wrap}
                  onChange={(e) =>
                    onUpdateState((s) => ({
                      ...s,
                      ownedVehicles: s.ownedVehicles.map((v) =>
                        v.uid === activeVeh.uid ? { ...v, wrap: e.target.value as typeof v.wrap } : v,
                      ),
                    }))
                  }
                  className="bg-stone-950 border border-stone-700 rounded-lg p-2 text-white"
                >
                  <option value="duz">Düz Boya</option>
                  <option value="yaris_seridi">Yarış Şeridi</option>
                  <option value="mat_karbon">Mat Karbon</option>
                  <option value="krom">Krom Kaplama</option>
                </select>
                <div className="col-span-2 sm:col-span-3 flex items-center gap-3 pt-1">
                  <span className="text-stone-400 text-xs">Araç Rengi:</span>
                  <input
                    type="color"
                    value={activeVeh.color}
                    onChange={(e) =>
                      onUpdateState((s) => ({
                        ...s,
                        ownedVehicles: s.ownedVehicles.map((v) =>
                          v.uid === activeVeh.uid ? { ...v, color: e.target.value } : v,
                        ),
                      }))
                    }
                    className="w-24 h-8 bg-stone-950 border border-stone-700 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Silahçı */}
          {b.type === 'silahci' && (() => {
            const categoryLabels: Record<string, string> = {
              yakin: 'Yakın Dövüş',
              tabanca: 'Tabanca',
              pompali: 'Pompalı Tüfek',
              otomatik: 'Otomatik Tüfek',
              keskin: 'Keskin Nişancı',
            };
            const ownedNeedsAmmo = (Object.keys(gameState.weapons) as WeaponId[]).filter((wid) => {
              const w = gameState.weapons[wid];
              return w.owned && w.ammoPrice > 0 && w.ammo < w.maxAmmo;
            });
            const bulkAmmoCost = ownedNeedsAmmo.reduce((sum, wid) => sum + gameState.weapons[wid].ammoPrice, 0);

            return (
              <div className="space-y-3">
                {/* Tactical Armor & Bulk Refill Strip */}
                <div className="bg-stone-900 border border-rose-500/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-rose-400 flex items-center gap-1.5">
                      <Shield className="w-4 h-4" />
                      Zırh & Cephane İkmali
                    </div>
                    <div className="text-[11px] text-stone-400">Mevcut Zırh: %{gameState.armor}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() =>
                        spendMoney(
                          1500,
                          (s) => ({ ...s, armor: 100 }),
                          'Çelik yelek kuşanıldı (+100 Zırh)!',
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                    >
                      Çelik Yelek Al (1.500 ₺)
                    </button>
                    {bulkAmmoCost > 0 && (
                      <button
                        onClick={() =>
                          spendMoney(
                            bulkAmmoCost,
                            (s) => {
                              const nextWeapons = { ...s.weapons };
                              ownedNeedsAmmo.forEach((wid) => {
                                const cw = nextWeapons[wid];
                                nextWeapons[wid] = {
                                  ...cw,
                                  ammo: cw.maxAmmo,
                                  magAmmo: cw.magSize ? Math.min(cw.magSize, cw.maxAmmo) : cw.magAmmo,
                                };
                              });
                              return { ...s, weapons: nextWeapons };
                            },
                            'Tüm silahların mermileri dolduruldu!',
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold"
                      >
                        Tüm Mermileri Doldur ({bulkAmmoCost.toLocaleString('tr-TR')} ₺)
                      </button>
                    )}
                  </div>
                </div>

                {/* Weapon Catalog */}
                {(Object.keys(gameState.weapons) as WeaponId[]).map((wid) => {
                  const w = gameState.weapons[wid];
                  return (
                    <div key={wid} className="bg-stone-900 border border-stone-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div>
                        <div className="font-bold text-stone-100 flex items-center gap-1.5 flex-wrap">
                          <Crosshair className="w-3.5 h-3.5 text-rose-400" />
                          <span>{w.name}</span>
                          <span className="px-1.5 py-0.5 rounded bg-stone-800 text-[10px] font-medium text-amber-300">
                            {categoryLabels[w.category] || w.category}
                          </span>
                          {w.owned && <span className="text-[11px] text-emerald-400">(Sv.{w.upgradeLevel})</span>}
                        </div>
                        <div className="text-[11px] text-stone-400 mt-0.5">
                          Hasar: <span className="text-stone-200 font-mono-hud">{w.damage}</span> · Menzil: <span className="text-stone-200 font-mono-hud">{w.range}m</span> · Mermi:{' '}
                          <span className="text-stone-200 font-mono-hud">
                            {w.category === 'yakin' ? 'Sınırsız' : `${w.ammo}/${w.maxAmmo}`}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        {!w.owned ? (
                          <button
                            onClick={() =>
                              spendMoney(
                                w.price,
                                (s) => ({
                                  ...s,
                                  activeWeapon: wid,
                                  weapons: {
                                    ...s.weapons,
                                    [wid]: {
                                      ...w,
                                      owned: true,
                                      ammo: w.maxAmmo,
                                      magAmmo: w.magSize ? Math.min(w.magSize, w.maxAmmo) : w.magAmmo,
                                    },
                                  },
                                }),
                                `${w.name} satın alındı ve kuşanıldı!`,
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                          >
                            Satın Al ({w.price.toLocaleString('tr-TR')} ₺)
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                onUpdateState((s) => ({ ...s, activeWeapon: wid }));
                                onShowToast(`${w.name} kuşanıldı.`, 'info');
                              }}
                              className={`px-2.5 py-1.5 rounded-lg font-semibold ${
                                gameState.activeWeapon === wid
                                  ? 'bg-amber-500 text-stone-950'
                                  : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
                              }`}
                            >
                              {gameState.activeWeapon === wid ? 'Kuşanıldı' : 'Kuşan'}
                            </button>
                            {w.ammoPrice > 0 && (
                              <button
                                onClick={() =>
                                  spendMoney(
                                    w.ammoPrice,
                                    (s) => ({
                                      ...s,
                                      weapons: {
                                        ...s.weapons,
                                        [wid]: {
                                          ...w,
                                          ammo: w.maxAmmo,
                                          magAmmo: w.magSize ? Math.min(w.magSize, w.maxAmmo) : w.magAmmo,
                                        },
                                      },
                                    }),
                                    'Mühimmat dolduruldu!',
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300"
                              >
                                Mermi ({w.ammoPrice} ₺)
                              </button>
                            )}
                            <button
                              onClick={() =>
                                spendMoney(
                                  3500,
                                  (s) => ({
                                    ...s,
                                    weapons: {
                                      ...s.weapons,
                                      [wid]: { ...w, upgradeLevel: w.upgradeLevel + 1, damage: Math.round(w.damage * 1.15) },
                                    },
                                  }),
                                  `${w.name} geliştirildi!`,
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-semibold"
                            >
                              Geliştir (3.5K)
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* Berber & Stil */}
          {b.type === 'berber' && (
            <div className="bg-stone-900 border border-stone-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2 font-bold text-amber-400">
                <Scissors className="w-4 h-4" />
                Berber, Saç, Sakal & Dövme
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={gameState.appearance.hairStyle}
                  onChange={(e) => onAppearanceUpdate({ ...gameState.appearance, hairStyle: e.target.value as CharacterAppearance['hairStyle'] })}
                  className="bg-stone-950 border border-stone-700 rounded-lg p-2 text-white"
                >
                  <option value="kisa">Kısa Saç</option>
                  <option value="uzun">Uzun Saç</option>
                  <option value="atkuyrugu">At Kuyruğu</option>
                  <option value="kirli">Dağınık</option>
                  <option value="kel">Kel</option>
                </select>
                <select
                  value={gameState.appearance.beardStyle}
                  onChange={(e) => onAppearanceUpdate({ ...gameState.appearance, beardStyle: e.target.value as CharacterAppearance['beardStyle'] })}
                  className="bg-stone-950 border border-stone-700 rounded-lg p-2 text-white"
                >
                  <option value="yok">Sakalsız</option>
                  <option value="kirli_sakal">Kirli Sakal</option>
                  <option value="biyik">Bıyık</option>
                  <option value="tam_sakal">Tam Sakal</option>
                </select>
                <select
                  value={gameState.appearance.tattoo}
                  onChange={(e) => onAppearanceUpdate({ ...gameState.appearance, tattoo: e.target.value as CharacterAppearance['tattoo'] })}
                  className="bg-stone-950 border border-stone-700 rounded-lg p-2 text-white"
                >
                  <option value="yok">Dövme Yok</option>
                  <option value="kol_ejder">Kol Ejder Dövmesi</option>
                  <option value="omuz_ayyildiz">Ay-Yıldız Dövme</option>
                </select>
                <input
                  type="color"
                  value={gameState.appearance.hairColor}
                  onChange={(e) => onAppearanceUpdate({ ...gameState.appearance, hairColor: e.target.value })}
                  className="w-full h-9 bg-stone-950 border border-stone-700 rounded-lg"
                />
              </div>
            </div>
          )}

          {/* Ev / Daire / Villa İç Mekan & Dekorasyon */}
          {(b.type === 'ev_daire' || b.type === 'ev_mustakil' || b.type === 'ev_villa') && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    onUpdateState((s) => ({
                      ...s,
                      health: 100,
                      stamina: 100,
                      timeOfDay: (s.timeOfDay + 8) % 24,
                    }));
                    onShowToast('Evde uyudun, dinlendin ve zaman ilerledi.', 'info');
                  }}
                  className="p-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center justify-center gap-2"
                >
                  <Bed className="w-4 h-4" />
                  Uyu & Dinlen (+8 Saat)
                </button>
                <button
                  onClick={() =>
                    onAppearanceUpdate({
                      ...gameState.appearance,
                      outfitColor: ['#1e293b', '#991b1b', '#065f46', '#d97706'][Math.floor(Math.random() * 4)],
                    })
                  }
                  className="p-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold flex items-center justify-center gap-2"
                >
                  <Home className="w-4 h-4" />
                  Kıyafet Değiştir
                </button>
              </div>
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="font-bold text-amber-400">Ev Dekorasyonu & Mobilya Yerleştirme</div>
                <div className="flex flex-wrap gap-1.5">
                  {['Modern TV Ünitesi', 'Türk Halısı', 'Lüks Avize', 'Oyun Konsolu', 'Kitaplık'].map((furn) => (
                    <button
                      key={furn}
                      onClick={() =>
                        spendMoney(
                          1500,
                          (s) => ({
                            ...s,
                            properties: s.properties.map((p, idx) =>
                              idx === 0
                                ? { ...p, furniture: [...p.furniture, { id: 'f_' + Date.now(), name: furn, category: 'Dekor' }] }
                                : p,
                            ),
                          }),
                          `${furn} evine yerleştirildi!`,
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-emerald-700 text-stone-100"
                    >
                      + {furn} (1.5K)
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Galeri, Emlak, Banka, Otopark Kısayolları */}
          {(b.type === 'galeri' || b.type === 'otopark') && (
            <button
              onClick={() => {
                onClose();
                onOpenPhoneTab('galeri');
              }}
              className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold flex items-center justify-center gap-2"
            >
              <Car className="w-5 h-5" />
              Oto Galeri & Garaj Kataloğunu Aç
            </button>
          )}
          {b.type === 'emlak_ofisi' && (
            <button
              onClick={() => {
                onClose();
                onOpenPhoneTab('emlak');
              }}
              className="w-full py-3 rounded-xl bg-teal-600 text-white font-bold"
            >
              Emlak Portföyünü Aç
            </button>
          )}
          {b.type === 'banka' && (
            <button
              onClick={() => {
                onClose();
                onOpenPhoneTab('banka');
              }}
              className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold"
            >
              Banka & Yatırım Ekranını Aç
            </button>
          )}
          {b.type === 'liman' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  onUpdateState((s) => ({ ...s, cash: s.cash + 2400, respect: s.respect + 15 }));
                  audioEngine.playCashChime();
                  onShowToast('Liman konteyner sevkiyatı onaylandı (+2.400 ₺)!', 'cash');
                }}
                className="py-3 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-white font-bold"
              >
                Konteyner Sevkiyatı Yap (+2.400 ₺)
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenPhoneTab('galeri');
                }}
                className="py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-cyan-300 font-bold"
              >
                Tekne & Nakliye Filosu Aç
              </button>
            </div>
          )}
          {b.type === 'havalimani' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  onClose();
                  onOpenPhoneTab('galeri');
                }}
                className="py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
              >
                Uçak & Helikopter Hangarı
              </button>
              <button
                onClick={() => {
                  onUpdateState((s) => ({ ...s, cash: s.cash + 1800 }));
                  audioEngine.playCashChime();
                  onShowToast('VIP Kargo terminali işlemi tamamlandı (+1.800 ₺)!', 'cash');
                }}
                className="py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold"
              >
                VIP Kargo Evrakı Onayla (+1.800 ₺)
              </button>
            </div>
          )}
          {b.type === 'cete_alani' && (
            <button
              disabled={stashClaimed}
              onClick={() => {
                setStashClaimed(true);
                onUpdateState((s) => ({
                  ...s,
                  cash: s.cash + 8500,
                  wantedLevel: Math.min(5, s.wantedLevel + 2),
                }));
                audioEngine.playCashChime();
                onShowToast('Gizli çete kasası açıldı (+8.500 ₺)! Polis alarmı tetiklendi!', 'crime');
              }}
              className="w-full py-3 rounded-xl bg-rose-700 hover:bg-rose-600 disabled:opacity-50 text-white font-bold"
            >
              {stashClaimed ? 'Kasa Zaten Açıldı' : 'Gizli Çete Kasasını Aç (+8.500 ₺)'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface InventoryAndPauseModalsProps {
  showInventory: boolean;
  showPauseMenu: boolean;
  missionChoiceModal: MissionDef | null;
  gameState: GameSaveState;
  onCloseInventory: () => void;
  onClosePause: () => void;
  onUseInventoryItem: (id: string) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onNavigateToGunShop?: () => void;
  onManualSave: () => void;
  onReturnToTitle: () => void;
  onResolveMissionChoice: (mission: MissionDef, choiceIndex: number) => void;
}

export const InventoryAndPauseModals: React.FC<InventoryAndPauseModalsProps> = ({
  showInventory,
  showPauseMenu,
  missionChoiceModal,
  gameState,
  onCloseInventory,
  onClosePause,
  onUseInventoryItem,
  onSelectWeapon,
  onNavigateToGunShop,
  onManualSave,
  onReturnToTitle,
  onResolveMissionChoice,
}) => {
  return (
    <>
      {/* Inventory Modal */}
      {showInventory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md bg-stone-950 border border-stone-700 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-lg text-white">
                <Briefcase className="w-5 h-5 text-emerald-400" />
                Çanta & Silah Envanteri
              </div>
              <button onClick={onCloseInventory} className="p-1.5 rounded-lg bg-stone-800 text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-amber-400">Silahlarım</div>
                {onNavigateToGunShop && (
                  <button
                    onClick={onNavigateToGunShop}
                    className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-semibold text-[11px]"
                  >
                    Silah Dükkanına GPS
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(gameState.weapons) as WeaponId[])
                  .filter((id) => gameState.weapons[id].owned)
                  .map((id) => {
                    const w = gameState.weapons[id];
                    return (
                      <button
                        key={id}
                        onClick={() => onSelectWeapon(id)}
                        className={`p-2.5 rounded-xl border text-left ${
                          gameState.activeWeapon === id
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-stone-900 border-stone-800 text-stone-200'
                        }`}
                      >
                        <div className="font-bold">{w.name}</div>
                        <div className="text-[11px] text-stone-400">
                          {w.category === 'yakin' ? 'Sınırsız' : `Mermi: ${w.ammo}`}
                        </div>
                      </button>
                    );
                  })}
              </div>

              <div className="font-semibold text-emerald-400 pt-2">Eşyalarım</div>
              {gameState.inventory.map((item) => (
                <div key={item.id} className="flex items-center justify-between bg-stone-900 border border-stone-800 rounded-xl px-3 py-2">
                  <span>{item.name} (x{item.quantity})</span>
                  <button
                    onClick={() => onUseInventoryItem(item.id)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    Kullan
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pause / Game Menu Modal */}
      {showPauseMenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm bg-stone-950 border border-stone-700 rounded-2xl p-6 space-y-3 text-center">
            <h2 className="font-display font-bold text-2xl text-amber-400">OYUN MENÜSÜ</h2>
            <p className="text-xs text-stone-400">
              {gameState.username} · Seviye {gameState.level} · {MISSIONS.filter((m) => gameState.completedMissions.includes(m.id)).length}/{MISSIONS.length} Görev
            </p>
            <div className="space-y-2 pt-2">
              <button onClick={onClosePause} className="w-full py-2.5 rounded-xl bg-amber-500 text-stone-950 font-bold text-sm">
                Oyuna Devam Et
              </button>
              <button onClick={onManualSave} className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm">
                Manuel Kaydet & Senkronize Et
              </button>
              <button onClick={onReturnToTitle} className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-rose-700 text-stone-200 font-semibold text-sm">
                Ana Ekrana Dön
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Branching Story Decision Modal */}
      {missionChoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md bg-stone-950 border border-amber-500/50 rounded-2xl p-5 space-y-4">
            <div className="text-xs text-amber-400 font-semibold">HİKÂYE KARARI</div>
            <h3 className="font-display font-bold text-xl text-white">{missionChoiceModal.title}</h3>
            <p className="text-xs text-stone-300">Hedefe ulaştın! Şimdi hikâyenin gidişatını etkileyecek kararını ver:</p>
            <div className="space-y-2">
              {missionChoiceModal.storyChoices?.map((ch, idx) => (
                <button
                  key={idx}
                  onClick={() => onResolveMissionChoice(missionChoiceModal, idx)}
                  className="w-full text-left p-3 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 space-y-1"
                >
                  <div className="font-bold text-sm text-amber-300">{ch.label}</div>
                  <div className="text-xs text-stone-400">{ch.effectText}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
