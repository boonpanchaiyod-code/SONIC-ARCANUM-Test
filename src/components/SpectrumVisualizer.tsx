import React, {useEffect, useRef, useState} from 'react';
import {hzToNoteInfo} from '../audio/acoustics';
import {MAX_FREQUENCY_HZ} from '../audio/types';

interface SpectrumVisualizerProps {
  spectrumDb: Float32Array;
  waveform: Float32Array;
  f0Hz: number | null;
  harmonicsHz: number[];
  sampleRate: number;
  nyquistHz: number;
  a4Ref: number;
  isSyntheticMode: boolean;
}

const FREQ_TICKS = [20, 65, 250, 1046, 4186, 10000, 20000, 48000, 94000];
const MIN_HZ = 16;

function freqToX(hz: number, width: number): number {
  const clamped = Math.max(MIN_HZ, Math.min(MAX_FREQUENCY_HZ, hz));
  const minLog = Math.log10(MIN_HZ);
  const maxLog = Math.log10(MAX_FREQUENCY_HZ);
  return ((Math.log10(clamped) - minLog) / (maxLog - minLog)) * width;
}

function xToFreq(x: number, width: number): number {
  const ratio = Math.max(0, Math.min(1, x / Math.max(1, width)));
  const minLog = Math.log10(MIN_HZ);
  const maxLog = Math.log10(MAX_FREQUENCY_HZ);
  return Math.pow(10, minLog + ratio * (maxLog - minLog));
}

