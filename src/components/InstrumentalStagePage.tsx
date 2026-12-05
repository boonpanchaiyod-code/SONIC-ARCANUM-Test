import React, {useEffect, useRef, useState} from 'react';
import {
  Disc3,
  Download,
  Headphones,
  ListMusic,
  Mic,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import {KaraokeSongSpec, extractNoteTapeFromSamples} from '../audio/songTapeCatalog';
import {
  DEFAULT_MASTER_SETTINGS,
  MasterChainSettings,
  MasterPresetId,
  SongTapeAudioPlayer,
  TrackAudioChannel,
  UploadedTrackBufferPair,
} from '../audio/songTapePlayer';
import {ArcanumNotification} from '../game/types';

interface InstrumentalStagePageProps {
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
  onOpenUploadStudio: () => void;
  onOpenSingStudio: () => void;
  onEmitNotification: (n: Omit<ArcanumNotification, 'id' | 'createdAtMs'>) => void;
}

const MASTER_PRESETS: {id: MasterPresetId; label: string; desc: string}[] = [
  {id: 'starmaker_stage', label: 'StarMaker Stage', desc: 'มิติเวทีร้องคาราโอเกะ'},
  {id: 'creator_warm', label: 'Creator Warm', desc: 'เบสแน่นกลมกล่อม'},
  {id: 'clarity_bright', label: 'Clarity Air', desc: 'เสียงดนตรีใสกว้าง'},
  {id: 'original', label: 'Pure Bypass', desc: 'ต้นฉบับไม่ปรุงแต่ง'},
];

export const InstrumentalStagePage: React.FC<InstrumentalStagePageProps> = ({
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
  onOpenUploadStudio,
  onOpenSingStudio,
  onEmitNotification,
}) => {
  const playerRef = useRef<SongTapeAudioPlayer | null>(null);
  if (!playerRef.current) {
    playerRef.current = new SongTapeAudioPlayer();
  }

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSong = songs.find((s) => s.id === selectedSongId) ?? songs[0];
  const activeBuffers = uploadedBuffersMap[activeSong.audioKey ?? activeSong.id] ?? {};

  const [settings, setSettings] = useState<MasterChainSettings>(() => ({
    ...DEFAULT_MASTER_SETTINGS,
    preset: 'starmaker_stage',
    trackChannel: 'instrumental',
    vocalGuideOn: false,
  }));
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  useEffect(() => {
    playerRef.current?.setOptions(settings);
  }, [settings]);

  useEffect(() => {
    const p = playerRef.current;
    return () => {
      p?.stop();
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = playerRef.current!;
      setIsPlaying(p.getIsPlaying());
      setCurrentTimeSec(p.getCurrentTimeSec());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleSelectSong = (song: KaraokeSongSpec) => {
    playerRef.current?.stop();
    onSelectSongId(song.id);
    setIsPlaying(false);
    setCurrentTimeSec(0);
  };

  const handleTogglePlay = () => {
    const p = playerRef.current!;
    if (isPlaying) {
      p.pause();
      setIsPlaying(false);
    } else {
      const startAt = currentTimeSec >= activeSong.durationSec - 0.15 ? 0 : currentTimeSec;
      p.play(activeSong, startAt, activeBuffers);
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    const p = playerRef.current!;
    p.stop();
    p.play(activeSong, 0, activeBuffers);
    setIsPlaying(true);
    setCurrentTimeSec(0);
  };

  const handleQuickUploadInstrumental = async (file: File) => {
    setUploadMsg(`กำลังโหลดแทร็ค Instrumental "${file.name}"...`);
    try {
      const p = playerRef.current!;
      const decoded = await p.decodeAudioFile(file);
      const ch0 = decoded.getChannelData(0);
      const mono = new Float32Array(ch0.length);
      if (decoded.numberOfChannels >= 2) {
        const ch1 = decoded.getChannelData(1);
        for (let i = 0; i < ch0.length; i++) mono[i] = (ch0[i] + ch1[i]) * 0.5;
      } else {
        mono.set(ch0);
      }

      const extracted = extractNoteTapeFromSamples(mono, decoded.sampleRate, file.name, a4Ref);
      const songId = `inst_${Date.now()}`;
      const newSong: KaraokeSongSpec = {
        ...extracted,
        id: songId,
        audioKey: songId,
        artist: 'Instrumental Backing Upload',
        subtitle: `Dedicated Instrumental (${Math.round(decoded.duration)}s)`,
        accentHex: '#22D3EE',
        hasOriginalAudio: false,
        hasInstrumentalAudio: true,
        lyricsLines: [
          {
            id: `${songId}_l0`,
            text: `กำลังเล่นแทร็ค Instrumental: ${extracted.title}`,
            startSec: 0,
            endSec: Math.max(4, Math.ceil(decoded.duration)),
          },
        ],
      };

      const pair: UploadedTrackBufferPair = {instrumental: decoded};
      onAddUploadedSong(newSong, pair);
      setSettings((prev) => ({...prev, trackChannel: 'instrumental'}));
      p.play(newSong, 0, pair);
      setIsPlaying(true);
      setUploadMsg(`อัปโหลด Instrumental "${newSong.title}" สำเร็จ และเริ่มเล่นแล้ว`);
      onEmitNotification({
        tier: 'DISCOVERY',
        senderName: 'Instrumental Stage',
        badgeText: 'BACKING TRACK',
        title: `เล่น Instrumental "${newSong.title}"`,
        message: 'เปิดใช้งาน Stage Backing + AI Creator Mastering EQ',
        rewardGold: 100,
      });
    } catch (err) {
      setUploadMsg(
        err instanceof Error ? `อ่านไฟล์ไม่สำเร็จ: ${err.message}` : 'อัปโหลด Instrumental ไม่สำเร็จ'
      );
    }
  };

  const handleExportWav = async () => {
    if (!activeSong.isUploaded) return;
    setIsExporting(true);
    try {
      const blob = await playerRef.current!.exportMasteredWav(activeBuffers);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeSong.title}_${settings.trackChannel}_Master.wav`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  const lyrics = activeSong.lyricsLines ?? [];
  const activeLineIdx = lyrics.findIndex(
    (l) => currentTimeSec >= l.startSec && currentTimeSec < l.endSec
  );
  const currentLine = activeLineIdx >= 0 ? lyrics[activeLineIdx] : lyrics[0];
  const linePct =
    currentLine && currentLine.endSec > currentLine.startSec
      ? Math.max(
          0,
          Math.min(
            100,
            ((currentTimeSec - currentLine.startSec) /
              (currentLine.endSec - currentLine.startSec)) *
              100
          )
        )
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="p-4 rounded-xl border border-cyan-500/30 bg-[#0A1020] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Headphones className="w-5 h-5 text-cyan-400" />
            <span>Dedicated Instrumental &amp; Backing Karaoke Stage</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            หน้าเล่น Instrumental แยกสำหรับร้องสด · ซิงก์เนื้อเพลง WeSing แบบเต็มจอ · สลับต้นฉบับ / คาราโอเกะ / Auto L-R Vocal Cut
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleQuickUploadInstrumental(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>อัปโหลด Instrumental</span>
          </button>
          <button
            type="button"
            onClick={onOpenUploadStudio}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-fuchsia-400/60 text-fuchsia-200 font-bold text-xs hover:bg-fuchsia-500/15 cursor-pointer"
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>หน้าใส่ชื่อ+เนื้อ+เคาะเวลา WeSing</span>
          </button>
          <button
            type="button"
            onClick={onOpenSingStudio}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-bold text-xs hover:border-amber-400 cursor-pointer"
          >
            <Music className="w-3.5 h-3.5 text-amber-300" />
            <span>เปิดหน้าเทปโน้ต</span>
          </button>
        </div>
      </div>

      {uploadMsg && (
        <div className="px-4 py-2.5 rounded-lg border border-cyan-500/40 bg-cyan-950/30 text-xs text-cyan-200">
          {uploadMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Instrumental Stage & WeSing Synced Teleprompter */}
        <div className="lg:col-span-8 space-y-4">
          <div className="p-6 rounded-2xl border border-cyan-500/30 bg-gradient-to-b from-[#0C142B] via-[#090D1D] to-[#060914] space-y-6">
            {/* Song Title & Mode Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-600 text-slate-950 flex items-center justify-center shrink-0">
                  <Disc3 className={`w-6 h-6 ${isPlaying ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <div className="text-base font-extrabold text-white">{activeSong.title}</div>
                  <div className="text-xs text-cyan-300/80">
                    {activeSong.artist} · {activeSong.bpm} BPM
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 bg-[#070B16] p-1 rounded-lg border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      trackChannel: 'instrumental' as TrackAudioChannel,
                      vocalGuideOn: false,
                    }))
                  }
                  className={`px-3 py-1.5 rounded-md font-bold cursor-pointer ${
                    settings.trackChannel === 'instrumental'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Instrumental (ไม่มีเสียงร้อง)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      trackChannel: 'original' as TrackAudioChannel,
                      vocalGuideOn: true,
                    }))
                  }
                  className={`px-3 py-1.5 rounded-md font-bold cursor-pointer ${
                    settings.trackChannel === 'original'
                      ? 'bg-fuchsia-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  ต้นฉบับ (Original)
                </button>
              </div>
            </div>

            {/* Teleprompter Lyrics Display */}
            <div className="min-h-[210px] p-5 rounded-xl border border-slate-800/90 bg-[#060812]/90 flex flex-col justify-center items-center text-center space-y-4">
              {lyrics.length === 0 ? (
                <div className="text-sm text-slate-400">
                  ยังไม่มีเนื้อเพลงซิงก์เวลาสำหรับเพลงนี้ — กด &quot;หน้าใส่ชื่อ+เนื้อ+เคาะเวลา WeSing&quot; เพื่อสร้างได้เลย
                </div>
              ) : (
                <>
                  {activeLineIdx > 0 && (
                    <div className="text-xs text-slate-500 font-medium">
                      {lyrics[activeLineIdx - 1].text}
                    </div>
                  )}

                  <div className="w-full max-w-xl space-y-2">
                    <div className="text-xl sm:text-2xl font-black tracking-tight text-amber-300">
                      {currentLine?.text ?? lyrics[0].text}
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 via-fuchsia-400 to-cyan-400 transition-all duration-100"
                        style={{width: `${linePct}%`}}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    {lyrics
                      .slice(Math.max(1, activeLineIdx + 1), Math.max(1, activeLineIdx + 1) + 2)
                      .map((nextL) => (
                        <div key={nextL.id} className="text-sm text-slate-300/80 font-medium">
                          {nextL.text}
                        </div>
                      ))}
                  </div>
                </>
              )}
            </div>

            {/* Live Vocal Mic Feedback Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#080C19] border border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <Mic className={`w-4 h-4 ${isMicActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span className="text-slate-300">โน้ตเสียงร้องสดของคุณ:</span>
                <span className="font-mono font-bold text-cyan-300">
                  {detectedNoteLabel} {detectedHz ? `(${detectedHz.toFixed(1)} Hz)` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleMic}
                className={`px-3 py-1 rounded font-bold cursor-pointer ${
                  isMicActive
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                }`}
              >
                {isMicActive ? 'ปิดไมโครโฟน' : 'เปิดไมค์ร้องคลอ'}
              </button>
            </div>

            {/* Transport + Seek */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="w-11 h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-slate-950" />}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Restart"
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
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>{currentTimeSec.toFixed(1)}s</span>
                  <span>{activeSong.durationSec.toFixed(1)}s</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Song Picker + Mastering EQ */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-3.5 rounded-xl border border-slate-800 bg-[#0B101D] space-y-2.5">
            <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>รายการ Instrumental &amp; คาราโอเกะ ({songs.length})</span>
            </div>
            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {songs.map((s) => {
                const selected = s.id === activeSong.id;
                const bufs = uploadedBuffersMap[s.audioKey ?? s.id];
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSong(s)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-400 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#080C18] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{s.title}</span>
                      <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                        {bufs?.instrumental
                          ? 'INST FILE'
                          : s.isUploaded
                          ? 'VOCAL CUT'
                          : s.difficulty}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{s.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-800 bg-[#0B101D] space-y-3">
            <div className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              <span>Stage Backing Master EQ &amp; Key</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {MASTER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSettings((prev) => ({...prev, preset: p.id}))}
                  className={`p-2 rounded-lg border text-left cursor-pointer ${
                    settings.preset === p.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#080C18] text-slate-300'
                  }`}
                >
                  <div className="text-[11px] font-bold">{p.label}</div>
                  <div className="text-[9px] text-slate-400 truncate">{p.desc}</div>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">ปรับคีย์ (Key Shift)</span>
              <div className="flex items-center gap-1.5 font-mono">
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      transpose: Math.max(-6, prev.transpose - 1),
                    }))
                  }
                  className="w-7 h-7 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  -1
                </button>
                <span className="w-9 text-center font-bold text-amber-300">
                  {settings.transpose >= 0 ? `+${settings.transpose}` : settings.transpose}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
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

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">จังหวะ (Tempo)</span>
              <div className="flex items-center gap-1 font-mono text-[11px]">
                {[0.8, 1.0, 1.2].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setSettings((prev) => ({...prev, tempo: spd}))}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      Math.abs(settings.tempo - spd) < 0.05
                        ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            {activeSong.isUploaded && (
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleExportWav()}
                className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting ? 'กำลัง Export...' : 'Export Instrumental Master WAV'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
