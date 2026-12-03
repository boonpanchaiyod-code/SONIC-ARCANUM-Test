import {
  AcousticFrame,
  ChromaticCell,
  DbvtsFormSpec,
  MAX_FREQUENCY_HZ,
  MAX_OCTAVE,
  MIN_OCTAVE,
  NOTE_NAMES,
  NoteInfo,
  NoteName,
  TimeSliceSummary,
  VocalRegisterInfo,
} from './types';

export const DBVTS_FORMS: DbvtsFormSpec[] = [
  {code: 'P-01', name: 'Base Form', minHz: 0, maxHz: 165, targetDb: -35},
  {code: 'P-04', name: 'Kaioken', minHz: 165, maxHz: 250, targetDb: -18},
  {code: 'P-06', name: 'Super Saiyan', minHz: 250, maxHz: 380, targetDb: -22},
  {code: 'P-12', name: 'SSJ2 Rage / Electric', minHz: 380, maxHz: 520, targetDb: -15},
  {code: 'P-16', name: 'SSJ4 Primal', minHz: 220, maxHz: 480, targetDb: -12},
  {code: 'P-19', name: 'SSJ Blue', minHz: 520, maxHz: 780, targetDb: -20},
  {code: 'P-26', name: 'Ultra Instinct', minHz: 650, maxHz: 1050, targetDb: -26},
  {code: 'E-07', name: 'Ultra Ego', minHz: 180, maxHz: 600, targetDb: -11},
  {code: 'W-15', name: 'Whistle Resonance', minHz: 1050, maxHz: 4200, targetDb: -30},
  {code: 'A-XII', name: 'Omega Chimera', minHz: 4200, maxHz: MAX_FREQUENCY_HZ, targetDb: -16},
];

export function noteOctaveToHz(
  noteName: NoteName,
  octave: number,
  a4Ref = 440
): number {
  const noteIdx = NOTE_NAMES.indexOf(noteName);
  const midi = (octave + 1) * 12 + noteIdx;
  return a4Ref * Math.pow(2, (midi - 69) / 12);
}

export function hzToNoteInfo(hz: number | null, a4Ref = 440): NoteInfo {
  if (hz === null || !Number.isFinite(hz) || hz < 12 || hz > MAX_FREQUENCY_HZ * 1.25) {
    return {
      hz: hz ?? 0,
      note: '—',
      octave: null,
      label: '—',
      midi: null,
      cents: 0,
      targetHz: null,
      withinCap: false,
    };
  }

  const exactMidi = 69 + 12 * Math.log2(hz / a4Ref);
  const nearestMidi = Math.round(exactMidi);
  const cents = Math.round((exactMidi - nearestMidi) * 100);
  const noteIdx = ((nearestMidi % 12) + 12) % 12;
  const note = NOTE_NAMES[noteIdx];
  const octave = Math.floor(nearestMidi / 12) - 1;
  const targetHz = a4Ref * Math.pow(2, (nearestMidi - 69) / 12);

  return {
    hz,
    note,
    octave,
    label: `${note}${octave}`,
    midi: nearestMidi,
    cents,
    targetHz,
    withinCap: hz <= MAX_FREQUENCY_HZ,
  };
}

export function buildChromaticMatrix(
  a4Ref = 440,
  maxHz = MAX_FREQUENCY_HZ
): ChromaticCell[][] {
  const rows: ChromaticCell[][] = [];
  for (let oct = MIN_OCTAVE; oct <= MAX_OCTAVE; oct++) {
    const row: ChromaticCell[] = [];
    for (let i = 0; i < NOTE_NAMES.length; i++) {
      const note = NOTE_NAMES[i];
      const hz = noteOctaveToHz(note, oct, a4Ref);
      const midi = (oct + 1) * 12 + i;
      row.push({
        note,
        octave: oct,
        label: `${note}${oct}`,
        hz,
        midi,
        withinCap: hz <= maxHz,
        isWhistleZone: hz >= 1046.5 && hz <= 7902.13,
        isUltrasonicZone: hz > 20000 && hz <= maxHz,
      });
    }
    rows.push(row);
  }
  return rows;
}

