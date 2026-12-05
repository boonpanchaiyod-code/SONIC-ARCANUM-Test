import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Sparkles} from 'lucide-react';
import {hzToNoteInfo} from './audio/acoustics';
import {
  AutoCalibrationEngine,
  DEFAULT_CALIBRATION_WEIGHTS,
  predictLookaheadStability,
} from './audio/calibrationEngine';
import {LiveAudioEngine, LiveTelemetrySnapshot} from './audio/liveAudioEngine';
import {
  AcousticFrame,
  AudioInputOption,
  CalibrationCycle,
  CalibrationWeights,
  ChromaticCell,
  LookaheadPrediction,
  MicPresetId,
  MicrophoneDSPConfig,
  TimeSliceSummary,
} from './audio/types';
import {BUILTIN_KARAOKE_SONGS, KaraokeSongSpec} from './audio/songTapeCatalog';
import {UploadedTrackBufferPair} from './audio/songTapePlayer';
import {AutonomousBloomLabPanel} from './components/AutonomousBloomLabPanel';
import {ChromaticOctaveMatrix} from './components/ChromaticOctaveMatrix';
import {InstrumentalStagePage} from './components/InstrumentalStagePage';
import {MicDspAndCalibrationPanel} from './components/MicDspAndCalibrationPanel';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PrimaryMeterStage} from './components/PrimaryMeterStage';
import {SingTapeStudio} from './components/SingTapeStudio';
import {SpectrumVisualizer} from './components/SpectrumVisualizer';
import {StudioTelemetryAndClipsPanel} from './components/StudioTelemetryAndClipsPanel';
import {TimeSlicedLabDrawer} from './components/TimeSlicedLabDrawer';
import {TopTelemetryBar, WorkspaceTab} from './components/TopTelemetryBar';
import {VocalHeroesWorkspace} from './components/VocalHeroesWorkspace';
import {WeSingNotificationCenter} from './components/WeSingNotificationCenter';
import {WeSingTrackUploadPage} from './components/WeSingTrackUploadPage';
import {WhistleAnalystGuidePanel} from './components/WhistleAnalystGuidePanel';
import {SonicRunnerWorkspace} from './components/runner/SonicRunnerWorkspace';
import {loadStoredProgress, saveStoredProgress} from './game/runnerEngine';
import {ArcanumNotification, PlayerProgress} from './game/types';

const TAB_ORDER: WorkspaceTab[] = [
  'runner',
  'vocal_heroes',
  'sing',
  'instrumental',
  'upload',
  'live',
  'matrix',
  'timeslice',
  'calibration',
];

const TAB_LABELS: Record<WorkspaceTab, string> = {
  runner: 'SONIC RUNNER',
  vocal_heroes: 'Vocal Heroes',
  sing: 'เทปโน้ต',
  instrumental: 'Instrumental',
  upload: 'อัพโหลด WeSing',
  live: 'วิเคราะห์สด',
  matrix: 'เมทริกซ์ C–B',
  timeslice: 'แล็บไฟล์เสียง',
  calibration: 'Auto-Tune',
};

function getInitialTabFromQuery(): WorkspaceTab {
  if (typeof window === 'undefined') return 'runner';
  const param = new URLSearchParams(window.location.search).get('tab') as WorkspaceTab | null;
  if (param && TAB_ORDER.includes(param)) return param;
  return 'runner';
}

function getAutostartFromQuery(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

const INITIAL_DSP: MicrophoneDSPConfig = {
  preset: 'auto_2026',
  selectedDeviceId: '',
  autoGain: true,
  preampGain: 1.4,
  targetDb: -14,
  noiseGateEnabled: true,
  noiseGateDb: -56,
  highPassHz: 60,
  notchHumFilter: true,
  antiClipLimiter: true,
  harmonicLock: true,
  yinEnabled: true,
  transientGuard: true,
  smoothingMs: 140,
  sustainedOnlyMode: true,
  sustainThresholdMs: 450,
  a4Ref: 440,
};

function shouldIgnoreSwipeTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('input, select, textarea, button, canvas, [data-no-swipe="true"]')) {
    return true;
  }
  return false;
}

