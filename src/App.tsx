import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { InteriorModal, InventoryAndPauseModals } from './components/InteriorAndActivityModals';
import { MinigamesSuite } from './components/MinigamesSuite';
import { MobileControls } from './components/MobileControls';
import { PhoneAppId, SmartphoneOS } from './components/SmartphoneOS';
import { TitleAndAuthScreen } from './components/TitleAndAuthScreen';
import { BUILDINGS, MISSIONS, createDefaultGangState, createInitialSaveState } from './data/worldData';
import { MahalleWorldEngine } from './engine/MahalleWorld';
import { RADIO_STATIONS, audioEngine } from './engine/audio';
import { ChatMessage, mpClient } from './engine/multiplayerClient';
import {
  CharacterAppearance,
  GameSaveState,
  HudSnapshot,
  MinigameId,
  MissionDef,
  OnlinePlayerInfo,
  PartyInfo,
  RaceLobbyInfo,
} from './types/game';

interface ToastItem {
  id: number;
  msg: string;
  tone: 'info' | 'warn' | 'cash' | 'crime';
}

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MahalleWorldEngine | null>(null);

  const [gameState, setGameState] = useState<GameSaveState>(() => createInitialSaveState('Mahalleli'));
  const gameStateRef = useRef<GameSaveState>(gameState);
  gameStateRef.current = gameState;

  const [phase, setPhase] = useState<'title' | 'playing'>('title');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [friends, setFriends] = useState<string[]>([]);
  const [friendRequests, setFriendRequests] = useState<string[]>([]);
  const [wsConnected, setWsConnected] = useState(false);

  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerInfo[]>([]);
  const [parties, setParties] = useState<PartyInfo[]>([]);
  const [races, setRaces] = useState<RaceLobbyInfo[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneTab, setPhoneTab] = useState<PhoneAppId>('home');
  const [interiorBuildingId, setInteriorBuildingId] = useState<string | null>(null);
  const [activeMinigame, setActiveMinigame] = useState<MinigameId | null>(null);
  const [showInventory, setShowInventory] = useState(false);
  const [showPauseMenu, setShowPauseMenu] = useState(false);
  const [missionChoiceModal, setMissionChoiceModal] = useState<MissionDef | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [hud, setHud] = useState<HudSnapshot>({
    health: 100,
    armor: 50,
    stamina: 100,
    wantedLevel: 0,
    policeSearchState: 'none',
    policeSearchTimer: 0,
    missionTimeLeft: null,
    reloading: false,
    cash: 15000,
    bank: 25000,
    district: 'Türk Mahallesi (Çınarlı)',
    timeOfDay: 11.5,
    weather: 'gunesli',
    season: 'yaz',
    speedKmh: 0,
    vehicleName: null,
    vehicleCategory: null,
    vehicleFuel: 100,
    vehicleHealth: 100,
    vehicleNitro: 100,
    activeVehicleLocked: false,
    headlightsOn: false,
    inWater: false,
    isParachuting: false,
    altitude: 0,
    posture: 'stand',
    cameraMode: 'third_person',
    activeWeapon: gameState.weapons.tabanca,
    nearbyPrompt: null,
    playerX: -8,
    playerZ: 0,
    playerRotY: 0,
    trafficCount: 12,
    npcCount: 22,
    inInterior: null,
    activeRaceCheckpoint: null,
    waypoint: null,
    activeEvent: null,
  });

  const showToast = useCallback((msg: string, tone: ToastItem['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, msg, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const mutateGameState = useCallback((mutator: (prev: GameSaveState) => GameSaveState) => {
    setGameState((prev) => {
      const next = mutator(prev);
      // Check automatic achievements
      const totalMoney = next.cash + next.bank;
      let changed = false;
      const updatedAch = next.achievements.map((a) => {
        if (a.unlocked) return a;
        const unlock =
          (a.id === 'ach_car' && next.ownedVehicles.length >= 2) ||
          (a.id === 'ach_rich' && totalMoney >= 1_000_000) ||
          (a.id === 'ach_biz' && next.businesses.some((b) => b.owned)) ||
          (a.id === 'ach_house' && next.properties.filter((p) => p.owned).length >= 2) ||
          (a.id === 'ach_sky' && next.stats.parachutesOpened >= 1);
        if (unlock) {
          changed = true;
          return { ...a, unlocked: true };
        }
        return a;
      });
      if (changed) {
        return { ...next, achievements: updatedAch };
      }
      return next;
    });
  }, []);

  const persistSave = useCallback(
    async (silent = false) => {
      const pos = engineRef.current?.getPlayerPosition();
      const snapshot: GameSaveState = {
        ...gameStateRef.current,
        posX: pos ? pos.x : gameStateRef.current.posX,
        posY: pos ? pos.y : gameStateRef.current.posY,
        posZ: pos ? pos.z : gameStateRef.current.posZ,
        rotY: pos ? pos.rotY : gameStateRef.current.rotY,
        savedAt: Date.now(),
      };
      let localOk = true;
      try {
        localStorage.setItem('mahalle_life_save_v1', JSON.stringify(snapshot));
      } catch {
        localOk = false;
      }
      let serverOk = !authToken;
      if (authToken) {
        try {
          const res = await fetch('/api/save/store', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ saveData: snapshot }),
          });
          serverOk = res.ok;
        } catch {
          serverOk = false;
        }
      }
      if (!silent) {
        if (!localOk && !serverOk) {
          showToast('Kayıt başarısız! Tarayıcı depolaması ve sunucuya erişilemedi.', 'warn');
        } else if (authToken && !serverOk) {
          showToast('Yerel kaydedildi ancak sunucu senkronizasyonu başarısız oldu.', 'warn');
        } else if (authToken) {
          showToast('Oyun kaydedildi ve sunucu ile senkronize edildi.', 'info');
        } else {
          showToast('Oyun bu cihaza yerel olarak kaydedildi.', 'info');
        }
      }
    },
    [authToken, showToast],
  );

  const completeMission = useCallback(
    (mission: MissionDef, cashBonus = 0, karmaDelta = 0, choiceLabel?: string) => {
      const totalCash = mission.rewardCash + cashBonus;
      mutateGameState((s) => {
        const nextCompleted = s.completedMissions.includes(mission.id)
          ? s.completedMissions
          : [...s.completedMissions, mission.id];
        const nextLevel = Math.floor((s.respect + mission.rewardRespect) / 150) + 1;
        return {
          ...s,
          cash: s.cash + totalCash,
          respect: s.respect + mission.rewardRespect,
          karma: s.karma + karmaDelta,
          level: Math.max(s.level, nextLevel),
          completedMissions: nextCompleted,
          activeMissionId: mission.chainNextId || null,
          storyDecisions: choiceLabel ? { ...s.storyDecisions, [mission.id]: choiceLabel } : s.storyDecisions,
          stats: { ...s.stats, missionsCompleted: s.stats.missionsCompleted + 1 },
        };
      });
      audioEngine.playCashChime();
      showToast(`Görev tamamlandı! +${totalCash.toLocaleString('tr-TR')} ₺`, 'cash');
      if (mission.chainNextId) {
        const nextM = MISSIONS.find((x) => x.id === mission.chainNextId);
        if (nextM) engineRef.current?.setWaypoint({ x: nextM.targetX, z: nextM.targetZ, label: nextM.targetLabel });
      } else {
        engineRef.current?.setWaypoint(null);
      }
    },
    [mutateGameState, showToast],
  );

  // Initialize Three.js World Engine once
  useEffect(() => {
    if (!canvasContainerRef.current) return;
    const engine = new MahalleWorldEngine(canvasContainerRef.current, gameStateRef.current, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onEnterBuilding: (bId) => {
        engine.setInterior(bId);
        setInteriorBuildingId(bId);
      },
      onShowToast: showToast,
      onStateMutate: mutateGameState,
      onMissionReached: (mId) => {
        const m = MISSIONS.find((x) => x.id === mId);
        if (!m) return;
        if (m.storyChoices && m.storyChoices.length > 0) {
          setMissionChoiceModal(m);
        } else {
          completeMission(m);
        }
      },
      onMissionFailed: (_mId, reason) => {
        mutateGameState((s) => ({ ...s, activeMissionId: null }));
        showToast(reason, 'warn');
      },
      onRaceCheckpoint: (raceId, nextIdx) => {
        mpClient.send({ type: 'race:progress', raceId, checkpoint: nextIdx });
      },
      onWebGLContextProblem: (msg) => setWebglError(msg),
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [completeMission, mutateGameState, showToast]);

  // Sync React GameState updates into Three.js Engine
  useEffect(() => {
    engineRef.current?.updateGameState(gameState);
  }, [gameState]);

  // Multiplayer WebSocket Listeners
  useEffect(() => {
    mpClient.setCallbacks({
      onStatusChange: setWsConnected,
      onInit: (_selfId, players, pList, rList, chat) => {
        setOnlinePlayers(players);
        setParties(pList);
        setRaces(rList);
        setChatMessages(chat);
      },
      onPlayersChange: setOnlinePlayers,
      onPartiesChange: setParties,
      onRacesChange: setRaces,
      onChatMessage: (m) => setChatMessages((prev) => [...prev.slice(-60), m]),
      onMoneyReceived: (from, amount) => {
        mutateGameState((s) => ({ ...s, bank: s.bank + amount }));
        audioEngine.playCashChime();
        showToast(`${from} size ${amount.toLocaleString('tr-TR')} ₺ gönderdi!`, 'cash');
      },
      onFriendEvent: (msg) => showToast(msg, 'info'),
      onRaceGo: (race) => {
        engineRef.current?.setActiveRace(race);
        setPhoneOpen(false);
        showToast(`Yarış başladı: ${race.title}! İlk kontrol noktasına sür!`, 'info');
      },
      onRaceReward: (amount, rank) => {
        mutateGameState((s) => ({
          ...s,
          cash: s.cash + amount,
          stats: { ...s.stats, racesWon: rank === 1 ? s.stats.racesWon + 1 : s.stats.racesWon },
        }));
        audioEngine.playCashChime();
        showToast(`Yarışı ${rank}. bitirdin! Ödül: +${amount.toLocaleString('tr-TR')} ₺`, 'cash');
      },
      onPartyMission: (missionId) => {
        const m = MISSIONS.find((x) => x.id === missionId);
        if (m) {
          mutateGameState((s) => ({ ...s, activeMissionId: m.id }));
          engineRef.current?.setWaypoint({ x: m.targetX, z: m.targetZ, label: m.targetLabel });
          showToast(`Takım görevi başladı: ${m.title}`, 'info');
        }
      },
    });
    return () => mpClient.disconnect();
  }, [mutateGameState, showToast]);

  // Passive Time, Business Income, Market Ticks & Auto-Save Loop
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      mutateGameState((s) => {
        // Advance time of day & passive business revenue
        const nextTime = (s.timeOfDay + 0.08) % 24;
        const updatedBiz = s.businesses.map((b) => {
          if (!b.owned) return b;
          const net = Math.max(200, b.baseIncome * b.level + b.staffCount * 450 - b.expenses);
          return { ...b, accumulatedIncome: b.accumulatedIncome + Math.round(net * 0.25) };
        });
        // Fluctuate stock prices slightly
        const updatedInv = s.investments.map((inv) => {
          const deltaPct = (Math.random() - 0.48) * 3.5;
          const nextPrice = Math.max(15, Math.round(inv.price * (1 + deltaPct / 100)));
          return { ...inv, price: nextPrice, changePct: Number(deltaPct.toFixed(1)) };
        });
        const nextGang =
          s.gang?.created
            ? {
                ...s.gang,
                treasury:
                  s.gang.treasury +
                  Math.round(
                    120 * s.gang.level +
                      s.gang.controlledDistricts.length * 115 +
                      s.gang.members.length * 60,
                  ),
              }
            : s.gang || createDefaultGangState();
        return {
          ...s,
          timeOfDay: nextTime,
          businesses: updatedBiz,
          investments: updatedInv,
          gang: nextGang,
          stats: { ...s.stats, playTimeSeconds: s.stats.playTimeSeconds + 15 },
        };
      });
    }, 15000);

    const autoSaveTimer = window.setInterval(() => {
      persistSave(true);
    }, 25000);

    return () => {
      window.clearInterval(timer);
      window.clearInterval(autoSaveTimer);
    };
  }, [phase, mutateGameState, persistSave]);

  // Global Hotkeys (P: Phone, I: Inventory, Esc: Pause/Close)
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.code === 'KeyP') {
        setPhoneOpen((o) => !o);
      } else if (e.code === 'KeyI') {
        setShowInventory((o) => !o);
      } else if (e.code === 'Escape') {
        if (phoneOpen) setPhoneOpen(false);
        else if (interiorBuildingId) {
          setInteriorBuildingId(null);
          engineRef.current?.setInterior(null);
        } else if (activeMinigame) setActiveMinigame(null);
        else if (showInventory) setShowInventory(false);
        else setShowPauseMenu((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, phoneOpen, interiorBuildingId, activeMinigame, showInventory]);

  const handleStartGame = ({
    token,
    username,
    loadedSave,
    friends: fList,
    friendRequests: fReq,
  }: {
    token: string | null;
    username: string;
    loadedSave: GameSaveState | null;
    friends: string[];
    friendRequests: string[];
  }) => {
    setAuthToken(token);
    setFriends(fList);
    setFriendRequests(fReq);

    const freshInit = createInitialSaveState(username);
    const mergedWeapons = { ...freshInit.weapons };
    if (loadedSave?.weapons) {
      (Object.keys(freshInit.weapons) as Array<keyof typeof freshInit.weapons>).forEach((wid) => {
        const savedW = loadedSave.weapons[wid];
        if (savedW) {
          const defW = freshInit.weapons[wid];
          const magSize = savedW.magSize ?? defW.magSize;
          mergedWeapons[wid] = {
            ...defW,
            ...savedW,
            magSize,
            magAmmo: savedW.magAmmo ?? (magSize ? Math.min(magSize, savedW.ammo) : undefined),
          };
        }
      });
    }

    const baseState: GameSaveState = loadedSave
      ? {
          ...freshInit,
          ...loadedSave,
          username,
          weapons: mergedWeapons,
          collectedPackages: loadedSave.collectedPackages || [],
          discoveredDistricts: loadedSave.discoveredDistricts || ['turk_mahallesi'],
          gang: { ...createDefaultGangState(), ...(loadedSave.gang || {}) },
        }
      : { ...freshInit, appearance: gameState.appearance };

    setGameState(baseState);
    engineRef.current?.rebuildPlayerAppearance(baseState.appearance);
    engineRef.current?.teleportTo(baseState.posX, baseState.posZ);
    engineRef.current?.setTitleMode(false);

    if (baseState.activeMissionId) {
      const m = MISSIONS.find((x) => x.id === baseState.activeMissionId);
      if (m) engineRef.current?.setWaypoint({ x: m.targetX, z: m.targetZ, label: m.targetLabel });
    }

    mpClient.connect({
      token: token || undefined,
      username,
      outfitColor: baseState.appearance.outfitColor,
      skinColor: baseState.appearance.skinColor,
      hairColor: baseState.appearance.hairColor,
    });

    setPhase('playing');
    showToast(`MAHALLE LIFE’a hoş geldin, ${username}!`, 'info');
  };

  const handleAppearanceUpdate = (app: CharacterAppearance) => {
    mutateGameState((s) => ({ ...s, appearance: app }));
    engineRef.current?.rebuildPlayerAppearance(app);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-stone-950 select-none">
      {/* Dedicated Isolated 3D WebGL Canvas Container */}
      <div ref={canvasContainerRef} className="fixed inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-rose-950 border border-rose-500 text-rose-100 px-4 py-2 rounded-xl text-xs">
          {webglError}
        </div>
      )}

      {/* Title Screen & Character Creator */}
      {phase === 'title' && (
        <TitleAndAuthScreen
          appearance={gameState.appearance}
          onAppearanceChange={handleAppearanceUpdate}
          onStartGame={handleStartGame}
        />
      )}

      {/* Active Gameplay HUD & Controls */}
      {phase === 'playing' && (
        <>
          <GameHUD
            hud={hud}
            gameState={gameState}
            onlinePlayers={onlinePlayers}
            onOpenPhone={(tab) => {
              setPhoneTab((tab as PhoneAppId) || 'home');
              setPhoneOpen(true);
            }}
            onOpenMenu={() => setShowPauseMenu(true)}
            onOpenInventory={() => setShowInventory(true)}
            onToggleMute={() =>
              mutateGameState((s) => {
                const muted = !s.muted;
                audioEngine.setMuted(muted);
                return { ...s, muted };
              })
            }
            onCycleRadio={() =>
              mutateGameState((s) => {
                const next = (s.radioStation + 1) % RADIO_STATIONS.length;
                audioEngine.setRadioStation(next);
                showToast(`Radyo: ${RADIO_STATIONS[next].name}`, 'info');
                return { ...s, radioStation: next };
              })
            }
            onToggleCamera={() => engineRef.current?.toggleCameraMode()}
            onToggleMobileControls={() =>
              mutateGameState((s) => ({
                ...s,
                mobileControls: { ...s.mobileControls, enabled: !s.mobileControls.enabled },
              }))
            }
            onCycleWeapon={() => engineRef.current?.cycleWeapon(1)}
            onSelectWeapon={(id) => mutateGameState((s) => ({ ...s, activeWeapon: id }))}
            onReloadWeapon={() => engineRef.current?.triggerReload()}
            onToggleVehicleLock={() => engineRef.current?.toggleVehicleLock()}
            onTriggerInteract={() => engineRef.current?.triggerInteract()}
            onTriggerVehicle={() => engineRef.current?.triggerEnterExitVehicle()}
            onTriggerAttack={() => engineRef.current?.triggerAttack()}
            onTriggerHorn={() => engineRef.current?.triggerHorn()}
            onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
            onParachuteDrop={() => {
              engineRef.current?.teleportTo(hud.playerX, hud.playerZ, true);
              mutateGameState((s) => ({
                ...s,
                stats: { ...s.stats, parachutesOpened: s.stats.parachutesOpened + 1 },
              }));
              showToast('Paraşüt atlayışı başladı! Yön tuşlarıyla süzül.', 'info');
            }}
          />

          {!phoneOpen && !interiorBuildingId && !activeMinigame && !showPauseMenu && !showInventory && (
            <MobileControls
              settings={gameState.mobileControls}
              inVehicle={Boolean(hud.vehicleName)}
              vehicleCategory={hud.vehicleCategory}
              headlightsOn={hud.headlightsOn}
              vehicleLocked={Boolean(hud.activeVehicleLocked)}
              isFirearm={hud.activeWeapon.category !== 'yakin'}
              reloading={Boolean(hud.reloading)}
              posture={hud.posture}
              altitude={hud.altitude}
              isParachuting={hud.isParachuting}
              nearbyActionType={hud.nearbyPrompt?.actionType || null}
              onMoveInput={(x, y, sp) => engineRef.current?.setTouchInput(x, y, sp)}
              onDriveInput={(st, gas, brk, hb, trb) => engineRef.current?.setTouchDrive(st, gas, brk, hb, trb)}
              onJump={() => engineRef.current?.triggerJump()}
              onCrouchToggle={() => engineRef.current?.toggleCrouch()}
              onInteract={() => engineRef.current?.triggerInteract()}
              onVehicleToggle={() => engineRef.current?.triggerEnterExitVehicle()}
              onAttack={() => engineRef.current?.triggerAttack()}
              onCycleWeapon={() => engineRef.current?.cycleWeapon(1)}
              onReload={() => engineRef.current?.triggerReload()}
              onHorn={() => engineRef.current?.triggerHorn()}
              onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
              onToggleVehicleLock={() => engineRef.current?.toggleVehicleLock()}
            />
          )}

          <SmartphoneOS
            isOpen={phoneOpen}
            initialApp={phoneTab}
            gameState={gameState}
            hud={hud}
            onlinePlayers={onlinePlayers}
            parties={parties}
            races={races}
            chatMessages={chatMessages}
            friends={friends}
            friendRequests={friendRequests}
            wsConnected={wsConnected}
            authToken={authToken}
            onClose={() => setPhoneOpen(false)}
            onUpdateState={mutateGameState}
            onSetWaypoint={(wp) => engineRef.current?.setWaypoint(wp)}
            onFastTravel={(x, z, high) => engineRef.current?.teleportTo(x, z, high)}
            onCallVehicle={(uid) => {
              const ov = gameStateRef.current.ownedVehicles.find((v) => v.uid === uid);
              if (ov) engineRef.current?.spawnOrSwitchOwnedVehicle(ov);
            }}
            onRecallGang={() => engineRef.current?.recallGangAllies()}
            onManualSave={() => persistSave(false)}
            onShowToast={showToast}
            onFriendsSync={(f, r) => {
              setFriends(f);
              setFriendRequests(r);
            }}
          />

          <InteriorModal
            buildingId={interiorBuildingId}
            gameState={gameState}
            onClose={() => {
              setInteriorBuildingId(null);
              engineRef.current?.setInterior(null);
            }}
            onUpdateState={mutateGameState}
            onAppearanceUpdate={handleAppearanceUpdate}
            onStartMinigame={(id) => setActiveMinigame(id)}
            onShowToast={showToast}
            onOpenPhoneTab={(tab) => {
              setPhoneTab(tab as PhoneAppId);
              setPhoneOpen(true);
            }}
          />

          <MinigamesSuite
            activeGame={activeMinigame}
            onClose={() => setActiveMinigame(null)}
            onReward={(cash, respect, label) => {
              mutateGameState((s) => ({
                ...s,
                cash: s.cash + cash,
                respect: s.respect + respect,
                achievements: s.achievements.map((a) => (a.id === 'ach_sport' ? { ...a, unlocked: true } : a)),
              }));
              audioEngine.playCashChime();
              showToast(`${label} tamamlandı! +${cash.toLocaleString('tr-TR')} ₺`, 'cash');
            }}
          />

          <InventoryAndPauseModals
            showInventory={showInventory}
            showPauseMenu={showPauseMenu}
            missionChoiceModal={missionChoiceModal}
            gameState={gameState}
            onCloseInventory={() => setShowInventory(false)}
            onClosePause={() => setShowPauseMenu(false)}
            onUseInventoryItem={(id) => {
              const item = gameState.inventory.find((i) => i.id === id);
              if (!item || item.quantity <= 0) return;
              mutateGameState((s) => ({
                ...s,
                health: Math.min(100, s.health + (item.healAmount || 20)),
                stamina: 100,
                inventory: s.inventory
                  .map((i) => (i.id === id ? { ...i, quantity: i.quantity - 1 } : i))
                  .filter((i) => i.quantity > 0),
              }));
              showToast(`${item.name} kullanıldı.`, 'info');
            }}
            onSelectWeapon={(id) => {
              mutateGameState((s) => ({ ...s, activeWeapon: id }));
              setShowInventory(false);
            }}
            onNavigateToGunShop={() => {
              const shops = BUILDINGS.filter((b) => b.type === 'silahci');
              const pos = engineRef.current?.getPlayerPosition() || { x: hud.playerX, z: hud.playerZ };
              let nearest = shops[0];
              let bestD = Infinity;
              shops.forEach((sh) => {
                const d = Math.hypot(sh.x - pos.x, sh.z - pos.z);
                if (d < bestD) {
                  bestD = d;
                  nearest = sh;
                }
              });
              if (nearest) {
                engineRef.current?.setWaypoint({ x: nearest.x, z: nearest.z, label: nearest.name });
                showToast(`GPS ayarlandı: ${nearest.name} (${Math.round(bestD)}m)`, 'info');
              }
              setShowInventory(false);
            }}
            onManualSave={() => persistSave(false)}
            onReturnToTitle={() => {
              persistSave(true);
              setShowPauseMenu(false);
              setPhase('title');
              engineRef.current?.setTitleMode(true);
              mpClient.disconnect();
            }}
            onResolveMissionChoice={(m, choiceIdx) => {
              const ch = m.storyChoices?.[choiceIdx];
              setMissionChoiceModal(null);
              if (ch) completeMission(m, ch.cashBonus, ch.karmaDelta, ch.label);
              else completeMission(m);
            }}
          />
        </>
      )}

      {/* Toast Feed */}
      <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 w-full max-w-md px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2 rounded-xl text-xs font-semibold shadow-xl border ${
              t.tone === 'cash'
                ? 'bg-emerald-950/95 border-emerald-500 text-emerald-200'
                : t.tone === 'crime'
                ? 'bg-rose-950/95 border-rose-500 text-rose-200'
                : t.tone === 'warn'
                ? 'bg-amber-950/95 border-amber-500 text-amber-200'
                : 'bg-stone-950/95 border-stone-700 text-stone-100'
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