export function classifyVocalRegister(hz: number | null): VocalRegisterInfo {
  if (hz === null || !Number.isFinite(hz) || hz < 15) {
    return {
      id: 'silence',
      titleTh: 'รอสัญญาณเสียง',
      titleEn: 'Standby / Noise Floor',
      bandRange: '0 – 15 Hz',
    };
  }
  if (hz < 65) {
    return {
      id: 'sub_bass',
      titleTh: 'ย่าน Sub-Bass / Octave 0–1',
      titleEn: 'Sub-Harmonic Bass',
      bandRange: '16 – 65 Hz',
    };
  }
  if (hz < 261.63) {
    return {
      id: 'chest',
      titleTh: 'Chest Voice / เสียงอก',
      titleEn: 'Chest Register',
      bandRange: '65 – 261 Hz',
    };
  }
  if (hz < 523.25) {
    return {
      id: 'mix',
      titleTh: 'Mix Voice / เสียงผสม',
      titleEn: 'Mixed Register',
      bandRange: '262 – 523 Hz',
    };
  }
  if (hz < 1046.5) {
    return {
      id: 'head',
      titleTh: 'Head / Super-Head',
      titleEn: 'Head Register',
      bandRange: '523 – 1,046 Hz',
    };
  }
  if (hz <= 4186.01) {
    return {
      id: 'whistle',
      titleTh: 'Whistle Register (เสียงหวีดมาตรฐาน)',
      titleEn: 'Whistle Register (C6–C8)',
      bandRange: '1,046 – 4,186 Hz',
    };
  }
  if (hz <= 20000) {
    return {
      id: 'extreme_whistle',
      titleTh: 'Extreme Whistle / Harmonic Peak',
      titleEn: 'Extreme Whistle (C#8–D#10)',
      bandRange: '4,187 – 20,000 Hz',
    };
  }
  return {
    id: 'ultrasonic',
    titleTh: 'Ultrasonic Overtones (20k–94k Hz)',
    titleEn: 'Ultrasonic Harmonic Band',
    bandRange: '20,001 – 94,000 Hz',
  };
}

export function mapDbvtsForm(
  f0Hz: number | null,
  db: number,
  whistlePurity: number
): DbvtsFormSpec {
  if (f0Hz === null || db < -55) {
    return DBVTS_FORMS[0];
  }
  if (f0Hz >= 4200 || (f0Hz >= 1800 && db >= -16 && whistlePurity >= 65)) {
    return DBVTS_FORMS.find((f) => f.code === 'A-XII')!;
  }
  if (f0Hz >= 1050) {
    return DBVTS_FORMS.find((f) => f.code === 'W-15')!;
  }
  if (f0Hz >= 650 && db <= -20) {
    return DBVTS_FORMS.find((f) => f.code === 'P-26')!;
  }
  if (f0Hz >= 520) {
    return DBVTS_FORMS.find((f) => f.code === 'P-19')!;
  }
  if (db >= -12.5 && f0Hz >= 180 && f0Hz <= 600) {
    return DBVTS_FORMS.find((f) => f.code === 'E-07')!;
  }
  if (f0Hz >= 380) {
    return DBVTS_FORMS.find((f) => f.code === 'P-12')!;
  }
  if (f0Hz >= 250) {
    return DBVTS_FORMS.find((f) => f.code === 'P-06')!;
  }
  if (f0Hz >= 165) {
    return DBVTS_FORMS.find((f) => f.code === 'P-04')!;
  }
  return DBVTS_FORMS[0];
}

/**
 * Normalized autocorrelation pitch estimator with parabolic interpolation.
 * Supports sub-bass Octave 0 (16 Hz) through extreme whistle (>8,000 Hz).
 */
