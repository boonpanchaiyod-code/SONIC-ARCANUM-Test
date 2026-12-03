import React, {useMemo, useState} from 'react';
import {Volume2} from 'lucide-react';
import {buildChromaticMatrix} from '../audio/acoustics';
import {ChromaticCell, MAX_FREQUENCY_HZ, NOTE_NAMES} from '../audio/types';

interface ChromaticOctaveMatrixProps {
  a4Ref: number;
  activeLabel: string;
  peakNotes: Set<string>;
  selectedRefLabel: string | null;
  playAudioEnabled: boolean;
  onTogglePlayAudio: () => void;
  onSelectNote: (cell: ChromaticCell) => void;
}

export const ChromaticOctaveMatrix: React.FC<ChromaticOctaveMatrixProps> = ({
  a4Ref,
  activeLabel,
  peakNotes,
  selectedRefLabel,
  playAudioEnabled,
  onTogglePlayAudio,
  onSelectNote,
}) => {
  const [zoneFilter, setZoneFilter] = useState<'all' | 'whistle' | 'ultrasonic'>('all');
  const matrix = useMemo(() => buildChromaticMatrix(a4Ref, MAX_FREQUENCY_HZ), [a4Ref]);

  return (
    <section
      aria-label="Full chromatic note and octave matrix"
      className="border border-slate-800 bg-[#0D1119] rounded-lg p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            เมทริกซ์โน้ตดนตรีทุกตัว C – B ตั้งแต่อ็อกเทฟ 0 ถึง 12 (สูงสุด 94,000 Hz)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            คลิกที่โน้ตใดก็ได้เพื่อล็อกความถี่อ้างอิงและทดสอบเสียง · ขอบสีทอง = โน้ตที่เคยวีด/ร้องถึงในเซสชันนี้
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setZoneFilter('all')}
              className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${
                zoneFilter === 'all'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ทุกอ็อกเทฟ (0–12)
            </button>
            <button
              type="button"
              onClick={() => setZoneFilter('whistle')}
              className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${
                zoneFilter === 'whistle'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              เน้นโซน Whistle
            </button>
            <button
              type="button"
              onClick={() => setZoneFilter('ultrasonic')}
              className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${
                zoneFilter === 'ultrasonic'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              เน้น 20k–94k Hz
            </button>
          </div>

          <button
            type="button"
            onClick={onTogglePlayAudio}
            aria-pressed={playAudioEnabled}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors cursor-pointer ${
              playAudioEnabled
                ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{playAudioEnabled ? 'เปิดเสียงอ้างอิง' : 'ปิดเสียงลำโพง'}</span>
          </button>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center font-mono tabular-nums">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400">
              <th className="py-2 px-2 text-left font-medium w-20">Octave</th>
              {NOTE_NAMES.map((note) => (
                <th key={note} className="py-2 px-1 font-semibold text-slate-200">
                  {note}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {matrix.map((row) => {
              const octave = row[0].octave;
              const isWhistleOctave = octave >= 6 && octave <= 8;
              const isUltrasonicOctave = octave >= 10;

              if (zoneFilter === 'whistle' && (octave < 5 || octave > 9)) return null;
              if (zoneFilter === 'ultrasonic' && octave < 10) return null;

              return (
                <tr key={octave} className="hover:bg-slate-900/40">
                  <td className="py-1.5 px-2 text-left text-[11px] text-slate-400 whitespace-nowrap">
                    <span className="font-semibold text-slate-200">Oct {octave}</span>
                    {isWhistleOctave && (
                      <span className="ml-1.5 text-[10px] text-amber-400">W</span>
                    )}
                    {isUltrasonicOctave && (
                      <span className="ml-1.5 text-[10px] text-cyan-400">U</span>
                    )}
                  </td>

                  {row.map((cell) => {
                    const isLive = activeLabel === cell.label;
                    const isPeak = peakNotes.has(cell.label);
                    const isSelected = selectedRefLabel === cell.label;
                    const formattedHz =
                      cell.hz >= 10000
                        ? `${(cell.hz / 1000).toFixed(1)}k`
                        : cell.hz >= 1000
                        ? `${(cell.hz / 1000).toFixed(2)}k`
                        : cell.hz.toFixed(1);

                    return (
                      <td key={cell.label} className="p-0.5">
                        <button
                          type="button"
                          disabled={!cell.withinCap}
                          onClick={() => onSelectNote(cell)}
                          title={`${cell.label} · ${cell.hz.toFixed(2)} Hz`}
                          aria-label={`Select ${cell.label} (${cell.hz.toFixed(1)} Hz)`}
                          className={`w-full py-1.5 px-1 rounded text-[10px] leading-tight transition-colors border ${
                            !cell.withinCap
                              ? 'border-transparent bg-slate-950/50 text-slate-700 cursor-not-allowed'
                              : isLive
                              ? 'border-amber-300 bg-amber-400 text-slate-950 font-bold cursor-pointer'
                              : isSelected
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold cursor-pointer'
                              : isPeak
                              ? 'border-amber-500/60 bg-amber-500/10 text-amber-200 cursor-pointer hover:bg-amber-500/20'
                              : cell.isWhistleZone
                              ? 'border-slate-800/80 bg-amber-500/[0.04] text-slate-200 hover:border-amber-400/50 cursor-pointer'
                              : cell.isUltrasonicZone
                              ? 'border-slate-800/80 bg-cyan-500/[0.04] text-slate-300 hover:border-cyan-400/50 cursor-pointer'
                              : 'border-slate-800/70 bg-slate-900/50 text-slate-300 hover:border-slate-600 cursor-pointer'
                          }`}
                        >
                          <div className="font-semibold">{cell.label}</div>
                          <div
                            className={`text-[9px] mt-0.5 ${
                              isLive ? 'text-slate-900' : 'text-slate-500'
                            }`}
                          >
                            {cell.withinCap ? `${formattedHz}` : '>94k'}
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
