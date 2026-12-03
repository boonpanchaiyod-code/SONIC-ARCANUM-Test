import {
  AcousticFrame,
  CalibrationCycle,
  CalibrationWeights,
  LookaheadPrediction,
} from './types';

export const DEFAULT_CALIBRATION_WEIGHTS: CalibrationWeights = {
  noiseThresholdOffsetDb: 0,
  fftSmoothing: 0.45,
  pitchConfidenceFloor: 0.42,
  whistleSensitivity: 0.72,
};

/**
 * Predicts upcoming pitch drift, whistle stability, and break risk
 * across a k-step lookahead horizon based on recent frame telemetry.
 */
export function predictLookaheadStability(
  recentFrames: AcousticFrame[],
  horizonSteps = 4
): LookaheadPrediction {
  const voiced = recentFrames.filter((f) => f.f0Hz !== null);
  if (voiced.length < 2) {
    return {
      horizonSteps,
      projectedScore: 0.85,
      pitchDriftCentsPerSec: 0,
      whistleBreakRisk: 'LOW',
      advisory: 'สัญญาณพร้อมรับข้อมูล — กำลังรอเฟรมต่อเนื่องเพื่อคำนวณล่วงหน้า',
    };
  }

  const latest = voiced[voiced.length - 1];
  const prev = voiced[voiced.length - 2];
  const dt = Math.max(0.02, latest.timeSec - prev.timeSec);
  const centDelta = latest.noteInfo.cents - prev.noteInfo.cents;
  const driftRate = Math.round((centDelta / dt) * 10) / 10;

  let jitterSum = 0;
  for (let i = 1; i < voiced.length; i++) {
    jitterSum += Math.abs(voiced[i].noteInfo.cents - voiced[i - 1].noteInfo.cents);
  }
  const avgJitter = jitterSum / (voiced.length - 1);

  let projected = 0;
  for (let step = 1; step <= horizonSteps; step++) {
    const decay = 1 / (1 + 0.25 * step);
    const stabilityTerm = Math.max(0, 1 - avgJitter / 45);
    const purityBonus = (latest.whistlePurity / 100) * 0.2;
    const clipPenalty = latest.safetyFlag === 'CLIP_WARNING' ? 0.35 : 0;
    projected += (stabilityTerm * 0.8 + purityBonus - clipPenalty) * decay;
  }

  const normalizedScore = Math.max(0, Math.min(1, Math.round((projected / 1.9) * 1000) / 1000));

  let whistleBreakRisk: LookaheadPrediction['whistleBreakRisk'] = 'LOW';
  let advisory = 'ความเสถียรของโทนเสียงและระดับความดังอยู่ในเกณฑ์ดีเยี่ยม';

  if (latest.safetyFlag === 'CLIP_WARNING') {
    whistleBreakRisk = 'HIGH';
    advisory = 'ตรวจพบระดับสัญญาณเข้าใกล้ 0 dBFS — Anti-Clip Limiter กำลังคุมเพดาน';
  } else if (avgJitter > 24 || Math.abs(driftRate) > 120) {
    whistleBreakRisk = 'HIGH';
    advisory = 'ความถี่แกว่งสูงในย่านปลายเสียง — แนะนำเปิด Harmonic Lock เพื่อล็อกพิตช์';
  } else if (avgJitter > 12 || latest.confidence < 0.55) {
    whistleBreakRisk = 'MODERATE';
    advisory = 'มี Micro-vibrato หรือลมแทรกเล็กน้อย — ระบบกำลังปรับ FFT Smoothing';
  }

  return {
    horizonSteps,
    projectedScore: normalizedScore,
    pitchDriftCentsPerSec: driftRate,
    whistleBreakRisk,
    advisory,
  };
}

/**
 * Bounded Self-Improving DSP Calibration Engine with Safe-State Rollback.
 * Evaluates SNR & pitch tracking stability, adjusts DSP weights within hard bounds,
 * and rolls back automatically if quality drops past the safety threshold.
 */
export class AutoCalibrationEngine {
  private weights: CalibrationWeights;
  private backupWeights: CalibrationWeights;
  private bestStabilityScore: number;
  private cycleCount: number;
  private history: CalibrationCycle[];