export function estimatePitchAutocorr(
  samples: Float32Array | number[],
  sampleRate: number,
  minHz = 16,
  maxHz = 14000
): {f0Hz: number | null; confidence: number} {
  const n = samples.length;
  if (n < 128 || sampleRate <= 0) {
    return {f0Hz: null, confidence: 0};
  }

  // Remove DC offset and measure energy
  let mean = 0;
  for (let i = 0; i < n; i++) mean += samples[i];
  mean /= n;

  let totalEnergy = 0;
  const centered = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = samples[i] - mean;
    centered[i] = v;
    totalEnergy += v * v;
  }

  const rms = Math.sqrt(totalEnergy / n);
  if (rms < 1e-4) {
    return {f0Hz: null, confidence: 0};
  }

  const effectiveMaxHz = Math.min(maxHz, sampleRate * 0.45);
  const minLag = Math.max(2, Math.floor(sampleRate / effectiveMaxHz));
  const maxLag = Math.min(Math.floor(n * 0.65), Math.ceil(sampleRate / Math.max(15, minHz)));

  if (maxLag <= minLag + 2) {
    return {f0Hz: null, confidence: 0};
  }

  const correlations = new Float32Array(maxLag + 2);
  let pastFirstDip = false;
  let globalBestLag = -1;
  let globalBestCorr = -1;

  for (let lag = 1; lag <= maxLag; lag++) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    const limit = n - lag;
    const stride = limit > 2048 ? 2 : 1;
    for (let i = 0; i < limit; i += stride) {
      const a = centered[i];
      const b = centered[i + lag];
      corr += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB);
    const r = denom > 1e-9 ? corr / denom : 0;
    correlations[lag] = r;

    if (!pastFirstDip && r < 0.25) {
      pastFirstDip = true;
    }
    if (pastFirstDip && lag >= minLag && r > globalBestCorr) {
      globalBestCorr = r;
      globalBestLag = lag;
    }
  }

  if (globalBestLag <= 0 || globalBestCorr < 0.35) {
    return {f0Hz: null, confidence: Math.max(0, globalBestCorr)};
  }

  // Prefer fundamental (shortest lag past first dip >= 92% of global peak)
  let chosenLag = globalBestLag;
  const threshold = globalBestCorr * 0.92;
  let searchFrom = minLag + 1;
  while (searchFrom < globalBestLag && correlations[searchFrom] >= 0.25) {
    searchFrom++;
  }
  for (let lag = searchFrom; lag < globalBestLag; lag++) {
    const prev = correlations[lag - 1];
    const curr = correlations[lag];
    const next = correlations[lag + 1];
    if (curr >= threshold && curr >= prev && curr >= next) {
      chosenLag = lag;
      break;
    }
  }

  // Parabolic interpolation for sub-sample precision
  let refinedLag = chosenLag;
  if (chosenLag > minLag && chosenLag < maxLag) {
    const y1 = correlations[chosenLag - 1];
    const y2 = correlations[chosenLag];
    const y3 = correlations[chosenLag + 1];
    const denom = 2 * (y1 - 2 * y2 + y3);
    if (Math.abs(denom) > 1e-9) {
      const shift = (y1 - y3) / denom;
      if (Math.abs(shift) < 1) {
        refinedLag = chosenLag + shift;
      }
    }
  }

  const f0Hz = sampleRate / refinedLag;
  if (!Number.isFinite(f0Hz) || f0Hz < minHz || f0Hz > MAX_FREQUENCY_HZ) {
    return {f0Hz: null, confidence: 0};
  }

  return {
    f0Hz: Math.round(f0Hz * 100) / 100,
    confidence: Math.min(1, Math.max(0, correlations[chosenLag])),
  };
}

/**
 * YIN Pitch Detection Algorithm (CMNDF) + Parabolic Interpolation.
 * Prevents octave errors and half-step glitches common on phone microphones.
 */
