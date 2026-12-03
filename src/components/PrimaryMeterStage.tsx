import React from 'react';
import {Lock, LockOpen, Trash2} from 'lucide-react';
import {SignalSourceMode} from '../audio/liveAudioEngine';
import {AcousticFrame, LookaheadPrediction, SustainedLockState} from '../audio/types';

interface PrimaryMeterStageProps {
  frame: AcousticFrame;
  sourceMode: SignalSourceMode;
  peakReachedHz: number | null;
  peakReachedLabel: string;
  onResetPeak: () => void;
  lookahead: LookaheadPrediction;
  nyquistHz: number;
  sustainedLock: SustainedLockState;
  sustainedOnlyMode: boolean;
  sustainThresholdMs: number;
  onToggleSustainedOnly: () => void;
  onClearSustainedHold: () => void;
  onClearSustainedHistory: () => void;
}

export const PrimaryMeterStage: React.FC<PrimaryMeterStageProps> = ({
  frame,
  sourceMode,
  peakReachedHz,
  peakReachedLabel,
  onResetPeak,
  lookahead,
  nyquistHz,
  sustainedLock,
  sustainedOnlyMode,
  sustainThresholdMs,
  onToggleSustainedOnly,
  onClearSustainedHold,
  onClearSustainedHistory,
}) => {
  const {noteInfo, f0Hz, db, peakDb, whistlePurity, harmonicsHz, register, dbvtsForm, safetyFlag} =
    frame;

  const centsClamped = Math.max(-50, Math.min(50, noteInfo.cents));
  const needlePct = 50 + centsClamped; // 0..100%
  const isInTune = noteInfo.note !== '—' && Math.abs(noteInfo.cents) <= 8;

  const dbPct = Math.max(0, Math.min(100, ((db + 96) / 96) * 100));
  const peakDbPct = Math.max(0, Math.min(100, ((peakDb + 96) / 96) * 100));

  const isHeld =
    sustainedOnlyMode &&
    sustainedLock.lockedHz !== null &&
    (sustainedLock.status === 'holding_locked' || sustainedLock.status === 'locked_active');

  const safetyText =
    safetyFlag === 'CLIP_WARNING'
      ? '▲ สัญญาณใกล้ Clip'
      : isHeld
      ? sustainedLock.status === 'locked_active'
        ? '● ล็อกเสียงค้างอัตโนมัติ (Sustained Lock)'
        : '◆ บล็อกเสียงค้างไว้ (Auto-Hold)'
      : safetyFlag === 'WHISTLE_PEAK'
      ? '◆ โหมดเสียงหวีด (Whistle Lock)'
      : safetyFlag === 'OPTIMAL'
      ? '● สัญญาณปกติ (Nominal)'
      : '○ รอรับเสียง (Standby)';

  const safetyColor =
    safetyFlag === 'CLIP_WARNING'
      ? 'text-rose-400'
      : isHeld
      ? 'text-emerald-400'
      : safetyFlag === 'WHISTLE_PEAK'
      ? 'text-amber-300'
      : safetyFlag === 'OPTIMAL'
      ? 'text-emerald-400'
      : 'text-slate-400';

  return (
    <section
      aria-label="Primary acoustic readout"
      className="border border-slate-800 bg-[#0D1119] rounded-lg p-5"
    >
      {/* Top Status Line (Zero-Pill unboxed metadata) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`font-mono font-medium ${safetyColor}`}>{safetyText}</span>
          <span className="text-slate-600" aria-hidden="true">
            /
          </span>
          <span className="text-slate-300 font-medium">{register.titleTh}</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-slate-400">{register.bandRange}</span>
        </div>

        <div className="flex items-center gap-3 font-mono text-slate-400">
          <span>
            โหมด:{' '}
            <strong className="text-slate-200 font-medium">
              {sourceMode === 'microphone'
                ? 'Live Mic 2026'
                : sourceMode === 'whistle_sweep'
                ? 'Whistle Sweep'
                : sourceMode === 'ultrasonic_94k'
                ? 'Full-Band 94 kHz'
                : sourceMode === 'reference_tone'
                ? 'Reference Tone'
                : 'Standby'}
            </strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">
            |
          </span>
          <span>
            เพดานวัด: <strong className="text-amber-300">94,000 Hz</strong>
          </span>
        </div>
      </div>

      {/* Main 3-Column Telemetry Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-5 items-stretch">
        {/* Col 1: Note & Octave + Cents Balance */}
        <div className="md:col-span-4 flex flex-col justify-between pr-0 md:pr-6 md:border-r md:border-slate-800/80">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
                <span>โน้ตดนตรี &amp; อ็อกเทฟ (Oct 0–12)</span>
                {isHeld && <Lock className="w-3 h-3 text-emerald-400" aria-label="Auto-Held" />}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  data-testid="live-note-label"
                  className={`text-5xl font-mono font-bold tracking-tight tabular-nums ${
                    isHeld ? 'text-emerald-300' : isInTune ? 'text-amber-300' : 'text-slate-100'
                  }`}
                >
                  {noteInfo.note}
                </span>
                {noteInfo.octave !== null && (
                  <span className="text-2xl font-mono font-semibold text-cyan-400 tabular-nums">
                    {noteInfo.octave}
                  </span>
                )}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono">
                Cents
              </div>
              <div
                className={`mt-1 text-2xl font-mono font-semibold tabular-nums ${
                  noteInfo.note === '—'
                    ? 'text-slate-500'
                    : isInTune
                    ? 'text-emerald-400'
                    : Math.abs(noteInfo.cents) > 25
                    ? 'text-rose-400'
                    : 'text-amber-300'
                }`}
              >
                {noteInfo.note === '—'
                  ? '0¢'
                  : `${noteInfo.cents > 0 ? '+' : ''}${noteInfo.cents}¢`}
              </div>
            </div>
          </div>

          {/* Precision Cents Tuner Bar */}
          <div className="mt-4">
            <div className="relative h-2.5 bg-slate-900 border border-slate-800 rounded-sm overflow-hidden">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-500/80 z-10" />
              <div className="absolute left-[42%] right-[42%] top-0 bottom-0 bg-emerald-500/15" />
              {noteInfo.note !== '—' && (
                <div
                  className={`absolute top-0 bottom-0 w-1.5 -ml-[3px] transition-transform duration-75 ${
                    isInTune ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{left: `${needlePct}%`}}
                />
              )}
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
              <span>-50¢ Flat</span>
              <span>0¢ Center</span>
              <span>+50¢ Sharp</span>
            </div>
          </div>
        </div>

        {/* Col 2: Exact Frequency (Hz) & Session Peak */}
        <div className="md:col-span-4 flex flex-col justify-between pr-0 md:pr-6 md:border-r md:border-slate-800/80">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono">
              {sustainedOnlyMode ? 'ความถี่เสียงค้างที่ล็อก (Locked Hz)' : 'ความถี่มูลฐาน / ความถี่ยอด (F0 / Peak)'}
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                data-testid="live-frequency-hz"
                className="text-4xl font-mono font-bold text-slate-100 tabular-nums"
              >
                {f0Hz !== null
                  ? f0Hz >= 1000
                    ? f0Hz.toLocaleString('en-US', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })
                    : f0Hz.toFixed(2)
                  : '0.00'}
              </span>
              <span className="text-xs font-mono uppercase text-slate-400">Hz</span>
            </div>
            <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
              เป้าหมาย 12-TET:{' '}
              {noteInfo.targetHz ? `${noteInfo.targetHz.toFixed(2)} Hz` : '—'}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between text-xs font-mono">
            <div>
              <span className="text-slate-400">สถิติสูงสุด: </span>
              <span className="text-amber-300 font-semibold tabular-nums">
                {peakReachedHz !== null
                  ? `${peakReachedLabel} (${peakReachedHz.toLocaleString('en-US', {
                      maximumFractionDigits: 1,
                    })} Hz)`
                  : '—'}
              </span>
            </div>
            <button
              type="button"
              onClick={onResetPeak}
              className="text-[11px] text-slate-400 hover:text-slate-100 underline underline-offset-2 cursor-pointer"
            >
              รีเซ็ตพีค
            </button>
          </div>
        </div>

        {/* Col 3: Whistle Purity, dBFS & DBVTS Form */}
        <div className="md:col-span-4 flex flex-col justify-between">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono">
                ความบริสุทธิ์เสียงหวีด
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-2xl font-mono font-bold text-cyan-300 tabular-nums">
                  {whistlePurity}
                </span>
                <span className="text-xs font-mono text-slate-400">%</span>
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
                ความมั่นใจ {Math.round(frame.confidence * 100)}%
              </div>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono">
                ความดัง (RMS / Peak)
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-2xl font-mono font-bold text-slate-100 tabular-nums">
                  {db > -95 ? db.toFixed(1) : '-∞'}
                </span>
                <span className="text-xs font-mono text-slate-400">dBFS</span>
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
                Peak {peakDb > -95 ? `${peakDb.toFixed(1)} dB` : '—'}
              </div>
            </div>
          </div>

          {/* dBFS Meter Bar */}
          <div className="mt-3">
            <div className="relative h-2 bg-slate-900 border border-slate-800 rounded-sm overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  db > -4 ? 'bg-rose-500' : db > -14 ? 'bg-amber-400' : 'bg-cyan-400'
                }`}
                style={{width: `${dbPct}%`}}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/80"
                style={{left: `${peakDbPct}%`}}
              />
            </div>
          </div>

          {/* Harmonic Ladder & DBVTS Tier */}
          <div className="mt-3 pt-3 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="text-slate-300">
              ระดับเสียง:{' '}
              <span className="text-amber-300 font-semibold">
                {dbvtsForm.code} · {dbvtsForm.name}
              </span>
            </div>
            <div className="text-slate-400 tabular-nums">
              {harmonicsHz.length > 1
                ? `H2: ${harmonicsHz[1] >= 1000 ? `${(harmonicsHz[1] / 1000).toFixed(2)}k` : harmonicsHz[1]} Hz`
                : `Nyquist ${(nyquistHz / 1000).toFixed(1)}k`}
            </div>
          </div>
        </div>
      </div>

      {/* Sustained-Only Auto-Hold Control & Live Acquisition Bar */}
      <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Sustained Auto-Hold:
            </span>
            {sustainedLock.status === 'acquiring' ? (
              <span className="font-mono text-amber-300 tabular-nums">
                กำลังจับเสียงค้าง {sustainedLock.candidateLabel} ({sustainedLock.progressPct}% · เกณฑ์{' '}
                {sustainThresholdMs}ms)
              </span>
            ) : sustainedLock.status === 'locked_active' || sustainedLock.status === 'holding_locked' ? (
              <span className="font-mono text-emerald-300 tabular-nums">
                ล็อกค้าง {sustainedLock.lockedNoteInfo.label} (
                {sustainedLock.lockedHz?.toFixed(1)} Hz · ค้าง{' '}
                {(sustainedLock.lockedDurationMs / 1000).toFixed(2)}s)
              </span>
            ) : sustainedLock.rejectedReason ? (
              <span className="font-mono text-rose-300">{sustainedLock.rejectedReason}</span>
            ) : (
              <span className="text-slate-400">
                {sustainedOnlyMode
                  ? `จับเฉพาะเสียงค้าง ≥ ${sustainThresholdMs} ms (เสียงสั้น/กระแทกไม่ถูกจับ)`
                  : 'กำลังแสดงค่าต่อเนื่อง (ตรวจจับเสียงค้างเป็นเบื้องหลัง)'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {sustainedLock.lockedHz !== null && (
              <button
                type="button"
                onClick={onClearSustainedHold}
                data-testid="clear-sustained-hold-btn"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <LockOpen className="w-3 h-3 text-amber-300" />
                <span>ปลดล็อกค่าค้าง</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSustainedOnly}
              data-testid="toggle-sustained-only-btn"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                sustainedOnlyMode
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-slate-100'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>{sustainedOnlyMode ? 'จับเฉพาะเสียงค้าง: เปิด' : 'จับเฉพาะเสียงค้าง: ปิด'}</span>
            </button>
          </div>
        </div>

        {/* Acquisition progress bar while building towards sustain threshold */}
        {sustainedLock.status === 'acquiring' && (
          <div className="h-1 bg-slate-900 rounded-sm overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-75"
              style={{width: `${sustainedLock.progressPct}%`}}
            />
          </div>
        )}

        {/* Compact Sustained Lock History Table when any note has been captured */}
        {sustainedLock.history.length > 0 && (
          <div className="mt-1 pt-2.5 border-t border-slate-800/60">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
              <span className="font-mono uppercase tracking-wider">
                ประวัติเสียงค้างที่ล็อกได้ ({sustainedLock.history.length})
              </span>
              <button
                type="button"
                onClick={onClearSustainedHistory}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>ล้างประวัติ</span>
              </button>
            </div>
            <div className="max-h-28 overflow-y-auto">
              <table className="w-full text-left text-[11px] font-mono tabular-nums">
                <thead className="text-slate-500 border-b border-slate-800/70">
                  <tr>
                    <th className="py-1 pr-2">โน้ต</th>
                    <th className="py-1 px-2">ความถี่ล็อก (Hz)</th>
                    <th className="py-1 px-2">ความนิ่ง/หวีด</th>
                    <th className="py-1 pl-2 text-right">ระยะเวลาค้าง</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 text-slate-300">
                  {sustainedLock.history.slice(0, 5).map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-1 pr-2 font-semibold text-emerald-300">{entry.noteLabel}</td>
                      <td className="py-1 px-2">{entry.hz.toFixed(1)} Hz</td>
                      <td className="py-1 px-2 text-cyan-300">{entry.whistlePurity}%</td>
                      <td className="py-1 pl-2 text-right text-slate-400">
                        {(entry.durationMs / 1000).toFixed(2)}s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Lookahead Stability Strip */}
      <div className="mt-3 pt-3 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <span className="font-mono text-cyan-400 font-medium">Lookahead:</span>
          <span>{lookahead.advisory}</span>
        </div>
        <div className="flex items-center gap-4 font-mono tabular-nums text-slate-400">
          <span>
            Drift:{' '}
            <strong className="text-slate-200">
              {lookahead.pitchDriftCentsPerSec > 0 ? '+' : ''}
              {lookahead.pitchDriftCentsPerSec} ¢/s
            </strong>
          </span>
          <span>
            Stability:{' '}
            <strong className="text-emerald-400">
              {Math.round(lookahead.projectedScore * 100)}%
            </strong>
          </span>
          <span>
            Break Risk:{' '}
            <strong
              className={
                lookahead.whistleBreakRisk === 'HIGH'
                  ? 'text-rose-400'
                  : lookahead.whistleBreakRisk === 'MODERATE'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }
            >
              {lookahead.whistleBreakRisk}
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
};
