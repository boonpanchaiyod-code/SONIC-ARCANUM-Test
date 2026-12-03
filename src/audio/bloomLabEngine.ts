import {DBVTS_FORMS} from './acoustics';
import {DbvtsFormSpec, TimeSliceSummary} from './types';

export interface VocalProfile {
  name: string;
  currentAge: number;
  genres: string[];
  techniques: string[];
  vocalRangeNotes: string;
  mindsetThemes: string[];
  historyNotes: string[];
}

export interface BloomLabConfig {
  maxCycles: number;
  branchesPerCycle: number;
  lookaheadHorizon: number;
  maxRuntimeMs: number;
  minViableScore: number;
  driftPenaltyWeight: number;
}

export interface TuningWeightsSnapshot {
  noveltyBias: number;
  coherenceBias: number;
  eraProgressionRate: number;
}

export type VariantStatus = 'BEST' | 'POOL' | 'PRUNED';

export interface VariantNode {
  nodeId: string;
  cycle: number;
  origin: string;
  logicTag: string;
  eraName: string;
  eraSpan: string;
  focusGenre: string;
  primaryTech: string;
  secondaryTech: string;
  theme: string;
  mixFormula: string;
  targetForm: DbvtsFormSpec;
  promptText: string;
  lookaheadScore: number;
  critiqueNotes: string;
  status: VariantStatus;
}

export interface BloomCycleRecord {
  cycle: number;
  weightsSnapshot: TuningWeightsSnapshot;
  bestNode: VariantNode;
  allNodes: VariantNode[];
  rolledBack: boolean;
  reason: string;
}

export interface AudioSeedSnapshot {
  sourceName: string;
  durationSec: number;
  sampleRate: number;
  avgDb: number;
  peakDb: number;
  minF0Hz: number | null;
  maxF0Hz: number | null;
  maxWhistlePurity: number;
  dominantForm: DbvtsFormSpec;
  safetyWarnings: string[];
}

export interface BloomExperimentReport {
  thesisTitle: string;
  profile: VocalProfile;
  audioSeed: AudioSeedSnapshot | null;
  guardrails: BloomLabConfig;
  executionSummary: {
    cyclesExecuted: number;
    totalElapsedMs: number;
    stopReason: string;
    bestLookaheadScore: number;
    finalTuningState: TuningWeightsSnapshot;
    rollbackCount: number;
    prunedCount: number;
    bestVariantId: string | null;
  };
  cycles: BloomCycleRecord[];
}

export const DEFAULT_VOCAL_PROFILE: VocalProfile = {
  name: 'Aurelia Vocalist',
  currentAge: 28,
  genres: ['Pop', 'Rock', 'Ballad', 'Experimental'],
  techniques: ['belting', 'falsetto', 'whistle', 'vibrato', 'melisma'],
  vocalRangeNotes: 'C3 - C7+',
  mindsetThemes: ['การทลายกรอบ', 'พลังภายใน', 'มิติที่ซ้อนทับ'],
  historyNotes: [
    'ทดลองเทคนิคเสียงสูงและลูกเล่นหลากหลาย',
    'ต่อยอดแนวคิดเรโซแนนซ์และมิติเสียงข้ามช่วงเวลา',
  ],
};

export const DEFAULT_BLOOM_CONFIG: BloomLabConfig = {
  maxCycles: 4,
  branchesPerCycle: 3,
  lookaheadHorizon: 2,
  maxRuntimeMs: 4000,
  minViableScore: 0.45,
  driftPenaltyWeight: 0.35,
};

const ERA_STAGES: readonly {name: string; span: string; texture: string}[] = [
  {
    name: 'Phase 1: Foundation & Signature',
    span: 'Present -> +20 yrs',
    texture: 'contemporary crisp clarity',
  },
  {
    name: 'Phase 2: Century Gravitas',
    span: 'Mid -> 100 yrs',
    texture: 'spacious acoustic-orchestral depth',
  },
  {
    name: 'Phase 3: Immortal Horizon',
    span: '101 - 200 yrs',
    texture: 'spatial ambient multi-dimensional sound',
  },
  {
    name: 'Phase 4: Multiverse Frontier',
    span: '201+ yrs',
    texture: 'experimental shapeshifting soundscape',
  },
];

