import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Activity,
  ArrowUpCircle,
  Compass,
  Gamepad2,
  Headphones,
  Infinity as InfinityIcon,
  Layers,
  ListMusic,
  Mic,
  Music,
  Sparkles,
  Trophy,
  Waves,
} from 'lucide-react';
import {
  applyRunOutcome,
  buildRunSummary,
  buyOrEquipItem,
  claimMission,
  claimRunRewards,
  clearStoredProgress,
  createRun,
  exploreRegionStep,
  performAutoUpgrade,
  selectClass,
  selectHero,
  selectMode,
  selectRegion,
  selectUniverse,
  toggleSkillInDeck,
  upgradeSkill,
} from '../../game/runnerEngine';
import {
  ArcanumNotification,
  GameMode,
  GameScreenRoute,
  HeroClassId,
  PlayerProgress,
  RunSimulationState,
  RunSummary,
  UniverseTierId,
  VoiceLinkSnapshot,
} from '../../game/types';
import {RunnerCanvasArena} from './RunnerCanvasArena';
import {RunnerScreens} from './RunnerScreens';

interface SonicRunnerWorkspaceProps {
  progress: PlayerProgress;
  onUpdateProgress: React.Dispatch<React.SetStateAction<PlayerProgress>>;
  voiceLink: VoiceLinkSnapshot;
  onToggleMic: () => void;
  onStartWhistleSweep: () => void;
  onOpenLabTab: (tab: 'live' | 'timeslice' | 'calibration') => void;
  onOpenSingStudio: () => void;
  onOpenUploadStudio: () => void;
  onOpenInstrumentalStage: () => void;
  onEmitNotification: (n: Omit<ArcanumNotification, 'id' | 'createdAtMs'>) => void;
  autostart?: boolean;
}

