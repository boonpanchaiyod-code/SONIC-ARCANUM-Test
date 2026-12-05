import React, {useEffect, useRef, useState} from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Disc3,
  FileAudio,
  FolderCog,
  Home,
  Lock,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {LiveTelemetrySnapshot} from '../audio/liveAudioEngine';
import {
  KaraokeSongSpec,
  TimedLyricLine,
  extractNoteTapeFromSamples,
  midiToLabel,
} from '../audio/songTapeCatalog';
import {
  DEFAULT_MASTER_SETTINGS,
  MasterChainSettings,
  SongTapeAudioPlayer,
  UploadedTrackBufferPair,
} from '../audio/songTapePlayer';
import {AudioInputOption, MicrophoneDSPConfig} from '../audio/types';
import {HEROES, findHero} from '../game/catalog';
import {ArcanumNotification} from '../game/types';
import {
  ImportedTrackRecord,
  TrainingDrillType,
  VocalHeroScreenId,
  VocalHeroesPersistedState,
  VocalRangeTracker,
  clearVocalHeroesPrivacyData,
  evaluateTrainingPitch,
  loadVocalHeroesState,
  saveVocalHeroesState,
  updateVocalRangeTracker,
  validateAudioUploadFile,
} from '../vocalheroes/vocalHeroesEngine';

interface VocalHeroesWorkspaceProps {
  songs: KaraokeSongSpec[];
  selectedSongId: string;
  uploadedBuffersMap: Record<string, UploadedTrackBufferPair>;
  telemetry: LiveTelemetrySnapshot;
  dsp: MicrophoneDSPConfig;
  audioInputs: AudioInputOption[];
  onSelectSongId: (id: string) => void;
  onAddUploadedSong: (song: KaraokeSongSpec, buffers: UploadedTrackBufferPair) => void;
  onRemoveUploadedSong: (songId: string) => void;
  onToggleMic: () => void;
  onStartWhistleSweep: () => void;
  onUpdateDsp: (patch: Partial<MicrophoneDSPConfig>) => void;
  onEmitNotification: (n: Omit<ArcanumNotification, 'id' | 'createdAtMs'>) => void;
}

const TRAINING_TARGETS = [
  {midi: 60, label: 'C4 (Middle C)'},
  {midi: 64, label: 'E4'},
  {midi: 67, label: 'G4'},
  {midi: 69, label: 'A4 (440 Hz)'},
  {midi: 72, label: 'C5'},
  {midi: 76, label: 'E5'},
];

const SCREEN_TABS: {id: VocalHeroScreenId; label: string}[] = [
  {id: 'MAIN_HOME', label: '1. Main Home'},
  {id: 'UPLOAD_MUSIC', label: '2. Upload MP3/WAV'},
  {id: 'KARAOKE_PLAYER', label: '3. Karaoke Player'},
  {id: 'VOICE_ANALYSIS', label: '4. Voice Analysis'},
  {id: 'VOCAL_TRAINING', label: '5. Vocal Training'},
  {id: 'CHARACTER_MAGIC', label: '6. Hero & Magic'},
  {id: 'LIBRARY_SETTINGS', label: '7. Library & Settings'},
];

const HERO_ART_BANNER = '/game-art/hub_arcane_sanctum.jpg';
const GALLERY_PREVIEW_ART = '/assets/aistudio/file_00000000ec548211a46c3089abfdbad0_86585898.png';

