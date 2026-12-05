import React, {useEffect, useRef, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Disc3,
  FileAudio,
  Headphones,
  ListMusic,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  KaraokeSongSpec,
  SongNoteBar,
  TimedLyricLine,
  extractNoteTapeFromSamples,
  midiToLabel,
} from '../audio/songTapeCatalog';
import {
  SongTapeAudioPlayer,
  TrackAudioChannel,
  UploadedTrackBufferPair,
} from '../audio/songTapePlayer';
import {ArcanumNotification} from '../game/types';

interface WeSingTrackUploadPageProps {
  a4Ref: number;
  onPublishSong: (
    song: KaraokeSongSpec,
    buffers: UploadedTrackBufferPair,
    navigateTo: 'sing' | 'instrumental'
  ) => void;
  onEmitNotification: (n: Omit<ArcanumNotification, 'id' | 'createdAtMs'>) => void;
}

const DEFAULT_SAMPLE_LYRICS = [
  'แสงดาวส่องผ่านวิหาร Arcanum คืนนี้',
  'ก้าววิ่งข้ามสะพานฟ้าพร้อมเสียงเพลง',
  'ปลดปล่อยพลังเสียงกังวานสู่ C7',
  'ร้องคาราโอเกะให้สุดหัวใจไปด้วยกัน!',
].join('\n');

function extractMonoSamples(buffer: AudioBuffer): Float32Array {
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
  return mono;
}

