import React, { useState } from 'react';
import { Play, UserCheck, UserPlus, Palette } from 'lucide-react';
import { CharacterAppearance, GameSaveState } from '../types/game';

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
    // Check localStorage save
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

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between p-5 sm:p-10 bg-gradient-to-t from-stone-950/90 via-stone-950/35 to-stone-950/60">
      {/* Top Lockup (Bespoke SVG Title over atmospheric 3D city backdrop) */}
      <div className="max-w-2xl">
        <svg viewBox="0 0 540 96" className="w-full max-w-[420px] h-auto drop-shadow-lg" aria-label="MAHALLE LIFE">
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

      {/* Main Entry Card + Character Creator */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-6">
        <div className="w-full max-w-md bg-stone-950/92 border border-stone-700 rounded-2xl p-5 shadow-2xl space-y-4">
          <div className="flex gap-1.5 bg-stone-900 p-1 rounded-xl text-xs">
            <button
              onClick={() => setTab('giris')}
              className={`flex-1 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
                tab === 'giris' ? 'bg-amber-500 text-stone-950' : 'text-stone-300'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Hesap Girişi
            </button>
            <button
              onClick={() => setTab('kayit')}
              className={`flex-1 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
                tab === 'kayit' ? 'bg-amber-500 text-stone-950' : 'text-stone-300'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Yeni Hesap
            </button>
            <button
              onClick={() => setTab('karakter')}
              className={`flex-1 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
                tab === 'karakter' ? 'bg-amber-500 text-stone-950' : 'text-stone-300'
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
            <div className="grid grid-cols-2 gap-2.5 text-xs max-h-64 overflow-y-auto mahalle-scroll pr-1">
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
                <label className="text-stone-400">Ten Rengi</label>
                <input
                  type="color"
                  value={appearance.skinColor}
                  onChange={(e) => onAppearanceChange({ ...appearance, skinColor: e.target.value })}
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
                <label className="text-stone-400">Gözlük & Dövme</label>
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
              <button
                onClick={handleGuestStart}
                className="col-span-2 mt-1 py-2 rounded-xl bg-amber-500 text-stone-950 font-bold"
              >
                Karakterle Oyuna Gir
              </button>
            </div>
          )}
        </div>

        {/* Single flat control-hint line */}
        <div className="text-xs text-stone-300 bg-stone-950/85 border border-stone-800 rounded-xl px-4 py-2.5">
          WASD Yürü / Sür · Boşluk Zıpla / Paraşüt · F Araca Bin · E Binaya Gir · Sağ Tık Ateş · P Telefon · Esc Menü
        </div>
      </div>
    </div>
  );
};