export const SonicRunnerWorkspace: React.FC<SonicRunnerWorkspaceProps> = ({
  progress,
  onUpdateProgress,
  voiceLink,
  onToggleMic,
  onStartWhistleSweep,
  onOpenLabTab,
  onOpenSingStudio,
  onOpenUploadStudio,
  onOpenInstrumentalStage,
  onEmitNotification,
  autostart = false,
}) => {
  const [route, setRoute] = useState<GameScreenRoute>(() => (autostart ? 'GAMEPLAY' : 'MAIN_HUB'));
  const [runState, setRunState] = useState<RunSimulationState | null>(() =>
    autostart ? createRun(progress, undefined, false) : null
  );
  const [lastSummary, setLastSummary] = useState<RunSummary | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const prevWaveRef = useRef<number>(1);

  // Keep body.dataset.state synced while viewing non-gameplay game screens
  useEffect(() => {
    if (route === 'GAMEPLAY') return;
    document.body.dataset.state = route === 'RESULTS' ? 'gameover' : 'title';
  }, [route]);

  // Auto-dismiss status banner after 3s
  useEffect(() => {
    if (!statusBanner) return;
    const t = window.setTimeout(() => setStatusBanner(null), 3000);
    return () => window.clearTimeout(t);
  }, [statusBanner]);

  // Watch Infinity Wave advancements -> broadcast WeSing toast + trigger Auto-Upgrade if enabled
  useEffect(() => {
    if (!runState) {
      prevWaveRef.current = 1;
      return;
    }
    if (runState.infinityWave > prevWaveRef.current) {
      const waveCleared = prevWaveRef.current;
      prevWaveRef.current = runState.infinityWave;

      onEmitNotification({
        tier: 'VIP_BROADCAST',
        senderName: runState.hero.name,
        badgeText: `∞ WAVE ${runState.infinityWave}`,
        title: `เคลียร์ Wave ${waveCleared} — มุ่งหน้าสู่ ∞ Wave ${runState.infinityWave}!`,
        message: `เก็บสะสมแล้ว ${runState.waveGoldEarned}G / +${runState.waveGemsEarned}◈`,
      });

      if (progress.autoUpgradeEnabled) {
        const upg = performAutoUpgrade(progress);
        if (upg.success) {
          onUpdateProgress(upg.progress);
          onEmitNotification({
            tier: 'UPGRADE',
            senderName: 'Auto-Forge AI',
            badgeText: 'AUTO PUSH',
            title: upg.message,
            message: `อัปเกรดพลังอัตโนมัติระหว่าง ∞ Wave ${runState.infinityWave}`,
          });
        }
      }
    }
  }, [runState, progress, onEmitNotification, onUpdateProgress]);

  const handleStartRun = useCallback(
    (modeOverride?: GameMode, forceInfinity?: boolean) => {
      const base = modeOverride ? selectMode(progress, modeOverride) : progress;
      const nextProgress =
        forceInfinity !== undefined ? {...base, autoInfinityEnabled: forceInfinity} : base;
      if (modeOverride || forceInfinity !== undefined) {
        onUpdateProgress(nextProgress);
      }
      prevWaveRef.current = 1;
      setRunState(createRun(nextProgress, modeOverride, true, forceInfinity));
      setRoute('GAMEPLAY');
    },
    [progress, onUpdateProgress]
  );

  const handleStartInfinityPush = useCallback(() => {
    onEmitNotification({
      tier: 'VIP_BROADCAST',
      senderName: 'Infinity Vanguard',
      badgeText: 'PUSH ∞ ON',
      title: 'เปิดโหมด Auto-Infinity Push!',
      message: 'หลบบอส + ยิงสกิล D–S + ไต่ Wave ไม่สิ้นสุดอัตโนมัติ',
    });
    handleStartRun(undefined, true);
  }, [handleStartRun, onEmitNotification]);

  const handleFinishRun = useCallback(
    (finalState: RunSimulationState) => {
      const summary = buildRunSummary(finalState, progress);
      setLastSummary(summary);
      onUpdateProgress((prev) => applyRunOutcome(prev, finalState, summary));
      setRoute('RESULTS');
    },
    [progress, onUpdateProgress]
  );

  const handleSelectHero = (heroId: string) => {
    onUpdateProgress((prev) => selectHero(prev, heroId));
  };

  const handleSelectClass = (classId: HeroClassId) => {
    onUpdateProgress((prev) => selectClass(prev, classId));
  };

  const handleSelectMode = (mode: GameMode) => {
    onUpdateProgress((prev) => selectMode(prev, mode));
  };

  const handleSelectUniverse = (tier: UniverseTierId) => {
    onUpdateProgress((prev) => selectUniverse(prev, tier));
  };

  const handleSelectRegion = (regionId: string) => {
    const res = selectRegion(progress, regionId);
    onUpdateProgress(res.progress);
    setStatusBanner(res.message);
  };

  const handleToggleSkillDeck = (skillId: string) => {
    const res = toggleSkillInDeck(progress, skillId);
    onUpdateProgress(res.progress);
    setStatusBanner(res.message);
  };

  const handleUpgradeSkill = (skillId: string) => {
    const res = upgradeSkill(progress, skillId);
    onUpdateProgress(res.progress);
    setStatusBanner(res.message);
  };

  const handleBuyOrEquip = (itemId: string) => {
    const res = buyOrEquipItem(progress, itemId);
    onUpdateProgress(res.progress);
    setStatusBanner(res.message);
  };

  const handleClaimMission = (missionId: string) => {
    const res = claimMission(progress, missionId);
    onUpdateProgress(res.progress);
    setStatusBanner(res.message);
  };

  const handleClaimRunRewards = () => {
    if (!lastSummary) return;
    onUpdateProgress((prev) => claimRunRewards(prev, lastSummary));
    setStatusBanner(`รับรางวัล +${lastSummary.rewardGold}G / +${lastSummary.rewardGems} Gems แล้ว!`);
  };

  const handleToggleMicReactive = () => {
    onUpdateProgress((prev) => ({...prev, micReactiveEnabled: !prev.micReactiveEnabled}));
  };

  const handleToggleAutoRun = () => {
    onUpdateProgress((prev) => ({...prev, autoRunDefault: !prev.autoRunDefault}));
  };

  const handleToggleAutoInfinity = () => {
    onUpdateProgress((prev) => ({...prev, autoInfinityEnabled: !prev.autoInfinityEnabled}));
  };

  const handleToggleAutoUpgrade = () => {
    onUpdateProgress((prev) => ({...prev, autoUpgradeEnabled: !prev.autoUpgradeEnabled}));
  };

  const handlePerformAutoUpgrade = useCallback(() => {
    const res = performAutoUpgrade(progress);
    onUpdateProgress(res.progress);
    setStatusBanner(res.message);
    if (res.success) {
      onEmitNotification({
        tier: 'UPGRADE',
        senderName: 'Arcanum Forge AI',
        badgeText: 'AUTO UPGRADE',
        title: res.message,
        message: `พลังต่อสู้เพิ่มขึ้น · Lv.${res.progress.level} (Push #${res.progress.totalAutoUpgrades})`,
      });
    }
  }, [progress, onUpdateProgress, onEmitNotification]);

  const handleExploreRegion = useCallback(
    (regionId: string) => {
      const res = exploreRegionStep(progress, regionId);
      onUpdateProgress(res.progress);
      setStatusBanner(res.message);
      onEmitNotification({
        tier: 'DISCOVERY',
        senderName: res.discovery.regionName,
        badgeText: `RELIC ${res.discovery.rarity}`,
        title: `สำรวจพบ ${res.discovery.title}`,
        message: `ได้รับทันที +${res.discovery.rewardGold}G / +${res.discovery.rewardGems}◈`,
      });
    },
    [progress, onUpdateProgress, onEmitNotification]
  );

  const handleResetProgress = () => {
    const fresh = clearStoredProgress();
    onUpdateProgress(fresh);
    setStatusBanner('รีเซ็ตข้อมูล Pilot เรียบร้อยแล้ว');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Center / Left: 9:16 Portrait Mobile Arcade Viewport */}
      <div className="lg:col-span-6 xl:col-span-5 flex justify-center">
        <div
          className="w-full max-w-[400px] aspect-[9/16] max-h-[760px] rounded-2xl border-2 border-cyan-500/40 shadow-[0_0_45px_rgba(34,211,238,0.16)] overflow-hidden bg-[#060914] flex flex-col"
          data-no-swipe="true"
        >
          {route === 'GAMEPLAY' && runState ? (
            <RunnerCanvasArena
              runState={runState}
              progress={progress}
              voiceLink={voiceLink}
              onUpdateRun={setRunState}
              onFinishRun={handleFinishRun}
              onExitToHub={() => {
                setRunState(null);
                setRoute('MAIN_HUB');
              }}
              onToggleMic={onToggleMic}
            />
          ) : (
            <RunnerScreens
              route={route}
              progress={progress}
              lastSummary={lastSummary}
              statusBanner={statusBanner}
              onNavigate={setRoute}
              onStartRun={(mode) => handleStartRun(mode)}
              onSelectHero={handleSelectHero}
              onSelectClass={handleSelectClass}
              onSelectMode={handleSelectMode}
              onSelectUniverse={handleSelectUniverse}
              onSelectRegion={handleSelectRegion}
              onToggleSkillDeck={handleToggleSkillDeck}
              onUpgradeSkill={handleUpgradeSkill}
              onBuyOrEquip={handleBuyOrEquip}
              onClaimMission={handleClaimMission}
              onClaimRunRewards={handleClaimRunRewards}
              onToggleMicReactive={handleToggleMicReactive}
              onToggleAutoRun={handleToggleAutoRun}
              onToggleAutoInfinity={handleToggleAutoInfinity}
              onToggleAutoUpgrade={handleToggleAutoUpgrade}
              onPerformAutoUpgrade={handlePerformAutoUpgrade}
              onExploreRegion={handleExploreRegion}
              onStartInfinityPush={handleStartInfinityPush}
              onOpenSingStudio={onOpenSingStudio}
              onResetProgress={handleResetProgress}
            />
          )}
        </div>
      </div>

      {/* Right Companion Deck: Controls, Auto-Infinity, Explore, Voice Link & Music Studio */}
      <div className="lg:col-span-6 xl:col-span-7 flex flex-col gap-4">
        <div className="p-4 rounded-xl border border-slate-800 bg-[#0B101D] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-cyan-400" />
                <span>SONIC ARCANUM RUNNER · Live Interactive Build</span>
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                9:16 Arcane Stargate Hub, Auto-Infinity Push, Multi-Region Explore, WeSing Alerts &amp; Note Tape Studio
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartInfinityPush}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-fuchsia-500 text-slate-950 font-black text-xs hover:brightness-105 cursor-pointer"
              >
                <InfinityIcon className="w-4 h-4" />
                <span>PUSH ∞</span>
              </button>
              <button
                type="button"
                onClick={() => handleStartRun()}
                className="px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs cursor-pointer"
              >
                LAUNCH RACE
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-[#080C17] border border-slate-800">
              <div className="text-[10px] text-slate-400">Pilot &amp; Gold</div>
              <div className="font-bold text-amber-300 mt-0.5">
                Lv.{progress.level} · {progress.gold.toLocaleString()}G
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#080C17] border border-slate-800">
              <div className="text-[10px] text-slate-400">Best ∞ Wave</div>
              <div className="font-bold text-fuchsia-300 mt-0.5">
                ∞ Wave {progress.highestInfinityWave}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#080C17] border border-slate-800">
              <div className="text-[10px] text-slate-400">Discoveries</div>
              <div className="font-bold text-cyan-300 mt-0.5">
                {progress.totalDiscoveries} Relics
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#080C17] border border-slate-800">
              <div className="text-[10px] text-slate-400">Auto Upgrades</div>
              <div className="font-bold text-emerald-300 mt-0.5">
                {progress.totalAutoUpgrades} Push
              </div>
            </div>
          </div>

          {/* Quick Actions for Explore, Auto Upgrade & Music Studios */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRoute('EXPLORE')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 text-xs font-bold hover:bg-cyan-500/25 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>ระบบสำรวจ (EXPLORE)</span>
            </button>
            <button
              type="button"
              onClick={handlePerformAutoUpgrade}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-bold hover:bg-emerald-500/25 cursor-pointer"
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              <span>AUTO UPGRADE PUSH</span>
            </button>
            <button
              type="button"
              onClick={onOpenSingStudio}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/50 text-fuchsia-200 text-xs font-bold hover:bg-fuchsia-500/25 cursor-pointer"
            >
              <Music className="w-3.5 h-3.5" />
              <span>เล่นเพลงเทปโน้ต</span>
            </button>
            <button
              type="button"
              onClick={onOpenUploadStudio}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/50 text-amber-200 text-xs font-bold hover:bg-amber-500/25 cursor-pointer"
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>อัพโหลดแทร็ค WeSing</span>
            </button>
            <button
              type="button"
              onClick={onOpenInstrumentalStage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/15 border border-indigo-400/50 text-indigo-200 text-xs font-bold hover:bg-indigo-500/25 cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>หน้า Instrumental แยก</span>
            </button>
          </div>
        </div>

        {/* Live Voice Dimension Telemetry Bridge */}
        <div className="p-4 rounded-xl border border-cyan-500/30 bg-[#0B1120] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-cyan-200">
              <Waves className="w-4 h-4 text-cyan-400" />
              <span>Realm 04: Voice Dimension Bridge (AURELIA 94K DSP)</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMicReactive}
                className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                  progress.micReactiveEnabled
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                Voice Overdrive: {progress.micReactiveEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={onToggleMic}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  voiceLink.isMicActive
                    ? 'bg-rose-600 text-white'
                    : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{voiceLink.isMicActive ? 'หยุดไมค์' : 'เปิดไมค์'}</span>
              </button>
              <button
                type="button"
                onClick={onStartWhistleSweep}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-semibold cursor-pointer"
              >
                จำลอง Sweep 94k
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div className="p-2 rounded bg-[#070B14] border border-slate-800">
              <div className="text-[10px] text-slate-400">Detected Note</div>
              <div className="font-bold text-white">{voiceLink.measuredNoteLabel}</div>
            </div>
            <div className="p-2 rounded bg-[#070B14] border border-slate-800">
              <div className="text-[10px] text-slate-400">F0 Pitch</div>
              <div className="font-bold text-cyan-300">
                {voiceLink.measuredHz > 0 ? `${voiceLink.measuredHz.toFixed(1)} Hz` : '—'}
              </div>
            </div>
            <div className="p-2 rounded bg-[#070B14] border border-slate-800">
              <div className="text-[10px] text-slate-400">Sustained Lock</div>
              <div className={`font-bold ${voiceLink.isSustainedLocked ? 'text-emerald-300' : 'text-slate-400'}`}>
                {voiceLink.isSustainedLocked ? 'LOCKED (CHARGING)' : 'WAITING'}
              </div>
            </div>
            <div className="p-2 rounded bg-[#070B14] border border-slate-800">
              <div className="text-[10px] text-slate-400">DBVTS Form</div>
              <div className="font-bold text-amber-300">{voiceLink.dbvtsCode}</div>
            </div>
          </div>
        </div>

        {/* Keyboard Controls & AURELIA 94K Quick Links */}
        <div className="p-4 rounded-xl border border-slate-800 bg-[#0B101D] space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Keyboard Controls &amp; Studio Tools</span>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-300">
            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800">A / D / ← / → : เลี้ยวเลน</span>
            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800">Space / W : กระโดด (Jump)</span>
            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800">Shift / X : Dash (i-frames)</span>
            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800">J / Enter : โจมตี (ATK)</span>
            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800">K : ใช้สกิล D–S / Cryo</span>
            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800">E : ยา Elixir</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenLabTab('live')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-amber-400 text-xs text-slate-200 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-amber-400" />
              <span>เปิดแล็บวิเคราะห์เสียงสด</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLabTab('timeslice')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 text-xs text-slate-200 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>เปิดแล็บวิเคราะห์ไฟล์เสียง WAV</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLabTab('calibration')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-purple-400 text-xs text-slate-200 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-purple-400" />
              <span>Auto-Tune &amp; DBVTS Bloom Lab</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