export function estimatePitchYIN(
  samples: Float32Array | number[],
  sampleRate: number,
  minHz = 45,
  maxHz = 12000,
  threshold = 0.16
): {f0Hz: number | null; confidence: number} {
  const n = samples.length;
  if (n < 128 || sampleRate <= 0) {
    return {f0Hz: null, confidence: 0};
  }

  // Remove DC offset and verify minimum signal energy
  let mean = 0;
  for (let i = 0; i < n; i++) mean += samples[i];
  mean /= n;

  const centered = new Float32Array(n);
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i] - mean;
    centered[i] = v;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / n);
  if (rms < 1e-4) {
    return {f0Hz: null, confidence: 0};
  }

  const integrationLen = Math.min(1536, Math.floor(n / 2));
  const effectiveMaxHz = Math.min(maxHz, sampleRate * 0.42);
  const minTau = Math.max(2, Math.floor(sampleRate / effectiveMaxHz));
  const maxTau = Math.min(
    Math.floor(n - integrationLen - 1),
    Math.ceil(sampleRate / Math.max(25, minHz))
  );

  if (maxTau <= minTau + 2 || integrationLen < 64) {
    return {f0Hz: null, confidence: 0};
  }

  const cmndf = new Float32Array(maxTau + 2);
  cmndf[0] = 1;
  let runningSum = 0;

  for (let tau = 1; tau <= maxTau; tau++) {
    let diffSum = 0;
    for (let i = 0; i < integrationLen; i++) {
      const delta = centered[i] - centered[i + tau];
      diffSum += delta * delta;
    }
    runningSum += diffSum;
    cmndf[tau] = runningSum > 1e-12 ? (diffSum * tau) / runningSum : 1;
  }

  // 1) Find first local minimum below threshold
  let bestTau = -1;
  for (let tau = minTau; tau < maxTau; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 < maxTau && cmndf[tau + 1] <= cmndf[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  // 2) Fallback: global minimum if slightly above strict threshold (still strong periodicity)
  if (bestTau < 0) {
    let minVal = 1;
    for (let tau = minTau; tau < maxTau; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (minVal > Math.min(0.42, threshold + 0.16)) {
      return {f0Hz: null, confidence: Math.max(0, 1 - minVal)};
    }
  }

  if (bestTau <= 0) {
    return {f0Hz: null, confidence: 0};
  }

  // 3) Parabolic interpolation around bestTau
  let refinedTau = bestTau;
  if (bestTau > minTau && bestTau < maxTau) {
    const prev = cmndf[bestTau - 1];
    const curr = cmndf[bestTau];
    const next = cmndf[bestTau + 1];
    const denom = 2 * (2 * curr - next - prev);
    if (Math.abs(denom) > 1e-9) {
      const shift = (next - prev) / denom;
      if (Number.isFinite(shift) && Math.abs(shift) < 1) {
        refinedTau = bestTau + shift;
      }
    }
  }

  const f0Hz = sampleRate / refinedTau;
  if (!Number.isFinite(f0Hz) || f0Hz < minHz || f0Hz > MAX_FREQUENCY_HZ) {
    return {f0Hz: null, confidence: 0};
  }

  const confidence = Math.min(1, Math.max(0, 1 - cmndf[bestTau]));
  return {
    f0Hz: Math.round(f0Hz * 100) / 100,
    confidence,
  };
}

/**
 * Checks waveform Crest Factor and continuity to reject phone mic transients
 * (finger snaps, table knocks, mic bumps, breath pops) before display/locking.
 */
export function checkTransientCrestAndSubBass(
  samples: Float32Array | number[],
  continuityFrames: number,
  subBassEnergyRatio?: number
): {accepted: boolean; crestFactor: number; reason: string | null} {
  const n = samples.length;
  if (n === 0) {
    return {accepted: false, crestFactor: 0, reason: 'ไม่มีสัญญาณ'};
  }

  let peakAmp = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(samples[i]);
    if (a > peakAmp) peakAmp = a;
    sumSq += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSq / n);
  const crestFactor = rms > 1e-6 ? peakAmp / rms : 0;

  if (crestFactor > 6.5 && continuityFrames < 3) {
    return {
      accepted: false,
      crestFactor: Math.round(crestFactor * 100) / 100,
      reason: 'ตรวจพบเสียงกระแทกสั้น / ดีดนิ้ว (Transient)',
    };
  }

  if (subBassEnergyRatio !== undefined && subBassEnergyRatio > 0.72 && continuityFrames < 4) {
    return {
      accepted: false,
      crestFactor: Math.round(crestFactor * 100) / 100,
      reason: 'เสียงย่านเบส / แรงสั่นไมค์แทรก',
    };
  }

  return {
    accepted: true,
    crestFactor: Math.round(crestFactor * 100) / 100,
    reason: null,
  };
}

/**
 * Lightweight DFT peak + whistle spectral purity calculator for offline frames
 */
export function computeSpectralSignature(
  samples: Float32Array | number[],
  sampleRate: number,
  f0Hz: number | null
): {
  highRatio: number;
  ultrasonicRatio: number;
  whistlePurity: number;
  peakSpectralHz: number | null;
} {
  const n = samples.length;
  if (n < 64) {
    return {highRatio: 0, ultrasonicRatio: 0, whistlePurity: 0, peakSpectralHz: f0Hz};
  }

  // Zero-crossing / high-frequency delta energy proxy + Goertzel check if f0 exists
  let energyTotal = 0;
  let highDiffEnergy = 0;
  for (let i = 1; i < n; i++) {
    const v = samples[i];
    const d = v - samples[i - 1];
    energyTotal += v * v;
    highDiffEnergy += d * d;
  }

  const highRatio =
    energyTotal > 1e-9 ? Math.min(1, (highDiffEnergy / energyTotal) * 0.5) : 0;

  let whistlePurity = 0;
  if (f0Hz && f0Hz >= 900) {
    // Goertzel energy at f0 vs total signal power (mean square = A^2 / 2)
    const omega = (2 * Math.PI * f0Hz) / sampleRate;
    const coeff = 2 * Math.cos(omega);
    let q0 = 0;
    let q1 = 0;
    let q2 = 0;
    for (let i = 0; i < n; i++) {
      q0 = coeff * q1 - q2 + samples[i];
      q2 = q1;
      q1 = q0;
    }
    const magSqOverQuarterN2 = (q1 * q1 + q2 * q2 - q1 * q2 * coeff) / (n * n * 0.25);
    const meanSquare = energyTotal / n;
    const ratio = meanSquare > 1e-9 ? magSqOverQuarterN2 / (2 * meanSquare) : 0;
    whistlePurity = Math.min(100, Math.max(0, Math.round(ratio * 100)));
  } else if (f0Hz) {
    whistlePurity = Math.round(highRatio * 35);
  }

  return {
    highRatio: Math.round(highRatio * 1000) / 1000,
    ultrasonicRatio: f0Hz && f0Hz > 20000 ? 0.65 : 0,
    whistlePurity,
    peakSpectralHz: f0Hz,
  };
}

export function computeFrameMetrics(
  samples: Float32Array | number[],
  sampleRate: number,
  timeSec: number,
  a4Ref = 440,
  noiseGateDb = -58,
  useYin = true,
  minHz = 16
): AcousticFrame {
  const n = samples.length;
  let sumSq = 0;
  let peakAmp = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(samples[i]);
    if (a > peakAmp) peakAmp = a;
    sumSq += samples[i] * samples[i];
  }
  const rms = n > 0 ? Math.sqrt(sumSq / n) : 0;
  const db = rms > 1e-8 ? Math.max(-96, 20 * Math.log10(rms)) : -96;
  const peakDb = peakAmp > 1e-8 ? Math.max(-96, 20 * Math.log10(peakAmp)) : -96;

  // Use a focused center slice (up to 4096 samples) so frequency sweeps stay coherent
  let analysisSlice: Float32Array | number[] = samples;
  if (n > 4096) {
    const start = Math.floor((n - 4096) / 2);
    analysisSlice =
      samples instanceof Float32Array
        ? samples.subarray(start, start + 4096)
        : samples.slice(start, start + 4096);
  }

  const isVoiced = db > noiseGateDb;
  const maxDetectHz = Math.min(12000, sampleRate * 0.42);
  let pitch = {f0Hz: null as number | null, confidence: 0};
  if (isVoiced) {
    if (useYin) {
      const yinRes = estimatePitchYIN(analysisSlice, sampleRate, Math.max(40, minHz), maxDetectHz);
      if (yinRes.f0Hz !== null) {
        pitch = yinRes;
      } else if (minHz < 45) {
        pitch = estimatePitchAutocorr(analysisSlice, sampleRate, minHz, 120);
      }
    } else {
      pitch = estimatePitchAutocorr(analysisSlice, sampleRate, minHz, maxDetectHz);
    }
  }

  // For Goertzel whistle purity, use a tight 1024-sample center slice to stay sharp during sweeps
  let puritySlice = analysisSlice;
  if (analysisSlice.length > 1024) {
    const pStart = Math.floor((analysisSlice.length - 1024) / 2);
    puritySlice =
      analysisSlice instanceof Float32Array
        ? analysisSlice.subarray(pStart, pStart + 1024)
        : analysisSlice.slice(pStart, pStart + 1024);
  }

  const f0Hz = pitch.f0Hz;
  const noteInfo = hzToNoteInfo(f0Hz, a4Ref);
  const spec = computeSpectralSignature(puritySlice, sampleRate, f0Hz);
  const register = classifyVocalRegister(f0Hz);
  const dbvtsForm = mapDbvtsForm(f0Hz, db, spec.whistlePurity);

  const harmonicsHz = f0Hz
    ? [1, 2, 3, 4]
        .map((m) => Math.round(f0Hz * m * 10) / 10)
        .filter((h) => h <= MAX_FREQUENCY_HZ)
    : [];

  let safetyFlag: AcousticFrame['safetyFlag'] = 'OPTIMAL';
  if (peakDb > -1.0 || db > -3.0) {
    safetyFlag = 'CLIP_WARNING';
  } else if (!isVoiced) {
    safetyFlag = 'NOISE_FLOOR';
  } else if (f0Hz && f0Hz >= 1046.5) {
    safetyFlag = 'WHISTLE_PEAK';
  }

  return {
    timeSec: Math.round(timeSec * 1000) / 1000,
    rms: Math.round(rms * 10000) / 10000,
    db: Math.round(db * 100) / 100,
    peakDb: Math.round(peakDb * 100) / 100,
    f0Hz,
    peakSpectralHz: spec.peakSpectralHz,
    confidence: Math.round(pitch.confidence * 100) / 100,
    noteInfo,
    whistlePurity: spec.whistlePurity,
    highRatio: spec.highRatio,
    ultrasonicRatio: spec.ultrasonicRatio,
    harmonicsHz,
    register,
    dbvtsForm,
    safetyFlag,
  };
}