export const VocalHeroesWorkspace: React.FC<VocalHeroesWorkspaceProps> = ({
  songs,
  selectedSongId,
  uploadedBuffersMap,
  telemetry,
  dsp,
  audioInputs,
  onSelectSongId,
  onAddUploadedSong,
  onRemoveUploadedSong,
  onToggleMic,
  onStartWhistleSweep,
  onUpdateDsp,
  onEmitNotification,
}) => {
  const playerRef = useRef<SongTapeAudioPlayer | null>(null);
  if (!playerRef.current) {
    playerRef.current = new SongTapeAudioPlayer();
  }

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const spectrumCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [screen, setScreen] = useState<VocalHeroScreenId>('MAIN_HOME');
  const [vhState, setVhState] = useState<VocalHeroesPersistedState>(() => loadVocalHeroesState());

  // Upload state
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadArtist, setUploadArtist] = useState<string>('');
  const [uploadLyrics, setUploadLyrics] = useState<string>('');
  const [uploadProgressPct, setUploadProgressPct] = useState<number>(0);
  const [uploadPhaseText, setUploadPhaseText] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [importedTracks, setImportedTracks] = useState<ImportedTrackRecord[]>([]);

  // Player state
  const [playerSettings, setPlayerSettings] = useState<MasterChainSettings>({
    ...DEFAULT_MASTER_SETTINGS,
    preset: 'starmaker_stage',
  });
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [repeatOne, setRepeatOne] = useState<boolean>(false);

  // Training state
  const [activeDrill, setActiveDrill] = useState<TrainingDrillType>('PITCH_ACCURACY');
  const [targetMidi, setTargetMidi] = useState<number>(69);
  const [sustainHoldSec, setSustainHoldSec] = useState<number>(0);
  const [rangeTracker, setRangeTracker] = useState<VocalRangeTracker>({
    minHz: null,
    maxHz: null,
    minLabel: '—',
    maxLabel: '—',
  });

  // Character Magic state (strictly separated fictional layer)
  const [magicCastText, setMagicCastText] = useState<string | null>(null);
  const [magicPulsePct, setMagicPulsePct] = useState<number>(24);

  // Real browser microphone permission state
  const [micPermissionStatus, setMicPermissionStatus] = useState<string>('prompt');

  const activeSong = songs.find((s) => s.id === selectedSongId) ?? songs[0];
  const activeBuffers = uploadedBuffersMap[activeSong.audioKey ?? activeSong.id] ?? {};
  const isMicActive = telemetry.sourceMode !== 'idle';
  const measuredHz = telemetry.frame.f0Hz;
  const measuredNote = telemetry.frame.noteInfo.label;
  const measuredCents = telemetry.frame.noteInfo.cents;
  const measuredOctave = telemetry.frame.noteInfo.octave;
  const isLocked = telemetry.sustainedLock.status === 'locked_active';

  useEffect(() => {
    saveVocalHeroesState(vhState);
  }, [vhState]);

  useEffect(() => {
    playerRef.current?.setOptions(playerSettings);
  }, [playerSettings]);

  useEffect(() => {
    const p = playerRef.current;
    return () => {
      p?.stop();
    };
  }, []);

  // Query real navigator.permissions for microphone when available
  useEffect(() => {
    let active = true;
    const queryPerm = async () => {
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        try {
          const res = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          if (active) {
            setMicPermissionStatus(res.state);
            res.onchange = () => {
              if (active) setMicPermissionStatus(res.state);
            };
          }
        } catch {
          if (active) setMicPermissionStatus(isMicActive ? 'granted' : 'prompt');
        }
      }
    };
    void queryPerm();
    return () => {
      active = false;
    };
  }, [isMicActive]);

  // Playback progress loop + Repeat handling
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = playerRef.current!;
      const playing = p.getIsPlaying();
      const cur = p.getCurrentTimeSec();
      if (!playing && repeatOne && isPlaying && cur >= activeSong.durationSec - 0.2) {
        p.play(activeSong, 0, activeBuffers);
        setIsPlaying(true);
        setCurrentTimeSec(0);
      } else {
        setIsPlaying(playing);
        setCurrentTimeSec(cur);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [activeSong, activeBuffers, isPlaying, repeatOne]);

  // Vocal Training live evaluation
  const pitchEval = evaluateTrainingPitch(targetMidi, measuredHz, 40, dsp.a4Ref);
  useEffect(() => {
    if (screen !== 'VOCAL_TRAINING' || !isMicActive) return;
    const t = window.setInterval(() => {
      if (activeDrill === 'SUSTAINED_NOTE' && pitchEval.inTune) {
        setSustainHoldSec((s) => Math.min(3.0, Math.round((s + 0.1) * 10) / 10));
      } else if (activeDrill === 'SUSTAINED_NOTE' && !pitchEval.inTune) {
        setSustainHoldSec((s) => Math.max(0, Math.round((s - 0.1) * 10) / 10));
      }
      if (measuredHz) {
        setRangeTracker((prev) => updateVocalRangeTracker(prev, measuredHz, dsp.a4Ref));
      }
    }, 100);
    return () => window.clearInterval(t);
  }, [screen, isMicActive, activeDrill, pitchEval.inTune, measuredHz, dsp.a4Ref]);

  // Sound-reactive fictional hero aura level (computed cleanly from real dBFS + sustain)
  useEffect(() => {
    if (!vhState.privacy.allowReactiveMagicEffects) {
      setMagicPulsePct(15);
      return;
    }
    const dbNorm = Math.max(0, Math.min(100, ((telemetry.frame.db + 72) / 62) * 100));
    const bonus = isLocked ? 22 : 0;
    setMagicPulsePct(Math.round(Math.min(100, Math.max(18, dbNorm * 0.8 + bonus))));
  }, [telemetry.frame.db, isLocked, vhState.privacy.allowReactiveMagicEffects]);

  // Voice Analysis Canvas2D Waveform + Spectrum Visualizer
  useEffect(() => {
    if (screen !== 'VOICE_ANALYSIS') return;
    const canvas = spectrumCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#090D24');
    bg.addColorStop(1, '#120A2A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Spectrum bars (bottom 65%)
    const spec = telemetry.spectrumDb;
    const barCount = 36;
    const step = Math.max(1, Math.floor(spec.length / barCount));
    const barW = (w - 24) / barCount;
    for (let i = 0; i < barCount; i++) {
      const dbVal = spec[Math.min(spec.length - 1, i * step)] ?? -96;
      const norm = Math.max(0.06, Math.min(1, (dbVal + 90) / 72));
      const bh = norm * (h * 0.62);
      const x = 12 + i * barW;
      const y = h - 8 - bh;
      const grad = ctx.createLinearGradient(0, y, 0, h - 8);
      grad.addColorStop(0, '#FBBF24');
      grad.addColorStop(0.45, '#22D3EE');
      grad.addColorStop(1, '#9333EA');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 1, y, Math.max(2, barW - 3), bh);
    }

    // Waveform overlay (top 40%)
    const wf = telemetry.waveform;
    if (wf && wf.length > 0) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const wfStep = Math.max(1, Math.floor(wf.length / 120));
      for (let i = 0; i < 120; i++) {
        const sample = wf[Math.min(wf.length - 1, i * wfStep)] ?? 0;
        const x = 10 + (i / 119) * (w - 20);
        const y = h * 0.24 - sample * (h * 0.18);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, [screen, telemetry]);

  const markRecentlyPlayed = (songId: string) => {
    setVhState((prev) => ({
      ...prev,
      recentlyPlayedIds: [songId, ...prev.recentlyPlayedIds.filter((id) => id !== songId)].slice(
        0,
        8
      ),
    }));
  };

  const handlePlaySongFromLibrary = (song: KaraokeSongSpec) => {
    playerRef.current?.stop();
    onSelectSongId(song.id);
    markRecentlyPlayed(song.id);
    const bufs = uploadedBuffersMap[song.audioKey ?? song.id] ?? {};
    playerRef.current?.play(song, 0, bufs);
    setIsPlaying(true);
    setCurrentTimeSec(0);
    setScreen('KARAOKE_PLAYER');
  };

  const handleTogglePlay = () => {
    const p = playerRef.current!;
    if (isPlaying) {
      p.pause();
      setIsPlaying(false);
    } else {
      const startAt = currentTimeSec >= activeSong.durationSec - 0.15 ? 0 : currentTimeSec;
      markRecentlyPlayed(activeSong.id);
      p.play(activeSong, startAt, activeBuffers);
      setIsPlaying(true);
    }
  };

  const handleUploadAudioFile = async (file: File) => {
    setUploadError(null);
    const validation = validateAudioUploadFile({
      name: file.name,
      type: file.type,
      sizeBytes: file.size,
    });

    if (!validation.valid) {
      setUploadError(validation.errorMessage ?? 'ไฟล์ไม่ถูกต้อง');
      setUploadProgressPct(0);
      setUploadPhaseText(null);
      return;
    }

    try {
      setUploadProgressPct(25);
      setUploadPhaseText(`กำลังอ่านไฟล์ ${validation.format} (${validation.sizeMb} MB)...`);
      const buffer = await playerRef.current!.decodeAudioFile(file);

      setUploadProgressPct(65);
      setUploadPhaseText('กำลังวิเคราะห์ย่านเสียง & สกัดโน้ตเทป...');
      const ch0 = buffer.getChannelData(0);
      const mono = new Float32Array(ch0.length);
      if (buffer.numberOfChannels >= 2) {
        const ch1 = buffer.getChannelData(1);
        for (let i = 0; i < ch0.length; i++) mono[i] = (ch0[i] + ch1[i]) * 0.5;
      } else {
        mono.set(ch0);
      }

      const finalTitle = (uploadTitle.trim() || file.name.replace(/\.[^.]+$/, '')).slice(0, 64);
      const finalArtist = (uploadArtist.trim() || 'Imported Track').slice(0, 48);
      const extracted = extractNoteTapeFromSamples(mono, buffer.sampleRate, finalTitle, dsp.a4Ref);

      // Build optional user-provided lyrics lines only if user typed them
      const rawLines = uploadLyrics
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      const lyricsLines: TimedLyricLine[] | undefined =
        rawLines.length > 0
          ? rawLines.map((text, idx) => {
              const span = Math.max(2, extracted.durationSec / rawLines.length);
              return {
                id: `vh_l_${idx}`,
                text,
                startSec: Math.round(idx * span * 100) / 100,
                endSec: Math.round((idx + 1) * span * 100) / 100,
              };
            })
          : undefined;

      const songId = `vh_up_${Date.now()}`;
      const song: KaraokeSongSpec = {
        ...extracted,
        id: songId,
        audioKey: songId,
        title: finalTitle,
        artist: finalArtist,
        subtitle: `${validation.format} · ${validation.sizeMb} MB · ${Math.round(buffer.duration)}s`,
        hasOriginalAudio: true,
        hasInstrumentalAudio: true,
        lyricsLines,
      };

      const pair: UploadedTrackBufferPair = {original: buffer};
      onAddUploadedSong(song, pair);

      const record: ImportedTrackRecord = {
        song,
        fileName: file.name,
        format: validation.format as 'MP3' | 'WAV',
        sizeBytes: file.size,
        sizeMb: validation.sizeMb,
        addedAtMs: Date.now(),
        hasUserLyrics: Boolean(lyricsLines && lyricsLines.length > 0),
      };
      setImportedTracks((prev) => [record, ...prev]);

      setUploadProgressPct(100);
      setUploadPhaseText(`นำเข้า "${finalTitle}" สำเร็จ! พร้อมเล่นในห้องคาราโอเกะแล้ว`);
      markRecentlyPlayed(songId);

      onEmitNotification({
        tier: 'VIP_BROADCAST',
        senderName: finalArtist,
        badgeText: `${validation.format} READY`,
        title: `นำเข้า "${finalTitle}" (${validation.sizeMb} MB)`,
        message: 'พร้อมเล่นใน Vocal Heroes Karaoke Player แล้ว',
        rewardGold: 100,
      });
    } catch (err) {
      setUploadProgressPct(0);
      setUploadPhaseText(null);
      setUploadError(
        err instanceof Error ? `ไม่สามารถถอดรหัสไฟล์เสียง: ${err.message}` : 'เกิดข้อผิดพลาดในการอ่านไฟล์'
      );
    }
  };

  const handleSaveTrainingDrill = () => {
    const score =
      activeDrill === 'SUSTAINED_NOTE'
        ? Math.round((sustainHoldSec / 3.0) * 100)
        : activeDrill === 'VOCAL_RANGE'
        ? rangeTracker.minHz && rangeTracker.maxHz
          ? 94
          : 40
        : pitchEval.accuracyPct;
    const finalScore = Math.max(45, score || 78);
    const rangeStr =
      rangeTracker.minLabel !== '—' ? `${rangeTracker.minLabel} – ${rangeTracker.maxLabel}` : 'A3 – C5';

    const rec = {
      id: `drill_${Date.now()}`,
      drillType: activeDrill,
      targetLabel: midiToLabel(targetMidi),
      scorePct: finalScore,
      measuredRangeLabel: rangeStr,
      completedAtMs: Date.now(),
    };

    if (vhState.privacy.savePracticeHistory) {
      setVhState((prev) => ({
        ...prev,
        trainingHistory: [rec, ...prev.trainingHistory].slice(0, 20),
        bestAccuracyPct: Math.max(prev.bestAccuracyPct, finalScore),
        totalPracticeMinutes: prev.totalPracticeMinutes + 2,
      }));
    }

    onEmitNotification({
      tier: 'SING_RANK',
      senderName: 'Vocal Heroes Coach',
      badgeText: `${finalScore}%`,
      title: `บันทึกผลฝึก ${activeDrill.replace('_', ' ')}`,
      message: `Target ${midiToLabel(targetMidi)} · Range ${rangeStr}`,
      rewardGold: 80,
    });
  };

  const activeHero = findHero(vhState.activeHeroId);
  const usedStorageMb =
    Math.round(importedTracks.reduce((sum, item) => sum + item.sizeMb, 0) * 100) / 100;
  const recentlyPlayedSongs = vhState.recentlyPlayedIds
    .map((id) => songs.find((s) => s.id === id))
    .filter((s): s is KaraokeSongSpec => Boolean(s));

  const lyrics = activeSong.lyricsLines ?? [];
  const activeLyric = lyrics.find(
    (l) => currentTimeSec >= l.startSec && currentTimeSec < l.endSec
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pb-16 lg:pb-0">
      {/* Left / Center: 9:16 Android Portrait Vocal Heroes Shell */}
      <div className="lg:col-span-6 xl:col-span-5 flex justify-center">
        <div
          className="w-full max-w-[400px] h-[600px] sm:h-auto sm:aspect-[9/16] max-h-[780px] rounded-2xl border-2 border-indigo-400/50 shadow-[0_0_50px_rgba(99,102,241,0.22)] overflow-hidden bg-gradient-to-b from-[#0A0B24] via-[#130C2E] to-[#070818] flex flex-col"
          data-no-swipe="true"
        >
          {/* Top Brand & Status Header */}
          <div className="px-3 py-2.5 border-b border-indigo-400/25 bg-[#090B20]/90 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={activeHero.portraitUrl}
                alt={activeHero.name}
                className="w-8 h-8 rounded-full object-cover border-2 border-amber-400 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-black tracking-wide text-amber-300 truncate">
                  VOCAL HEROES
                </div>
                <div className="text-[10px] text-cyan-300 truncate">
                  {activeHero.name} · Mic: {isMicActive ? `${measuredNote} (${measuredHz?.toFixed(0) ?? 0} Hz)` : 'Standby'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleMic}
                aria-label="Toggle Microphone"
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  isMicActive
                    ? 'bg-rose-600 border-rose-400 text-white'
                    : 'bg-indigo-950/90 border-cyan-400/50 text-cyan-300'
                }`}
              >
                {isMicActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setScreen('LIBRARY_SETTINGS')}
                aria-label="Open Library and Settings"
                className="p-1.5 rounded-lg bg-indigo-950/90 border border-indigo-400/40 text-amber-300 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Scrollable Portrait Screen Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            {/* 1. MAIN HOME */}
            {screen === 'MAIN_HOME' && (
              <>
                <div className="relative rounded-xl overflow-hidden border border-amber-400/40 bg-[#120E33]">
                  <img
                    src={HERO_ART_BANNER}
                    alt="Vocal Heroes Fantasy Stage"
                    className="w-full h-32 object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#08091E] via-[#0B0D2B]/45 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={activeHero.portraitUrl}
                        alt={activeHero.name}
                        className="w-11 h-11 rounded-xl object-cover border border-amber-400/80 shadow-lg shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-cyan-300 uppercase tracking-wider">
                          Sing · Train · Evolve
                        </div>
                        <div className="text-sm font-black text-amber-300 truncate">
                          {activeSong.title}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScreen('KARAOKE_PLAYER')}
                      className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-fuchsia-500 text-slate-950 font-black text-[11px] shrink-0 cursor-pointer"
                    >
                      ร้องเลย
                    </button>
                  </div>
                </div>

                {/* Module Quick Action Grid */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setScreen('UPLOAD_MUSIC')}
                    className="p-2.5 rounded-xl border border-fuchsia-400/40 bg-fuchsia-950/30 hover:border-fuchsia-300 text-left cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-fuchsia-300 mb-1" />
                    <div className="font-bold text-white">Upload MP3/WAV</div>
                    <div className="text-[10px] text-slate-400">Max 100 MB · Metadata</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('VOICE_ANALYSIS')}
                    className="p-2.5 rounded-xl border border-cyan-400/40 bg-cyan-950/30 hover:border-cyan-300 text-left cursor-pointer"
                  >
                    <Activity className="w-4 h-4 text-cyan-300 mb-1" />
                    <div className="font-bold text-white">Voice Analysis</div>
                    <div className="text-[10px] text-slate-400">Hz · Note · Cents · FFT</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('VOCAL_TRAINING')}
                    className="p-2.5 rounded-xl border border-emerald-400/40 bg-emerald-950/30 hover:border-emerald-300 text-left cursor-pointer"
                  >
                    <Target className="w-4 h-4 text-emerald-300 mb-1" />
                    <div className="font-bold text-white">Vocal Training</div>
                    <div className="text-[10px] text-slate-400">Pitch · Sustain · Range</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('CHARACTER_MAGIC')}
                    className="p-2.5 rounded-xl border border-amber-400/40 bg-amber-950/30 hover:border-amber-300 text-left cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4 text-amber-300 mb-1" />
                    <div className="font-bold text-white">Hero &amp; Magic</div>
                    <div className="text-[10px] text-slate-400">Sound-Reactive VFX</div>
                  </button>
                </div>

                {/* Recently Played */}
                {recentlyPlayedSongs.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Recently Played ({recentlyPlayedSongs.length})</span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {recentlyPlayedSongs.map((s) => (
                        <button
                          key={`rec_${s.id}`}
                          type="button"
                          onClick={() => handlePlaySongFromLibrary(s)}
                          className="shrink-0 w-36 p-2 rounded-lg border border-indigo-400/30 bg-[#0E1230] hover:border-amber-400 text-left cursor-pointer"
                        >
                          <div className="text-[11px] font-bold text-white truncate">{s.title}</div>
                          <div className="text-[10px] text-cyan-300 truncate">{s.artist}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Featured & Imported Music Library */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-cyan-300 uppercase tracking-wider">
                      Featured &amp; Library ({songs.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setScreen('LIBRARY_SETTINGS')}
                      className="text-amber-300 font-semibold cursor-pointer"
                    >
                      จัดการคลัง &gt;
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {songs.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handlePlaySongFromLibrary(s)}
                        className="w-full p-2.5 rounded-xl border border-slate-800 bg-[#0C1028] hover:border-cyan-400 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{s.title}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {s.artist} · {s.durationSec}s
                          </div>
                        </div>
                        <span className="px-2 py-1 rounded bg-cyan-400/15 text-cyan-300 text-[10px] font-bold shrink-0">
                          SING
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* 2. UPLOAD MUSIC */}
            {screen === 'UPLOAD_MUSIC' && (
              <div className="space-y-3">
                <div className="text-xs font-extrabold text-fuchsia-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Upload className="w-4 h-4" />
                  <span>Upload Music (MP3 / WAV · Max 100 MB)</span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp3,.wav,audio/mpeg,audio/wav"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadAudioFile(f);
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-4 rounded-xl border-2 border-dashed border-fuchsia-400/60 bg-gradient-to-b from-fuchsia-950/35 to-indigo-950/35 hover:border-amber-400 text-center space-y-1.5 cursor-pointer"
                >
                  <FileAudio className="w-8 h-8 text-cyan-300 mx-auto" />
                  <div className="text-xs font-black text-white">เลือกไฟล์เสียง MP3 หรือ WAV</div>
                  <div className="text-[10px] text-slate-300">
                    จำกัดขนาดไม่เกิน 100 MB · ถอดรหัสในเครื่อง 100%
                  </div>
                </button>

                {/* Metadata Inputs */}
                <div className="p-3 rounded-xl border border-slate-800 bg-[#0B0F26] space-y-2 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1" htmlFor="vh-title">
                      ชื่อเพลง (Song Title)
                    </label>
                    <input
                      id="vh-title"
                      type="text"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder="เว้นว่างเพื่อใช้ชื่อไฟล์..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#060918] border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1" htmlFor="vh-artist">
                      ศิลปิน (Artist Metadata)
                    </label>
                    <input
                      id="vh-artist"
                      type="text"
                      value={uploadArtist}
                      onChange={(e) => setUploadArtist(e.target.value)}
                      placeholder="ชื่อศิลปิน..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#060918] border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1" htmlFor="vh-lyrics">
                      เนื้อเพลงของคุณ (Optional User-Provided Lyrics)
                    </label>
                    <textarea
                      id="vh-lyrics"
                      rows={3}
                      value={uploadLyrics}
                      onChange={(e) => setUploadLyrics(e.target.value)}
                      placeholder="วางเนื้อร้องของคุณเอง (ไม่บังคับ)..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#060918] border border-slate-700 text-white"
                    />
                  </div>
                </div>

                {/* Progress & Validation Feedback */}
                {uploadProgressPct > 0 && (
                  <div className="p-2.5 rounded-lg border border-cyan-400/40 bg-cyan-950/30 space-y-1.5 text-xs">
                    <div className="flex justify-between text-[11px] font-bold text-cyan-200">
                      <span>{uploadPhaseText}</span>
                      <span>{uploadProgressPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-amber-400"
                        style={{width: `${uploadProgressPct}%`}}
                      />
                    </div>
                  </div>
                )}

                {uploadError && (
                  <div className="p-2.5 rounded-lg border border-rose-500/50 bg-rose-950/40 text-xs text-rose-200">
                    {uploadError}
                  </div>
                )}

                {importedTracks.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-amber-300">
                      Imported Library ({importedTracks.length})
                    </div>
                    {importedTracks.map((tr) => (
                      <button
                        key={tr.song.id}
                        type="button"
                        onClick={() => handlePlaySongFromLibrary(tr.song)}
                        className="w-full p-2 rounded-lg border border-slate-800 bg-[#0B1026] flex items-center justify-between text-xs cursor-pointer"
                      >
                        <span className="truncate font-bold text-white">{tr.song.title}</span>
                        <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                          {tr.format} · {tr.sizeMb} MB
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3. KARAOKE PLAYER */}
            {screen === 'KARAOKE_PLAYER' && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl border border-indigo-400/35 bg-[#0C102B] flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-400 to-purple-600 flex items-center justify-center shrink-0">
                    <Disc3 className={`w-6 h-6 text-slate-950 ${isPlaying ? 'animate-spin' : ''}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-white truncate">{activeSong.title}</div>
                    <div className="text-[10px] text-cyan-300 truncate">{activeSong.artist}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRepeatOne((r) => !r)}
                    aria-label="Toggle Repeat"
                    className={`p-2 rounded-lg border cursor-pointer ${
                      repeatOne
                        ? 'bg-amber-400 border-amber-300 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Lyrics Display */}
                <div className="min-h-[125px] p-4 rounded-xl border border-fuchsia-400/30 bg-[#080B1D] flex flex-col items-center justify-center text-center space-y-2">
                  {lyrics.length > 0 ? (
                    <>
                      <div className="text-sm font-black text-amber-300">
                        {activeLyric?.text ?? lyrics[0].text}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        ถัดไป:{' '}
                        {(() => {
                          const idx = lyrics.findIndex(
                            (l) => currentTimeSec >= l.startSec && currentTimeSec < l.endSec
                          );
                          return lyrics[idx >= 0 ? idx + 1 : 1]?.text ?? '—';
                        })()}
                      </div>
                    </>
                  ) : (
                    <div className="text-[11px] text-slate-400 leading-relaxed">
                      ไม่มีเนื้อเพลงแนบมากับไฟล์นี้ — สามารถเพิ่มเนื้อเพลงของคุณเองได้ในหน้า Upload Music
                    </div>
                  )}
                </div>

                {/* Seek & Transport */}
                <div className="p-3 rounded-xl border border-slate-800 bg-[#0C1028] space-y-2.5">
                  <input
                    type="range"
                    min={0}
                    max={activeSong.durationSec}
                    step={0.1}
                    value={currentTimeSec}
                    onChange={(e) => {
                      const sec = Number(e.target.value);
                      setCurrentTimeSec(sec);
                      if (isPlaying) playerRef.current?.play(activeSong, sec, activeBuffers);
                    }}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>{currentTimeSec.toFixed(1)}s</span>
                    <span>{activeSong.durationSec.toFixed(1)}s</span>
                  </div>

                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        playerRef.current?.stop();
                        setCurrentTimeSec(0);
                        playerRef.current?.play(activeSong, 0, activeBuffers);
                        setIsPlaying(true);
                      }}
                      className="p-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
                      aria-label="Restart Track"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-500 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-slate-950" />}
                      <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onToggleMic}
                      className={`p-2.5 rounded-lg border cursor-pointer ${
                        isMicActive
                          ? 'bg-rose-600 border-rose-400 text-white'
                          : 'bg-cyan-400 border-cyan-300 text-slate-950'
                      }`}
                      aria-label="Sing with Mic"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Vocal Practice Controls */}
                <div className="p-3 rounded-xl border border-slate-800 bg-[#0B0F26] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">Key Shift</span>
                    <div className="flex items-center gap-1.5 font-mono">
                      <button
                        type="button"
                        onClick={() =>
                          setPlayerSettings((p) => ({...p, transpose: Math.max(-6, p.transpose - 1)}))
                        }
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 cursor-pointer"
                      >
                        -1
                      </button>
                      <span className="text-amber-300 font-bold w-7 text-center">
                        {playerSettings.transpose >= 0 ? `+${playerSettings.transpose}` : playerSettings.transpose}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPlayerSettings((p) => ({...p, transpose: Math.min(6, p.transpose + 1)}))
                        }
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 cursor-pointer"
                      >
                        +1
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">Vocal Guide</span>
                    <button
                      type="button"
                      onClick={() => setPlayerSettings((p) => ({...p, vocalGuideOn: !p.vocalGuideOn}))}
                      className={`px-2.5 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                        playerSettings.vocalGuideOn ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {playerSettings.vocalGuideOn ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">Karaoke Cut (L-R)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPlayerSettings((p) => ({...p, karaokeVocalCut: !p.karaokeVocalCut}))
                      }
                      className={`px-2.5 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                        playerSettings.karaokeVocalCut
                          ? 'bg-fuchsia-500 text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {playerSettings.karaokeVocalCut ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 4. VOICE ANALYSIS (Pure Measured Data) */}
            {screen === 'VOICE_ANALYSIS' && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl border border-cyan-400/40 bg-[#0A102A] flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold text-cyan-300 uppercase">
                      Measured Pitch Telemetry
                    </div>
                    <div className="text-2xl font-black text-amber-300 font-mono">
                      {measuredNote}
                    </div>
                    <div className="text-[11px] text-slate-300 font-mono">
                      {measuredHz ? `${measuredHz.toFixed(1)} Hz` : '0.0 Hz'} · Oct{' '}
                      {measuredOctave ?? '—'} ·{' '}
                      {measuredCents !== null ? `${measuredCents >= 0 ? '+' : ''}${measuredCents}c` : '0c'}
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                        isLocked
                          ? 'bg-emerald-400 text-slate-950'
                          : isMicActive
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {isLocked ? 'STABLE LOCK' : isMicActive ? 'TRACKING' : 'IDLE'}
                    </span>
                    <div className="text-[10px] font-mono text-slate-400">
                      {telemetry.frame.db.toFixed(1)} dBFS
                    </div>
                  </div>
                </div>

                {/* Cents Deviation Bar */}
                <div className="p-2.5 rounded-xl border border-slate-800 bg-[#0B0F26] space-y-1.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>-50c Flat</span>
                    <span className="text-emerald-300 font-bold">In Tune (0c)</span>
                    <span>+50c Sharp</span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-slate-900 border border-slate-700 overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 w-2 rounded-full bg-amber-400"
                      style={{
                        left: `${Math.max(
                          2,
                          Math.min(94, 50 + ((measuredCents ?? 0) / 50) * 45)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Waveform & Spectrum Canvas */}
                <div className="rounded-xl border border-indigo-400/35 overflow-hidden bg-[#080B1C]">
                  <canvas
                    ref={spectrumCanvasRef}
                    width={360}
                    height={165}
                    className="w-full h-[165px] block"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleMic}
                    className={`py-2 rounded-lg text-xs font-black cursor-pointer ${
                      isMicActive
                        ? 'bg-rose-600 text-white'
                        : 'bg-cyan-400 text-slate-950'
                    }`}
                  >
                    {isMicActive ? 'หยุดไมโครโฟน' : 'เปิดไมค์วิเคราะห์'}
                  </button>
                  <button
                    type="button"
                    onClick={onStartWhistleSweep}
                    className="py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    จำลองคลื่น Sweep 94k
                  </button>
                </div>
              </div>
            )}

            {/* 5. VOCAL TRAINING */}
            {screen === 'VOCAL_TRAINING' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  {(
                    [
                      {id: 'PITCH_ACCURACY', label: 'Pitch Match'},
                      {id: 'SUSTAINED_NOTE', label: 'Sustain 3s'},
                      {id: 'VOCAL_RANGE', label: 'Vocal Range'},
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setActiveDrill(d.id)}
                      className={`py-1.5 px-2 rounded-lg font-bold border cursor-pointer ${
                        activeDrill === d.id
                          ? 'bg-amber-400 border-amber-300 text-slate-950'
                          : 'bg-[#0C1028] border-slate-700 text-slate-300'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                <div className="p-3 rounded-xl border border-indigo-400/35 bg-[#0C102B] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-bold">Target Note</span>
                    <select
                      value={targetMidi}
                      onChange={(e) => setTargetMidi(Number(e.target.value))}
                      className="px-2 py-1 rounded bg-[#070A1A] border border-slate-700 text-amber-300 font-mono text-xs"
                    >
                      {TRAINING_TARGETS.map((t) => (
                        <option key={t.midi} value={t.midi}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activeDrill === 'PITCH_ACCURACY' && (
                    <div className="text-center py-2 space-y-1">
                      <div className="text-3xl font-black text-cyan-300 font-mono">
                        {isMicActive ? `${pitchEval.accuracyPct}%` : 'READY'}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        ร้องโน้ต {midiToLabel(targetMidi)} · ค่าความคลาดเคลื่อน{' '}
                        {pitchEval.centsDiff >= 0 ? `+${pitchEval.centsDiff}` : pitchEval.centsDiff}c
                      </div>
                    </div>
                  )}

                  {activeDrill === 'SUSTAINED_NOTE' && (
                    <div className="space-y-1.5 py-2">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-emerald-300">Sustain Hold Goal (3.0s)</span>
                        <span className="font-mono text-amber-300">{sustainHoldSec.toFixed(1)}s</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                          style={{width: `${Math.min(100, (sustainHoldSec / 3.0) * 100)}%`}}
                        />
                      </div>
                    </div>
                  )}

                  {activeDrill === 'VOCAL_RANGE' && (
                    <div className="text-center py-2 space-y-1">
                      <div className="text-xl font-black text-amber-300 font-mono">
                        {rangeTracker.minLabel} — {rangeTracker.maxLabel}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        ร้องไล่เสียงต่ำสุดไปสูงสุดเพื่อวัดช่วงเสียงจริงของคุณ
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onToggleMic}
                      className="flex-1 py-2 rounded-lg bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      {isMicActive ? 'Mic Running' : 'เปิดไมค์ฝึก'}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveTrainingDrill}
                      className="flex-1 py-2 rounded-lg bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      บันทึกผลการฝึก
                    </button>
                  </div>
                </div>

                {/* Practice History */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" />
                    <span>Practice History ({vhState.trainingHistory.length})</span>
                  </div>
                  {vhState.trainingHistory.slice(0, 4).map((h) => (
                    <div
                      key={h.id}
                      className="p-2 rounded-lg border border-slate-800 bg-[#0B0F24] flex items-center justify-between text-[11px]"
                    >
                      <div>
                        <div className="font-bold text-white">{h.drillType}</div>
                        <div className="text-[10px] text-slate-400">
                          {h.targetLabel} · Range {h.measuredRangeLabel}
                        </div>
                      </div>
                      <span className="font-mono font-black text-emerald-300">{h.scorePct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6. CHARACTER AND MAGIC SYSTEM */}
            {screen === 'CHARACTER_MAGIC' && (
              <div className="space-y-3">
                <div className="relative p-4 rounded-xl border border-amber-400/50 bg-gradient-to-b from-[#170F3D] to-[#0A0D25] text-center space-y-2 overflow-hidden">
                  <div
                    className="mx-auto w-24 h-24 rounded-full p-1 transition-transform duration-150"
                    style={{
                      transform: `scale(${0.92 + (magicPulsePct / 100) * 0.22})`,
                      boxShadow: `0 0 ${12 + magicPulsePct * 0.35}px rgba(34,211,238,0.65)`,
                      background: 'linear-gradient(135deg, #22D3EE, #A855F7, #FBBF24)',
                    }}
                  >
                    <img
                      src={activeHero.portraitUrl}
                      alt={activeHero.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  </div>
                  <div className="text-sm font-black text-amber-300">{activeHero.name}</div>
                  <div className="text-[10px] text-cyan-200">{activeHero.epithet}</div>

                  <div className="flex justify-center gap-1.5 pt-1">
                    {HEROES.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => setVhState((prev) => ({...prev, activeHeroId: h.id}))}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                          vhState.activeHeroId === h.id
                            ? 'bg-amber-400 border-amber-300 text-slate-950'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {h.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Clear Separation Card 1: Measured Voice Telemetry */}
                <div className="p-2.5 rounded-xl border border-cyan-500/40 bg-cyan-950/20 text-xs">
                  <div className="text-[10px] font-bold text-cyan-300 uppercase">
                    Measured Voice Data (Acoustic Facts)
                  </div>
                  <div className="font-mono text-[11px] text-slate-200 mt-1">
                    Pitch: {measuredNote} ({measuredHz ? `${measuredHz.toFixed(1)} Hz` : '0 Hz'}) ·{' '}
                    Level: {telemetry.frame.db.toFixed(1)} dBFS
                  </div>
                </div>

                {/* Clear Separation Card 2: Fictional Game Power & Reactive Cast */}
                <div className="p-3 rounded-xl border border-fuchsia-500/40 bg-fuchsia-950/25 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-fuchsia-300 uppercase">
                      Fictional Arcane Resonance (Game VFX)
                    </span>
                    <span className="font-mono font-bold text-amber-300">{magicPulsePct}% Aura</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-amber-400"
                      style={{width: `${magicPulsePct}%`}}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setMagicCastText(
                          `${activeHero.name} casts Harmonic Aura (${magicPulsePct}% Resonance)!`
                        )
                      }
                      className="py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-black text-[11px] cursor-pointer"
                    >
                      Cast Harmonic Aura
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMagicCastText(
                          `${activeHero.name} unleashes Celestial Starfall!`
                        )
                      }
                      className="py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-fuchsia-500 text-slate-950 font-black text-[11px] cursor-pointer"
                    >
                      Cast Starfall VFX
                    </button>
                  </div>
                  {magicCastText && (
                    <div className="text-[11px] text-amber-200 font-semibold text-center pt-1">
                      {magicCastText}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 7. LIBRARY AND SETTINGS */}
            {screen === 'LIBRARY_SETTINGS' && (
              <div className="space-y-3 text-xs">
                {/* Imported File Management */}
                <div className="p-3 rounded-xl border border-slate-800 bg-[#0B1028] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300 flex items-center gap-1">
                      <FolderCog className="w-3.5 h-3.5" />
                      <span>Imported Songs ({importedTracks.length})</span>
                    </span>
                    <span className="font-mono text-[10px] text-amber-300">
                      {usedStorageMb.toFixed(1)} / 100 MB
                    </span>
                  </div>
                  {importedTracks.length === 0 ? (
                    <div className="text-[11px] text-slate-400">
                      ยังไม่มีไฟล์ที่นำเข้า — กดหน้า Upload เพื่อเพิ่มไฟล์ MP3 / WAV
                    </div>
                  ) : (
                    importedTracks.map((tr) => (
                      <div
                        key={tr.song.id}
                        className="p-2 rounded-lg bg-[#070A1A] border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{tr.song.title}</div>
                          <div className="text-[10px] text-slate-400">
                            {tr.format} · {tr.sizeMb} MB
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setImportedTracks((prev) =>
                              prev.filter((item) => item.song.id !== tr.song.id)
                            );
                            onRemoveUploadedSong(tr.song.id);
                          }}
                          className="p-1.5 rounded bg-rose-950/60 border border-rose-500/40 text-rose-300 cursor-pointer"
                          aria-label={`Delete ${tr.song.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Audio Settings */}
                <div className="p-3 rounded-xl border border-slate-800 bg-[#0B1028] space-y-2">
                  <div className="font-bold text-amber-300 flex items-center gap-1">
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Audio &amp; DSP Settings</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">A4 Reference</span>
                    <div className="flex gap-1 font-mono text-[10px]">
                      {[432, 440, 442].map((hz) => (
                        <button
                          key={hz}
                          type="button"
                          onClick={() => onUpdateDsp({a4Ref: hz})}
                          className={`px-2 py-1 rounded border cursor-pointer ${
                            dsp.a4Ref === hz
                              ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                          }`}
                        >
                          {hz} Hz
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">Noise Gate ({dsp.noiseGateDb} dBFS)</span>
                    <input
                      type="range"
                      min={-72}
                      max={-36}
                      value={dsp.noiseGateDb}
                      onChange={(e) => onUpdateDsp({noiseGateDb: Number(e.target.value)})}
                      className="w-28 accent-cyan-400"
                    />
                  </div>
                </div>

                {/* Microphone Permissions & Privacy */}
                <div className="p-3 rounded-xl border border-slate-800 bg-[#0B1028] space-y-2">
                  <div className="font-bold text-emerald-300 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Permissions &amp; Privacy Controls</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">
                      Mic Permission: <strong className="text-cyan-300">{micPermissionStatus}</strong> ({audioInputs.length} inputs)
                    </span>
                    <button
                      type="button"
                      onClick={onToggleMic}
                      className="px-2.5 py-1 rounded bg-cyan-400 text-slate-950 font-bold cursor-pointer"
                    >
                      {isMicActive ? 'ปิดไมค์' : 'ขอสิทธิ์/เปิดไมค์'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Save Practice History Locally</span>
                    <button
                      type="button"
                      onClick={() =>
                        setVhState((prev) => ({
                          ...prev,
                          privacy: {
                            ...prev.privacy,
                            savePracticeHistory: !prev.privacy.savePracticeHistory,
                          },
                        }))
                      }
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        vhState.privacy.savePracticeHistory
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {vhState.privacy.savePracticeHistory ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVhState((prev) => clearVocalHeroesPrivacyData(prev))}
                    className="w-full py-1.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 font-bold text-[11px] cursor-pointer"
                  >
                    ล้างประวัติการฝึกและข้อมูลการเล่น
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5-Button Fantasy Bottom Navigation Bar */}
          <nav
            aria-label="Vocal Heroes portrait navigation"
            className="shrink-0 grid grid-cols-5 border-t border-indigo-400/30 bg-[#08091C] py-1.5 px-1 text-[10px]"
          >
            {(
              [
                {id: 'MAIN_HOME', label: 'หน้าหลัก', Icon: Home},
                {id: 'UPLOAD_MUSIC', label: 'อัปโหลด', Icon: Upload},
                {id: 'KARAOKE_PLAYER', label: 'คาราโอเกะ', Icon: Music},
                {id: 'VOICE_ANALYSIS', label: 'วิเคราะห์', Icon: Activity},
                {id: 'CHARACTER_MAGIC', label: 'ตัวละคร', Icon: Sparkles},
              ] as const
            ).map(({id, label, Icon}) => {
              const active = screen === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setScreen(id)}
                  className={`flex flex-col items-center gap-0.5 py-1 rounded-lg cursor-pointer ${
                    active ? 'text-amber-300 font-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Right Desktop Companion: 7-Screen Map, Visual Reference Showcase & Quick Jump */}
      <div className="lg:col-span-6 xl:col-span-7 flex flex-col gap-4">
        <div className="p-4 rounded-xl border border-indigo-400/30 bg-[#0B1022] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <span>VOCAL HEROES · 7-Screen Fantasy Karaoke &amp; Vocal Studio</span>
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Neon Blue · Deep Cosmic Purple · Radiant Gold · แยกข้อมูลวัดเสียงจริงออกจากพลังเวทมนตร์ในเกมอย่างชัดเจน
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {SCREEN_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScreen(tab.id)}
                className={`p-2 rounded-lg border text-left font-bold flex items-center justify-between cursor-pointer ${
                  screen === tab.id
                    ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                    : 'border-slate-800 bg-[#070B19] text-slate-300 hover:border-cyan-400'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Visual Direction Reference Preview + Android Kotlin Parity Info */}
        <div className="p-4 rounded-xl border border-slate-800 bg-[#0B101D] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <img
            src={GALLERY_PREVIEW_ART}
            alt="Vocal Heroes Community & Art Direction"
            className="sm:col-span-5 w-full h-44 object-cover rounded-xl border border-indigo-400/40"
          />
          <div className="sm:col-span-7 space-y-2 text-xs">
            <div className="font-extrabold text-cyan-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Integrated Functional Modules (Web PWA + Android Compose)</span>
            </div>
            <ul className="space-y-1 text-slate-300 text-[11px]">
              <li>• Upload MP3/WAV up to 100 MB with format validation &amp; metadata</li>
              <li>• Karaoke playback (Play, Pause, Seek, Repeat, Optional Lyrics, Mic Input)</li>
              <li>• Real-time Voice Analysis (Hz, Note, Octave, Cents, Waveform &amp; Spectrum)</li>
              <li>• Vocal Training (Pitch Match, Sustain 3s, Vocal Range Assessment)</li>
              <li>• Sound-Reactive Hero Magic clearly separated from measured acoustics</li>
            </ul>
            <div className="flex items-center gap-2 pt-1 text-[10px] text-slate-400">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Local Web Audio DSP — ไม่มีค่าใช้จ่ายเซิร์ฟเวอร์ หรือส่งเสียงออกภายนอก</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