export default function App() {
  const engineRef = useRef<LiveAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new LiveAudioEngine();
  }

  const calibrationRef = useRef<AutoCalibrationEngine | null>(null);
  if (!calibrationRef.current) {
    calibrationRef.current = new AutoCalibrationEngine();
  }

  const recentFramesRef = useRef<AcousticFrame[]>([]);
  const swipeStartRef = useRef<{x: number; y: number; time: number; ignored: boolean} | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => getInitialTabFromQuery());
  const [autostartRunner] = useState<boolean>(() => getAutostartFromQuery());
  const [dsp, setDsp] = useState<MicrophoneDSPConfig>(INITIAL_DSP);
  const [audioInputs, setAudioInputs] = useState<AudioInputOption[]>([]);
  const [telemetry, setTelemetry] = useState<LiveTelemetrySnapshot>(() =>
    engineRef.current!.sampleTelemetry(INITIAL_DSP)
  );
  const [lookahead, setLookahead] = useState<LookaheadPrediction>(() =>
    predictLookaheadStability([])
  );
  const [micError, setMicError] = useState<string | null>(null);
  const [swipeNotice, setSwipeNotice] = useState<string | null>(null);

  const [peakReachedHz, setPeakReachedHz] = useState<number | null>(null);
  const [peakReachedLabel, setPeakReachedLabel] = useState<string>('—');
  const [peakNotes, setPeakNotes] = useState<Set<string>>(() => new Set());
  const [selectedRefLabel, setSelectedRefLabel] = useState<string | null>('C7');
  const [manualToneHz, setManualToneHz] = useState<number>(2093.0);
  const [playAudioOut, setPlayAudioOut] = useState<boolean>(false);

  const [weights, setWeights] = useState<CalibrationWeights>(DEFAULT_CALIBRATION_WEIGHTS);
  const [autoCalibrateEnabled, setAutoCalibrateEnabled] = useState<boolean>(true);
  const [calibrationHistory, setCalibrationHistory] = useState<CalibrationCycle[]>([]);
  const [audioSeedSummary, setAudioSeedSummary] = useState<TimeSliceSummary | null>(null);

  // Lifted Game Progress (shared across Runner, Explore, Auto-Upgrade & WeSing Notifications)
  const [progress, setProgress] = useState<PlayerProgress>(() => loadStoredProgress());

  // Shared Song Library & Uploaded Dual AudioBuffers (SingTape + WeSing Upload + Instrumental Stage)
  const [songs, setSongs] = useState<KaraokeSongSpec[]>(BUILTIN_KARAOKE_SONGS);
  const [selectedSongId, setSelectedSongId] = useState<string>(BUILTIN_KARAOKE_SONGS[0].id);
  const [uploadedBuffersMap, setUploadedBuffersMap] = useState<
    Record<string, UploadedTrackBufferPair>
  >({});

  // Global WeSing / StarMaker Notification System
  const [notifications, setNotifications] = useState<ArcanumNotification[]>(() => [
    {
      id: 'welcome_wesing_1',
      tier: 'GIFT',
      senderName: 'SONIC ARCANUM × StarMaker',
      badgeText: 'WELCOME GIFT',
      title: 'พร้อมลุย! ∞ Wave + Explore + เทปโน้ต + Instrumental แยก',
      message: 'กดรับโบนัสเปิดตัวหรืออัปโหลดแทร็คเพลง WeSing ได้เลย!',
      rewardGold: 200,
      rewardGems: 10,
      claimed: false,
      read: false,
      createdAtMs: Date.now(),
    },
  ]);
  const [activeToast, setActiveToast] = useState<ArcanumNotification | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  useEffect(() => {
    saveStoredProgress(progress);
  }, [progress]);

  // Show welcome toast briefly on first load
  useEffect(() => {
    setActiveToast(notifications[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeToast) return;
    const t = window.setTimeout(() => setActiveToast(null), 4600);
    return () => window.clearTimeout(t);
  }, [activeToast]);

  const emitNotification = useCallback(
    (payload: Omit<ArcanumNotification, 'id' | 'createdAtMs'>) => {
      const item: ArcanumNotification = {
        ...payload,
        id: `notif_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        claimed: false,
        read: false,
        createdAtMs: Date.now(),
      };
      setNotifications((prev) => [item, ...prev].slice(0, 30));
      setActiveToast(item);
    },
    []
  );

  const handleClaimNotification = useCallback(
    (id: string) => {
      const target = notifications.find((n) => n.id === id);
      if (!target || target.claimed) return;
      const g = target.rewardGold ?? 0;
      const d = target.rewardGems ?? 0;
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? {...n, claimed: true, read: true} : n))
      );
      if (g > 0 || d > 0) {
        setProgress((p) => ({
          ...p,
          gold: p.gold + g,
          gems: p.gems + d,
        }));
      }
    },
    [notifications]
  );

  const handleAddUploadedSong = useCallback(
    (song: KaraokeSongSpec, buffers: UploadedTrackBufferPair) => {
      const key = song.audioKey ?? song.id;
      setUploadedBuffersMap((prev) => ({...prev, [key]: buffers}));
      setSongs((prev) => [song, ...prev.filter((s) => s.id !== song.id)]);
      setSelectedSongId(song.id);
    },
    []
  );

  const handleRemoveUploadedSong = useCallback(
    (songId: string) => {
      setSongs((prev) => prev.filter((s) => s.id !== songId));
      setUploadedBuffersMap((prev) => {
        const next = {...prev};
        delete next[songId];
        return next;
      });
      if (selectedSongId === songId) {
        setSelectedSongId(BUILTIN_KARAOKE_SONGS[0].id);
      }
    },
    [selectedSongId]
  );

  const refreshMics = useCallback(async () => {
    const list = await engineRef.current!.enumerateAudioInputs();
    setAudioInputs(list);
  }, []);

  useEffect(() => {
    void refreshMics();
  }, [refreshMics]);

  // Telemetry sampling loop (~20 Hz UI cadence for crisp meters without layout thrash)
  useEffect(() => {
    const engine = engineRef.current!;
    let rafId = 0;
    let lastUiUpdate = 0;

    const tick = (now: number) => {
      if (now - lastUiUpdate >= 50) {
        lastUiUpdate = now;
        const snap = engine.sampleTelemetry(dsp);
        setTelemetry(snap);

        if (snap.frame.f0Hz !== null) {
          recentFramesRef.current = [...recentFramesRef.current.slice(-24), snap.frame];
          setLookahead(predictLookaheadStability(recentFramesRef.current, 4));

          const hz = snap.frame.f0Hz;
          const noteLbl = snap.frame.noteInfo.label;
          setPeakReachedHz((prev) => {
            if (prev === null || hz > prev) {
              setPeakReachedLabel(noteLbl);
              return hz;
            }
            return prev;
          });
          if (noteLbl !== '—') {
            setPeakNotes((prev) => {
              if (prev.has(noteLbl)) return prev;
              const next = new Set(prev);
              next.add(noteLbl);
              return next;
            });
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [dsp]);

  // Bounded Auto-Calibration loop every 2.5s when active
  const runCalibrationStep = useCallback(
    (sourceFrames?: AcousticFrame[]) => {
      const cal = calibrationRef.current!;
      const frames =
        sourceFrames && sourceFrames.length > 0 ? sourceFrames : recentFramesRef.current;
      if (frames.length === 0) return null;

      const record = cal.step(frames, telemetry.ambientFloorDb);
      const updatedWeights = cal.getWeights();
      setWeights(updatedWeights);
      setCalibrationHistory(cal.getHistory());
      engineRef.current?.applyDspSettings(dsp, updatedWeights.fftSmoothing);

      if (record.weightsSnapshot.noiseThresholdOffsetDb !== 0) {
        setDsp((prev) => ({
          ...prev,
          noiseGateDb: Math.max(
            -72,
            Math.min(-42, -56 + record.weightsSnapshot.noiseThresholdOffsetDb)
          ),
        }));
      }
      return record;
    },
    [dsp, telemetry.ambientFloorDb]
  );

  useEffect(() => {
    if (!autoCalibrateEnabled || telemetry.sourceMode === 'idle') return;
    const timer = window.setInterval(() => {
      runCalibrationStep();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [autoCalibrateEnabled, telemetry.sourceMode, runCalibrationStep]);

  // Auto-clear swipe status message after 3.5s
  useEffect(() => {
    if (!swipeNotice) return;
    const t = window.setTimeout(() => setSwipeNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [swipeNotice]);

  // Left-Swipe Auto-Improving Navigation ("ปัดซ้ายแบบปรับปรุงอัตโนมัติ")
  const handleLeftSwipeAutoImprove = useCallback(() => {
    const curIdx = TAB_ORDER.indexOf(activeTab);
    const nextTab = TAB_ORDER[(curIdx + 1) % TAB_ORDER.length];
    setActiveTab(nextTab);

    // Trigger bounded self-improvement on left swipe
    const framesToEval =
      recentFramesRef.current.length > 0 ? recentFramesRef.current : [telemetry.frame];
    const record = runCalibrationStep(framesToEval);

    // Bounded smoothing stabilization adjustment when phone mic is active or ready
    setDsp((prev) => {
      const nextSmoothing = Math.min(260, prev.smoothingMs + (prev.smoothingMs < 180 ? 20 : 0));
      const nextDsp = {
        ...prev,
        yinEnabled: true,
        transientGuard: true,
        notchHumFilter: true,
        smoothingMs: nextSmoothing,
      };
      engineRef.current?.applyDspSettings(nextDsp, weights.fftSmoothing);
      return nextDsp;
    });

    const cycleInfo = record
      ? record.rolledBack
        ? `Rollback คงค่าเสถียร (#${record.cycle})`
        : `จูนความนิ่งรอบ #${record.cycle} (Score ${record.stabilityScore.toFixed(2)})`
      : 'ปรับสมดุล Stabilizer อัตโนมัติ';

    setSwipeNotice(`ปัดซ้าย → ${TAB_LABELS[nextTab]} · ${cycleInfo}`);
  }, [activeTab, runCalibrationStep, telemetry.frame, weights.fftSmoothing]);

  const handleRightSwipePrev = useCallback(() => {
    const curIdx = TAB_ORDER.indexOf(activeTab);
    const prevTab = TAB_ORDER[(curIdx - 1 + TAB_ORDER.length) % TAB_ORDER.length];
    setActiveTab(prevTab);
    setSwipeNotice(`ปัดขวา → ${TAB_LABELS[prevTab]}`);
  }, [activeTab]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    swipeStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: performance.now(),
      ignored: shouldIgnoreSwipeTarget(e.target),
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.ignored || e.changedTouches.length !== 1) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const dt = performance.now() - start.time;

    if (dt < 650 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) {
        handleLeftSwipeAutoImprove();
      } else {
        handleRightSwipePrev();
      }
    }
  };

  const handleStartMic = async (
    overrideDsp?: MicrophoneDSPConfig
  ): Promise<MediaStream | null> => {
    setMicError(null);
    const cfg = overrideDsp ?? dsp;
    try {
      await engineRef.current!.startMicrophone(cfg, weights.fftSmoothing);
      await refreshMics();
      return engineRef.current!.getMediaStream();
    } catch (err) {
      setMicError(
        err instanceof Error
          ? `ไม่สามารถเปิดไมโครโฟนได้: ${err.message} (คุณยังสามารถใช้โหมดจำลองสวีปหรือแล็บไฟล์เสียงได้)`
          : 'ไม่สามารถเปิดไมโครโฟนได้'
      );
      return null;
    }
  };

  const handleToggleMic = () => {
    if (telemetry.sourceMode === 'microphone') {
      engineRef.current!.stop();
      setTelemetry(engineRef.current!.sampleTelemetry(dsp));
    } else {
      void handleStartMic();
    }
  };

  const handleStartSweep = (mode: 'whistle_sweep' | 'ultrasonic_94k') => {
    setMicError(null);
    void engineRef.current!.startTestSignal(mode, undefined, playAudioOut);
  };

  const handleStartReferenceTone = (hz: number) => {
    setMicError(null);
    setManualToneHz(hz);
    const info = hzToNoteInfo(hz, dsp.a4Ref);
    setSelectedRefLabel(info.label);
    void engineRef.current!.startTestSignal('reference_tone', hz, playAudioOut);
  };

  const handleSelectMatrixNote = (cell: ChromaticCell) => {
    setSelectedRefLabel(cell.label);
    setManualToneHz(Math.round(cell.hz * 100) / 100);
    void engineRef.current!.startTestSignal('reference_tone', cell.hz, playAudioOut);
  };

  const handleStopSignal = () => {
    engineRef.current!.stop();
    setTelemetry(engineRef.current!.sampleTelemetry(dsp));
  };

  const handleSelectPreset = (preset: MicPresetId) => {
    let patch: Partial<MicrophoneDSPConfig> = {preset};
    if (preset === 'auto_2026') {
      patch = {
        preset,
        autoGain: true,
        preampGain: 1.4,
        targetDb: -14,
        noiseGateEnabled: true,
        noiseGateDb: -56,
        highPassHz: 60,
        notchHumFilter: true,
        antiClipLimiter: true,
        harmonicLock: true,
        yinEnabled: true,
        transientGuard: true,
        smoothingMs: 140,
      };
    } else if (preset === 'whistle_isolation') {
      patch = {
        preset,
        autoGain: true,
        preampGain: 1.3,
        targetDb: -12,
        noiseGateEnabled: true,
        noiseGateDb: -54,
        highPassHz: 140,
        notchHumFilter: true,
        antiClipLimiter: true,
        harmonicLock: true,
        yinEnabled: true,
        transientGuard: true,
        smoothingMs: 160,
      };
    } else if (preset === 'full_spectrum_94k') {
      patch = {
        preset,
        autoGain: false,
        preampGain: 1.0,
        noiseGateEnabled: false,
        highPassHz: 14,
        notchHumFilter: false,
        antiClipLimiter: true,
        harmonicLock: false,
        yinEnabled: true,
        transientGuard: false,
        smoothingMs: 80,
      };
    } else if (preset === 'octave0_sub') {
      patch = {
        preset,
        autoGain: true,
        preampGain: 1.5,
        targetDb: -16,
        noiseGateEnabled: true,
        noiseGateDb: -64,
        highPassHz: 12,
        notchHumFilter: false,
        antiClipLimiter: true,
        harmonicLock: false,
        yinEnabled: true,
        transientGuard: false,
        smoothingMs: 140,
      };
    }

    setDsp((prev) => {
      const next = {...prev, ...patch};
      engineRef.current?.applyDspSettings(next, weights.fftSmoothing);
      return next;
    });
  };

  const handleUpdateDsp = (patch: Partial<MicrophoneDSPConfig>) => {
    const deviceChanged =
      patch.selectedDeviceId !== undefined && patch.selectedDeviceId !== dsp.selectedDeviceId;

    setDsp((prev) => {
      const next = {...prev, ...patch};
      engineRef.current?.applyDspSettings(next, weights.fftSmoothing);
      if (deviceChanged && telemetry.sourceMode === 'microphone') {
        void handleStartMic(next);
      }
      return next;
    });
  };

  const handleToggleSustainedOnly = () => {
    handleUpdateDsp({sustainedOnlyMode: !dsp.sustainedOnlyMode});
  };

  const handleClearSustainedHold = () => {
    engineRef.current!.clearSustainedHold();
    setTelemetry(engineRef.current!.sampleTelemetry(dsp));
  };

  const handleClearSustainedHistory = () => {
    engineRef.current!.clearAllSustainedHistory();
    setTelemetry(engineRef.current!.sampleTelemetry(dsp));
  };

  const handleResetPeak = () => {
    setPeakReachedHz(null);
    setPeakReachedLabel('—');
    setPeakNotes(new Set());
  };

  const handleResetCalibration = () => {
    calibrationRef.current!.reset();
    setWeights(calibrationRef.current!.getWeights());
    setCalibrationHistory([]);
  };

  const handleTogglePlayAudio = () => {
    const next = !playAudioOut;
    setPlayAudioOut(next);
    engineRef.current!.setTargetToneHz(manualToneHz, next);
  };

  const isSyntheticMode =
    telemetry.sourceMode === 'whistle_sweep' ||
    telemetry.sourceMode === 'ultrasonic_94k' ||
    telemetry.sourceMode === 'reference_tone';

  return (
    <div id="top" className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col">
      <TopTelemetryBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        sourceMode={telemetry.sourceMode}
        onToggleMic={handleToggleMic}
        sampleRate={telemetry.sampleRate}
        nyquistHz={telemetry.nyquistHz}
        a4Ref={dsp.a4Ref}
      />

      {/* Mobile Tab Strip (clean single-line scrollable) */}
      <div className="md:hidden border-b border-slate-800 bg-[#0A0E16] px-4 py-2 flex items-center gap-5 overflow-x-auto text-xs">
        {TAB_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`whitespace-nowrap shrink-0 pb-1 border-b-2 ${
              activeTab === id
                ? 'border-amber-400 text-amber-300 font-semibold'
                : 'border-transparent text-slate-400'
            }`}
          >
            {TAB_LABELS[id]}
          </button>
        ))}
      </div>

      {/* Compact Swipe + Auto-Improve Control Strip (Desktop & Mobile Gesture Cue) */}
      <div className="border-b border-slate-800/60 bg-[#090D14]">
        <div className="max-w-[1600px] mx-auto px-4 lg:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 text-slate-400 font-mono min-w-0">
            <span className="shrink-0">ปัดจอ:</span>
            <span className="text-slate-300 truncate">
              {swipeNotice ? (
                <strong className="text-emerald-300 font-medium">{swipeNotice}</strong>
              ) : (
                'ปัดซ้ายสลับแท็บ + ปรับจูนความนิ่งอัตโนมัติ'
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRightSwipePrev}
              aria-label="ปัดขวาย้อนแท็บ"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-slate-300 cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>ก่อนหน้า</span>
            </button>
            <button
              type="button"
              onClick={handleLeftSwipeAutoImprove}
              data-testid="swipe-left-auto-improve-btn"
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 font-medium cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>ปัดซ้ายปรับปรุงอัตโนมัติ</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 max-w-[1600px] w-full mx-auto px-4 lg:px-6 py-5"
      >
        {activeTab === 'runner' && (
          <SonicRunnerWorkspace
            progress={progress}
            onUpdateProgress={setProgress}
            voiceLink={{
              isMicActive: telemetry.sourceMode !== 'idle',
              isSustainedLocked: telemetry.sustainedLock.status === 'locked_active',
              measuredNoteLabel: telemetry.frame.noteInfo.label,
              measuredHz: telemetry.frame.f0Hz ?? 0,
              measuredDbFs: telemetry.frame.db,
              dbvtsCode: telemetry.frame.dbvtsForm.code,
            }}
            onToggleMic={handleToggleMic}
            onStartWhistleSweep={() => handleStartSweep('whistle_sweep')}
            onOpenLabTab={(tab) => setActiveTab(tab)}
            onOpenSingStudio={() => setActiveTab('sing')}
            onOpenUploadStudio={() => setActiveTab('upload')}
            onOpenInstrumentalStage={() => setActiveTab('instrumental')}
            onEmitNotification={emitNotification}
            autostart={autostartRunner}
          />
        )}

        {activeTab === 'vocal_heroes' && (
          <VocalHeroesWorkspace
            songs={songs}
            selectedSongId={selectedSongId}
            uploadedBuffersMap={uploadedBuffersMap}
            telemetry={telemetry}
            dsp={dsp}
            audioInputs={audioInputs}
            onSelectSongId={setSelectedSongId}
            onAddUploadedSong={handleAddUploadedSong}
            onRemoveUploadedSong={handleRemoveUploadedSong}
            onToggleMic={handleToggleMic}
            onStartWhistleSweep={() => handleStartSweep('whistle_sweep')}
            onUpdateDsp={handleUpdateDsp}
            onEmitNotification={emitNotification}
          />
        )}

        {activeTab === 'sing' && (
          <SingTapeStudio
            songs={songs}
            selectedSongId={selectedSongId}
            uploadedBuffersMap={uploadedBuffersMap}
            detectedHz={telemetry.frame.f0Hz}
            detectedNoteLabel={telemetry.frame.noteInfo.label}
            isMicActive={telemetry.sourceMode !== 'idle'}
            a4Ref={dsp.a4Ref}
            onSelectSongId={setSelectedSongId}
            onAddUploadedSong={handleAddUploadedSong}
            onToggleMic={handleToggleMic}
            onStartWhistleSweep={() => handleStartSweep('whistle_sweep')}
            onOpenUploadStudio={() => setActiveTab('upload')}
            onOpenInstrumentalStage={() => setActiveTab('instrumental')}
            onEmitNotification={emitNotification}
          />
        )}

        {activeTab === 'instrumental' && (
          <InstrumentalStagePage
            songs={songs}
            selectedSongId={selectedSongId}
            uploadedBuffersMap={uploadedBuffersMap}
            detectedHz={telemetry.frame.f0Hz}
            detectedNoteLabel={telemetry.frame.noteInfo.label}
            isMicActive={telemetry.sourceMode !== 'idle'}
            a4Ref={dsp.a4Ref}
            onSelectSongId={setSelectedSongId}
            onAddUploadedSong={handleAddUploadedSong}
            onToggleMic={handleToggleMic}
            onOpenUploadStudio={() => setActiveTab('upload')}
            onOpenSingStudio={() => setActiveTab('sing')}
            onEmitNotification={emitNotification}
          />
        )}

        {activeTab === 'upload' && (
          <WeSingTrackUploadPage
            a4Ref={dsp.a4Ref}
            onPublishSong={(song, buffers, targetPage) => {
              handleAddUploadedSong(song, buffers);
              setActiveTab(targetPage);
            }}
            onEmitNotification={emitNotification}
          />
        )}

        {activeTab === 'live' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Studio Control Console */}
            <div className="lg:col-span-3 order-2 lg:order-1">
              <MicDspAndCalibrationPanel
                sourceMode={telemetry.sourceMode}
                micError={micError}
                dsp={dsp}
                audioInputs={audioInputs}
                effectiveGainDb={telemetry.effectiveGainDb}
                ambientFloorDb={telemetry.ambientFloorDb}
                weights={weights}
                autoCalibrateEnabled={autoCalibrateEnabled}
                calibrationHistory={calibrationHistory}
                manualToneHz={manualToneHz}
                onStartMic={() => void handleStartMic()}
                onRefreshMics={() => void refreshMics()}
                onStartSweep={handleStartSweep}
                onStartReferenceTone={handleStartReferenceTone}
                onStopSignal={handleStopSignal}
                onSelectPreset={handleSelectPreset}
                onUpdateDsp={handleUpdateDsp}
                onToggleAutoCalibrate={() => setAutoCalibrateEnabled((v) => !v)}
                onRunCalibrationStep={() => {
                  runCalibrationStep();
                }}
                onResetCalibration={handleResetCalibration}
              />
            </div>

            {/* Right Main Viewport */}
            <div className="lg:col-span-9 order-1 lg:order-2 flex flex-col gap-5">
              <PrimaryMeterStage
                frame={telemetry.frame}
                sourceMode={telemetry.sourceMode}
                peakReachedHz={peakReachedHz}
                peakReachedLabel={peakReachedLabel}
                onResetPeak={handleResetPeak}
                lookahead={lookahead}
                nyquistHz={telemetry.nyquistHz}
                sustainedLock={telemetry.sustainedLock}
                sustainedOnlyMode={dsp.sustainedOnlyMode}
                sustainThresholdMs={dsp.sustainThresholdMs}
                onToggleSustainedOnly={handleToggleSustainedOnly}
                onClearSustainedHold={handleClearSustainedHold}
                onClearSustainedHistory={handleClearSustainedHistory}
              />

              <SpectrumVisualizer
                spectrumDb={telemetry.spectrumDb}
                waveform={telemetry.waveform}
                f0Hz={telemetry.frame.f0Hz}
                harmonicsHz={telemetry.frame.harmonicsHz}
                sampleRate={telemetry.sampleRate}
                nyquistHz={telemetry.nyquistHz}
                a4Ref={dsp.a4Ref}
                isSyntheticMode={isSyntheticMode}
              />

              <StudioTelemetryAndClipsPanel
                telemetry={telemetry}
                peakReachedHz={peakReachedHz}
                peakReachedLabel={peakReachedLabel}
                getMediaStream={() => engineRef.current!.getMediaStream()}
                onEnsureMicStarted={() => handleStartMic()}
              />

              <ChromaticOctaveMatrix
                a4Ref={dsp.a4Ref}
                activeLabel={telemetry.frame.noteInfo.label}
                peakNotes={peakNotes}
                selectedRefLabel={selectedRefLabel}
                playAudioEnabled={playAudioOut}
                onTogglePlayAudio={handleTogglePlayAudio}
                onSelectNote={handleSelectMatrixNote}
              />
            </div>
          </div>
        )}

        {activeTab === 'matrix' && (
          <div className="flex flex-col gap-5">
            <PrimaryMeterStage
              frame={telemetry.frame}
              sourceMode={telemetry.sourceMode}
              peakReachedHz={peakReachedHz}
              peakReachedLabel={peakReachedLabel}
              onResetPeak={handleResetPeak}
              lookahead={lookahead}
              nyquistHz={telemetry.nyquistHz}
              sustainedLock={telemetry.sustainedLock}
              sustainedOnlyMode={dsp.sustainedOnlyMode}
              sustainThresholdMs={dsp.sustainThresholdMs}
              onToggleSustainedOnly={handleToggleSustainedOnly}
              onClearSustainedHold={handleClearSustainedHold}
              onClearSustainedHistory={handleClearSustainedHistory}
            />
            <ChromaticOctaveMatrix
              a4Ref={dsp.a4Ref}
              activeLabel={telemetry.frame.noteInfo.label}
              peakNotes={peakNotes}
              selectedRefLabel={selectedRefLabel}
              playAudioEnabled={playAudioOut}
              onTogglePlayAudio={handleTogglePlayAudio}
              onSelectNote={handleSelectMatrixNote}
            />
          </div>
        )}

        {activeTab === 'timeslice' && (
          <TimeSlicedLabDrawer
            a4Ref={dsp.a4Ref}
            noiseGateDb={dsp.noiseGateDb}
            onSendToBloomLab={(summary) => {
              setAudioSeedSummary(summary);
              setActiveTab('calibration');
              setSwipeNotice(
                `ส่งผล "${summary.sourceName}" (${summary.dominantForm.code}) เข้า DBVTS Bloom Lab แล้ว`
              );
            }}
          />
        )}

        {activeTab === 'calibration' && (
          <div className="flex flex-col gap-5">
            <AutonomousBloomLabPanel
              audioSeedSummary={audioSeedSummary}
              onClearAudioSeed={() => setAudioSeedSummary(null)}
            />
            <WhistleAnalystGuidePanel
              currentFormCode={telemetry.frame.dbvtsForm.code}
              calibrationHistory={calibrationHistory}
            />
          </div>
        )}
      </main>

      <WeSingNotificationCenter
        activeToast={activeToast}
        notifications={notifications}
        drawerOpen={drawerOpen}
        onDismissToast={() => setActiveToast(null)}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
        onClaimNotification={handleClaimNotification}
        onClearAll={() => {
          setNotifications([]);
          setActiveToast(null);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
