
import * as ort from "onnxruntime-web";

export type StemId =
  | "drums"
  | "bass"
  | "other"
  | "vocals"
  | "guitar"
  | "piano";

export type SeparationProgress = {
  stage: "loading-model" | "decoding" | "separating" | "encoding";
  progress: number;
  message: string;
};

export type SeparatedStem = {
  id: StemId;
  name: string;
  blob: Blob;
  fileName: string;
};

const MODEL_URL =
  "https://huggingface.co/StemSplitio/htdemucs-6s-onnx/resolve/main/htdemucs_6s_fp16weights.onnx";

const SAMPLE_RATE = 44100;
const SEGMENT_SAMPLES = 343980;
const OVERLAP_SAMPLES = Math.floor(SEGMENT_SAMPLES / 4);
const STRIDE = SEGMENT_SAMPLES - OVERLAP_SAMPLES;

const STEMS: { id: StemId; name: string }[] = [
  { id: "drums", name: "ドラム" },
  { id: "bass", name: "ベース" },
  { id: "other", name: "その他の伴奏" },
  { id: "vocals", name: "ボーカル" },
  { id: "guitar", name: "ギター" },
  { id: "piano", name: "ピアノ" },
];

let sessionPromise: Promise<ort.InferenceSession> | null = null;

function notify(
  callback: ((progress: SeparationProgress) => void) | undefined,
  stage: SeparationProgress["stage"],
  progress: number,
  message: string
): void {
  callback?.({
    stage,
    progress: Math.max(0, Math.min(100, progress)),
    message,
  });
}

async function getSession(
  callback?: (progress: SeparationProgress) => void
): Promise<ort.InferenceSession> {
  if (sessionPromise) {
    return sessionPromise;
  }

  sessionPromise = (async () => {
    notify(
      callback,
      "loading-model",
      0,
      "AIモデルをメモリ節約設定で読み込んでいます。"
    );

    ort.env.wasm.numThreads = 1;

    const session = await ort.InferenceSession.create(MODEL_URL, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "disabled",
      executionMode: "sequential",
      enableCpuMemArena: false,
      enableMemPattern: false,
      intraOpNumThreads: 1,
    });

    if (!session.inputNames.includes("mix")) {
      await session.release();
      throw new Error("AIモデルの入力形式が一致しません。");
    }

    if (!session.outputNames.includes("stems")) {
      await session.release();
      throw new Error("AIモデルの出力形式が一致しません。");
    }

    notify(
      callback,
      "loading-model",
      100,
      "AIモデルを読み込みました。"
    );

    return session;
  })().catch((error) => {
    sessionPromise = null;
    throw error;
  });

  return sessionPromise;
}

async function decodeStereo(
  file: File
): Promise<[Float32Array, Float32Array]> {
  const audioContext = new AudioContext();

  try {
    const buffer = await audioContext.decodeAudioData(
      await file.arrayBuffer()
    );

    if (buffer.length === 0) {
      throw new Error("音源を読み込めませんでした。");
    }

    const targetLength = Math.ceil(
      (buffer.length / buffer.sampleRate) * SAMPLE_RATE
    );

    let left: Float32Array;
    let right: Float32Array;

    if (buffer.sampleRate === SAMPLE_RATE) {
      left = new Float32Array(buffer.getChannelData(0));

      right =
        buffer.numberOfChannels > 1
          ? new Float32Array(buffer.getChannelData(1))
          : new Float32Array(left);
    } else {
      const offline = new OfflineAudioContext(
        2,
        targetLength,
        SAMPLE_RATE
      );

      const source = offline.createBufferSource();
      source.buffer = buffer;
      source.connect(offline.destination);
      source.start(0);

      const converted = await offline.startRendering();

      left = new Float32Array(converted.getChannelData(0));
      right = new Float32Array(converted.getChannelData(1));
    }

    return [left, right];
  } finally {
    await audioContext.close();
  }
}

function createChunkWindow(
  fadeIn: boolean,
  fadeOut: boolean
): Float32Array {
  const window = new Float32Array(SEGMENT_SAMPLES);
  window.fill(1);

  if (fadeIn) {
    for (let i = 0; i < OVERLAP_SAMPLES; i++) {
      window[i] = i / OVERLAP_SAMPLES;
    }
  }

  if (fadeOut) {
    for (let i = 0; i < OVERLAP_SAMPLES; i++) {
      window[SEGMENT_SAMPLES - OVERLAP_SAMPLES + i] =
        1 - i / OVERLAP_SAMPLES;
    }
  }

  return window;
}

function createWavHeader(dataSize: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);

  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  return buffer;
}

