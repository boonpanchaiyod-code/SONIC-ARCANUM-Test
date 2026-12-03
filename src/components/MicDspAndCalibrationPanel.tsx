import React from 'react';
import {
  Activity,
  Cpu,
  Mic,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Square,
} from 'lucide-react';
import {SignalSourceMode} from '../audio/liveAudioEngine';
import {
  AudioInputOption,
  CalibrationCycle,
  CalibrationWeights,
  MAX_FREQUENCY_HZ,
  MicPresetId,
  MicrophoneDSPConfig,
} from '../audio/types';

interface MicDspAndCalibrationPanelProps {
  sourceMode: SignalSourceMode;
  micError: string | null;
  dsp: MicrophoneDSPConfig;
  audioInputs: AudioInputOption[];
  effectiveGainDb: number;
  ambientFloorDb: number;
  weights: CalibrationWeights;
  autoCalibrateEnabled: boolean;
  calibrationHistory: CalibrationCycle[];
  manualToneHz: number;
  onStartMic: () => void;
  onRefreshMics: () => void;
  onStartSweep: (mode: 'whistle_sweep' | 'ultrasonic_94k') => void;
  onStartReferenceTone: (hz: number) => void;
  onStopSignal: () => void;
  onSelectPreset: (preset: MicPresetId) => void;
  onUpdateDsp: (patch: Partial<MicrophoneDSPConfig>) => void;
  onToggleAutoCalibrate: () => void;
  onRunCalibrationStep: () => void;
  onResetCalibration: () => void;
}

const PRESETS: {id: MicPresetId; label: string; desc: string}[] = [
  {id: 'auto_2026', label: 'Auto Studio 2026', desc: 'สมดุล AGC + กันคลิป + YIN นิ่งสำหรับไมค์โฟน'},
  {id: 'whistle_isolation', label: 'Whistle Isolation', desc: 'โฟกัสเสียงหวีด ตัดเบสต่ำกว่า 140 Hz'},
  {id: 'full_spectrum_94k', label: 'Full-Range 94 kHz', desc: 'เปิดแบนด์กว้าง 15 Hz – 94 kHz'},
  {id: 'octave0_sub', label: 'Octave 0 Sub-Bass', desc: 'เก็บย่านต่ำสุด C0 (16 Hz) โดยไม่ตัด Low'},
];

