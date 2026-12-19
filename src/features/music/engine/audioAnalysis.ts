
export type TempoPoint = {
  time: number;
  bpm: number;
  rawBpm: number;
  confidence: number;
  isReliable: boolean;
};

export type BpmCandidate = {
  bpm: number;
  score: number;
};

export type SegmentTempoAnalysis = {
  startTime: number;
  endTime: number;
  duration: number;
  bpm: number;
  confidence: number;
  candidates: BpmCandidate[];
};

export type AudioAnalysis = {
  duration: number;
  sampleRate: number;
  channels: number;
  peak: number;
  rms: number;
  waveform: number[];
  bpm: number;
  bpmConfidence: number;
  bpmCandidates: number[];
  tempoTimeline: TempoPoint[];
};

const WAVEFORM_POINTS = 64;
const FRAME_SIZE = 1024;
const HOP_SIZE = 512;

const TEMPO_WINDOW_SECONDS = 12;
const TEMPO_STEP_SECONDS = 6;
const RELIABLE_THRESHOLD = 0.4;

type TempoEstimate = {
  bpm: number;
  confidence: number;
  candidates: BpmCandidate[];
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function estimateBpm(
  samples: Float32Array,
  sampleRate: number
): TempoEstimate {
  const envelope: number[] = [];

  for (
    let start = 0;
    start + FRAME_SIZE <= samples.length;
    start += HOP_SIZE
  ) {
    let energy = 0;

    for (let i = start; i < start + FRAME_SIZE; i++) {
      energy += Math.abs(samples[i]);
    }

    envelope.push(energy / FRAME_SIZE);
  }

  if (envelope.length < 20) {
    return { bpm: 0, confidence: 0, candidates: [] };
  }

  const changes: number[] = [];

  for (let i = 1; i < envelope.length; i++) {
    changes.push(Math.max(0, envelope[i] - envelope[i - 1]));
  }

  const mean =
    changes.reduce((sum, value) => sum + value, 0) /
    changes.length;

  const centered = changes.map((value) => value - mean);

  const frameRate = sampleRate / HOP_SIZE;
  const minLag = Math.floor((60 * frameRate) / 200);
  const maxLag = Math.ceil((60 * frameRate) / 60);

  const correlations: { lag: number; score: number }[] = [];

  for (let lag = minLag; lag <= maxLag; lag++) {
    let correlation = 0;
    let leftEnergy = 0;
    let rightEnergy = 0;

    for (let i = 0; i < centered.length - lag; i++) {
      const a = centered[i];
      const b = centered[i + lag];

      correlation += a * b;
      leftEnergy += a * a;
      rightEnergy += b * b;
    }

    const denominator = Math.sqrt(leftEnergy * rightEnergy);
    const score =
      denominator > 0 ? correlation / denominator : 0;

    correlations.push({ lag, score });
  }

  const peaks = correlations.filter((item, index, array) => {
    const previous = array[index - 1]?.score ?? -Infinity;
    const next = array[index + 1]?.score ?? -Infinity;

    return item.score >= previous && item.score >= next;
  });

  const sortedPeaks = peaks
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const candidates: BpmCandidate[] = [];

  for (const peak of sortedPeaks) {
    const bpm = Math.round((60 * frameRate) / peak.lag);

    if (
      bpm < 60 ||
      bpm > 200 ||
      candidates.some((item) => Math.abs(item.bpm - bpm) < 3)
    ) {
      continue;
    }

    candidates.push({
      bpm,
      score: clamp(peak.score, 0, 1),
    });

    if (candidates.length >= 3) {
      break;
    }
  }

  if (candidates.length === 0) {
    return { bpm: 0, confidence: 0, candidates: [] };
  }

  return {
    bpm: candidates[0].bpm,
    confidence: candidates[0].score,
    candidates,
  };
}

function chooseContinuousBpm(
  estimate: TempoEstimate,
  previousBpm: number
): number {
  if (estimate.candidates.length === 0) {
    return estimate.bpm;
  }

  if (previousBpm <= 0) {
    return estimate.bpm;
  }

  let bestBpm = estimate.bpm;
  let bestScore = -Infinity;

  for (const candidate of estimate.candidates) {
    const difference = Math.abs(candidate.bpm - previousBpm);

    const isOctaveRelated =
      Math.abs(candidate.bpm * 2 - previousBpm) <= 5 ||
      Math.abs(candidate.bpm - previousBpm * 2) <= 5;

    const continuityPenalty = isOctaveRelated
      ? 0.12
      : Math.min(difference / 100, 0.35);

    const adjustedScore = candidate.score - continuityPenalty;

    if (adjustedScore > bestScore) {
      bestScore = adjustedScore;
      bestBpm = candidate.bpm;
    }
  }

  return bestBpm;
}

function analyzeTempoTimeline(
  samples: Float32Array,
  sampleRate: number
): TempoPoint[] {
  const timeline: TempoPoint[] = [];

  const windowSize = Math.floor(
    sampleRate * TEMPO_WINDOW_SECONDS
  );

  const stepSize = Math.floor(
    sampleRate * TEMPO_STEP_SECONDS
  );

  let previousReliableBpm = 0;

  for (let start = 0; start < samples.length; start += stepSize) {
    const end = Math.min(start + windowSize, samples.length);

    if (end - start < sampleRate * 4) {
      break;
    }

    const segment = samples.slice(start, end);
    const estimate = estimateBpm(segment, sampleRate);

    if (estimate.bpm <= 0) {
      timeline.push({
        time: (start + (end - start) / 2) / sampleRate,
        bpm: 0,
        rawBpm: 0,
        confidence: 0,
        isReliable: false,
      });

      continue;
    }

    const isReliable =
      estimate.confidence >= RELIABLE_THRESHOLD;

    const rawBpm = estimate.bpm;
    let displayedBpm = 0;

    if (isReliable) {
      displayedBpm = chooseContinuousBpm(
        estimate,
        previousReliableBpm
      );

      previousReliableBpm = displayedBpm;
    }

    timeline.push({
      time: (start + (end - start) / 2) / sampleRate,
      bpm: displayedBpm,
      rawBpm,
      confidence: estimate.confidence,
      isReliable,
    });
  }

  return timeline;
}

async function decodeAudioFile(audioUrl: string): Promise<AudioBuffer> {
  const response = await fetch(audioUrl);

  if (!response.ok) {
    throw new Error("音声ファイルを読み込めませんでした。");
  }

  const arrayBuffer = await response.arrayBuffer();

  const AudioContextClass =
    window.AudioContext ||
    (window as typeof window & {
      webkitAudioContext?: typeof AudioContext;
    }).webkitAudioContext;

  if (!AudioContextClass) {
    throw new Error("このブラウザは音声分析に対応していません。");
  }

  const audioContext = new AudioContextClass();

  try {
    return await audioContext.decodeAudioData(arrayBuffer);
  } finally {
    await audioContext.close();
  }
}

function createMonoSamples(audioBuffer: AudioBuffer): Float32Array {
  const length = audioBuffer.length;
  const channels = audioBuffer.numberOfChannels;
  const monoSamples = new Float32Array(length);

  for (let channel = 0; channel < channels; channel++) {
    const channelData = audioBuffer.getChannelData(channel);

    for (let i = 0; i < length; i++) {
      monoSamples[i] += channelData[i] / channels;
    }
  }

  return monoSamples;
}

/**
 * 指定した時間範囲だけを分析する。
 * startTimeとendTimeの単位は秒。
 */
export async function analyzeAudioSegment(
  audioUrl: string,
  startTime: number,
  endTime: number
): Promise<SegmentTempoAnalysis> {
  if (
    !Number.isFinite(startTime) ||
    !Number.isFinite(endTime) ||
    startTime < 0 ||
    endTime <= startTime
  ) {
    throw new Error("分析する時間範囲を正しく指定してください。");
  }

  const audioBuffer = await decodeAudioFile(audioUrl);

  const duration = audioBuffer.duration;
  const sampleRate = audioBuffer.sampleRate;

  const actualStart = clamp(startTime, 0, duration);
  const actualEnd = clamp(endTime, 0, duration);

  if (actualEnd - actualStart < 4) {
    throw new Error("分析範囲は4秒以上にしてください。");
  }

  const monoSamples = createMonoSamples(audioBuffer);

  const startSample = Math.floor(actualStart * sampleRate);
  const endSample = Math.floor(actualEnd * sampleRate);

  const segmentSamples = monoSamples.slice(
    startSample,
    endSample
  );

  const estimate = estimateBpm(segmentSamples, sampleRate);

  return {
    startTime: actualStart,
    endTime: actualEnd,
    duration: actualEnd - actualStart,
    bpm: estimate.bpm,
    confidence: estimate.confidence,
    candidates: estimate.candidates,
  };
}

export async function analyzeAudio(
  audioUrl: string
): Promise<AudioAnalysis> {
  const audioBuffer = await decodeAudioFile(audioUrl);

  const duration = audioBuffer.duration;
  const sampleRate = audioBuffer.sampleRate;
  const channels = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;

  let peak = 0;
  let squareSum = 0;

  const monoSamples = new Float32Array(length);

  for (let channel = 0; channel < channels; channel++) {
    const channelData = audioBuffer.getChannelData(channel);

    for (let i = 0; i < length; i++) {
      const value = channelData[i];

      peak = Math.max(peak, Math.abs(value));
      squareSum += value * value;
      monoSamples[i] += value / channels;
    }
  }

  const rms = Math.sqrt(squareSum / (length * channels));

  const waveform: number[] = [];

  const samplesPerPoint = Math.max(
    1,
    Math.floor(length / WAVEFORM_POINTS)
  );

  for (let point = 0; point < WAVEFORM_POINTS; point++) {
    const start = point * samplesPerPoint;
    const end = Math.min(start + samplesPerPoint, length);

    let maximum = 0;

    for (let i = start; i < end; i++) {
      maximum = Math.max(
        maximum,
        Math.abs(monoSamples[i])
      );
    }

    waveform.push(maximum);
  }

  const tempoEstimate = estimateBpm(
    monoSamples,
    sampleRate
  );

  const tempoTimeline = analyzeTempoTimeline(
    monoSamples,
    sampleRate
  );

  return {
    duration,
    sampleRate,
    channels,
    peak,
    rms,
    waveform,
    bpm: tempoEstimate.bpm,
    bpmConfidence: tempoEstimate.confidence,
    bpmCandidates: tempoEstimate.candidates.map(
      (candidate) => candidate.bpm
    ),
    tempoTimeline,
  };
}
