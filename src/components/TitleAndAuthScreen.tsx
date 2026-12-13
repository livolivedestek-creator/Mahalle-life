import React, { useState } from 'react';
import { Play, UserCheck, UserPlus, Palette, Shuffle } from 'lucide-react';
import { CharacterAppearance, GameSaveState } from '../types/game';
import { CharacterPreview3D } from './CharacterPreview3D';

interface TitleAndAuthScreenProps {
  appearance: CharacterAppearance;
  onAppearanceChange: (app: CharacterAppearance) => void;
  onStartGame: (authResult: {
    token: string | null;
    username: string;
    loadedSave: GameSaveState | null;
    friends: string[];
    friendRequests: string[];
  }) => void;
}

const SKIN_PRESETS = ['#f5d0b5', '#e0ac69', '#c68642', '#8d5524', '#5c381c'];

export const TitleAndAuthScreen: React.FC<TitleAndAuthScreenProps> = ({
  appearance,
  onAppearanceChange,
  onStartGame,
}) => {
  const [tab, setTab] = useState<'giris' | 'kayit' | 'karakter'>('giris');
  const [username, setUsername] = useState('Mahalleli');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAuth = async (mode: 'login' | 'register') => {
    setError(null);
    if (username.trim().length < 3) {
      setError('Kullanıcı adı en az 3 karakter olmalıdır.');
      return;
    }
    if (password.length < 4) {
      setError('Şifre en az 4 karakter olmalıdır.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'İşlem başarısız.');
        setLoading(false);
        return;
      }
      onStartGame({
        token: data.token,
        username: data.user.username,
        loadedSave: data.saveData || null,
        friends: data.user.friends || [],
        friendRequests: data.user.friendRequests || [],
      });
    } catch {
      setError('Sunucuya bağlanılamadı.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestStart = () => {
    const cleanName = username.trim() || 'Misafir_Oyuncu';
    let localSave: GameSaveState | null = null;
    try {
      const raw = localStorage.getItem('mahalle_life_save_v1');
      if (raw) localSave = JSON.parse(raw);
    } catch {
      // ignore
    }
    onStartGame({
      token: null,
      username: cleanName,
      loadedSave: localSave,
      friends: [],
      friendRequests: [],
    });
  };

  const handleRandomizeAppearance = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const gender = pick<'erkek' | 'kadin'>(['erkek', 'kadin']);
    onAppearanceChange({
      gender,
      faceStyle: pick(['klasik', 'keskin', 'guler_yuz', 'sert']),
      skinColor: pick(SKIN_PRESETS),
      hairStyle: gender === 'kadin' ? pick(['uzun', 'atkuyrugu', 'kisa']) : pick(['kisa', 'kirli', 'kel', 'atkuyrugu']),
      hairColor: pick(['#1c1917', '#451a03', '#92400e', '#d97706', '#57534e']),
      beardStyle: gender === 'kadin' ? 'yok' : pick(['yok', 'kirli_sakal', 'biyik', 'tam_sakal']),
      outfitStyle: pick(['mahalle_ceket', 'deri_mont', 'takim_elbise', 'esofman', 'yazlik']),
      outfitColor: pick(['#1e293b', '#991b1b', '#0f766e', '#b45309', '#1d4ed8', '#3f3f46']),
      shoesColor: pick(['#f8fafc', '#18181b', '#991b1b', '#d97706']),
      hat: pick(['yok', 'yok', 'kep', 'bere', 'foter']),
      glasses: pick(['yok', 'yok', 'gunes', 'klasik']),
      tattoo: pick(['yok', 'kol_ejder', 'omuz_ayyildiz']),
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between p-4 sm:p-8 lg:p-10 bg-gradient-to-t from-stone-950/90 via-stone-950/35 to-stone-950/60 overflow-y-auto mahalle-scroll">
      {/* Top Lockup (Bespoke SVG Title over atmospheric 3D city backdrop) */}
      <div className="max-w-2xl shrink-0">
        <svg viewBox="0 0 540 96" className="w-full max-w-[380px] sm:max-w-[420px] h-auto drop-shadow-lg" aria-label="MAHALLE LIFE">
          <defs>
            <linearGradient id="mlTitleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="55%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
          </defs>
          <text
            x="0"
            y="60"
            fill="url(#mlTitleGrad)"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="56"
            letterSpacing="-1.5"
          >
            MAHALLE LIFE
          </text>
          <text
            x="2"
            y="86"
            fill="#e7e5e4"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="600"
            fontSize="15"
            letterSpacing="2.4"
          >
            3D AÇIK DÜNYA YAŞAM VE AKSİYON SİMÜLASYONU
          </text>
        </svg>
      </div>

      {/* Main Entry Card + Live 3D Character Studio Preview */}
      <div className="flex flex-col gap-4 my-auto lg:my-0">
        <div
          className={`flex items-stretch gap-5 ${
            tab === 'karakter'
              ? 'flex-col-reverse lg:flex-row lg:items-end justify-between'
              : 'flex-col lg:flex-row lg:items-end justify-between'
          }`}
        >
          {/* Left Panel: Auth or Character Customization Controls */}
          <div className="w-full max-w-md bg-stone-950/92 border border-stone-700 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4 shrink-0">
            <div className="flex gap-1.5 bg-stone-900 p-1 rounded-xl text-xs">
              <button
                onClick={() => setTab('giris')}
                className={`flex-1 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'giris' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                Hesap Girişi
              </button>
              <button
                onClick={() => setTab('kayit')}
                className={`flex-1 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'kayit' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Yeni Hesap
              </button>
              <button
                onClick={() => setTab('karakter')}
                className={`flex-1 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'karakter' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                Karakter
              </button>
            </div>

            {tab !== 'karakter' ? (
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-stone-400">Oyuncu Adı</label>
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-xl px-3.5 py-2 text-sm text-white"
                    placeholder="Kullanıcı adı"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-400">Şifre (Çevrimiçi Bulut Kayıt İçin)</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-xl px-3.5 py-2 text-sm text-white"
                    placeholder="En az 4 karakter"
                  />
                </div>

                {error && <div className="text-xs text-rose-400 font-medium">{error}</div>}

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    disabled={loading}
                    onClick={() => handleAuth(tab === 'kayit' ? 'register' : 'login')}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {loading ? 'Bağlanıyor...' : tab === 'kayit' ? 'Kayıt Ol ve Oyuna Başla' : 'Giriş Yap ve Devam Et'}
                  </button>
                  <button
                    onClick={handleGuestStart}
                    className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 font-semibold text-xs transition-colors"
                  >
                    Hızlı Başla (Yerel Kayıt + Çok Oyunculu)
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-200">Karakter Görünümü</span>
                  <button
                    type="button"
                    onClick={handleRandomizeAppearance}
                    className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                    Rastgele Stil
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs max-h-60 sm:max-h-72 overflow-y-auto mahalle-scroll pr-1">
                  <div>
                    <label className="text-stone-400">Cinsiyet</label>
                    <select
                      value={appearance.gender}
                      onChange={(e) => onAppearanceChange({ ...appearance, gender: e.target.value as 'erkek' | 'kadin' })}
                      className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-lg p-1.5 text-white"
                    >
                      <option value="erkek">Erkek</option>
                      <option value="kadin">Kadın</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-stone-400">Yüz Tipi</label>
                    <select
                      value={appearance.faceStyle}
                      onChange={(e) => onAppearanceChange({ ...appearance, faceStyle: e.target.value as CharacterAppearance['faceStyle'] })}
                      className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-lg p-1.5 text-white"
                    >
                      <option value="klasik">Klasik</option>
                      <option value="keskin">Keskin Hatlar</option>
                      <option value="guler_yuz">Güler Yüz</option>
                      <option value="sert">Sert Bakış</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-stone-400">Saç Modeli</label>
                    <select
                      value={appearance.hairStyle}
                      onChange={(e) => onAppearanceChange({ ...appearance, hairStyle: e.target.value as CharacterAppearance['hairStyle'] })}
                      className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-lg p-1.5 text-white"
                    >
                      <option value="kisa">Kısa</option>
                      <option value="uzun">Uzun</option>
                      <option value="atkuyrugu">At Kuyruğu</option>
                      <option value="kirli">Dağınık</option>
                      <option value="kel">Kel</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-stone-400">Sakal & Bıyık</label>
                    <select
                      value={appearance.beardStyle}
                      onChange={(e) => onAppearanceChange({ ...appearance, beardStyle: e.target.value as CharacterAppearance['beardStyle'] })}
                      className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-lg p-1.5 text-white"
                    >
                      <option value="yok">Yok</option>
                      <option value="kirli_sakal">Kirli Sakal</option>
                      <option value="biyik">Bıyık</option>
                      <option value="tam_sakal">Tam Sakal</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-stone-400">Kıyafet Tarzı</label>
                    <select
                      value={appearance.outfitStyle}
                      onChange={(e) => onAppearanceChange({ ...appearance, outfitStyle: e.target.value as CharacterAppearance['outfitStyle'] })}
                      className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-lg p-1.5 text-white"
                    >
                      <option value="mahalle_ceket">Mahalle Ceketi</option>
                      <option value="deri_mont">Deri Mont</option>
                      <option value="takim_elbise">Takım Elbise</option>
                      <option value="esofman">Eşofman</option>
                      <option value="yazlik">Yazlık Tişört</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-stone-400">Şapka</label>
                    <select
                      value={appearance.hat}
                      onChange={(e) => onAppearanceChange({ ...appearance, hat: e.target.value as CharacterAppearance['hat'] })}
                      className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-lg p-1.5 text-white"
                    >
                      <option value="yok">Yok</option>
                      <option value="kep">Kep</option>
                      <option value="bere">Bere</option>
                      <option value="foter">Fötr</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-stone-400">Gözlük</label>
                    <select
                      value={appearance.glasses}
                      onChange={(e) => onAppearanceChange({ ...appearance, glasses: e.target.value as CharacterAppearance['glasses'] })}
                      className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-lg p-1.5 text-white"
                    >
                      <option value="yok">Gözlük Yok</option>
                      <option value="gunes">Güneş Gözlüğü</option>
                      <option value="klasik">Klasik Gözlük</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-stone-400">Dövme</label>
                    <select
                      value={appearance.tattoo}
                      onChange={(e) => onAppearanceChange({ ...appearance, tattoo: e.target.value as CharacterAppearance['tattoo'] })}
                      className="w-full mt-1 bg-stone-900 border border-stone-700 rounded-lg p-1.5 text-white"
                    >
                      <option value="yok">Dövme Yok</option>
                      <option value="kol_ejder">Kol Dövmesi</option>
                      <option value="omuz_ayyildiz">Ay-Yıldız</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-stone-400">Ten Rengi</label>
                    <div className="flex items-center gap-1.5 mt-1">
                      <input
                        type="color"
                        value={appearance.skinColor}
                        onChange={(e) => onAppearanceChange({ ...appearance, skinColor: e.target.value })}
                        className="w-9 h-8 bg-stone-900 border border-stone-700 rounded-lg shrink-0"
                      />
                      <div className="flex gap-1">
                        {SKIN_PRESETS.map((tone) => (
                          <button
                            key={tone}
                            type="button"
                            onClick={() => onAppearanceChange({ ...appearance, skinColor: tone })}
                            aria-label={`Ten rengi ${tone}`}
                            className={`w-5 h-5 rounded-full border ${
                              appearance.skinColor.toLowerCase() === tone ? 'border-amber-400 scale-110' : 'border-stone-700'
                            }`}
                            style={{ backgroundColor: tone }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-stone-400">Saç Rengi</label>
                    <input
                      type="color"
                      value={appearance.hairColor}
                      onChange={(e) => onAppearanceChange({ ...appearance, hairColor: e.target.value })}
                      className="w-full mt-1 h-8 bg-stone-900 border border-stone-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-stone-400">Kıyafet Rengi</label>
                    <input
                      type="color"
                      value={appearance.outfitColor}
                      onChange={(e) => onAppearanceChange({ ...appearance, outfitColor: e.target.value })}
                      className="w-full mt-1 h-8 bg-stone-900 border border-stone-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-stone-400">Ayakkabı Rengi</label>
                    <input
                      type="color"
                      value={appearance.shoesColor}
                      onChange={(e) => onAppearanceChange({ ...appearance, shoesColor: e.target.value })}
                      className="w-full mt-1 h-8 bg-stone-900 border border-stone-700 rounded-lg"
                    />
                  </div>
                </div>

                <button
                  onClick={handleGuestStart}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Karakterle Oyuna Gir
                </button>
              </div>
            )}
          </div>

          {/* Right Stage: Interactive 3D Character Studio Preview (shown in Karakter tab) */}
          {tab === 'karakter' ? (
            <div className="w-full lg:flex-1 h-64 sm:h-72 lg:h-[460px] max-w-xl bg-stone-950/65 border border-stone-700/80 rounded-2xl overflow-hidden shadow-2xl">
              <CharacterPreview3D appearance={appearance} />
            </div>
          ) : (
            <div className="text-xs text-stone-300 bg-stone-950/85 border border-stone-800 rounded-xl px-4 py-2.5">
              WASD Yürü / Sür · Boşluk Zıpla / Paraşüt · F Araca Bin · E Binaya Gir · Sağ Tık Ateş · P Telefon · Esc Menü
            </div>
          )}
        </div>

        {tab === 'karakter' && (
          <div className="text-xs text-stone-300 bg-stone-950/85 border border-stone-800 rounded-xl px-4 py-2.5 self-end hidden sm:block">
            WASD Yürü / Sür · Boşluk Zıpla / Paraşüt · F Araca Bin · E Binaya Gir · Sağ Tık Ateş · P Telefon · Esc Menü
          </div>
        )}
      </div>
    </div>
  );
};
