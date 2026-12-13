import React, { useState } from 'react';
import { Award, Crosshair, Trophy, X } from 'lucide-react';
import { audioEngine } from '../engine/audio';
import { MinigameId } from '../types/game';

interface MinigamesSuiteProps {
  activeGame: MinigameId | null;
  onClose: () => void;
  onReward: (cash: number, respect: number, label: string) => void;
}

export const MinigamesSuite: React.FC<MinigamesSuiteProps> = ({ activeGame, onClose, onReward }) => {
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(5);
  const [power, setPower] = useState(55);
  const [aim, setAim] = useState(50);
  const [log, setLog] = useState('Hedefi ayarla ve atışını yap!');
  const [targetPos, setTargetPos] = useState({ x: 50, y: 45 });

  if (!activeGame) return null;

  const titles: Record<MinigameId, string> = {
    futbol: 'Halı Saha Penaltı Turnuvası',
    basketbol: 'Sokak Basketbolu Serbest Atış',
    tenis: 'Sahil Tenis Rallisi',
    golf: 'Boğaz Mini Golf Sahası',
    dart: 'Kulüp Dart Hedef Tahtası',
    bilardo: 'Çınaraltı 8-Top Bilardo',
    bowling: 'Anadolu AVM Bowling Salonu',
    atis_poligonu: 'Demir Atış Poligonu',
  };

  const handleAction = () => {
    if (attempts <= 0) return;
    const hitQuality = 100 - (Math.abs(aim - targetPos.x) + Math.abs(power - 65) * 0.7);
    const pts = hitQuality > 75 ? 30 : hitQuality > 50 ? 15 : 0;
    const nextScore = score + pts;
    const nextAttempts = attempts - 1;
    setScore(nextScore);
    setAttempts(nextAttempts);
    setTargetPos({ x: 20 + Math.round(Math.random() * 60), y: 25 + Math.round(Math.random() * 50) });

    if (pts > 0) {
      audioEngine.playCashChime();
      setLog(`Harika isabet! +${pts} Puan`);
    } else {
      audioEngine.playImpact(false);
      setLog('Az farkla kaçtı! Tekrar dene.');
    }

    if (nextAttempts === 0) {
      const cash = nextScore * 45 + 500;
      const respect = Math.round(nextScore / 3) + 10;
      onReward(cash, respect, titles[activeGame]);
    }
  };

  const resetGame = () => {
    setScore(0);
    setAttempts(5);
    setLog('Yeni tur başladı! Hedefe odaklan.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg bg-stone-950 border border-stone-700 rounded-2xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-lg text-white">{titles[activeGame]}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-stone-800 hover:bg-rose-600 text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Playfield */}
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = Math.round(((e.clientX - rect.left) / rect.width) * 100);
            setAim(nx);
          }}
          className="relative h-52 rounded-xl bg-stone-900 border border-stone-700 overflow-hidden cursor-crosshair flex items-center justify-center"
        >
          {/* Field styling per sport */}
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_#f59e0b_1px,_transparent_1px)] bg-[length:18px_18px]" />
          {/* Target Marker */}
          <div
            className="absolute w-12 h-12 -ml-6 -mt-6 rounded-full border-4 border-emerald-400 bg-emerald-500/20 flex items-center justify-center transition-all duration-200"
            style={{ left: `${targetPos.x}%`, top: `${targetPos.y}%` }}
          >
            <div className="w-3 h-3 rounded-full bg-emerald-400" />
          </div>
          {/* Player Aim Crosshair */}
          <div
            className="absolute bottom-6 -ml-4 text-amber-400 transition-all duration-75"
            style={{ left: `${aim}%` }}
          >
            <Crosshair className="w-8 h-8" />
          </div>
          <div className="absolute top-2.5 left-3 text-xs font-mono-hud text-stone-300">
            Puan: <strong className="text-amber-400">{score}</strong> · Kalan Hak: <strong>{attempts}</strong>
          </div>
        </div>

        <div className="text-xs text-center text-stone-200 font-medium">{log}</div>

        {/* Controls */}
        <div className="space-y-3 text-xs">
          <div>
            <div className="flex justify-between text-stone-400 mb-1">
              <span>Yatay Nişan (veya alana tıkla)</span>
              <span className="font-mono-hud text-white">%{aim}</span>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              value={aim}
              onChange={(e) => setAim(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-stone-400 mb-1">
              <span>Vuruş / Atış Gücü (İdeal: ~%65)</span>
              <span className="font-mono-hud text-white">%{power}</span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              value={power}
              onChange={(e) => setPower(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>
        </div>

        <div className="flex gap-2">
          {attempts > 0 ? (
            <button
              onClick={handleAction}
              className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm"
            >
              Atış Yap!
            </button>
          ) : (
            <button
              onClick={resetGame}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <Award className="w-4 h-4" />
              Ödül Kazanıldı! Tekrar Oyna
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