function encodePcmChunk(
  left: Float32Array,
  right: Float32Array,
  length: number
): Uint8Array<ArrayBuffer> {
  const output = new Uint8Array(new ArrayBuffer(length * 4));
  const view = new DataView(output.buffer);

  for (let i = 0; i < length; i++) {
    const leftSample = Math.max(-1, Math.min(1, left[i]));
    const rightSample = Math.max(-1, Math.min(1, right[i]));

    const leftValue =
      leftSample < 0
        ? Math.round(leftSample * 32768)
        : Math.round(leftSample * 32767);

    const rightValue =
      rightSample < 0
        ? Math.round(rightSample * 32768)
        : Math.round(rightSample * 32767);

    view.setInt16(i * 4, leftValue, true);
    view.setInt16(i * 4 + 2, rightValue, true);
  }

  return output;
}

function createWavBlobFromChunks(
  chunks: Uint8Array<ArrayBuffer>[],
  totalSamples: number
): Blob {
  const dataSize = totalSamples * 4;

  if (dataSize > 0xffffffff - 36) {
    throw new Error("音源が大きすぎるためWAVに変換できません。");
  }

  const actualDataSize = chunks.reduce(
    (total, chunk) => total + chunk.byteLength,
    0
  );

  if (actualDataSize !== dataSize) {
    throw new Error(
      `WAVデータのサイズが一致しません。予定: ${dataSize} bytes / 実際: ${actualDataSize} bytes`
    );
  }

  const header = createWavHeader(dataSize);

  return new Blob([header, ...chunks], {
    type: "audio/wav",
  });
}

function float16ToFloat32(value: number): number {
  const sign = (value & 0x8000) === 0 ? 1 : -1;
  const exponent = (value >> 10) & 0x1f;
  const fraction = value & 0x03ff;

  if (exponent === 0) {
    return sign * Math.pow(2, -14) * (fraction / 1024);
  }

  if (exponent === 31) {
    return fraction === 0 ? sign * Infinity : NaN;
  }

  return (
    sign *
    Math.pow(2, exponent - 15) *
    (1 + fraction / 1024)
  );
}

