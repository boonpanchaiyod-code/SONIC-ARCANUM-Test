import React, {useEffect, useRef, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  Layers,
  Lock,
  Mic,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {LiveTelemetrySnapshot} from '../audio/liveAudioEngine';
import {HarmonicLayerPeak, RecordedClipItem} from '../audio/types';

interface StudioTelemetryAndClipsPanelProps {
  telemetry: LiveTelemetrySnapshot;
  peakReachedHz: number | null;
  peakReachedLabel: string;
  getMediaStream: () => MediaStream | null;
  onEnsureMicStarted: () => Promise<MediaStream | null>;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StudioTelemetryAndClipsPanel: React.FC<StudioTelemetryAndClipsPanelProps> = ({
  telemetry,
  peakReachedHz,
  peakReachedLabel,
  getMediaStream,
  onEnsureMicStarted,
}) => {
  const [freezeLayers, setFreezeLayers] = useState(false);
  const [frozenLayers, setFrozenLayers] = useState<HarmonicLayerPeak[]>([]);
  const [copiedJson, setCopiedJson] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const [clips, setClips] = useState<RecordedClipItem[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordStartMsRef = useRef<number>(0);
  const clipPeakHzRef = useRef<number | null>(null);
  const clipPeakLabelRef = useRef<string>('—');
  const clipsRef = useRef<RecordedClipItem[]>([]);

  clipsRef.current = clips;

  // Track peak frequency while a recording is active
  useEffect(() => {
    if (!isRecording) return;
    const hz = telemetry.frame.f0Hz;
    if (hz !== null && (clipPeakHzRef.current === null || hz > clipPeakHzRef.current)) {
      clipPeakHzRef.current = hz;
      clipPeakLabelRef.current = telemetry.frame.noteInfo.label;
    }
  }, [isRecording, telemetry.frame.f0Hz, telemetry.frame.noteInfo.label]);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setRecordElapsedSec(Math.max(0, (performance.now() - recordStartMsRef.current) / 1000));
    }, 200);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
    };
  }, []);

  const displayedLayers = freezeLayers ? frozenLayers : telemetry.harmonicLayers;

  const handleToggleFreezeLayers = () => {
    if (!freezeLayers) {
      setFrozenLayers(telemetry.harmonicLayers);
      setFreezeLayers(true);
    } else {
      setFreezeLayers(false);
    }
  };

  const handleCopyJson = async () => {
    const payload = {
      app: 'AURELIA 94K',
      timestampIso: new Date().toISOString(),
      sourceMode: telemetry.sourceMode,
      sampleRateHz: telemetry.sampleRate,
      nyquistHz: telemetry.nyquistHz,
      activeMicLabel: telemetry.activeMicLabel,
      liveFrame: {
        f0Hz: telemetry.frame.f0Hz,
        note: telemetry.frame.noteInfo.label,
        octave: telemetry.frame.noteInfo.octave,
        cents: telemetry.frame.noteInfo.cents,
        dbFS: telemetry.frame.db,
        whistlePurityPct: telemetry.frame.whistlePurity,
        confidence: telemetry.frame.confidence,
        register: telemetry.frame.register.titleEn,
        dbvtsForm: telemetry.frame.dbvtsForm,
      },
      sustainedHold: {
        lockedHz: telemetry.sustainedLock.lockedHz,
        lockedNote: telemetry.sustainedLock.lockedNoteInfo.label,
        lockedDurationMs: telemetry.sustainedLock.lockedDurationMs,
      },
      multiSpeed: telemetry.multiSpeed,
      harmonicLayers: displayedLayers,
      sessionPeak: {
        hz: peakReachedHz,
        note: peakReachedLabel,
      },
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Fallback download if clipboard permission blocked
      const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aurelia-94k-telemetry-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2000);
    }
  };

  const handleToggleRecordClip = async () => {
    setRecorderError(null);
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      setRecorderError('เบราว์เซอร์นี้ไม่รองรับ MediaRecorder สำหรับบันทึกคลิปเสียง');
      return;
    }

    let stream = getMediaStream();
    if (!stream) {
      stream = await onEnsureMicStarted();
    }
    if (!stream) {
      setRecorderError('กรุณาอนุญาตการใช้งานไมโครโฟนก่อนเริ่มอัดคลิปเสียง');
      return;
    }

    try {
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, {mimeType: preferredMime})
        : new MediaRecorder(stream);

      chunksRef.current = [];
      clipPeakHzRef.current = telemetry.frame.f0Hz;
      clipPeakLabelRef.current = telemetry.frame.noteInfo.label;
      recordStartMsRef.current = performance.now();
      setRecordElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, {type: mime});
        const url = URL.createObjectURL(blob);
        const durationSec = Math.max(
          0.1,
          Math.round(((performance.now() - recordStartMsRef.current) / 1000) * 10) / 10
        );
        const now = new Date();
        const timeStr = now.toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });

        setClips((prev) => [
          {
            id: `clip-${Date.now()}`,
            title: `Vocal Take #${prev.length + 1}`,
            createdAtLabel: timeStr,
            durationSec,
            peakHz: clipPeakHzRef.current,
            peakNoteLabel: clipPeakLabelRef.current,
            mimeType: mime,
            url,
            sizeBytes: blob.size,
          },
          ...prev,
        ]);
        setIsRecording(false);
        mediaRecorderRef.current = null;
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch (err) {
      setRecorderError(
        err instanceof Error ? `เริ่มอัดคลิปไม่สำเร็จ: ${err.message}` : 'เริ่มอัดคลิปไม่สำเร็จ'
      );
      setIsRecording(false);
    }
  };

  const handleDeleteClip = (id: string) => {
    setClips((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((c) => c.id !== id);
    });
  };

  const handleClearClips = () => {
    setClips((prev) => {
      prev.forEach((c) => URL.revokeObjectURL(c.url));
      return [];
    });
  };

  const {multiSpeed} = telemetry;

  return (
    <section
      aria-label="Multi-speed capture, harmonic stack, JSON telemetry, and clip recorder"
      className="grid grid-cols-1 xl:grid-cols-12 gap-5"
    >
      {/* Left 7 Cols: 3-Speed Readout + Harmonic Layers + JSON Export */}
      <div className="xl:col-span-7 border border-slate-800 bg-[#0D1119] rounded-lg p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              ตารางจับความถี่ 3 สปีด &amp; เลเยอร์ฮาร์มอนิก (Multi-Speed · 94 kHz)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              แยกดูความไวแบบ Fast (~16 ms), สมดุล Medium (~120 ms) และหน่วงนิ่ง Slow (~350 ms) พร้อมยอดคลื่นซ้อน
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyJson()}
            data-testid="copy-json-telemetry-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/20 text-xs font-medium text-amber-200 transition-colors cursor-pointer"
          >
            {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedJson ? 'คัดลอก JSON แล้ว' : 'คัดลอกค่า JSON'}</span>
          </button>
        </div>

        {/* 3-Speed Readout Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-[#07090E] border border-slate-800 rounded-md p-3">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-rose-300 font-medium">1. กะพริบเร็ว (Fast)</span>
              <span className="text-slate-500">~16 ms</span>
            </div>
            <div
              data-testid="speed-fast-hz"
              className="mt-1.5 text-xl font-mono font-bold text-rose-400 tabular-nums"
            >
              {multiSpeed.fastHz !== null ? `${multiSpeed.fastHz.toFixed(1)} Hz` : '— Hz'}
            </div>
            <div className="mt-0.5 text-xs font-mono text-slate-300">
              โน้ต: <span className="text-slate-100 font-semibold">{multiSpeed.fastLabel}</span>
            </div>
          </div>

          <div className="bg-[#07090E] border border-slate-800 rounded-md p-3">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-amber-300 font-medium">2. สมดุล (Medium)</span>
              <span className="text-slate-500">~120 ms</span>
            </div>
            <div
              data-testid="speed-mid-hz"
              className="mt-1.5 text-xl font-mono font-bold text-amber-300 tabular-nums"
            >
              {multiSpeed.midHz !== null ? `${multiSpeed.midHz.toFixed(1)} Hz` : '— Hz'}
            </div>
            <div className="mt-0.5 text-xs font-mono text-slate-300">
              โน้ต: <span className="text-slate-100 font-semibold">{multiSpeed.midLabel}</span>
            </div>
          </div>

          <div className="bg-[#07090E] border border-slate-800 rounded-md p-3">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-cyan-300 font-medium">3. หน่วงนิ่ง (Slow)</span>
              <span className="text-slate-500">~350 ms</span>
            </div>
            <div
              data-testid="speed-slow-hz"
              className="mt-1.5 text-xl font-mono font-bold text-cyan-300 tabular-nums"
            >
              {multiSpeed.slowHz !== null ? `${multiSpeed.slowHz.toFixed(1)} Hz` : '— Hz'}
            </div>
            <div className="mt-0.5 text-xs font-mono text-slate-300">
              โน้ต: <span className="text-slate-100 font-semibold">{multiSpeed.slowLabel}</span>
            </div>
          </div>
        </div>

        {/* Harmonic Layers Stack */}
        <div className="pt-1">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>ยอดคลื่นฮาร์มอนิกซ้อน (Spectral Peaks)</span>
            </div>
            <button
              type="button"
              onClick={handleToggleFreezeLayers}
              data-testid="freeze-layers-btn"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                freezeLayers
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-slate-100'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>{freezeLayers ? 'แช่แข็งเลเยอร์: เปิด' : 'แช่แข็งเลเยอร์: ปิด'}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead className="border-b border-slate-800 text-[11px] text-slate-400">
                <tr>
                  <th className="py-1.5 pr-2">ชั้น</th>
                  <th className="py-1.5 px-2">โน้ต</th>
                  <th className="py-1.5 px-2">ความถี่ (Hz)</th>
                  <th className="py-1.5 px-2">ระดับ (dB)</th>
                  <th className="py-1.5 pl-2 text-right">ความเข้มสัมพัทธ์</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-200">
                {displayedLayers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-500 font-sans">
                      เปิดไมค์หรือจำลองสัญญาณเพื่อดูเลเยอร์ยอดคลื่นความถี่ซ้อนสูงสุด 4 ชั้น
                    </td>
                  </tr>
                ) : (
                  displayedLayers.map((layer) => (
                    <tr key={`${layer.rank}-${layer.hz}`}>
                      <td className="py-1.5 pr-2 text-slate-400">L{layer.rank}</td>
                      <td className="py-1.5 px-2 font-semibold text-amber-300">{layer.noteLabel}</td>
                      <td className="py-1.5 px-2">{layer.hz.toLocaleString()} Hz</td>
                      <td className="py-1.5 px-2 text-slate-400">{layer.db.toFixed(1)} dB</td>
                      <td className="py-1.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <div className="w-16 h-1.5 bg-slate-900 rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-cyan-400"
                              style={{width: `${layer.relPct}%`}}
                            />
                          </div>
                          <span className="w-9 text-right text-cyan-300">{layer.relPct}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right 5 Cols: Live Vocal Clip Recorder */}
      <div className="xl:col-span-5 border border-slate-800 bg-[#0D1119] rounded-lg p-5 flex flex-col justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
            <div>
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-rose-400" />
                <span>บันทึกคลิปเสียงร้อง (Clip Recorder)</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                อัดคลิปจากไมโครโฟน เก็บสถิติโน้ต/ความถี่สูงสุด และดาวน์โหลดเก็บไว้ฟังย้อนหลัง
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleRecordClip()}
                data-testid="record-clip-btn"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                  isRecording
                    ? 'border-rose-400 bg-rose-600 text-white hover:bg-rose-500'
                    : 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-3 h-3" />
                    <span className="font-mono tabular-nums">
                      หยุดอัด ({formatDuration(recordElapsedSec)})
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>อัดคลิปเสียง</span>
                  </>
                )}
              </button>

              {clips.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearClips}
                  className="text-[11px] text-slate-400 hover:text-rose-300 underline underline-offset-2 cursor-pointer"
                >
                  ล้างคลิป
                </button>
              )}
            </div>
          </div>

          {recorderError && (
            <p
              role="alert"
              className="mt-3 text-xs text-rose-300 bg-rose-950/50 border border-rose-800/60 rounded p-2.5"
            >
              {recorderError}
            </p>
          )}

          <div className="mt-3 space-y-2.5 max-h-64 overflow-y-auto">
            {clips.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-md px-4">
                ยังไม่มีคลิปที่บันทึกไว้ — กด <strong className="text-slate-300">“อัดคลิปเสียง”</strong> เพื่อเปิดไมค์และบันทึกเทคแรก
              </div>
            ) : (
              clips.map((clip) => (
                <div
                  key={clip.id}
                  className="p-3 bg-[#07090E] border border-slate-800 rounded-md space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="font-medium text-slate-100">
                      {clip.title}{' '}
                      <span className="text-slate-500 font-mono text-[11px]">
                        · {clip.createdAtLabel} · {clip.durationSec.toFixed(1)}s
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={clip.url}
                        download={`${clip.title.toLowerCase().replace(/\s+/g, '-')}.webm`}
                        aria-label={`ดาวน์โหลด ${clip.title}`}
                        className="text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 text-[11px]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>ดาวน์โหลด</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDeleteClip(clip.id)}
                        aria-label={`ลบ ${clip.title}`}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-amber-300">
                    Peak:{' '}
                    {clip.peakHz !== null
                      ? `${clip.peakNoteLabel} (${clip.peakHz.toFixed(1)} Hz)`
                      : 'ไม่พบความถี่ร้องชัดเจน'}
                  </div>
                  <audio controls src={clip.url} className="w-full h-8" />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