function buildFallbackSynthNotes(lyrics: TimedLyricLine[], totalSec: number): SongNoteBar[] {
  const scale = [60, 62, 64, 67, 69, 72, 74, 76, 72];
  return lyrics.map((line, idx) => {
    const midi = scale[idx % scale.length];
    const startSec = line.startSec;
    const dur = Math.max(0.6, (line.endSec || startSec + 2.2) - startSec);
    return {
      id: `ws_n_${idx}`,
      startSec,
      durationSec: Math.round(dur * 100) / 100,
      midi,
      noteLabel: midiToLabel(midi),
      lyric: line.text.slice(0, 14),
      chordMidi: [midi - 12, midi - 8, midi - 5],
    };
  });
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

export const WeSingTrackUploadPage: React.FC<WeSingTrackUploadPageProps> = ({
  a4Ref,
  onPublishSong,
  onEmitNotification,
}) => {
  const playerRef = useRef<SongTapeAudioPlayer | null>(null);
  if (!playerRef.current) {
    playerRef.current = new SongTapeAudioPlayer();
  }

  const originalFileRef = useRef<HTMLInputElement | null>(null);
  const instrumentalFileRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState<string>('Arcane Starlight Duet');
  const [artist, setArtist] = useState<string>('SONIC ARCANUM Creator');
  const [bpm, setBpm] = useState<number>(118);
  const [difficulty, setDifficulty] = useState<'Normal' | 'Hard' | 'Whistle'>('Normal');

  const [originalFileName, setOriginalFileName] = useState<string | null>(null);
  const [instrumentalFileName, setInstrumentalFileName] = useState<string | null>(null);
  const [bufferPair, setBufferPair] = useState<UploadedTrackBufferPair>({});
  const [extractedNotes, setExtractedNotes] = useState<SongNoteBar[]>([]);
  const [trackDurationSec, setTrackDurationSec] = useState<number>(18);

  const [previewChannel, setPreviewChannel] = useState<TrackAudioChannel>('original');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);

  const [rawLyricsText, setRawLyricsText] = useState<string>(DEFAULT_SAMPLE_LYRICS);
  const [timedLines, setTimedLines] = useState<TimedLyricLine[]>(() => [
    {id: 'wl_0', text: 'แสงดาวส่องผ่านวิหาร Arcanum คืนนี้', startSec: 0.6, endSec: 4.5},
    {id: 'wl_1', text: 'ก้าววิ่งข้ามสะพานฟ้าพร้อมเสียงเพลง', startSec: 4.5, endSec: 8.8},
    {id: 'wl_2', text: 'ปลดปล่อยพลังเสียงกังวานสู่ C7', startSec: 8.8, endSec: 13.2},
    {id: 'wl_3', text: 'ร้องคาราโอเกะให้สุดหัวใจไปด้วยกัน!', startSec: 13.2, endSec: 18},
  ]);
  const [activeTapIdx, setActiveTapIdx] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Sync preview channel with audio player
  useEffect(() => {
    playerRef.current?.setOptions({trackChannel: previewChannel, vocalGuideOn: true});
  }, [previewChannel]);

  useEffect(() => {
    const p = playerRef.current;
    return () => {
      p?.stop();
    };
  }, []);

  // Poll preview playback position cleanly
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

  const buildPreviewSpec = (): KaraokeSongSpec => {
    const hasUploadedAudio = Boolean(bufferPair.original || bufferPair.instrumental);
    const notes =
      extractedNotes.length > 0
        ? extractedNotes
        : buildFallbackSynthNotes(timedLines, trackDurationSec);
    return {
      id: 'wesing_draft_preview',
      title: title.trim() || 'Untitled WeSing Track',
      artist: artist.trim() || 'Creator',
      subtitle: `${timedLines.length} บรรทัด · ${
        bufferPair.instrumental ? 'Original + Instrumental' : 'Audio + Auto Karaoke'
      }`,
      bpm,
      durationSec: trackDurationSec,
      difficulty,
      accentHex: '#F472B6',
      isUploaded: hasUploadedAudio,
      hasOriginalAudio: Boolean(bufferPair.original) || !hasUploadedAudio,
      hasInstrumentalAudio: true,
      notes,
      lyricsLines: timedLines,
    };
  };

  const handleUploadSlot = async (slot: 'original' | 'instrumental', file: File) => {
    setStatusMessage(`กำลังถอดรหัสไฟล์ ${slot === 'original' ? 'เพลงต้นฉบับ' : 'คาราโอเกะ / Instrumental'}: "${file.name}"...`);
    try {
      const player = playerRef.current!;
      const decoded = await player.decodeAudioFile(file);
      const nextPair: UploadedTrackBufferPair = {
        ...bufferPair,
        [slot]: decoded,
      };
      setBufferPair(nextPair);
      player.setTrackBuffers(nextPair);

      if (slot === 'original') {
        setOriginalFileName(file.name);
        if (title === 'Arcane Starlight Duet') {
          setTitle(file.name.replace(/\.[^.]+$/, ''));
        }
        const mono = extractMonoSamples(decoded);
        const extracted = extractNoteTapeFromSamples(mono, decoded.sampleRate, file.name, a4Ref);
        setExtractedNotes(extracted.notes);
        setTrackDurationSec(Math.max(4, Math.ceil(decoded.duration)));
        setStatusMessage(
          `อัปโหลดเพลงต้นฉบับสำเร็จ! ถอดเทปโน้ตได้ ${extracted.notes.length} แถบ (${Math.round(
            decoded.duration
          )}s)`
        );
      } else {
        setInstrumentalFileName(file.name);
        if (!bufferPair.original) {
          const mono = extractMonoSamples(decoded);
          const extracted = extractNoteTapeFromSamples(mono, decoded.sampleRate, file.name, a4Ref);
          setExtractedNotes(extracted.notes);
          setTrackDurationSec(Math.max(4, Math.ceil(decoded.duration)));
        }
        setPreviewChannel('instrumental');
        setStatusMessage(
          `อัปโหลดแทร็ค Instrumental / คาราโอเกะสำเร็จ! (${Math.round(decoded.duration)}s)`
        );
      }
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? `อ่านไฟล์เสียงไม่สำเร็จ: ${err.message}` : 'เกิดข้อผิดพลาดในการถอดรหัสไฟล์เสียง'
      );
    }
  };

  const handleParseLyrics = () => {
    const cleanLines = rawLyricsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (cleanLines.length === 0) return;

    const span = Math.max(4, trackDurationSec - 0.6) / cleanLines.length;
    const mapped: TimedLyricLine[] = cleanLines.map((text, idx) => ({
      id: `wl_${idx}_${Date.now()}`,
      text,
      startSec: Math.round((0.5 + idx * span) * 100) / 100,
      endSec: Math.round((0.5 + (idx + 1) * span) * 100) / 100,
    }));
    setTimedLines(mapped);
    setActiveTapIdx(0);
    setStatusMessage(`แบ่งเนื้อเพลง ${mapped.length} บรรทัดเรียบร้อย — กดเล่นแล้ว "เคาะเวลา" เพื่อซิงก์ได้ทันที`);
  };

  const handleAutoSpreadTiming = () => {
    if (timedLines.length === 0) return;
    const span = Math.max(4, trackDurationSec - 0.8) / timedLines.length;
    setTimedLines((prev) =>
      prev.map((line, idx) => ({
        ...line,
        startSec: Math.round((0.5 + idx * span) * 100) / 100,
        endSec: Math.round((0.5 + (idx + 1) * span) * 100) / 100,
      }))
    );
    setActiveTapIdx(0);
    setStatusMessage('กระจายเวลาทุกบรรทัดอัตโนมัติตามความยาวเพลงแล้ว');
  };

  const handleTogglePreviewPlay = () => {
    const player = playerRef.current!;
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      const spec = buildPreviewSpec();
      const startAt = currentTimeSec >= spec.durationSec - 0.15 ? 0 : currentTimeSec;
      player.play(spec, startAt, bufferPair);
      setIsPlaying(true);
    }
  };

  const handleRestartPreview = () => {
    const player = playerRef.current!;
    player.stop();
    const spec = buildPreviewSpec();
    player.play(spec, 0, bufferPair);
    setIsPlaying(true);
    setCurrentTimeSec(0);
    setActiveTapIdx(0);
  };

  const handleTapSyncCurrentLine = () => {
    if (timedLines.length === 0) return;
    const idx = Math.max(0, Math.min(timedLines.length - 1, activeTapIdx));
    const stamp = Math.round(currentTimeSec * 100) / 100;

    setTimedLines((prev) =>
      prev.map((line, i) => {
        if (i === idx - 1) {
          return {...line, endSec: Math.max(line.startSec + 0.3, stamp)};
        }
        if (i === idx) {
          return {
            ...line,
            startSec: stamp,
            endSec: Math.max(stamp + 1.5, line.endSec),
          };
        }
        return line;
      })
    );

    if (idx < timedLines.length - 1) {
      setActiveTapIdx(idx + 1);
    }
  };

  const handleNudgeLineTime = (idx: number, deltaSec: number) => {
    setTimedLines((prev) =>
      prev.map((line, i) => {
        if (i !== idx) return line;
        const nextStart = Math.max(0, Math.round((line.startSec + deltaSec) * 100) / 100);
        return {
          ...line,
          startSec: nextStart,
          endSec: Math.max(nextStart + 0.5, line.endSec),
        };
      })
    );
  };

  const handlePublish = (targetPage: 'sing' | 'instrumental') => {
    playerRef.current?.stop();
    setIsPlaying(false);

    const hasUploadedAudio = Boolean(bufferPair.original || bufferPair.instrumental);
    const sortedLines = [...timedLines].sort((a, b) => a.startSec - b.startSec);
    const finalizedLines = sortedLines.map((line, idx) => {
      const next = sortedLines[idx + 1];
      return {
        ...line,
        endSec: next ? Math.max(line.startSec + 0.4, next.startSec) : trackDurationSec,
      };
    });

    const notes =
      extractedNotes.length > 0
        ? extractedNotes.map((bar) => {
            const matchedLine = finalizedLines.find(
              (l) => bar.startSec >= l.startSec && bar.startSec < l.endSec
            );
            return matchedLine ? {...bar, lyric: matchedLine.text.slice(0, 14)} : bar;
          })
        : buildFallbackSynthNotes(finalizedLines, trackDurationSec);

    const songId = `wesing_${Date.now()}`;
    const spec: KaraokeSongSpec = {
      id: songId,
      title: title.trim() || 'WeSing Custom Track',
      artist: artist.trim() || 'Creator',
      subtitle: `${finalizedLines.length} บรรทัด · ${
        bufferPair.instrumental
          ? 'Original + Instrumental แยก'
          : bufferPair.original
          ? 'Original + AI Karaoke Cut'
          : 'WeSing Demo Backing'
      }`,
      bpm: Math.max(60, Math.min(220, bpm)),
      durationSec: trackDurationSec,
      difficulty,
      accentHex: targetPage === 'instrumental' ? '#22D3EE' : '#F472B6',
      isUploaded: hasUploadedAudio,
      hasOriginalAudio: Boolean(bufferPair.original) || !hasUploadedAudio,
      hasInstrumentalAudio: Boolean(bufferPair.instrumental) || true,
      audioKey: songId,
      notes,
      lyricsLines: finalizedLines,
    };

    onPublishSong(spec, bufferPair, targetPage);
    onEmitNotification({
      tier: 'VIP_BROADCAST',
      senderName: spec.artist,
      badgeText: targetPage === 'instrumental' ? 'INSTRUMENTAL READY' : 'WESING PUBLISHED',
      title: `ส่งเพลง "${spec.title}" เข้าสู่${
        targetPage === 'instrumental' ? 'หน้า Instrumental แยก' : 'หน้าเล่นเพลง & เทปโน้ต'
      }`,
      message: `${finalizedLines.length} บรรทัดซิงก์เวลา · ${notes.length} แถบเทปโน้ต`,
      rewardGold: 150,
      rewardGems: 5,
    });
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="p-4 rounded-xl border border-slate-800 bg-[#0B101D] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <ListMusic className="w-5 h-5 text-fuchsia-400" />
            <span>WeSing Track Upload &amp; Lyric Time-Sync Studio</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            อัปโหลดแทร็คเพลงต้นฉบับ + คาราโอเกะ/Instrumental แยก ใส่ชื่อเพลง เนื้อร้อง และเคาะเวลาแบบ WeSing ก่อนส่งเข้าหน้าเพลงหรือหน้า Instrumental แยก
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handlePublish('sing')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-fuchsia-500 text-slate-950 font-black text-xs hover:brightness-105 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>ส่งเข้าหน้าเพลง (เทปโน้ต)</span>
          </button>
          <button
            type="button"
            onClick={() => handlePublish('instrumental')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs cursor-pointer"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>ส่งเข้าหน้า Instrumental แยก</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="px-4 py-2.5 rounded-lg border border-cyan-500/40 bg-cyan-950/30 text-xs text-cyan-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Track Details + Dual File Slots + Lyrics Editor */}
        <div className="lg:col-span-5 space-y-4">
          {/* Metadata Form */}
          <div className="p-4 rounded-xl border border-slate-800 bg-[#0B101D] space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>1. ข้อมูลแทร็คเพลง (Track Info)</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1" htmlFor="wesing-title">
                  ชื่อเพลง (Song Title)
                </label>
                <input
                  id="wesing-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="กรอกชื่อเพลง..."
                  className="w-full px-3 py-2 rounded-lg bg-[#070A15] border border-slate-700 text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1" htmlFor="wesing-artist">
                    ศิลปิน / Creator
                  </label>
                  <input
                    id="wesing-artist"
                    type="text"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    placeholder="ชื่อศิลปิน..."
                    className="w-full px-3 py-2 rounded-lg bg-[#070A15] border border-slate-700 text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1" htmlFor="wesing-bpm">
                      BPM
                    </label>
                    <input
                      id="wesing-bpm"
                      type="number"
                      min={60}
                      max={220}
                      value={bpm}
                      onChange={(e) => setBpm(Number(e.target.value) || 120)}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#070A15] border border-slate-700 text-white font-mono focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1" htmlFor="wesing-diff">
                      ระดับ
                    </label>
                    <select
                      id="wesing-diff"
                      value={difficulty}
                      onChange={(e) =>
                        setDifficulty(e.target.value as 'Normal' | 'Hard' | 'Whistle')
                      }
                      className="w-full px-2 py-2 rounded-lg bg-[#070A15] border border-slate-700 text-white focus:border-cyan-400 focus:outline-none"
                    >
                      <option value="Normal">Normal</option>
                      <option value="Hard">Hard</option>
                      <option value="Whistle">Whistle</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dual Audio Upload Slots */}
          <div className="p-4 rounded-xl border border-slate-800 bg-[#0B101D] space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <FileAudio className="w-3.5 h-3.5" />
              <span>2. อัปโหลดไฟล์เสียงต้นฉบับ &amp; คาราโอเกะ (Dual Audio)</span>
            </div>

            <input
              ref={originalFileRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUploadSlot('original', file);
                e.target.value = '';
              }}
            />
            <input
              ref={instrumentalFileRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUploadSlot('instrumental', file);
                e.target.value = '';
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => originalFileRef.current?.click()}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  originalFileName
                    ? 'border-fuchsia-400 bg-fuchsia-500/10'
                    : 'border-slate-700 bg-[#070A15] hover:border-fuchsia-400'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-fuchsia-300">
                  <Upload className="w-3.5 h-3.5" />
                  <span>เพลงต้นฉบับ (Original)</span>
                </div>
                <div className="text-[11px] text-slate-300 truncate mt-1">
                  {originalFileName ?? 'เลือกไฟล์ MP3 / WAV / M4A'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => instrumentalFileRef.current?.click()}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  instrumentalFileName
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-700 bg-[#070A15] hover:border-cyan-400'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                  <Disc3 className="w-3.5 h-3.5" />
                  <span>คาราโอเกะ / Instrumental</span>
                </div>
                <div className="text-[11px] text-slate-300 truncate mt-1">
                  {instrumentalFileName ?? 'อัปโหลดดนตรีแยก (หรือใช้ AI Vocal Cut)'}
                </div>
              </button>
            </div>
          </div>

          {/* Lyrics Text Input */}
          <div className="p-4 rounded-xl border border-slate-800 bg-[#0B101D] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <Music2 className="w-3.5 h-3.5" />
                <span>3. เนื้อเพลง (แบ่ง 1 บรรทัดต่อท่อนร้อง)</span>
              </span>
              <button
                type="button"
                onClick={handleParseLyrics}
                className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] cursor-pointer"
              >
                อัปเดตบรรทัดเนื้อเพลง
              </button>
            </div>

            <textarea
              rows={6}
              value={rawLyricsText}
              onChange={(e) => setRawLyricsText(e.target.value)}
              placeholder="วางเนื้อเพลงทีละบรรทัด..."
              className="w-full px-3 py-2 rounded-lg bg-[#070A15] border border-slate-700 text-xs text-slate-100 leading-relaxed focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Right Column: WeSing Interactive Time Tapper & Audio Preview */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 rounded-xl border border-fuchsia-500/30 bg-[#0B101F] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>4. เคาะเวลาซิงก์เนื้อเพลงแบบ WeSing (Live Beat Tapper)</span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPreviewChannel('original')}
                  className={`px-2.5 py-1 rounded font-bold border cursor-pointer ${
                    previewChannel === 'original'
                      ? 'bg-fuchsia-500 border-fuchsia-400 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  ฟังต้นฉบับ
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewChannel('instrumental')}
                  className={`px-2.5 py-1 rounded font-bold border cursor-pointer ${
                    previewChannel === 'instrumental'
                      ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  ฟัง Instrumental
                </button>
              </div>
            </div>

            {/* Transport + Seek */}
            <div className="p-3 rounded-lg bg-[#070A16] border border-slate-800 flex items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePreviewPlay}
                className="w-10 h-10 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-slate-950" />}
              </button>
              <button
                type="button"
                onClick={handleRestartPreview}
                className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Restart Preview"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <div className="flex-1 space-y-1">
                <input
                  type="range"
                  min={0}
                  max={trackDurationSec}
                  step={0.05}
                  value={currentTimeSec}
                  onChange={(e) => {
                    const sec = Number(e.target.value);
                    setCurrentTimeSec(sec);
                    if (isPlaying) {
                      playerRef.current?.play(buildPreviewSpec(), sec, bufferPair);
                    }
                  }}
                  className="w-full accent-fuchsia-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>{formatClock(currentTimeSec)}</span>
                  <span>{formatClock(trackDurationSec)}</span>
                </div>
              </div>
            </div>

            {/* Big WeSing Tap Sync Pad */}
            <div className="p-4 rounded-xl border border-amber-400/40 bg-gradient-to-r from-[#1A112A] via-[#121633] to-[#0C1D35] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-amber-300 font-bold">
                  บรรทัดเป้าหมาย #{activeTapIdx + 1} / {timedLines.length}
                </span>
                <button
                  type="button"
                  onClick={handleAutoSpreadTiming}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-cyan-300 text-[11px] hover:border-cyan-400 cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>จัดเวลาอัตโนมัติ (Auto-Spread)</span>
                </button>
              </div>

              <div className="p-3 rounded-lg bg-[#070A14]/90 border border-slate-800 space-y-1">
                <div className="text-sm font-extrabold text-white">
                  {timedLines[activeTapIdx]?.text ?? '— กรุณากรอกเนื้อเพลง —'}
                </div>
                <div className="text-[11px] text-slate-400">
                  ถัดไป: {timedLines[activeTapIdx + 1]?.text ?? 'ท่อนสุดท้าย'}
                </div>
              </div>

              <button
                type="button"
                onClick={handleTapSyncCurrentLine}
                onKeyDown={(e) => {
                  if (e.code === 'Space') {
                    e.preventDefault();
                    handleTapSyncCurrentLine();
                  }
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 via-fuchsia-500 to-cyan-400 text-slate-950 font-black text-sm shadow-lg hover:brightness-105 cursor-pointer"
              >
                เคาะเวลาเริ่มท่อนนี้ ({formatClock(currentTimeSec)}) · TAP SYNC
              </button>
            </div>

            {/* Timestamped Lyrics Timeline List */}
            <div className="space-y-1.5 max-h-[270px] overflow-y-auto pr-1">
              {timedLines.map((line, idx) => {
                const isTarget = idx === activeTapIdx;
                const isSingingNow =
                  currentTimeSec >= line.startSec && currentTimeSec < line.endSec;
                return (
                  <div
                    key={line.id}
                    onClick={() => setActiveTapIdx(idx)}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-3 text-xs cursor-pointer transition-colors ${
                      isSingingNow
                        ? 'border-amber-400 bg-amber-400/15'
                        : isTarget
                        ? 'border-fuchsia-400 bg-fuchsia-500/15'
                        : 'border-slate-800 bg-[#070A15] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 text-cyan-300 shrink-0">
                        {formatClock(line.startSec)}
                      </span>
                      <span className="font-medium text-slate-100 truncate">{line.text}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNudgeLineTime(idx, -0.2);
                        }}
                        className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                      >
                        -0.2s
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNudgeLineTime(idx, 0.2);
                        }}
                        className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                      >
                        +0.2s
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