export async function separateAudio(
  file: File,
  onProgress?: (progress: SeparationProgress) => void
): Promise<SeparatedStem[]> {
  if (file.size === 0) {
    throw new Error("空の音源ファイルは処理できません。");
  }

  let session: ort.InferenceSession | null = null;

  try {
    session = await getSession(onProgress);

    notify(
      onProgress,
      "decoding",
      0,
      "音源を読み込んでいます。"
    );

    const [left, right] = await decodeStereo(file);
    const totalSamples = Math.min(left.length, right.length);

    if (totalSamples === 0) {
      throw new Error("音源の長さが0です。");
    }

    const chunkCount = Math.max(
      1,
      Math.ceil(
        Math.max(0, totalSamples - SEGMENT_SAMPLES) / STRIDE
      ) + 1
    );

    // 各パートの完成済みPCM区間を保持する
    const pcmChunks: Uint8Array<ArrayBuffer>[][] =
      STEMS.map(() => []);

    // 前の区間と重なる部分だけを一時保持する
    const pendingLeft = STEMS.map(
      () => new Float32Array(OVERLAP_SAMPLES)
    );

    const pendingRight = STEMS.map(
      () => new Float32Array(OVERLAP_SAMPLES)
    );

    notify(
      onProgress,
      "separating",
      0,
      `${chunkCount}個の区間に分けて6パートを分析します。`
    );

    for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex++) {
      const start = chunkIndex * STRIDE;

      const chunkLeft = new Float32Array(SEGMENT_SAMPLES);
      const chunkRight = new Float32Array(SEGMENT_SAMPLES);

      const available = Math.min(
        SEGMENT_SAMPLES,
        totalSamples - start
      );

      chunkLeft.set(left.subarray(start, start + available));
      chunkRight.set(right.subarray(start, start + available));

      const input = new Float32Array(2 * SEGMENT_SAMPLES);

      input.set(chunkLeft, 0);
      input.set(chunkRight, SEGMENT_SAMPLES);

      const tensor = new ort.Tensor("float32", input, [
        1,
        2,
        SEGMENT_SAMPLES,
      ]);

      const result = await session.run({
        mix: tensor,
      });

      const output = result.stems;

      if (
        !output ||
        output.dims.length !== 4 ||
        output.dims[0] !== 1 ||
        output.dims[1] !== 6 ||
        output.dims[2] !== 2 ||
        output.dims[3] !== SEGMENT_SAMPLES
      ) {
        throw new Error("AIモデルの出力サイズが一致しません。");
      }

      if (
        output.type !== "float32" &&
        output.type !== "float16"
      ) {
        throw new Error(
          `AIモデルの出力データ型に対応していません: ${output.type}`
        );
      }

      const outputData = output.data as unknown as ArrayLike<number>;
      const isFloat16 = output.type === "float16";

      const isFirst = chunkIndex === 0;
      const isLast = chunkIndex === chunkCount - 1;

      const window = createChunkWindow(
        !isFirst,
        !isLast
      );

      for (let stemIndex = 0; stemIndex < STEMS.length; stemIndex++) {
        const stemOffset =
          stemIndex * 2 * SEGMENT_SAMPLES;

        const leftOffset = stemOffset;
        const rightOffset = stemOffset + SEGMENT_SAMPLES;

        const stemLeft = new Float32Array(SEGMENT_SAMPLES);
        const stemRight = new Float32Array(SEGMENT_SAMPLES);

        // モデル出力に区間ごとの窓関数を適用
        for (let i = 0; i < available; i++) {
          const weight = window[i];

          const rawLeft = outputData[leftOffset + i];
          const rawRight = outputData[rightOffset + i];

          stemLeft[i] =
            (isFloat16 ? float16ToFloat32(rawLeft) : rawLeft) *
            weight;

          stemRight[i] =
            (isFloat16 ? float16ToFloat32(rawRight) : rawRight) *
            weight;
        }

        const pcmParts: Uint8Array<ArrayBuffer>[] = [];

        if (!isFirst) {
          // 前区間のフェードアウト済み末尾と
          // 今回のフェードイン済み先頭を合成する
          const blendLength = Math.min(
            OVERLAP_SAMPLES,
            available
          );

          const blendLeft = new Float32Array(blendLength);
          const blendRight = new Float32Array(blendLength);

          for (let i = 0; i < blendLength; i++) {
            // 両方に窓関数を適用済みなので、そのまま加算する
            blendLeft[i] =
              pendingLeft[stemIndex][i] + stemLeft[i];

            blendRight[i] =
              pendingRight[stemIndex][i] + stemRight[i];
          }

          if (blendLength > 0) {
            pcmParts.push(
              encodePcmChunk(
                blendLeft,
                blendRight,
                blendLength
              )
            );
          }
        }

        if (isLast) {
          // 最終区間は残りの全サンプルを書き出す
          const remainingStart = isFirst
            ? 0
            : OVERLAP_SAMPLES;

          const remainingLength = Math.max(
            0,
            available - remainingStart
          );

          if (remainingLength > 0) {
            pcmParts.push(
              encodePcmChunk(
                stemLeft.subarray(remainingStart),
                stemRight.subarray(remainingStart),
                remainingLength
              )
            );
          }
        } else {
          // 今回確定できる区間を書き出す
          const emitStart = isFirst
            ? 0
            : OVERLAP_SAMPLES;

          const emitEnd = STRIDE;

          const emitLength = Math.max(
            0,
            Math.min(available, emitEnd) - emitStart
          );

          if (emitLength > 0) {
            pcmParts.push(
              encodePcmChunk(
                stemLeft.subarray(
                  emitStart,
                  emitStart + emitLength
                ),
                stemRight.subarray(
                  emitStart,
                  emitStart + emitLength
                ),
                emitLength
              )
            );
          }

          // 次の区間と重なる部分を一時保存
          const pendingStart = STRIDE;

          const pendingLength = Math.min(
            OVERLAP_SAMPLES,
            Math.max(0, available - pendingStart)
          );

          pendingLeft[stemIndex].fill(0);
          pendingRight[stemIndex].fill(0);

          if (pendingLength > 0) {
            pendingLeft[stemIndex].set(
              stemLeft.subarray(
                pendingStart,
                pendingStart + pendingLength
              )
            );

            pendingRight[stemIndex].set(
              stemRight.subarray(
                pendingStart,
                pendingStart + pendingLength
              )
            );
          }
        }

        pcmChunks[stemIndex].push(...pcmParts);
      }

      notify(
        onProgress,
        "separating",
        ((chunkIndex + 1) / chunkCount) * 100,
        `音源を分離しています。${chunkIndex + 1} / ${chunkCount}`
      );
    }

    notify(
      onProgress,
      "encoding",
      0,
      "WAVファイルを作成しています。"
    );

    const separated: SeparatedStem[] = [];

    const baseName = file.name.replace(/\.[^.]+$/, "");

    // PCMデータから6つのWAVを生成
    for (let stemIndex = 0; stemIndex < STEMS.length; stemIndex++) {
      const stem = STEMS[stemIndex];

      const blob = createWavBlobFromChunks(
        pcmChunks[stemIndex],
        totalSamples
      );

      separated.push({
        id: stem.id,
        name: stem.name,
        blob,
        fileName: `${baseName}_${stem.id}.wav`,
      });

      notify(
        onProgress,
        "encoding",
        ((stemIndex + 1) / STEMS.length) * 100,
        `${stem.name}を書き出しています。`
      );
    }

    notify(
      onProgress,
      "encoding",
      100,
      "6パートの分離が完了しました。"
    );

    return separated;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "音源の分離に失敗しました。";

    throw new Error(message);
  }
}

export async function disposeSeparationModel(): Promise<void> {
  if (!sessionPromise) {
    return;
  }

  const promise = sessionPromise;
  sessionPromise = null;

  try {
    const session = await promise;
    await session.release();
  } catch {
    // 読み込みに失敗した場合は解放処理を行いません。
  }
}