export const MicDspAndCalibrationPanel: React.FC<MicDspAndCalibrationPanelProps> = ({
  sourceMode,
  micError,
  dsp,
  audioInputs,
  effectiveGainDb,
  ambientFloorDb,
  weights,
  autoCalibrateEnabled,
  calibrationHistory,
  manualToneHz,
  onStartMic,
  onRefreshMics,
  onStartSweep,
  onStartReferenceTone,
  onStopSignal,
  onSelectPreset,
  onUpdateDsp,
  onToggleAutoCalibrate,
  onRunCalibrationStep,
  onResetCalibration,
}) => {
  const smoothingLabel =
    dsp.smoothingMs <= 80 ? 'ไว' : dsp.smoothingMs <= 180 ? 'นิ่งสมดุล' : 'หน่วงพิเศษ';

  return (
    <aside
      aria-label="Microphone DSP and autonomous calibration console"
      className="flex flex-col gap-4"
    >
      {/* 1. Signal Input & Benchmark Modes */}
      <div className="border border-slate-800 bg-[#0D1119] rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-amber-400" />
            <span>แหล่งสัญญาณ &amp; ทดสอบระบบ</span>
          </h2>
          {sourceMode !== 'idle' && (
            <button
              type="button"
              onClick={onStopSignal}
              className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-400 hover:text-rose-300 cursor-pointer"
            >
              <Square className="w-3 h-3" />
              <span>หยุด</span>
            </button>
          )}
        </div>

        {/* Wired / Phone Microphone Device Selector */}
        <div className="mb-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <label htmlFor="mic-device-select">เลือกไมโครโฟน (เน้นไมค์สาย / โฟน)</label>
            <button
              type="button"
              onClick={onRefreshMics}
              aria-label="Refresh microphone list"
              className="text-slate-400 hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>รีเฟรช</span>
            </button>
          </div>
          <select
            id="mic-device-select"
            value={dsp.selectedDeviceId}
            onChange={(e) => onUpdateDsp({selectedDeviceId: e.target.value})}
            className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            <option value="">ไมโครโฟนเริ่มต้น (Phone / Auto Wired)</option>
            {audioInputs.map((dev) => (
              <option key={dev.deviceId} value={dev.deviceId}>
                {dev.label} · [{dev.profileHint}]
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={onStartMic}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
              sourceMode === 'microphone'
                ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-2">
              <Mic className="w-3.5 h-3.5 text-amber-400" />
              <span>ไมโครโฟนอัตโนมัติ (Live Mic 2026)</span>
            </span>
            <span className="font-mono text-[10px] text-slate-400">Up to 192k</span>
          </button>

          <button
            type="button"
            onClick={() => onStartSweep('whistle_sweep')}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
              sourceMode === 'whistle_sweep'
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span>จำลองสวีปเสียงหวีด (C5–C9)</span>
            </span>
            <span className="font-mono text-[10px] text-slate-400">Whistle</span>
          </button>

          <button
            type="button"
            onClick={() => onStartSweep('ultrasonic_94k')}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
              sourceMode === 'ultrasonic_94k'
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-amber-400" />
              <span>จำลองกวาดความถี่เต็มช่วง C0–94 kHz</span>
            </span>
            <span className="font-mono text-[10px] text-slate-400">94,000 Hz</span>
          </button>
        </div>

        {/* Manual Reference Tone Slider up to 94,000 Hz */}
        <div className="mt-3 pt-3 border-t border-slate-800/70">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="ref-hz-input" className="text-slate-400">
              ความถี่อ้างอิง (16 – 94,000 Hz)
            </label>
            <button
              type="button"
              onClick={() => onStartReferenceTone(manualToneHz)}
              className="text-[11px] font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-2 cursor-pointer"
            >
              ล็อกความถี่นี้
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="ref-hz-input"
              type="number"
              min={16}
              max={MAX_FREQUENCY_HZ}
              step={0.5}
              value={manualToneHz}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val)) {
                  onStartReferenceTone(Math.max(16, Math.min(MAX_FREQUENCY_HZ, val)));
                }
              }}
              className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-amber-400"
            />
            <span className="text-xs font-mono text-slate-400 shrink-0">Hz</span>
          </div>
        </div>

        {micError && (
          <p
            role="alert"
            className="mt-3 text-xs text-rose-300 bg-rose-950/50 border border-rose-800/60 rounded p-2.5"
          >
            {micError}
          </p>
        )}
      </div>

      {/* 2. 2026 Studio Mic DSP & Phone Stabilizer */}
      <div className="border border-slate-800 bg-[#0D1119] rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-cyan-400" />
            <span>ไมค์ DSP &amp; กันค่ารวน</span>
          </h2>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            Gain {effectiveGainDb >= 0 ? `+${effectiveGainDb}` : effectiveGainDb} dB
          </span>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-2 gap-1.5 mb-3">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPreset(p.id)}
              title={p.desc}
              className={`px-2.5 py-1.5 text-left rounded border text-[11px] transition-colors cursor-pointer ${
                dsp.preset === p.id
                  ? 'border-amber-400/60 bg-amber-400/10 text-amber-200 font-medium'
                  : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Stabilization & Sustained-Only Toggles */}
        <div className="space-y-2 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-emerald-300 font-medium">
              จับเฉพาะเสียงค้าง + บล็อกอัตโนมัติ
            </span>
            <input
              type="checkbox"
              checked={dsp.sustainedOnlyMode}
              onChange={(e) => onUpdateDsp({sustainedOnlyMode: e.target.checked})}
              className="accent-emerald-400 w-4 h-4 cursor-pointer"
            />
          </label>

          {dsp.sustainedOnlyMode && (
            <div className="flex items-center justify-between pl-2 border-l border-emerald-500/40 text-[11px]">
              <label htmlFor="sustain-threshold-select" className="text-slate-400">
                เวลาค้างขั้นต่ำก่อนล็อก
              </label>
              <select
                id="sustain-threshold-select"
                value={dsp.sustainThresholdMs}
                onChange={(e) => onUpdateDsp({sustainThresholdMs: Number(e.target.value)})}
                className="bg-slate-900 border border-slate-800 rounded px-2 py-0.5 font-mono text-emerald-300 cursor-pointer"
              >
                <option value={300}>300 ms (ไว)</option>
                <option value={450}>450 ms (มาตรฐาน)</option>
                <option value={700}>700 ms (ค้างนาน)</option>
              </select>
            </div>
          )}

          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">YIN CMNDF (กัน Octave Jump)</span>
            <input
              type="checkbox"
              checked={dsp.yinEnabled}
              onChange={(e) => onUpdateDsp({yinEnabled: e.target.checked})}
              className="accent-cyan-400 w-4 h-4 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">กันเสียงดีดนิ้ว / กระแทก (Crest Guard)</span>
            <input
              type="checkbox"
              checked={dsp.transientGuard}
              onChange={(e) => onUpdateDsp({transientGuard: e.target.checked})}
              className="accent-cyan-400 w-4 h-4 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">ตัดไฟฮัม 50 Hz (Notch Hum Filter)</span>
            <input
              type="checkbox"
              checked={dsp.notchHumFilter}
              onChange={(e) => onUpdateDsp({notchHumFilter: e.target.checked})}
              className="accent-cyan-400 w-4 h-4 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">Auto-Gain Control (AGC)</span>
            <input
              type="checkbox"
              checked={dsp.autoGain}
              onChange={(e) => onUpdateDsp({autoGain: e.target.checked})}
              className="accent-amber-400 w-4 h-4 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">Adaptive Noise Gate ({dsp.noiseGateDb} dB)</span>
            <input
              type="checkbox"
              checked={dsp.noiseGateEnabled}
              onChange={(e) => onUpdateDsp({noiseGateEnabled: e.target.checked})}
              className="accent-amber-400 w-4 h-4 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">Anti-Clip Limiter (-2 dBFS)</span>
            <input
              type="checkbox"
              checked={dsp.antiClipLimiter}
              onChange={(e) => onUpdateDsp({antiClipLimiter: e.target.checked})}
              className="accent-amber-400 w-4 h-4 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">Harmonic Whistle Lock</span>
            <input
              type="checkbox"
              checked={dsp.harmonicLock}
              onChange={(e) => onUpdateDsp({harmonicLock: e.target.checked})}
              className="accent-cyan-400 w-4 h-4 cursor-pointer"
            />
          </label>
        </div>

        {/* Sliders: Display Smoothing, Pre-Amp Gain, Noise Gate, HPF & A4 */}
        <div className="mt-3 pt-3 border-t border-slate-800/70 space-y-2.5 text-xs">
          <div>
            <div className="flex justify-between text-slate-400 mb-1 font-mono tabular-nums">
              <label htmlFor="smoothing-slider">หน่วงความนิ่งตัวเลข (Smooth)</label>
              <span className="text-cyan-300">
                {dsp.smoothingMs} ms ({smoothingLabel})
              </span>
            </div>
            <input
              id="smoothing-slider"
              type="range"
              min={40}
              max={400}
              step={20}
              value={dsp.smoothingMs}
              onChange={(e) => onUpdateDsp({smoothingMs: Number(e.target.value)})}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400 mb-1 font-mono tabular-nums">
              <label htmlFor="preamp-slider">ขยายสัญญาณไมค์ (Pre-Amp Gain)</label>
              <span className="text-amber-300">{dsp.preampGain.toFixed(1)}x</span>
            </div>
            <input
              id="preamp-slider"
              type="range"
              min={0.5}
              max={3.0}
              step={0.1}
              value={dsp.preampGain}
              onChange={(e) => onUpdateDsp({preampGain: Number(e.target.value)})}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400 mb-1 font-mono tabular-nums">
              <label htmlFor="gate-slider">Noise Gate Threshold</label>
              <span>{dsp.noiseGateDb} dB</span>
            </div>
            <input
              id="gate-slider"
              type="range"
              min={-76}
              max={-24}
              step={1}
              value={dsp.noiseGateDb}
              onChange={(e) => onUpdateDsp({noiseGateDb: Number(e.target.value)})}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400 mb-1 font-mono tabular-nums">
              <label htmlFor="hpf-slider">High-Pass Filter</label>
              <span>{dsp.highPassHz} Hz</span>
            </div>
            <input
              id="hpf-slider"
              type="range"
              min={12}
              max={180}
              step={2}
              value={dsp.highPassHz}
              onChange={(e) => onUpdateDsp({highPassHz: Number(e.target.value)})}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <label htmlFor="a4-select" className="text-slate-400">
              มาตรฐานเสียง A4
            </label>
            <select
              id="a4-select"
              value={dsp.a4Ref}
              onChange={(e) => onUpdateDsp({a4Ref: Number(e.target.value)})}
              className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-200 cursor-pointer"
            >
              <option value={432}>432.0 Hz (Verdi)</option>
              <option value={440}>440.0 Hz (ISO 16)</option>
              <option value={442}>442.0 Hz (Orchestral)</option>
              <option value={444}>444.0 Hz (Bright)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. Autonomous Bounded Self-Calibration Engine */}
      <div className="border border-slate-800 bg-[#0D1119] rounded-lg p-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            <span>Auto-Calibration &amp; Guardrail</span>
          </h2>
          <button
            type="button"
            onClick={onResetCalibration}
            aria-label="Reset calibration weights"
            className="text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed mb-3">
          ปรับจูน FFT Smoothing และ Gate อัตโนมัติแบบมีกรอบความปลอดภัย พร้อมย้อนกลับ (Rollback) ทันทีหากความนิ่งของสัญญาณตก
        </p>

        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums mb-3 bg-slate-900/60 border border-slate-800/80 rounded p-2.5">
          <div>
            <span className="text-slate-500">Smoothing: </span>
            <span className="text-slate-200">{weights.fftSmoothing.toFixed(2)}</span>
          </div>
          <div>
            <span className="text-slate-500">Whistle Sens: </span>
            <span className="text-amber-300">{Math.round(weights.whistleSensitivity * 100)}%</span>
          </div>
          <div>
            <span className="text-slate-500">Floor: </span>
            <span className="text-slate-200">{ambientFloorDb.toFixed(1)} dB</span>
          </div>
          <div>
            <span className="text-slate-500">Conf Floor: </span>
            <span className="text-cyan-300">{weights.pitchConfidenceFloor.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRunCalibrationStep}
            className="flex-1 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded border border-slate-700 transition-colors cursor-pointer"
          >
            จูนค่า 1 รอบ
          </button>
          <button
            type="button"
            onClick={onToggleAutoCalibrate}
            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer ${
              autoCalibrateEnabled
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            {autoCalibrateEnabled ? 'Auto-Tune: เปิด' : 'Auto-Tune: ปิด'}
          </button>
        </div>

        {calibrationHistory.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-800/70 space-y-1.5 max-h-36 overflow-y-auto">
            {calibrationHistory.slice(0, 4).map((c) => (
              <div key={c.cycle} className="text-[11px] leading-snug">
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className={c.rolledBack ? 'text-rose-400' : 'text-cyan-300'}>
                    #{c.cycle} {c.rolledBack ? '↺ ROLLBACK' : `✓ Score ${c.stabilityScore.toFixed(2)}`}
                  </span>
                  <span className="text-slate-500">SNR {c.snrDb} dB</span>
                </div>
                <div className="text-slate-400 truncate">{c.reason}</div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-3 pt-2 border-t border-slate-800/60 flex items-center gap-1.5 text-[10px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Bounded Guardrail ป้องกันการปรับค่าเกินขอบเขต</span>
        </div>
      </div>
    </aside>
  );
};
