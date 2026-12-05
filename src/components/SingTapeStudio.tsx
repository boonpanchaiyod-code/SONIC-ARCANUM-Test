import React, {useEffect, useRef, useState} from 'react';
import {
  Download,
  Mic,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  BUILTIN_KARAOKE_SONGS,
  KaraokeSongSpec,
  PitchJudgement,
  evaluatePitchMatch,
  extractNoteTapeFromSamples,
  midiToLabel,
} from '../audio/songTapeCatalog';
import {
  DEFAULT_MASTER_SETTINGS,
  MasterChainSettings,
  MasterPresetId,
  SongTapeAudioPlayer,
  TrackAudioChannel,
  UploadedTrackBufferPair,
} from '../audio/songTapePlayer';
import {ArcanumNotification} from '../game/types';

interface SingTapeStudioProps {
  songs: KaraokeSongSpec[];
  selectedSongId: string;
  uploadedBuffersMap: Record<string, UploadedTrackBufferPair>;
  detectedHz: number | null;
  detectedNoteLabel: string;
  isMicActive: boolean;
  a4Ref: number;
  onSelectSongId: (id: string) => void;
  onAddUploadedSong: (song: KaraokeSongSpec, buffers: UploadedTrackBufferPair) => void;
  onToggleMic: () => void;
  onStartWhistleSweep: () => void;
  onOpenUploadStudio: () => void;
  onOpenInstrumentalStage: () => void;
  onEmitNotification: (n: Omit<ArcanumNotification, 'id' | 'createdAtMs'>) => void;
}

const MASTER_PRESETS: {id: MasterPresetId; label: string; desc: string}[] = [
  {id: 'original', label: 'Original Bypass', desc: 'เสียงต้นฉบับไม่ผ่าน EQ'},
  {id: 'creator_warm', label: 'Creator Warm Master', desc: 'อุ่นแน่น + Limiter มาสเตอร์'},
  {id: 'starmaker_stage', label: 'StarMaker Stage', desc: 'เสียงกังวานเวทีร้องสด'},
  {id: 'clarity_bright', label: 'Clarity Bright', desc: 'คมชัดย่านร้อง High-Air'},
];

function computeGrade(accuracyPct: number): string {
  if (accuracyPct >= 92) return 'SSS';
  if (accuracyPct >= 82) return 'SS';
  if (accuracyPct >= 70) return 'S';
  if (accuracyPct >= 55) return 'A';
  return 'B';
}

