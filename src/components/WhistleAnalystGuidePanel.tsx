import React from 'react';
import {DBVTS_FORMS} from '../audio/acoustics';
import {CalibrationCycle} from '../audio/types';

interface WhistleAnalystGuidePanelProps {
  currentFormCode: string;
  calibrationHistory: CalibrationCycle[];
}

export const WhistleAnalystGuidePanel: React.FC<WhistleAnalystGuidePanelProps> = ({
  currentFormCode,
  calibrationHistory,
}) => {
  return (
    <section
      aria-label="World-class whistle specialist architecture and calibration log"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4"
    >
      {/* Left: DBVTS Vocal Resonance Ladder */}
      <div className="lg:col-span-7 border border-slate-800 bg-[#0D1119] rounded-lg p-5">
        <div className="pb-3 border-b border-slate-800/80">
          <h2 className="text-sm font-semibold text-slate-100">
            สถาปัตยกรรมย่านเสียงหวีด &amp; ระดับเรโซแนนซ์ (DBVTS Resonance Tiers · 16 Hz – 94,000 Hz)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            เกณฑ์วิเคราะห์ระดับสตูดิโอ: แยก Chest/Mix ออกจาก Whistle Mode แท้ด้วยค่า Purity (Sinusoidal Ratio) และเพดาน Overtones ถึง 94 kHz
          </p>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="py-2 pr-3">Tier</th>
                <th className="py-2 pr-3">Resonance Profile</th>
                <th className="py-2 pr-3">ช่วงความถี่ (Hz)</th>
                <th className="py-2 text-right">Target dBFS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {DBVTS_FORMS.map((form) => {
                const isActive = form.code === currentFormCode;
                return (
                  <tr
                    key={form.code}
                    className={isActive ? 'bg-amber-400/10 text-amber-200' : 'text-slate-300'}
                  >
                    <td className="py-2 pr-3 font-semibold whitespace-nowrap">{form.code}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{form.name}</td>
                    <td className="py-2 pr-3 text-cyan-300 whitespace-nowrap">
                      {form.minHz.toLocaleString()} – {form.maxHz.toLocaleString()} Hz
                    </td>
                    <td className="py-2 text-right text-slate-400 whitespace-nowrap">
                      {form.targetDb} dB
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right: Bounded Auto-Calibration Audit Log */}
      <div className="lg:col-span-5 border border-slate-800 bg-[#0D1119] rounded-lg p-5 flex flex-col justify-between">
        <div>
          <div className="pb-3 border-b border-slate-800/80">
            <h2 className="text-sm font-semibold text-slate-100">
              บันทึกการปรับจูนอัตโนมัติ (Bounded Self-Improvement Log)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              ประวัติการปรับพารามิเตอร์ไมโครโฟน 2026 และการย้อนกลับอัตโนมัติ (Rollback) เมื่อ SNR หรือ Pitch Stability ลดลง
            </p>
          </div>

          {calibrationHistory.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              ยังไม่มีรอบการปรับจูน — เปิดแหล่งสัญญาณแล้วกด “จูนค่า 1 รอบ” หรือเปิด “Auto-Tune” ในแผงควบคุมด้านซ้าย
            </div>
          ) : (
            <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
              {calibrationHistory.map((item) => (
                <div
                  key={item.cycle}
                  className="p-2.5 bg-slate-900/60 border border-slate-800/80 rounded text-xs"
                >
                  <div className="flex items-center justify-between font-mono tabular-nums">
                    <span className={item.rolledBack ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                      Cycle #{item.cycle} · {item.rolledBack ? 'ROLLED BACK' : 'APPLIED'}
                    </span>
                    <span className="text-slate-400">
                      Stability {item.stabilityScore.toFixed(2)} · SNR {item.snrDb} dB
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{item.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-800/70 text-[11px] text-slate-400 leading-relaxed space-y-1.5">
          <p>
            <strong className="text-slate-200">หมายเหตุฮาร์ดแวร์ 94,000 Hz:</strong>{' '}
            ไมโครโฟนและ Audio Interface ทั่วไปที่ 48 kHz จะรับเสียงจริงได้สูงสุด 24,000 Hz (Nyquist) หากต่อ Audio Interface ที่ 192 kHz ระบบจะปลดล็อกแบนด์รับเสียงจริงได้ถึง 96,000 Hz ครอบคลุม 94,000 Hz เต็มพิกัด
          </p>
          <p>
            <strong className="text-cyan-300">ติดตั้งเป็นแอป PWA บนมือถือ:</strong>{' '}
            เปิดด้วย Chrome บน Android แล้วกด “ติดตั้งแอป” หรือเมนูจุด 3 จุด → Add to Home screen (บน iOS Safari แตะ Share → Add to Home Screen) เพื่อใช้งานแบบเต็มจอและออฟไลน์ได้
          </p>
        </div>
      </div>
    </section>
  );
};
