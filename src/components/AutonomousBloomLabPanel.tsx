import React, {useEffect, useMemo, useState} from 'react';
import {
  Activity,
  Download,
  GitBranch,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AutonomousBloomLab,
  BloomExperimentReport,
  BloomLabConfig,
  DEFAULT_BLOOM_CONFIG,
  DEFAULT_VOCAL_PROFILE,
  extractAudioSeed,
  VocalProfile,
} from '../audio/bloomLabEngine';
import {TimeSliceSummary} from '../audio/types';

interface AutonomousBloomLabPanelProps {
  audioSeedSummary: TimeSliceSummary | null;
  onClearAudioSeed: () => void;
}

export const AutonomousBloomLabPanel: React.FC<AutonomousBloomLabPanelProps> = ({
  audioSeedSummary,
  onClearAudioSeed,
}) => {
  const [name, setName] = useState(DEFAULT_VOCAL_PROFILE.name);
  const [vocalRange, setVocalRange] = useState(DEFAULT_VOCAL_PROFILE.vocalRangeNotes);
  const [genresText, setGenresText] = useState(DEFAULT_VOCAL_PROFILE.genres.join(', '));
  const [techniquesText, setTechniquesText] = useState(DEFAULT_VOCAL_PROFILE.techniques.join(', '));
  const [themesText, setThemesText] = useState(DEFAULT_VOCAL_PROFILE.mindsetThemes.join(', '));

  const [config, setConfig] = useState<BloomLabConfig>(DEFAULT_BLOOM_CONFIG);
  const [report, setReport] = useState<BloomExperimentReport>(() =>
    new AutonomousBloomLab(DEFAULT_VOCAL_PROFILE, DEFAULT_BLOOM_CONFIG, null).runExperiment()
  );

  const audioSeed = useMemo(
    () => (audioSeedSummary ? extractAudioSeed(audioSeedSummary) : null),
    [audioSeedSummary]
  );

  const buildProfile = (): VocalProfile => ({
    name: name.trim() || DEFAULT_VOCAL_PROFILE.name,
    currentAge: DEFAULT_VOCAL_PROFILE.currentAge,
    vocalRangeNotes: vocalRange.trim() || DEFAULT_VOCAL_PROFILE.vocalRangeNotes,
    genres: genresText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    techniques: techniquesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    mindsetThemes: themesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    historyNotes: DEFAULT_VOCAL_PROFILE.historyNotes,
  });

  const handleRunExperiment = () => {
    const lab = new AutonomousBloomLab(buildProfile(), config, audioSeed);
    setReport(lab.runExperiment());
  };

  // Automatically re-run when a new audio seed is sent from Time-Sliced Lab
  useEffect(() => {
    if (!audioSeed) return;
    const lab = new AutonomousBloomLab(
      {
        ...DEFAULT_VOCAL_PROFILE,
        name: name.trim() || DEFAULT_VOCAL_PROFILE.name,
        vocalRangeNotes: vocalRange.trim() || DEFAULT_VOCAL_PROFILE.vocalRangeNotes,
        genres: genresText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        techniques: techniquesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        mindsetThemes: themesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
      config,
      audioSeed
    );
    setReport(lab.runExperiment());
    // Intentionally trigger auto-run only when audioSeed changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioSeed]);

  const handleResetDefaults = () => {
    setName(DEFAULT_VOCAL_PROFILE.name);
    setVocalRange(DEFAULT_VOCAL_PROFILE.vocalRangeNotes);
    setGenresText(DEFAULT_VOCAL_PROFILE.genres.join(', '));
    setTechniquesText(DEFAULT_VOCAL_PROFILE.techniques.join(', '));
    setThemesText(DEFAULT_VOCAL_PROFILE.mindsetThemes.join(', '));
    setConfig(DEFAULT_BLOOM_CONFIG);
    const lab = new AutonomousBloomLab(DEFAULT_VOCAL_PROFILE, DEFAULT_BLOOM_CONFIG, audioSeed);
    setReport(lab.runExperiment());
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurelia-bloom-lab-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const {executionSummary} = report;

  return (
    <section
      aria-label="Multi-Agent Autonomous Bloom and Lookahead Simulation Lab"
      className="border border-slate-800 bg-[#0D1119] rounded-lg p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
        <div>
          <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-amber-400" />
            <span>
              Multi-Agent DBVTS Bloom &amp; Lookahead Lab (จำลองแตกสาย-คำนวณล่วงหน้า-ปรับปรุงอัตโนมัติ)
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            สถาปัตยกรรม 4 โมดูล: Generator (แตกสายคู่ขนาน) · Lookahead Predictor (ประเมินอนาคต k ก้าว) · Critic &amp; Guardrail · Self-Improver &amp; Rollback
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>รีเซ็ตค่าเริ่มต้น</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            data-testid="export-bloom-json-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-700 bg-slate-900 hover:bg-slate-800 text-cyan-300 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Report JSON</span>
          </button>

          <button
            type="button"
            onClick={handleRunExperiment}
            data-testid="run-bloom-lab-btn"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>รันการทดลองอัตโนมัติ</span>
          </button>
        </div>
      </div>

      {/* Audio Seed Banner (if seeded from Time-Sliced Lab) */}
      {audioSeed && (
        <div
          data-testid="bloom-audio-seed-banner"
          className="p-3 bg-cyan-950/30 border border-cyan-500/40 rounded-md flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2.5 font-mono tabular-nums">
            <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="text-cyan-200 font-semibold">Audio Seed Active:</span>
            <span className="text-slate-100">{audioSeed.sourceName}</span>
            <span className="text-slate-500">|</span>
            <span className="text-amber-300">
              {audioSeed.dominantForm.code} · {audioSeed.dominantForm.name}
            </span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-300">
              Max F0: {audioSeed.maxF0Hz ? `${audioSeed.maxF0Hz.toFixed(1)} Hz` : '—'} · Purity{' '}
              {audioSeed.maxWhistlePurity}% · Avg {audioSeed.avgDb.toFixed(1)} dBFS
            </span>
          </div>
          <button
            type="button"
            onClick={onClearAudioSeed}
            aria-label="Clear audio seed"
            className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-rose-300 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>ล้างไฟล์อ้างอิง</span>
          </button>
        </div>
      )}

      {/* Configuration Grid: Profile + Guardrails */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Vocal Profile */}
        <div className="lg:col-span-6 border border-slate-800/80 bg-[#07090E] rounded-md p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            1. โปรไฟล์นักร้อง &amp; มิติการทดลอง (Vocal Profile)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="bloom-artist-name" className="block text-slate-400 mb-1">
                ชื่อโปรไฟล์ / ศิลปิน
              </label>
              <input
                id="bloom-artist-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label htmlFor="bloom-vocal-range" className="block text-slate-400 mb-1">
                ช่วงเสียง (Vocal Range)
              </label>
              <input
                id="bloom-vocal-range"
                type="text"
                value={vocalRange}
                onChange={(e) => setVocalRange(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 font-mono text-amber-300 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="text-xs">
            <label htmlFor="bloom-genres" className="block text-slate-400 mb-1">
              แนวดนตรี (คั่นด้วยจุลภาค)
            </label>
            <input
              id="bloom-genres"
              type="text"
              value={genresText}
              onChange={(e) => setGenresText(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="text-xs">
            <label htmlFor="bloom-techniques" className="block text-slate-400 mb-1">
              เทคนิคการร้อง / เสียงหวีด
            </label>
            <input
              id="bloom-techniques"
              type="text"
              value={techniquesText}
              onChange={(e) => setTechniquesText(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="text-xs">
            <label htmlFor="bloom-themes" className="block text-slate-400 mb-1">
              แก่นแนวคิด (Mindset Themes)
            </label>
            <input
              id="bloom-themes"
              type="text"
              value={themesText}
              onChange={(e) => setThemesText(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* Guardrails */}
        <div className="lg:col-span-6 border border-slate-800/80 bg-[#07090E] rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>2. เพดานความปลอดภัย (Experiment Guardrails)</span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Max Runtime {config.maxRuntimeMs} ms
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono tabular-nums">
            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <label htmlFor="bloom-max-cycles">Max Cycles (รอบทดลอง)</label>
                <span className="text-amber-300">{config.maxCycles} รอบ</span>
              </div>
              <input
                id="bloom-max-cycles"
                type="range"
                min={1}
                max={8}
                step={1}
                value={config.maxCycles}
                onChange={(e) => setConfig((c) => ({...c, maxCycles: Number(e.target.value)}))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <label htmlFor="bloom-branches">Parallel Branches / รอบ</label>
                <span className="text-cyan-300">{config.branchesPerCycle} สาย</span>
              </div>
              <input
                id="bloom-branches"
                type="range"
                min={2}
                max={6}
                step={1}
                value={config.branchesPerCycle}
                onChange={(e) =>
                  setConfig((c) => ({...c, branchesPerCycle: Number(e.target.value)}))
                }
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <label htmlFor="bloom-horizon">Lookahead Horizon (k)</label>
                <span className="text-emerald-300">{config.lookaheadHorizon} ก้าว</span>
              </div>
              <input
                id="bloom-horizon"
                type="range"
                min={1}
                max={5}
                step={1}
                value={config.lookaheadHorizon}
                onChange={(e) =>
                  setConfig((c) => ({...c, lookaheadHorizon: Number(e.target.value)}))
                }
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <label htmlFor="bloom-min-score">Min Viable Score</label>
                <span className="text-slate-200">{config.minViableScore.toFixed(2)}</span>
              </div>
              <input
                id="bloom-min-score"
                type="range"
                min={0.2}
                max={0.9}
                step={0.05}
                value={config.minViableScore}
                onChange={(e) =>
                  setConfig((c) => ({...c, minViableScore: Number(e.target.value)}))
                }
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/70 text-xs font-mono tabular-nums">
            <div className="flex justify-between text-slate-400 mb-1">
              <label htmlFor="bloom-drift-penalty">Drift Penalty Weight</label>
              <span className="text-rose-300">{config.driftPenaltyWeight.toFixed(2)}</span>
            </div>
            <input
              id="bloom-drift-penalty"
              type="range"
              min={0}
              max={0.8}
              step={0.05}
              value={config.driftPenaltyWeight}
              onChange={(e) =>
                setConfig((c) => ({...c, driftPenaltyWeight: Number(e.target.value)}))
              }
              className="w-full accent-rose-400 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Execution Summary KPI Strip */}
      <div
        data-testid="bloom-summary-strip"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono tabular-nums"
      >
        <div className="p-3 bg-[#07090E] border border-slate-800 rounded">
          <div className="text-[10px] uppercase text-slate-500">Cycles Executed</div>
          <div className="mt-1 text-base font-bold text-slate-100">
            {executionSummary.cyclesExecuted} รอบ
          </div>
        </div>

        <div className="p-3 bg-[#07090E] border border-slate-800 rounded">
          <div className="text-[10px] uppercase text-slate-500">Best Lookahead</div>
          <div className="mt-1 text-base font-bold text-amber-300">
            {executionSummary.bestLookaheadScore.toFixed(4)}
          </div>
        </div>

        <div className="p-3 bg-[#07090E] border border-slate-800 rounded">
          <div className="text-[10px] uppercase text-slate-500">Top Variant</div>
          <div className="mt-1 text-base font-bold text-emerald-300">
            {executionSummary.bestVariantId ?? '—'}
          </div>
        </div>

        <div className="p-3 bg-[#07090E] border border-slate-800 rounded">
          <div className="text-[10px] uppercase text-slate-500">Final Bias (Nov / Coh)</div>
          <div className="mt-1 text-sm font-semibold text-cyan-300">
            {executionSummary.finalTuningState.noveltyBias.toFixed(2)} /{' '}
            {executionSummary.finalTuningState.coherenceBias.toFixed(2)}
          </div>
        </div>

        <div className="p-3 bg-[#07090E] border border-slate-800 rounded">
          <div className="text-[10px] uppercase text-slate-500">Pruned / Rollbacks</div>
          <div className="mt-1 text-base font-bold text-slate-200">
            {executionSummary.prunedCount} / {executionSummary.rollbackCount}
          </div>
        </div>

        <div className="p-3 bg-[#07090E] border border-slate-800 rounded">
          <div className="text-[10px] uppercase text-slate-500">Elapsed Time</div>
          <div className="mt-1 text-base font-bold text-slate-200">
            {executionSummary.totalElapsedMs.toFixed(2)} ms
          </div>
        </div>
      </div>

      <div className="text-xs font-mono text-slate-400 flex items-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>Stop Reason: {executionSummary.stopReason}</span>
      </div>

      {/* Generation / Cycle History & Parallel Branches */}
      <div className="space-y-4">
        {report.cycles.map((cycleRec) => (
          <div
            key={cycleRec.cycle}
            data-testid={`bloom-cycle-${cycleRec.cycle}`}
            className="border border-slate-800 bg-[#07090E] rounded-md p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80 text-xs font-mono tabular-nums">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-bold text-amber-300">Cycle #{cycleRec.cycle}</span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-300">{cycleRec.bestNode.eraName}</span>
                <span className="text-slate-500">({cycleRec.bestNode.eraSpan})</span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={
                    cycleRec.rolledBack
                      ? 'text-rose-400 font-semibold'
                      : 'text-emerald-400 font-semibold'
                  }
                >
                  {cycleRec.rolledBack ? '↺ ROLLED BACK' : '✓ BOUNDED UPDATE'}
                </span>
                <span className="text-slate-400">
                  Nov {cycleRec.weightsSnapshot.noveltyBias.toFixed(2)} · Coh{' '}
                  {cycleRec.weightsSnapshot.coherenceBias.toFixed(2)} · Era×
                  {cycleRec.weightsSnapshot.eraProgressionRate.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-300">
              <strong className="text-cyan-300 font-mono">Self-Improver:</strong> {cycleRec.reason}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {cycleRec.allNodes.map((node) => (
                <div
                  key={node.nodeId}
                  className={`p-3 rounded border text-xs space-y-1.5 ${
                    node.status === 'BEST'
                      ? 'border-amber-400/60 bg-amber-400/[0.06]'
                      : node.status === 'PRUNED'
                      ? 'border-rose-800/60 bg-rose-950/20 opacity-80'
                      : 'border-slate-800 bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono tabular-nums">
                    <span className="font-semibold text-slate-100">
                      {node.nodeId} · {node.origin}
                    </span>
                    <span
                      className={
                        node.status === 'BEST'
                          ? 'text-amber-300 font-bold'
                          : node.status === 'PRUNED'
                          ? 'text-rose-400 font-semibold'
                          : 'text-cyan-300'
                      }
                    >
                      {node.status} · {node.lookaheadScore.toFixed(3)}
                    </span>
                  </div>

                  <div className="font-mono text-[11px] text-amber-200">{node.mixFormula}</div>

                  <p className="text-slate-300 leading-relaxed">{node.promptText}</p>

                  <div className="pt-1 border-t border-slate-800/60 font-mono text-[10px] text-slate-400">
                    {node.critiqueNotes}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