export const SingTapeStudio: React.FC<SingTapeStudioProps> = ({
  songs,
  selectedSongId,
  uploadedBuffersMap,
  detectedHz,
  detectedNoteLabel,
  isMicActive,
  a4Ref,
  onSelectSongId,
  onAddUploadedSong,
  onToggleMic,
  onStartWhistleSweep,
  onOpenUploadStudio,
  onOpenInstrumentalStage,
  onEmitNotification,
}) => {
  const playerRef = useRef<SongTapeAudioPlayer | null>(null);
  if (!playerRef.current) {
    playerRef.current = new SongTapeAudioPlayer();
  }

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [autoGuideFollow, setAutoGuideFollow] = useState<boolean>(true);
  const [masterSettings, setMasterSettings] = useState<MasterChainSettings>(
    DEFAULT_MASTER_SETTINGS
  );
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [judgement, setJudgement] = useState<PitchJudgement>('IDLE');
  const [avgAccuracy, setAvgAccuracy] = useState<number>(100);

  const activeSong = songs.find((s) => s.id === selectedSongId) ?? songs[0] ?? BUILTIN_KARAOKE_SONGS[0];
  const activeBuffers = uploadedBuffersMap[activeSong.audioKey ?? activeSong.id] ?? {};

  const detectedHzRef = useRef<number | null>(detectedHz);
  const activeSongRef = useRef<KaraokeSongSpec>(activeSong);
  const settingsRef = useRef<MasterChainSettings>(masterSettings);
  const autoGuideRef = useRef<boolean>(autoGuideFollow);
  const finishedReportedRef = useRef<boolean>(false);
  const cursorTrailRef = useRef<{t: number; midi: number; match: boolean}[]>([]);
  const samplesScoredRef = useRef<{sum: number; count: number}>({sum: 0, count: 0});

  detectedHzRef.current = detectedHz;
  activeSongRef.current = activeSong;
  settingsRef.current = masterSettings;
  autoGuideRef.current = autoGuideFollow;

  // Sync player options
  useEffect(() => {
    playerRef.current?.setOptions(masterSettings);
  }, [masterSettings]);

  // Cleanup player on unmount
  useEffect(() => {
    const p = playerRef.current;
    return () => {
      p?.stop();
    };
  }, []);

  const handleSelectSong = (song: KaraokeSongSpec) => {
    playerRef.current?.stop();
    onSelectSongId(song.id);
    setIsPlaying(false);
    setCurrentTimeSec(0);
    setScore(0);
    setCombo(0);
    setJudgement('IDLE');
    setAvgAccuracy(100);
    cursorTrailRef.current = [];
    samplesScoredRef.current = {sum: 0, count: 0};
    finishedReportedRef.current = false;
  };

  const handleTogglePlay = () => {
    const player = playerRef.current!;
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      const startAt = currentTimeSec >= activeSong.durationSec - 0.15 ? 0 : currentTimeSec;
      if (startAt === 0) {
        setScore(0);
        setCombo(0);
        samplesScoredRef.current = {sum: 0, count: 0};
        cursorTrailRef.current = [];
        finishedReportedRef.current = false;
      }
      player.play(activeSong, startAt, activeBuffers);
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    const player = playerRef.current!;
    player.stop();
    setCurrentTimeSec(0);
    setScore(0);
    setCombo(0);
    setJudgement('IDLE');
    cursorTrailRef.current = [];
    samplesScoredRef.current = {sum: 0, count: 0};
    finishedReportedRef.current = false;
    player.play(activeSong, 0, activeBuffers);
    setIsPlaying(true);
  };

  const handleUploadAudio = async (file: File) => {
    setUploadStatus(`กำลังถอดรหัสและสร้างเทปโน้ตจาก "${file.name}"...`);
    try {
      const player = playerRef.current!;
      const buffer = await player.decodeAudioFile(file);
      const ch0 = buffer.getChannelData(0);
      const mono = new Float32Array(ch0.length);
      if (buffer.numberOfChannels >= 2) {
        const ch1 = buffer.getChannelData(1);
        for (let i = 0; i < ch0.length; i++) {
          mono[i] = (ch0[i] + ch1[i]) * 0.5;
        }
      } else {
        mono.set(ch0);
      }

      const extracted = extractNoteTapeFromSamples(mono, buffer.sampleRate, file.name, a4Ref);
      const songId = `uploaded_${Date.now()}`;
      const enriched: KaraokeSongSpec = {
        ...extracted,
        id: songId,
        audioKey: songId,
        hasOriginalAudio: true,
        hasInstrumentalAudio: true,
      };
      const pair: UploadedTrackBufferPair = {original: buffer};
      onAddUploadedSong(enriched, pair);
      setCurrentTimeSec(0);
      setScore(0);
      setCombo(0);
      cursorTrailRef.current = [];
      samplesScoredRef.current = {sum: 0, count: 0};
      finishedReportedRef.current = false;

      // Auto-play right after upload!
      player.play(enriched, 0, pair);
      setIsPlaying(true);
      setUploadStatus(
        `อัปโหลดสำเร็จ! แยกเทปโน้ตได้ ${enriched.notes.length} แท่ง (${Math.round(buffer.duration)} วินาที)`
      );

      onEmitNotification({
        tier: 'VIP_BROADCAST',
        senderName: 'Creator Master Studio',
        badgeText: 'TRACK UPLOADED',
        title: `เล่นเพลง "${enriched.title}" พร้อมเทปโน้ต`,
        message: `สกัดโน้ต ${enriched.notes.length} แถบ + เปิดใช้ ${
          MASTER_PRESETS.find((p) => p.id === masterSettings.preset)?.label ?? 'Master'
        }`,
        rewardGold: 120,
      });
    } catch (err) {
      setUploadStatus(
        err instanceof Error ? `ไม่สามารถอ่านไฟล์เสียง: ${err.message}` : 'อัปโหลดไฟล์ไม่สำเร็จ'
      );
    }
  };

  const handleExportMasteredWav = async () => {
    if (!activeSong.isUploaded) return;
    setIsExporting(true);
    try {
      const blob = await playerRef.current!.exportMasteredWav(activeBuffers);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeSong.title}_Mastered.wav`;
      a.click();
      URL.revokeObjectURL(url);
      onEmitNotification({
        tier: 'UPGRADE',
        senderName: 'AI Creator Mastering',
        badgeText: 'MASTER EXPORT',
        title: `ส่งออกไฟล์ Master "${activeSong.title}.wav"`,
        message: `ประมวลผล EQ + Limiter (${masterSettings.preset}) สำเร็จแล้ว`,
        rewardGems: 5,
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Decoupled 60fps Canvas2D Scrolling Note Tape Renderer + Live Pitch Evaluator
  useEffect(() => {
    let rafId = 0;
    let lastScoreTickMs = 0;

    const renderTape = (nowMs: number) => {
      const player = playerRef.current!;
      const playing = player.getIsPlaying();
      const curSec = player.getCurrentTimeSec();
      const song = activeSongRef.current;

      setIsPlaying(playing);
      setCurrentTimeSec(curSec);

      const minMidi = Math.max(40, Math.min(...song.notes.map((n) => n.midi), 58) - 4);
      const maxMidi = Math.min(100, Math.max(...song.notes.map((n) => n.midi), 84) + 4);
      const transpose = settingsRef.current.transpose;

      const activeNote = song.notes.find(
        (n) => curSec >= n.startSec && curSec <= n.startSec + n.durationSec
      );

      // Determine effective singer MIDI (Live Mic / Sweep OR Smooth Guide Cursor)
      let singerMidi: number | null = null;
      const liveHz = detectedHzRef.current;
      if (liveHz && liveHz > 20) {
        singerMidi = 69 + 12 * Math.log2(liveHz / a4Ref);
      } else if (playing && autoGuideRef.current && activeNote) {
        // Gentle musical vibrato animation when following Note Tape automatically
        singerMidi = activeNote.midi + transpose + Math.sin(nowMs * 0.012) * 0.12;
      }

      if (playing && activeNote && nowMs - lastScoreTickMs >= 95) {
        lastScoreTickMs = nowMs;
        const effectiveHz = singerMidi ? a4Ref * Math.pow(2, (singerMidi - 69) / 12) : null;
        const evalRes = evaluatePitchMatch(activeNote.midi, effectiveHz, transpose, a4Ref);

        if (evalRes.judgement !== 'IDLE') {
          setJudgement(evalRes.judgement);
          if (evalRes.scoreDelta > 0) {
            setScore((s) => s + evalRes.scoreDelta);
            setCombo((c) => c + 1);
          } else {
            setCombo(0);
          }
          samplesScoredRef.current.sum += evalRes.accuracyPct;
          samplesScoredRef.current.count += 1;
          setAvgAccuracy(
            Math.round(samplesScoredRef.current.sum / Math.max(1, samplesScoredRef.current.count))
          );
          if (singerMidi !== null) {
            cursorTrailRef.current.push({
              t: curSec,
              midi: singerMidi,
              match: evalRes.judgement === 'PERFECT' || evalRes.judgement === 'GREAT',
            });
            if (cursorTrailRef.current.length > 75) cursorTrailRef.current.shift();
          }
        }
      }

      // Emit WeSing/StarMaker Grade Notification upon song completion
      if (
        !playing &&
        curSec >= song.durationSec - 0.15 &&
        samplesScoredRef.current.count > 4 &&
        !finishedReportedRef.current
      ) {
        finishedReportedRef.current = true;
        const finalAcc = Math.round(
          samplesScoredRef.current.sum / Math.max(1, samplesScoredRef.current.count)
        );
        const grade = computeGrade(finalAcc);
        onEmitNotification({
          tier: 'SING_RANK',
          senderName: song.artist,
          badgeText: `GRADE ${grade}`,
          title: `จบเพลง "${song.title}" — ${finalAcc}% Accuracy`,
          message: `คะแนนโน้ตเทปรวม ${score.toLocaleString()} คะแนน!`,
          rewardGold: grade === 'SSS' || grade === 'SS' ? 320 : 160,
          rewardGems: grade === 'SSS' ? 12 : 5,
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Rich StarMaker Stage Backdrop
          const bg = ctx.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, '#090B1C');
          bg.addColorStop(0.55, '#121535');
          bg.addColorStop(1, '#080A17');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          const midiSpan = Math.max(12, maxMidi - minMidi);
          const midiToY = (m: number) => {
            const norm = (m - minMidi) / midiSpan;
            return h - 38 - norm * (h - 72);
          };

          // Horizontal staff lines & note labels on left edge
          ctx.lineWidth = 1;
          ctx.font = '10px ui-monospace, monospace';
          for (let m = Math.ceil(minMidi); m <= Math.floor(maxMidi); m++) {
            const isC = ((m % 12) + 12) % 12 === 0;
            if (!isC && m % 3 !== 0) continue;
            const y = midiToY(m);
            ctx.strokeStyle = isC ? 'rgba(56, 189, 248, 0.28)' : 'rgba(148, 163, 184, 0.08)';
            ctx.beginPath();
            ctx.moveTo(46, y);
            ctx.lineTo(w, y);
            ctx.stroke();

            if (isC || m % 6 === 0) {
              ctx.fillStyle = isC ? '#38BDF8' : '#64748B';
              ctx.textAlign = 'right';
              ctx.textBaseline = 'middle';
              ctx.fillText(midiToLabel(m), 40, y);
            }
          }

          // Timeline geometry: Playhead fixed at x = 26% of width, showing [-1.2s .. +3.8s] window
          const playheadX = w * 0.26;
          const pxPerSec = (w * 0.72) / 3.8;
          const timeToX = (t: number) => playheadX + (t - curSec) * pxPerSec;

          // Draw Scrolling Note Tape Bars
          for (const bar of song.notes) {
            const x1 = timeToX(bar.startSec);
            const bw = Math.max(18, bar.durationSec * pxPerSec);
            if (x1 + bw < 44 || x1 > w) continue;

            const shiftedMidi = bar.midi + transpose;
            const y = midiToY(shiftedMidi);
            const isHit = curSec >= bar.startSec && curSec <= bar.startSec + bar.durationSec;

            // Outer glow for active note
            if (isHit) {
              ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
              ctx.beginPath();
              ctx.roundRect(x1 - 4, y - 13, bw + 8, 26, 13);
              ctx.fill();
            }

            // Tape Gradient Ribbon
            const grad = ctx.createLinearGradient(x1, y, x1 + bw, y);
            if (isHit) {
              grad.addColorStop(0, '#FBBF24');
              grad.addColorStop(0.5, '#34D399');
              grad.addColorStop(1, '#22D3EE');
            } else {
              grad.addColorStop(0, 'rgba(34, 211, 238, 0.78)');
              grad.addColorStop(1, 'rgba(168, 85, 247, 0.85)');
            }

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x1, y - 8, bw, 16, 8);
            ctx.fill();

            ctx.strokeStyle = isHit ? '#FEF08A' : 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = isHit ? 2 : 1;
            ctx.stroke();

            // Note name & lyric above tape bar
            ctx.fillStyle = isHit ? '#FEF08A' : '#E2E8F0';
            ctx.font = isHit ? 'bold 11px sans-serif' : '600 10px sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'bottom';
            ctx.fillText(`${midiToLabel(shiftedMidi)} · ${bar.lyric}`, x1 + 4, y - 10);
          }

          // Draw Pitch Cursor Trail
          if (cursorTrailRef.current.length > 1) {
            ctx.lineWidth = 3;
            for (let i = 1; i < cursorTrailRef.current.length; i++) {
              const p0 = cursorTrailRef.current[i - 1];
              const p1 = cursorTrailRef.current[i];
              const x0 = timeToX(p0.t);
              const x1 = timeToX(p1.t);
              if (x1 < 44) continue;
              ctx.strokeStyle = p1.match ? '#34D399' : '#F472B6';
              ctx.beginPath();
              ctx.moveTo(x0, midiToY(p0.midi));
              ctx.lineTo(x1, midiToY(p1.midi));
              ctx.stroke();
            }
          }

          // Draw Playhead Laser Line
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(playheadX, 14);
          ctx.lineTo(playheadX, h - 18);
          ctx.stroke();

          // Draw Live Singer Cursor Orb on Playhead
          if (singerMidi !== null) {
            const cy = midiToY(singerMidi);
            ctx.fillStyle = 'rgba(251, 191, 36, 0.32)';
            ctx.beginPath();
            ctx.arc(playheadX, cy, 14, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(playheadX, cy, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Bottom timeline bar
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(0, h - 20, w, 20);
          ctx.fillStyle = '#38BDF8';
          const progressW = (curSec / Math.max(1, song.durationSec)) * w;
          ctx.fillRect(0, h - 20, progressW, 3);
        }
      }

      rafId = requestAnimationFrame(renderTape);
    };

    rafId = requestAnimationFrame(renderTape);
    return () => cancelAnimationFrame(rafId);
  }, [a4Ref, onEmitNotification, score]);

  const grade = computeGrade(avgAccuracy);

  return (
    <div className="space-y-5">
      {/* Top Studio Header */}
      <div className="p-4 rounded-xl border border-slate-800 bg-[#0B101D] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Music className="w-5 h-5 text-fuchsia-400" />
            <span>StarMaker Note Tape &amp; Creator Music Upload Studio</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            เล่นเพลงพร้อมเทปโน้ต (Note Tape) แบบเรียลไทม์ อัปโหลดเพลง/คาราโอเกะ &amp; ปรับแต่ง AI Creator Master EQ + Export WAV
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadAudio(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-950 font-black text-xs hover:brightness-105 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>อัปโหลดเพลงด่วน</span>
          </button>

          <button
            type="button"
            onClick={onOpenUploadStudio}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-fuchsia-400/60 text-fuchsia-200 text-xs font-bold hover:bg-fuchsia-500/15 cursor-pointer"
          >
            อัพโหลดแบบ WeSing (ใส่ชื่อ+เนื้อ+เคาะเวลา)
          </button>

          <button
            type="button"
            onClick={onOpenInstrumentalStage}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-cyan-400/60 text-cyan-200 text-xs font-bold hover:bg-cyan-500/15 cursor-pointer"
          >
            เปิดหน้า Instrumental แยก
          </button>

          <button
            type="button"
            onClick={onToggleMic}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
              isMicActive
                ? 'bg-rose-600 border-rose-400 text-white'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{isMicActive ? `ไมค์เปิด (${detectedNoteLabel})` : 'เปิดไมค์ร้องสด'}</span>
          </button>

          <button
            type="button"
            onClick={onStartWhistleSweep}
            className="px-3 py-2 rounded-lg border border-amber-400/50 bg-amber-400/10 text-amber-300 text-xs font-bold hover:bg-amber-400/20 cursor-pointer"
          >
            จำลองคลื่นเสียงทดสอบ
          </button>
        </div>
      </div>

      {uploadStatus && (
        <div className="px-4 py-2.5 rounded-lg border border-cyan-500/40 bg-cyan-950/30 text-xs text-cyan-200">
          {uploadStatus}
        </div>
      )}

      {/* Main Split: Note Tape Canvas (Left 8 cols) + Song Library & Mastering Console (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-3">
          {/* StarMaker Live Scoreboard */}
          <div className="p-3 rounded-xl border border-slate-800 bg-[#0A0F1D] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-amber-400 to-fuchsia-500 text-slate-950 font-black text-lg flex items-center justify-center">
                {grade}
              </div>
              <div>
                <div className="text-sm font-extrabold text-white">{activeSong.title}</div>
                <div className="text-[11px] text-slate-400">
                  {activeSong.artist} · {activeSong.subtitle}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono">
              <div>
                <div className="text-[10px] text-slate-400">SCORE</div>
                <div className="font-bold text-amber-300">{score.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">ACCURACY</div>
                <div className="font-bold text-emerald-300">{avgAccuracy}%</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">COMBO</div>
                <div className="font-bold text-cyan-300">{combo}x</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">PITCH HIT</div>
                <div className="font-bold text-fuchsia-300">{judgement}</div>
              </div>
            </div>
          </div>

          {/* 60FPS Scrolling Note Tape Canvas */}
          <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#070A16]">
            <canvas
              ref={canvasRef}
              width={860}
              height={340}
              className="w-full h-[320px] sm:h-[360px] block"
            />
          </div>

          {/* Synced WeSing Lyrics Strip */}
          {activeSong.lyricsLines && activeSong.lyricsLines.length > 0 && (
            <div className="px-4 py-2.5 rounded-xl border border-fuchsia-500/30 bg-[#0A0F20] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-bold text-amber-300">
                {activeSong.lyricsLines.find(
                  (l) => currentTimeSec >= l.startSec && currentTimeSec < l.endSec
                )?.text ?? activeSong.lyricsLines[0].text}
              </div>
              <div className="text-[11px] text-slate-400">
                ถัดไป:{' '}
                {(() => {
                  const idx = activeSong.lyricsLines!.findIndex(
                    (l) => currentTimeSec >= l.startSec && currentTimeSec < l.endSec
                  );
                  return activeSong.lyricsLines![idx >= 0 ? idx + 1 : 1]?.text ?? '—';
                })()}
              </div>
            </div>
          )}

          {/* Playback Transport + Seek Bar */}
          <div className="p-3.5 rounded-xl border border-slate-800 bg-[#0B101D] space-y-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="w-10 h-10 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-slate-950" />}
              </button>

              <button
                type="button"
                onClick={handleRestart}
                className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Restart Song"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <div className="flex-1 space-y-1">
                <input
                  type="range"
                  min={0}
                  max={activeSong.durationSec}
                  step={0.1}
                  value={currentTimeSec}
                  onChange={(e) => {
                    const sec = Number(e.target.value);
                    setCurrentTimeSec(sec);
                    if (isPlaying) {
                      playerRef.current?.play(activeSong, sec, activeBuffers);
                    }
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>{currentTimeSec.toFixed(1)}s</span>
                  <span>{activeSong.durationSec.toFixed(1)}s</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAutoGuideFollow((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border shrink-0 cursor-pointer ${
                  autoGuideFollow
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                Guide Cursor: {autoGuideFollow ? 'AUTO' : 'MIC ONLY'}
              </button>
            </div>
          </div>
        </div>

        {/* Right Console: Track List + Creator Mastering & Karaoke Controls */}
        <div className="lg:col-span-4 space-y-4">
          {/* Song Selector */}
          <div className="p-3.5 rounded-xl border border-slate-800 bg-[#0B101D] space-y-2.5">
            <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tracks &amp; Uploaded Library ({songs.length})</span>
            </div>
            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {songs.map((s) => {
                const selected = s.id === activeSong.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSong(s)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-slate-800 bg-[#080C18] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{s.title}</span>
                      <span
                        className="text-[10px] font-mono font-bold shrink-0"
                        style={{color: s.accentHex}}
                      >
                        {s.isUploaded ? 'UPLOADED' : s.difficulty}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{s.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Creator Mastering EQ + Karaoke Cut + Key/Tempo */}
          <div className="p-3.5 rounded-xl border border-slate-800 bg-[#0B101D] space-y-3">
            <div className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              <span>AI Creator Master &amp; Karaoke Mix</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pb-1">
              <button
                type="button"
                onClick={() =>
                  setMasterSettings((prev) => ({
                    ...prev,
                    trackChannel: 'original' as TrackAudioChannel,
                    vocalGuideOn: true,
                  }))
                }
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  masterSettings.trackChannel === 'original'
                    ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200'
                    : 'border-slate-800 bg-[#080C18] text-slate-400'
                }`}
              >
                แทร็คต้นฉบับ (Original)
              </button>
              <button
                type="button"
                onClick={() =>
                  setMasterSettings((prev) => ({
                    ...prev,
                    trackChannel: 'instrumental' as TrackAudioChannel,
                    vocalGuideOn: false,
                  }))
                }
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  masterSettings.trackChannel === 'instrumental'
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-800 bg-[#080C18] text-slate-400'
                }`}
              >
                แทร็คคาราโอเกะ / Inst
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {MASTER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setMasterSettings((prev) => ({...prev, preset: p.id}))}
                  className={`p-2 rounded-lg border text-left cursor-pointer ${
                    masterSettings.preset === p.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#080C18] text-slate-300'
                  }`}
                >
                  <div className="text-[11px] font-bold">{p.label}</div>
                  <div className="text-[9px] text-slate-400 truncate">{p.desc}</div>
                </button>
              ))}
            </div>

            {/* Key Transpose & Tempo */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Key Shift (Transpose)</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <button
                    type="button"
                    onClick={() =>
                      setMasterSettings((prev) => ({
                        ...prev,
                        transpose: Math.max(-6, prev.transpose - 1),
                      }))
                    }
                    className="w-7 h-7 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
                  >
                    -1
                  </button>
                  <span className="w-10 text-center font-bold text-amber-300">
                    {masterSettings.transpose >= 0
                      ? `+${masterSettings.transpose}`
                      : masterSettings.transpose}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setMasterSettings((prev) => ({
                        ...prev,
                        transpose: Math.min(6, prev.transpose + 1),
                      }))
                    }
                    className="w-7 h-7 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">Tempo Speed</span>
                <div className="flex items-center gap-1 font-mono text-[11px]">
                  {[0.8, 1.0, 1.2].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setMasterSettings((prev) => ({...prev, tempo: spd}))}
                      className={`px-2 py-1 rounded border cursor-pointer ${
                        Math.abs(masterSettings.tempo - spd) < 0.05
                          ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>Karaoke Vocal Cut (L-R)</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setMasterSettings((prev) => ({
                      ...prev,
                      karaokeVocalCut: !prev.karaokeVocalCut,
                    }))
                  }
                  className={`px-3 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    masterSettings.karaokeVocalCut
                      ? 'bg-fuchsia-500 text-white'
                      : 'bg-slate-900 border border-slate-700 text-slate-300'
                  }`}
                >
                  {masterSettings.karaokeVocalCut ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {activeSong.isUploaded && (
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleExportMasteredWav()}
                className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting ? 'กำลังเรนเดอร์ Master WAV...' : 'Export Mastered WAV'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
