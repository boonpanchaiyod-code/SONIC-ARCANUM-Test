import React, {useState} from 'react';
import {Download, FileAudio, GitBranch, Play} from 'lucide-react';
import {
  analyzeAudioBufferTimeSlices,
  generateSyntheticTestBuffer,
  parseWavBuffer,
} from '../audio/acoustics';
import {TimeSliceSummary} from '../audio/types';

interface TimeSlicedLabDrawerProps {
  a4Ref: number;
  noiseGateDb: number;
  onSendToBloomLab?: (summary: TimeSliceSummary) => void;
}

export const TimeSlicedLabDrawer: React.FC<TimeSlicedLabDrawerProps> = ({
  a4Ref,
  noiseGateDb,
  onSendToBloomLab,
}) => {
  const [windowSec, setWindowSec] = useState<number>(0.25);
  const [summary, setSummary] = useState<TimeSliceSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const runPresetBuffer = (preset: 'whistle_sweep' | 'octave_ladder' | 'ultrasonic_harmonic') => {
    setError(null);
    const sr = 48000;
    const buf = generateSyntheticTestBuffer(preset, sr);
    const names = {
      whistle_sweep: 'Studio Benchmark: Whistle Sweep (C6–G7)',
      octave_ladder: 'Studio Benchmark: Octave Ladder (C2–C8)',
      ultrasonic_harmonic: 'Studio Benchmark: Whistle Harmonic Stack (C6)',
    };
    const res = analyzeAudioBufferTimeSlices(buf, sr, {
      sourceName: names[preset],
      windowSec,
      maxWindows: 120,
      a4Ref,
      noiseGateDb,
    });
    setSummary(res);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsLoading(true);

    try {
      const arrayBuf = await file.arrayBuffer();
      if (file.name.toLowerCase().endsWith('.wav')) {
        const parsed = parseWavBuffer(arrayBuf);
        const res = analyzeAudioBufferTimeSlices(parsed.samples, parsed.sampleRate, {
          sourceName: file.name,
          channels: parsed.channels,
          windowSec,
          maxWindows: 120,
          a4Ref,
          noiseGateDb,
        });
        setSummary(res);
      } else {
        const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        const ch0 = decoded.getChannelData(0);
        const res = analyzeAudioBufferTimeSlices(ch0, decoded.sampleRate, {
          sourceName: file.name,
          channels: decoded.numberOfChannels,
          windowSec,
          maxWindows: 120,
          a4Ref,
          noiseGateDb,
        });
        await ctx.close();
        setSummary(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์เสียงนี้ได้');
    } finally {
      setIsLoading(false);
    }
  };

  const exportJson = () => {
    if (!summary) return;
    const blob = new Blob([JSON.stringify(summary, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurelia-94k-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Time-sliced audio laboratory"
      className="border border-slate-800 bg-[#0D1119] rounded-lg p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            แล็บวิเคราะห์ไฟล์เสียงแบบแบ่งช่วงเวลา (Time-Sliced Audio Lab &amp; DBVTS Mapper)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            อัปโหลดไฟล์ .WAV / .MP3 / .OGG หรือรันชุดทดสอบมาตรฐานเพื่อวัดค่า F0, โน้ต, อ็อกเทฟ, dBFS และระดับ Resonance ทีละเฟรมเวลา
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs">
            <label htmlFor="slice-window-select" className="text-slate-400">
              Window:
            </label>
            <select
              id="slice-window-select"
              value={windowSec}
              onChange={(e) => setWindowSec(Number(e.target.value))}
              className="bg-slate-900 border border-slate-800 rounded px-2 py-1.5 text-xs font-mono text-slate-200 cursor-pointer"
            >
              <option value={0.1}>0.10 s</option>
              <option value={0.25}>0.25 s</option>
              <option value={0.5}>0.50 s</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 rounded-md cursor-pointer transition-colors">
            <FileAudio className="w-3.5 h-3.5" />
            <span>{isLoading ? 'กำลังวิเคราะห์...' : 'อัปโหลดไฟล์เสียง'}</span>
            <input
              type="file"
              accept=".wav,.mp3,.ogg,.m4a,audio/*"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>

          {summary && onSendToBloomLab && (
            <button
              type="button"
              onClick={() => onSendToBloomLab(summary)}
              data-testid="send-to-bloom-lab-btn"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-cyan-400/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 rounded-md cursor-pointer transition-colors"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>ส่งผลเข้า Bloom Lab</span>
            </button>
          )}

          {summary && (
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          )}
        </div>
      </div>

      {/* Benchmark Buttons */}
      <div className="flex flex-wrap items-center gap-2 py-3 border-b border-slate-800/70">
        <span className="text-xs text-slate-400 mr-1">ทดสอบด้วยชุดเสียงตัวอย่าง:</span>
        <button
          type="button"
          onClick={() => runPresetBuffer('whistle_sweep')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 rounded cursor-pointer"
        >
          <Play className="w-3 h-3" />
          <span>Whistle Sweep (C6–G7)</span>
        </button>
        <button
          type="button"
          onClick={() => runPresetBuffer('octave_ladder')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 rounded cursor-pointer"
        >
          <Play className="w-3 h-3" />
          <span>Octave Ladder (C2–C8)</span>
        </button>
        <button
          type="button"
          onClick={() => runPresetBuffer('ultrasonic_harmonic')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded cursor-pointer"
        >
          <Play className="w-3 h-3" />
          <span>Whistle Harmonic Stack (C6)</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-4 p-3 text-xs text-rose-300 bg-rose-950/50 border border-rose-800/70 rounded">
          {error}
        </div>
      )}

      {!summary ? (
        <div className="py-10 text-center text-xs text-slate-400">
          ยังไม่มีผลวิเคราะห์ไฟล์เสียง — เลือกอัปโหลดไฟล์ .WAV/.MP3 หรือกดชุดทดสอบตัวอย่างด้านบนเพื่อดูผลทีละช่วงเวลา
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 font-mono tabular-nums">
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded">
              <div className="text-[10px] uppercase text-slate-500">ความยาว / Windows</div>
              <div className="mt-1 text-sm font-semibold text-slate-100">
                {summary.durationSec}s · {summary.windowsTested}
              </div>
            </div>
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded">
              <div className="text-[10px] uppercase text-slate-500">Sample Rate</div>
              <div className="mt-1 text-sm font-semibold text-slate-100">
                {(summary.sampleRate / 1000).toFixed(1)} kHz
              </div>
            </div>
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded">
              <div className="text-[10px] uppercase text-slate-500">F0 ต่ำสุด – สูงสุด</div>
              <div className="mt-1 text-sm font-semibold text-amber-300">
                {summary.minF0Hz ? `${summary.minF0Hz.toFixed(0)}–${summary.maxF0Hz?.toFixed(0)} Hz` : '—'}
              </div>
            </div>
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded">
              <div className="text-[10px] uppercase text-slate-500">Peak / Avg dBFS</div>
              <div className="mt-1 text-sm font-semibold text-slate-100">
                {summary.peakDb.toFixed(1)} / {summary.avgDb.toFixed(1)}
              </div>
            </div>
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded">
              <div className="text-[10px] uppercase text-slate-500">Max Whistle Purity</div>
              <div className="mt-1 text-sm font-semibold text-cyan-300">
                {summary.maxWhistlePurity}%
              </div>
            </div>
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded">
              <div className="text-[10px] uppercase text-slate-500">Dominant Tier</div>
              <div className="mt-1 text-sm font-semibold text-amber-300 truncate">
                {summary.dominantForm.code} · {summary.dominantForm.name}
              </div>
            </div>
          </div>

          {summary.safetyWarnings.length > 0 && (
            <div className="p-2.5 bg-rose-950/40 border border-rose-800/60 rounded text-xs text-rose-300 font-mono">
              {summary.safetyWarnings[0]}
            </div>
          )}

          {/* Frame-by-Frame Table */}
          <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-800 rounded">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 text-[11px] text-slate-400">
                <tr>
                  <th className="py-2 px-3">เวลา</th>
                  <th className="py-2 px-3 text-right">dBFS</th>
                  <th className="py-2 px-3 text-right">F0 (Hz)</th>
                  <th className="py-2 px-3">โน้ต / Oct</th>
                  <th className="py-2 px-3 text-right">Whistle %</th>
                  <th className="py-2 px-3">DBVTS Tier</th>
                  <th className="py-2 px-3">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {summary.frames.map((fr, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/50">
                    <td className="py-1.5 px-3 text-slate-300">{fr.timeSec.toFixed(2)}s</td>
                    <td className="py-1.5 px-3 text-right text-slate-200">{fr.db.toFixed(1)}</td>
                    <td className="py-1.5 px-3 text-right text-cyan-300">
                      {fr.f0Hz !== null ? fr.f0Hz.toFixed(1) : '—'}
                    </td>
                    <td className="py-1.5 px-3 text-amber-300 font-semibold">
                      {fr.noteInfo.label}
                    </td>
                    <td className="py-1.5 px-3 text-right text-slate-200">{fr.whistlePurity}%</td>
                    <td className="py-1.5 px-3 text-slate-300">
                      {fr.dbvtsForm.code} · {fr.dbvtsForm.name}
                    </td>
                    <td
                      className={`py-1.5 px-3 ${
                        fr.safetyFlag === 'CLIP_WARNING'
                          ? 'text-rose-400'
                          : fr.safetyFlag === 'WHISTLE_PEAK'
                          ? 'text-amber-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {fr.safetyFlag}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