export const SpectrumVisualizer: React.FC<SpectrumVisualizerProps> = ({
  spectrumDb,
  waveform,
  f0Hz,
  harmonicsHz,
  nyquistHz,
  a4Ref,
  isSyntheticMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peakHoldRef = useRef<Float32Array>(new Float32Array(256).fill(-96));
  const waterfallRef = useRef<Uint8ClampedArray[]>([]);

  const [viewMode, setViewMode] = useState<'spectrum' | 'waterfall'>('spectrum');
  const [showPeakHold, setShowPeakHold] = useState(true);
  const [probe, setProbe] = useState<{x: number; y: number; hz: number; db: number} | null>(null);

  const resetPeakHold = () => {
    peakHoldRef.current.fill(-96);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(220, Math.floor(rect.height));

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#07090E';
    ctx.fillRect(0, 0, width, height);

    const padBottom = 26;
    const plotH = height - padBottom;

    // Band Highlights: Whistle Zone (1046.5 - 7902 Hz) & Ultrasonic (20k - 94k)
    const whistleX1 = freqToX(1046.5, width);
    const whistleX2 = freqToX(7902.13, width);
    ctx.fillStyle = 'rgba(212, 175, 55, 0.06)';
    ctx.fillRect(whistleX1, 0, whistleX2 - whistleX1, plotH);

    const ultraX1 = freqToX(20000, width);
    ctx.fillStyle = 'rgba(6, 182, 212, 0.05)';
    ctx.fillRect(ultraX1, 0, width - ultraX1, plotH);

    // Resample spectrumDb onto 256 log-spaced columns for uniform 16 Hz -> 94,000 Hz rendering
    const cols = 256;
    const sampledDb = new Float32Array(cols);
    const minLog = Math.log10(MIN_HZ);
    const maxLog = Math.log10(MAX_FREQUENCY_HZ);

    for (let i = 0; i < cols; i++) {
      const f = Math.pow(10, minLog + (i / (cols - 1)) * (maxLog - minLog));
      let val = -96;
      if (isSyntheticMode || spectrumDb.length <= 256) {
        const idx = Math.min(spectrumDb.length - 1, Math.round((i / (cols - 1)) * (spectrumDb.length - 1)));
        val = spectrumDb[idx] ?? -96;
      } else {
        // Real FFT linear bins mapped to log x
        if (f <= nyquistHz) {
          const bin = Math.min(
            spectrumDb.length - 1,
            Math.max(1, Math.round((f / nyquistHz) * (spectrumDb.length - 1)))
          );
          val = spectrumDb[bin] ?? -96;
        } else {
          val = -96;
        }
      }
      sampledDb[i] = val;
      if (val > peakHoldRef.current[i]) {
        peakHoldRef.current[i] = val;
      } else {
        peakHoldRef.current[i] = Math.max(-96, peakHoldRef.current[i] - 0.12);
      }
    }

    if (viewMode === 'spectrum') {
      // Horizontal dB grid lines
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.7)';
      ctx.lineWidth = 1;
      for (const dbLine of [-20, -40, -60, -80]) {
        const y = ((Math.abs(dbLine) - 0) / 96) * plotH;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
        ctx.fillStyle = '#64748B';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(`${dbLine} dB`, 6, y - 4);
      }

      // Vertical frequency grid lines
      for (const tick of FREQ_TICKS) {
        const x = freqToX(tick, width);
        ctx.strokeStyle = tick === 1046 || tick === 20000 ? 'rgba(212, 175, 55, 0.25)' : 'rgba(30, 41, 59, 0.7)';
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, plotH);
        ctx.stroke();
      }

      // Hardware Nyquist Ceiling marker (only if < 94kHz)
      if (!isSyntheticMode && nyquistHz < MAX_FREQUENCY_HZ) {
        const nyqX = freqToX(nyquistHz, width);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.beginPath();
        ctx.moveTo(nyqX, 0);
        ctx.lineTo(nyqX, plotH);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#F59E0B';
        ctx.font = '10px "JetBrains Mono", monospace';
        const label = `Nyquist ${(nyquistHz / 1000).toFixed(1)}k`;
        const labelX = Math.min(width - 96, nyqX - 92);
        ctx.fillText(label, Math.max(6, labelX), plotH - 10);
      }

      // Peak-Hold Curve
      if (showPeakHold) {
        ctx.beginPath();
        for (let i = 0; i < cols; i++) {
          const x = (i / (cols - 1)) * width;
          const norm = Math.max(0, Math.min(1, (peakHoldRef.current[i] + 96) / 96));
          const y = plotH - norm * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Live Spectrum Fill + Curve
      ctx.beginPath();
      ctx.moveTo(0, plotH);
      for (let i = 0; i < cols; i++) {
        const x = (i / (cols - 1)) * width;
        const norm = Math.max(0, Math.min(1, (sampledDb[i] + 96) / 96));
        const y = plotH - norm * plotH;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, plotH);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 0, 0, plotH);
      grad.addColorStop(0, 'rgba(6, 182, 212, 0.35)');
      grad.addColorStop(1, 'rgba(6, 182, 212, 0.02)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i < cols; i++) {
        const x = (i / (cols - 1)) * width;
        const norm = Math.max(0, Math.min(1, (sampledDb[i] + 96) / 96));
        const y = plotH - norm * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Subtle Oscilloscope Waveform strip in upper right corner
      const waveW = Math.min(220, width * 0.24);
      const waveH = 38;
      const waveX = width - waveW - 12;
      const waveY = 12;
      ctx.fillStyle = 'rgba(13, 17, 25, 0.85)';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1;
      ctx.fillRect(waveX, waveY, waveW, waveH);
      ctx.strokeRect(waveX, waveY, waveW, waveH);

      ctx.beginPath();
      const wStep = Math.max(1, Math.floor(waveform.length / waveW));
      for (let i = 0; i < waveW; i++) {
        const s = waveform[Math.min(waveform.length - 1, i * wStep)] ?? 0;
        const wy = waveY + waveH / 2 - Math.max(-1, Math.min(1, s)) * (waveH * 0.42);
        if (i === 0) ctx.moveTo(waveX + i, wy);
        else ctx.lineTo(waveX + i, wy);
      }
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    } else {
      // Spectrogram Waterfall View
      const rowPixels = new Uint8ClampedArray(cols * 4);
      for (let i = 0; i < cols; i++) {
        const norm = Math.max(0, Math.min(1, (sampledDb[i] + 92) / 86));
        const r = norm > 0.65 ? Math.round(212 * norm) : Math.round(6 * norm);
        const g = norm > 0.65 ? Math.round(175 * norm) : Math.round(182 * norm);
        const b = norm > 0.65 ? Math.round(55 * norm) : Math.round(212 * norm);
        rowPixels[i * 4] = r;
        rowPixels[i * 4 + 1] = g;
        rowPixels[i * 4 + 2] = b;
        rowPixels[i * 4 + 3] = 255;
      }
      waterfallRef.current.unshift(rowPixels);
      const maxRows = Math.min(90, Math.floor(plotH / 3));
      if (waterfallRef.current.length > maxRows) {
        waterfallRef.current.length = maxRows;
      }

      const rowH = plotH / maxRows;
      const colW = width / cols;
      for (let rIdx = 0; rIdx < waterfallRef.current.length; rIdx++) {
        const row = waterfallRef.current[rIdx];
        const y = rIdx * rowH;
        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const R = row[cIdx * 4];
          const G = row[cIdx * 4 + 1];
          const B = row[cIdx * 4 + 2];
          if (R + G + B > 12) {
            ctx.fillStyle = `rgb(${R},${G},${B})`;
            ctx.fillRect(cIdx * colW, y, colW + 0.6, rowH + 0.6);
          }
        }
      }
    }

    // Active F0 and Harmonics Markers
    if (f0Hz && f0Hz >= MIN_HZ && f0Hz <= MAX_FREQUENCY_HZ) {
      harmonicsHz.forEach((hHz, idx) => {
        const hx = freqToX(hHz, width);
        ctx.strokeStyle = idx === 0 ? '#F59E0B' : 'rgba(245, 158, 11, 0.4)';
        ctx.lineWidth = idx === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.lineTo(hx, plotH);
        ctx.stroke();

        ctx.fillStyle = idx === 0 ? '#FCD34D' : '#94A3B8';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(idx === 0 ? `F0` : `H${idx + 1}`, Math.min(width - 24, hx + 4), 14 + idx * 12);
      });
    }

    // Bottom Frequency Axis Bar
    ctx.fillStyle = '#0D1119';
    ctx.fillRect(0, plotH, width, padBottom);
    ctx.strokeStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(0, plotH);
    ctx.lineTo(width, plotH);
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px "JetBrains Mono", monospace';
    for (const tick of FREQ_TICKS) {
      const x = freqToX(tick, width);
      const label = tick >= 1000 ? `${tick / 1000}k` : `${tick}`;
      const alignX = tick === 94000 ? x - 28 : Math.max(4, x - 8);
      ctx.fillText(label, alignX, plotH + 17);
    }

    // Crosshair Hover Probe
    if (probe) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(probe.x, 0);
      ctx.lineTo(probe.x, plotH);
      ctx.moveTo(0, probe.y);
      ctx.lineTo(width, probe.y);
      ctx.stroke();
    }

    ctx.restore();
  }, [spectrumDb, waveform, f0Hz, harmonicsHz, nyquistHz, isSyntheticMode, viewMode, showPeakHold, probe]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const plotH = Math.max(100, rect.height - 26);
    const hz = xToFreq(x, rect.width);
    const db = Math.max(-96, Math.min(0, -((y / plotH) * 96)));
    setProbe({x, y, hz, db});
  };

  const probeNote = probe ? hzToNoteInfo(probe.hz, a4Ref) : null;

  return (
    <section
      aria-label="Full-spectrum frequency analyzer"
      className="border border-slate-800 bg-[#0D1119] rounded-lg p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            สเปกตรัมความถี่เต็มช่วง 16 Hz – 94,000 Hz (Full-Band Acoustic Analyzer)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            โซนสีทอง: Whistle Register (1.05–7.9 kHz) · โซนสีฟ้า: Ultrasonic Harmonics (20–94 kHz)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('spectrum')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                viewMode === 'spectrum'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Spectrum FFT
            </button>
            <button
              type="button"
              onClick={() => setViewMode('waterfall')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                viewMode === 'waterfall'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Waterfall
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPeakHold((v) => !v)}
            className={`px-2.5 py-1.5 text-xs font-mono border rounded-md transition-colors cursor-pointer ${
              showPeakHold
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                : 'border-slate-800 bg-slate-900 text-slate-400'
            }`}
          >
            Peak Hold
          </button>

          <button
            type="button"
            onClick={resetPeakHold}
            className="px-2.5 py-1.5 text-xs font-mono border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200 rounded-md cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="relative border border-slate-800 rounded-md overflow-hidden bg-[#07090E]">
        <canvas
          ref={canvasRef}
          data-testid="spectrum-canvas"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setProbe(null)}
          className="w-full h-[270px] block cursor-crosshair"
        />

        {probe && probeNote && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1.5 bg-[#07090E]/90 border border-slate-700 rounded text-[11px] font-mono tabular-nums text-slate-200">
            <span>
              {probe.hz >= 1000
                ? `${probe.hz.toLocaleString('en-US', {maximumFractionDigits: 1})} Hz`
                : `${probe.hz.toFixed(1)} Hz`}
            </span>
            <span className="text-slate-500 mx-1.5">·</span>
            <span className="text-amber-300">{probeNote.label}</span>
            <span className="text-slate-500 mx-1.5">·</span>
            <span className="text-cyan-300">{probe.db.toFixed(1)} dB</span>
          </div>
        )}
      </div>
    </section>
  );
};