const MIX_ORIGINS = [
  'Generator-Core',
  'EternalBloom-Branch',
  'Harmonic-Fusion',
  'Overdrive-Synth',
] as const;

function cleanList(items: string[], fallback: string): string[] {
  const cleaned = items.map((s) => s.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned : [fallback];
}

export function extractAudioSeed(summary: TimeSliceSummary): AudioSeedSnapshot {
  return {
    sourceName: summary.sourceName,
    durationSec: summary.durationSec,
    sampleRate: summary.sampleRate,
    avgDb: summary.avgDb,
    peakDb: summary.peakDb,
    minF0Hz: summary.minF0Hz,
    maxF0Hz: summary.maxF0Hz,
    maxWhistlePurity: summary.maxWhistlePurity,
    dominantForm: summary.dominantForm,
    safetyWarnings: [...summary.safetyWarnings],
  };
}

/**
 * Multi-Agent Autonomous Simulation Lab & EternalBloomMirror Engine:
 * 1) Generator Agent: builds parallel candidate/variant branches per cycle
 * 2) Lookahead Predictor: scores k-step trajectory, diversity, audio fit & drift penalty
 * 3) Critic & Guardrail: labels BEST/POOL/PRUNED & enforces runtime/score caps
 * 4) Self-Improver: bounded weight tuning with automatic safe-state rollback
 */
export class AutonomousBloomLab {
  private readonly profile: VocalProfile;
  private readonly config: BloomLabConfig;
  private readonly audioSeed: AudioSeedSnapshot | null;

  private tuningState: TuningWeightsSnapshot;
  private backupState: TuningWeightsSnapshot;
  private bestOverallScore = -Infinity;
  private bestVariantId: string | null = null;
  private history: BloomCycleRecord[] = [];

  constructor(
    profile: VocalProfile = DEFAULT_VOCAL_PROFILE,
    config: Partial<BloomLabConfig> = {},
    audioSeed: AudioSeedSnapshot | null = null
  ) {
    this.profile = {
      ...profile,
      genres: [...profile.genres],
      techniques: [...profile.techniques],
      mindsetThemes: [...profile.mindsetThemes],
      historyNotes: [...profile.historyNotes],
    };
    this.config = {
      maxCycles: Math.max(1, Math.min(8, Math.round(config.maxCycles ?? DEFAULT_BLOOM_CONFIG.maxCycles))),
      branchesPerCycle: Math.max(
        2,
        Math.min(6, Math.round(config.branchesPerCycle ?? DEFAULT_BLOOM_CONFIG.branchesPerCycle))
      ),
      lookaheadHorizon: Math.max(
        1,
        Math.min(5, Math.round(config.lookaheadHorizon ?? DEFAULT_BLOOM_CONFIG.lookaheadHorizon))
      ),
      maxRuntimeMs: Math.max(200, Math.min(10000, config.maxRuntimeMs ?? DEFAULT_BLOOM_CONFIG.maxRuntimeMs)),
      minViableScore: Math.max(0.1, Math.min(0.95, config.minViableScore ?? DEFAULT_BLOOM_CONFIG.minViableScore)),
      driftPenaltyWeight: Math.max(
        0,
        Math.min(1, config.driftPenaltyWeight ?? DEFAULT_BLOOM_CONFIG.driftPenaltyWeight)
      ),
    };
    this.audioSeed = audioSeed;
    this.tuningState = {
      noveltyBias: 0.5,
      coherenceBias: 0.5,
      eraProgressionRate: 1.0,
    };
    this.backupState = {...this.tuningState};
  }

  generateParallelVariants(cycle: number): VariantNode[] {
    const genres = cleanList(this.profile.genres, 'Fusion');
    const techs = cleanList(this.profile.techniques, 'expressive vocals');
    const themes = cleanList(this.profile.mindsetThemes, 'transcendence');

    const stageIdx = Math.min(
      Math.floor((cycle - 1) * this.tuningState.eraProgressionRate) % ERA_STAGES.length,
      ERA_STAGES.length - 1
    );
    const stage = ERA_STAGES[stageIdx];

    const seedFormIdx = this.audioSeed
      ? Math.max(
          0,
          DBVTS_FORMS.findIndex((f) => f.code === this.audioSeed!.dominantForm.code)
        )
      : 0;

    const nodes: VariantNode[] = [];
    for (let idx = 0; idx < this.config.branchesPerCycle; idx++) {
      const g = genres[(cycle + idx) % genres.length];
      const t1 = techs[(cycle * 2 + idx) % techs.length];
      const t2 = techs[(cycle * 2 + idx + 1) % techs.length];
      const th = themes[(cycle + idx * 2) % themes.length];

      const formIndex = this.audioSeed
        ? (seedFormIdx + idx + (cycle - 1)) % DBVTS_FORMS.length
        : (cycle * 2 + idx) % DBVTS_FORMS.length;
      const targetForm = DBVTS_FORMS[formIndex];

      const origin =
        this.audioSeed && idx === 0 ? 'Audio-Seeded' : MIX_ORIGINS[(cycle + idx) % MIX_ORIGINS.length];
      const logicTag =
        idx === 0
          ? 'CORE_RESONANCE'
          : idx === 1
          ? 'BLOOM_DIVERGENCE'
          : 'HARMONIC_SYNTHESIS';

      const purityPart = this.audioSeed
        ? `Purity ${this.audioSeed.maxWhistlePurity}% · F0max ${
            this.audioSeed.maxF0Hz ? `${this.audioSeed.maxF0Hz.toFixed(0)} Hz` : '—'
          }`
        : `Range ${this.profile.vocalRangeNotes || 'wide'}`;

      const mixFormula = `${targetForm.code} (${targetForm.name}) × [${t1} + ${t2}] @ Target ${targetForm.targetDb} dBFS`;
      const promptText = `[${stage.name}] ${g} with ${stage.texture}, vocals using ${t1} and ${t2}, core theme: ${th}, ${purityPart}, DBVTS tier: ${targetForm.code}.`;

      nodes.push({
        nodeId: `C${cycle}-B${idx + 1}`,
        cycle,
        origin,
        logicTag,
        eraName: stage.name,
        eraSpan: stage.span,
        focusGenre: g,
        primaryTech: t1,
        secondaryTech: t2,
        theme: th,
        mixFormula,
        targetForm,
        promptText,
        lookaheadScore: 0,
        critiqueNotes: '',
        status: 'POOL',
      });
    }

    return nodes;
  }

  predictBranchLookahead(node: VariantNode): {score: number; notes: string} {
    const horizon = this.config.lookaheadHorizon;
    let projectedGain = 0;
    const diversityBonus = node.primaryTech === node.secondaryTech ? 0 : 0.15;

    let audioFitBonus = 0;
    let clipPenalty = 0;
    if (this.audioSeed) {
      if (node.targetForm.code === this.audioSeed.dominantForm.code) {
        audioFitBonus += 0.06;
      }
      if (
        this.audioSeed.maxWhistlePurity >= 65 &&
        (node.targetForm.code === 'W-15' || node.targetForm.code === 'A-XII')
      ) {
        audioFitBonus += 0.06;
      }
      if (this.audioSeed.safetyWarnings.length > 0) {
        clipPenalty = 0.06;
      }
    }

    for (let step = 1; step <= horizon; step++) {
      const decay = 1 / (1 + 0.25 * step);
      const stepSignal =
        this.tuningState.coherenceBias * 0.6 +
        this.tuningState.noveltyBias * 0.4 +
        diversityBonus +
        audioFitBonus;
      projectedGain += stepSignal * decay;
    }

    const lengthFactor = Math.min(node.promptText.length / 190, 1);
    const driftPenalty =
      this.config.driftPenaltyWeight * Math.max(0, lengthFactor - 0.85) + clipPenalty;
    const finalScore = Math.max(0, Math.round((projectedGain - driftPenalty) * 10000) / 10000);

    const notes = `Lookahead(${horizon} steps)=${projectedGain.toFixed(3)}, diversity=${diversityBonus.toFixed(
      2
    )}, audioFit=${audioFitBonus.toFixed(2)}, penalty=${driftPenalty.toFixed(3)}`;

    return {score: finalScore, notes};
  }

  selfImproveStep(cycle: number, bestScore: number): {rolledBack: boolean; reason: string} {
    if (cycle > 1 && bestScore < this.bestOverallScore - 0.25) {
      this.tuningState = {...this.backupState};
      return {
        rolledBack: true,
        reason: 'คะแนน Lookahead ลดลงเกินเพดานความปลอดภัย -> Rollback กลับสู่ค่าที่เสถียรเดิม',
      };
    }

    this.backupState = {...this.tuningState};
    if (bestScore >= this.bestOverallScore) {
      this.bestOverallScore = bestScore;
    }

    const stepDelta = 0.05;
    if (cycle % 2 === 1) {
      this.tuningState.noveltyBias = Math.min(
        0.9,
        Math.round((this.tuningState.noveltyBias + stepDelta) * 1000) / 1000
      );
      this.tuningState.coherenceBias = Math.max(
        0.1,
        Math.round((1 - this.tuningState.noveltyBias) * 1000) / 1000
      );
      return {
        rolledBack: false,
        reason: 'เพิ่ม noveltyBias (+0.05) เพื่อขยายการสำรวจสมมติฐานคู่ขนาน',
      };
    }

    this.tuningState.coherenceBias = Math.min(
      0.9,
      Math.round((this.tuningState.coherenceBias + stepDelta) * 1000) / 1000
    );
    this.tuningState.noveltyBias = Math.max(
      0.1,
      Math.round((1 - this.tuningState.coherenceBias) * 1000) / 1000
    );
    this.tuningState.eraProgressionRate = Math.min(
      1.5,
      Math.round((this.tuningState.eraProgressionRate + 0.05) * 100) / 100
    );
    return {
      rolledBack: false,
      reason: 'เพิ่ม coherenceBias (+0.05) เพื่อยึดแกนเสียงหลักและคุมการเลื่อนยุคอย่างสมดุล',
    };
  }

  runExperiment(): BloomExperimentReport {
    const startMs = performance.now();
    let stopReason = 'เสร็จสมบูรณ์ครบทุกรอบการทดลองที่กำหนด (Completed all configured cycles)';
    let rollbackCount = 0;
    let prunedCount = 0;

    for (let cycle = 1; cycle <= this.config.maxCycles; cycle++) {
      const elapsed = performance.now() - startMs;
      if (elapsed > this.config.maxRuntimeMs) {
        stopReason = `หยุดอย่างปลอดภัยตามเพดานเวลา maxRuntimeMs (${this.config.maxRuntimeMs} ms)`;
        break;
      }

      const candidates = this.generateParallelVariants(cycle);
      for (const node of candidates) {
        const {score, notes} = this.predictBranchLookahead(node);
        node.lookaheadScore = score;
        node.critiqueNotes = notes;
      }

      candidates.sort((a, b) => b.lookaheadScore - a.lookaheadScore);

      candidates.forEach((node, idx) => {
        if (idx === 0) {
          node.status = 'BEST';
        } else if (node.lookaheadScore < this.config.minViableScore) {
          node.status = 'PRUNED';
          prunedCount += 1;
        } else {
          node.status = 'POOL';
        }
      });

      const topNode = candidates[0];
      const prevBest = this.bestOverallScore;
      const {rolledBack, reason} = this.selfImproveStep(cycle, topNode.lookaheadScore);
      if (rolledBack) rollbackCount += 1;
      if (topNode.lookaheadScore >= prevBest) {
        this.bestVariantId = topNode.nodeId;
      }

      this.history.push({
        cycle,
        weightsSnapshot: {...this.tuningState},
        bestNode: {...topNode},
        allNodes: candidates.map((c) => ({...c})),
        rolledBack,
        reason,
      });
    }

    const totalElapsedMs = Math.round((performance.now() - startMs) * 100) / 100;
    return {
      thesisTitle: 'Bounded Multi-Agent Lookahead & DBVTS EternalBloom Simulation Lab',
      profile: this.profile,
      audioSeed: this.audioSeed,
      guardrails: this.config,
      executionSummary: {
        cyclesExecuted: this.history.length,
        totalElapsedMs,
        stopReason,
        bestLookaheadScore:
          this.bestOverallScore === -Infinity ? 0 : this.bestOverallScore,
        finalTuningState: {...this.tuningState},
        rollbackCount,
        prunedCount,
        bestVariantId: this.bestVariantId,
      },
      cycles: this.history,
    };
  }
}