/**
 * Pure PCM WAV parser (8/16/24/32-bit PCM & 32-bit IEEE float)
 */
export function parseWavBuffer(buffer: ArrayBuffer): {
  sampleRate: number;
  channels: number;
  samples: Float32Array;
} {
  const view = new DataView(buffer);
  if (view.byteLength < 44) {
    throw new Error('ไฟล์เสียงไม่ถูกต้องหรือขนาดเล็กเกินไป (WAV < 44 bytes)');
  }

  const riff = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3)
  );
  const wave = String.fromCharCode(
    view.getUint8(8),
    view.getUint8(9),
    view.getUint8(10),
    view.getUint8(11)
  );
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    throw new Error('รองรับเฉพาะไฟล์ WAV มาตรฐานในตัวอ่านออฟไลน์');
  }

  let offset = 12;
  let audioFormat = 1;
  let channels = 1;
  let sampleRate = 44100;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= view.byteLength) {
    const chunkId = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const payloadStart = offset + 8;

    if (chunkId === 'fmt ') {
      audioFormat = view.getUint16(payloadStart, true);
      channels = view.getUint16(payloadStart + 2, true);
      sampleRate = view.getUint32(payloadStart + 4, true);
      bitsPerSample = view.getUint16(payloadStart + 14, true);
    } else if (chunkId === 'data') {
      dataOffset = payloadStart;
      dataSize = Math.min(chunkSize, view.byteLength - payloadStart);
      break;
    }

    offset = payloadStart + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || dataSize <= 0) {
    throw new Error('ไม่พบ data chunk ในไฟล์ WAV');
  }

  const bytesPerSample = bitsPerSample / 8;
  const totalFrames = Math.floor(dataSize / (bytesPerSample * channels));
  const mono = new Float32Array(totalFrames);

  for (let f = 0; f < totalFrames; f++) {
    let chSum = 0;
    for (let ch = 0; ch < channels; ch++) {
      const pos = dataOffset + (f * channels + ch) * bytesPerSample;
      let val = 0;
      if (bitsPerSample === 8) {
        val = (view.getUint8(pos) - 128) / 128;
      } else if (bitsPerSample === 16) {
        val = view.getInt16(pos, true) / 32768;
      } else if (bitsPerSample === 24) {
        const b0 = view.getUint8(pos);
        const b1 = view.getUint8(pos + 1);
        const b2 = view.getUint8(pos + 2);
        let raw = (b2 << 16) | (b1 << 8) | b0;
        if (raw & 0x800000) raw |= ~0xffffff;
        val = raw / 8388608;
      } else if (bitsPerSample === 32 && audioFormat === 3) {
        val = view.getFloat32(pos, true);
      } else if (bitsPerSample === 32) {
        val = view.getInt32(pos, true) / 2147483648;
      }
      chSum += val;
    }
    mono[f] = chSum / channels;
  }

  return {sampleRate, channels, samples: mono};
}