  constructor(initialWeights?: Partial<CalibrationWeights>) {
    this.weights = {
      ...DEFAULT_CALIBRATION_WEIGHTS,
      ...initialWeights,
    };
    this.backupWeights = {...this.weights};
    this.bestStabilityScore = -Infinity;
    this.cycleCount = 0;
    this.history = [];
  }

  getWeights(): CalibrationWeights {
    return {...this.weights};
  }

  getHistory(): CalibrationCycle[] {
    return [...this.history];
  }

  reset(): void {
    this.weights = {...DEFAULT_CALIBRATION_WEIGHTS};
    this.backupWeights = {...this.weights};
    this.bestStabilityScore = -Infinity;
    this.cycleCount = 0;
    this.history = [];
  }

  step(frames: AcousticFrame[], ambientFloorDb = -62): CalibrationCycle {
    this.cycleCount += 1;

    const voiced = frames.filter((f) => f.f0Hz !== null);
    const avgDb =
      voiced.length > 0
        ? voiced.reduce((sum, f) => sum + f.db, 0) / voiced.length
        : ambientFloorDb;
    const snrDb = Math.round(Math.max(0, avgDb - ambientFloorDb) * 10) / 10;

    const avgConf =
      voiced.length > 0
        ? voiced.reduce((sum, f) => sum + f.confidence, 0) / voiced.length
        : 0.5;
    const clipRatio =
      frames.length > 0
        ? frames.filter((f) => f.safetyFlag === 'CLIP_WARNING').length / frames.length
        : 0;

    const stabilityScore = Math.round(
      Math.max(0, Math.min(1, avgConf * 0.65 + Math.min(1, snrDb / 35) * 0.35 - clipRatio * 0.5)) *
        1000
    ) / 1000;

    // Guardrail: Rollback if performance dropped significantly after cycle 1
    if (this.cycleCount > 1 && stabilityScore < this.bestStabilityScore - 0.22) {
      this.weights = {...this.backupWeights};
      const record: CalibrationCycle = {
        cycle: this.cycleCount,
        timestamp: Date.now(),
        snrDb,
        stabilityScore,
        rolledBack: true,
        reason: 'คะแนนความเสถียรลดลงเกินเกณฑ์ -> ย้อนกลับค่าตั้งค่าปลอดภัยเดิม (Rollback)',
        weightsSnapshot: {...this.weights},
      };
      this.history = [record, ...this.history].slice(0, 12);
      return record;
    }

    this.backupWeights = {...this.weights};
    if (stabilityScore >= this.bestStabilityScore) {
      this.bestStabilityScore = stabilityScore;
    }

    // Bounded incremental adjustments
    let reason = 'ปรับสมดุล FFT Smoothing และ Noise Gate อัตโนมัติ';
    if (snrDb < 14) {
      this.weights.noiseThresholdOffsetDb = Math.min(
        8,
        Math.round((this.weights.noiseThresholdOffsetDb + 1.5) * 10) / 10
      );
      this.weights.fftSmoothing = Math.min(0.75, Math.round((this.weights.fftSmoothing + 0.05) * 100) / 100);
      reason = 'SNR ต่ำ: เพิ่ม Noise Gate Offset และ Smoothing เพื่อตัดเสียงรบกวนพื้นหลัง';
    } else if (voiced.some((f) => (f.f0Hz ?? 0) >= 1046.5)) {
      this.weights.whistleSensitivity = Math.min(
        0.95,
        Math.round((this.weights.whistleSensitivity + 0.04) * 100) / 100
      );
      this.weights.fftSmoothing = Math.max(0.25, Math.round((this.weights.fftSmoothing - 0.04) * 100) / 100);
      reason = 'ตรวจพบย่านเสียงหวีด: ลด Lag ของ FFT และเพิ่ม Whistle Sensitivity';
    } else {
      this.weights.pitchConfidenceFloor = Math.min(
        0.65,
        Math.max(0.32, Math.round((this.weights.pitchConfidenceFloor + (avgConf > 0.7 ? 0.02 : -0.02)) * 100) / 100)
      );
      reason = 'ปรับ Pitch Confidence Floor ให้เหมาะกับโทนเสียงปัจจุบัน';
    }

    const record: CalibrationCycle = {
      cycle: this.cycleCount,
      timestamp: Date.now(),
      snrDb,
      stabilityScore,
      rolledBack: false,
      reason,
      weightsSnapshot: {...this.weights},
    };
    this.history = [record, ...this.history].slice(0, 12);
    return record;
  }
}