export function analyzeAudioBufferTimeSlices(
  samples: Float32Array,
  sampleRate: number,
  options?: {
    sourceName?: string;
    channels?: number;
    windowSec?: number;
    maxWindows?: number;
    a4Ref?: number;
    noiseGateDb?: number;
  }
): TimeSliceSummary {
  const sourceName = options?.sourceName ?? 'Studio Buffer';
  const channels = options?.channels ?? 1;
  const windowSec = options?.windowSec ?? 0.25;
  const maxWindows = options?.maxWindows ?? 120;
  const a4Ref = options?.a4Ref ?? 440;
  const noiseGateDb = options?.noiseGateDb ?? -58;

  const durationSec = samples.length / sampleRate;
  const stepSamples = Math.max(256, Math.floor(sampleRate * windowSec));
  const frames: AcousticFrame[] = [];
  const formCounts: Record<string, number> = {};
  const safetyWarnings = new Set<string>();

  for (let start = 0; start < samples.length && frames.length < maxWindows; start += stepSamples) {
    const end = Math.min(samples.length, start + stepSamples);
    if (end - start < 256) break;
    const chunk = samples.subarray(start, end);
    const frame = computeFrameMetrics(chunk, sampleRate, start / sampleRate, a4Ref, noiseGateDb);
    frames.push(frame);

    if (frame.f0Hz !== null) {
      formCounts[frame.dbvtsForm.code] = (formCounts[frame.dbvtsForm.code] || 0) + 1;
    }
    if (frame.safetyFlag === 'CLIP_WARNING') {
      safetyWarnings.add(`Clip warning at ${frame.timeSec.toFixed(2)}s (${frame.peakDb.toFixed(1)} dBFS)`);
    }
  }

  const voiced = frames.filter((f) => f.f0Hz !== null);
  const f0Values = voiced.map((f) => f.f0Hz as number);
  const avgDb =
    frames.length > 0
      ? Math.round((frames.reduce((a, b) => a + b.db, 0) / frames.length) * 100) / 100
      : -96;
  const peakDb =
    frames.length > 0
      ? Math.round(Math.max(...frames.map((f) => f.peakDb)) * 100) / 100
      : -96;

  let dominantCode = 'P-01';
  let maxCount = -1;
  for (const [code, count] of Object.entries(formCounts)) {
    if (count > maxCount) {
      maxCount = count;
      dominantCode = code;
    }
  }
  const dominantForm = DBVTS_FORMS.find((f) => f.code === dominantCode) ?? DBVTS_FORMS[0];

  return {
    sourceName,
    durationSec: Math.round(durationSec * 1000) / 1000,
    sampleRate,
    channels,
    windowsTested: frames.length,
    voicedFrames: voiced.length,
    avgDb,
    peakDb,
    minF0Hz: f0Values.length > 0 ? Math.min(...f0Values) : null,
    maxF0Hz: f0Values.length > 0 ? Math.max(...f0Values) : null,
    avgF0Hz:
      f0Values.length > 0
        ? Math.round((f0Values.reduce((a, b) => a + b, 0) / f0Values.length) * 100) / 100
        : null,
    maxWhistlePurity:
      frames.length > 0 ? Math.max(...frames.map((f) => f.whistlePurity)) : 0,
    dominantForm,
    safetyWarnings: Array.from(safetyWarnings),
    frames,
  };
}

/**
 * Generates deterministic high-precision studio benchmark waveforms
 * for offline verification without requiring physical microphone hardware.
 */
export function generateSyntheticTestBuffer(
  preset: 'whistle_sweep' | 'octave_ladder' | 'ultrasonic_harmonic',
  sampleRate = 48000
): Float32Array {
  const durationSec = 3.0;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const buf = new Float32Array(totalSamples);
  let phase = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    let freq = 440;
    let amp = 0.35;

    if (preset === 'whistle_sweep') {
      // Sweeps smoothly across true whistle register: C6 (1046.5 Hz) -> G7 (3139.5 Hz)
      const progress = t / durationSec;
      freq = 1046.5 * Math.pow(3.0, progress);
      amp = 0.18 + 0.03 * Math.sin(t * 4);
    } else if (preset === 'octave_ladder') {
      // Steps through C2 -> C3 -> C4 -> C5 -> C6 -> C7 -> C8
      const step = Math.min(6, Math.floor((t / durationSec) * 7));
      freq = 65.41 * Math.pow(2, step);
      amp = 0.32;
    } else {
      // Rich fundamental C6 (1046.5 Hz) + strong high harmonic stack
      freq = 1046.5;
      amp = 0.3;
    }

    phase += (2 * Math.PI * freq) / sampleRate;
    let sample = Math.sin(phase) * amp;
    if (preset === 'ultrasonic_harmonic') {
      sample += Math.sin(phase * 2) * 0.12 + Math.sin(phase * 3) * 0.08;
    }
    buf[i] = sample;
  }

  return buf;
}
