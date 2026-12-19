import { useEffect, useRef, useState } from "react";
import StemSeparationPanel from "./StemSeparationPanel";
import {
  clearLibrary,
  formatDuration,
  formatFileSize,
  getTracks,
  initializeLibrary,
  importAudio,
  pauseTrack,
  playTrack,
  removeTrack,
  resumeTrack,
  stopTrack,
  type AudioTrack,
  type MusicSource,
} from "../engine/audioLibrary";
import {
  analyzeAudio,
  analyzeAudioSegment,
  type AudioAnalysis,
  type SegmentTempoAnalysis,
} from "../engine/audioAnalysis";

const sourceLabels: Record<MusicSource, string> = {
  "store-purchase": "ストア購入",
  "cd-import": "CD取り込み",
  garageband: "GarageBand",
  other: "その他",
};

const RELIABLE_THRESHOLD = 0.4;

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function parseTimeInput(value: string): number | null {
  const match = value.trim().match(/^(\d{1,3}):([0-5]\d)$/);
  if (!match) return null;

  return Number(match[1]) * 60 + Number(match[2]);
}

export default function MusicDashboard() {
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [source, setSource] = useState<MusicSource>("cd-import");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [analysis, setAnalysis] = useState<AudioAnalysis | null>(null);
  const [analysisTrackId, setAnalysisTrackId] = useState<string | null>(null);
  const [segmentAnalysis, setSegmentAnalysis] =
    useState<SegmentTempoAnalysis | null>(null);
  const [segmentStart, setSegmentStart] = useState("1:11");
  const [segmentEnd, setSegmentEnd] = useState("1:45");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    initializeLibrary()
      .then((loadedTracks) => {
        if (active) setTracks(loadedTracks);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "ライブラリを読み込めませんでした。"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      stopTrack();
    };
  }, []);

  async function handleImport(file?: File) {
    if (!file) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const imported = await importAudio(file, source, artist, album);
      setTracks(getTracks());
      setSelectedTrackId(imported.id);
      setAnalysis(null);
      setAnalysisTrackId(null);
      setSegmentAnalysis(null);
      setNotice("音源をライブラリに保存しました。");
      setArtist("");
      setAlbum("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "音源を取り込めませんでした。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePlay(track: AudioTrack) {
    setError("");

    try {
      if (playingTrackId === track.id && !isPaused) {
        pauseTrack();
        setIsPaused(true);
        return;
      }

      if (playingTrackId === track.id && isPaused) {
        await resumeTrack();
        setIsPaused(false);
        return;
      }

      await playTrack(track);
      setPlayingTrackId(track.id);
      setIsPaused(false);
      setSelectedTrackId(track.id);
    } catch (err) {
      setPlayingTrackId(null);
      setIsPaused(false);
      setError(
        err instanceof Error ? err.message : "再生できませんでした。"
      );
    }
  }

  function handleStop() {
    stopTrack();
    setPlayingTrackId(null);
    setIsPaused(false);
  }

  async function handleAnalyze(track: AudioTrack) {
    setBusy(true);
    setError("");
    setNotice("");
    setSelectedTrackId(track.id);
    setSegmentAnalysis(null);

    try {
      const result = await analyzeAudio(track.audioUrl);
      setAnalysis(result);
      setAnalysisTrackId(track.id);
      setNotice("音源の基本分析と時間別BPM分析が完了しました。");
    } catch (err) {
      setAnalysis(null);
      setAnalysisTrackId(null);
      setSegmentAnalysis(null);
      setError(
        err instanceof Error ? err.message : "音源を分析できませんでした。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleAnalyzeSegment() {
    const track = tracks.find((item) => item.id === analysisTrackId);

    if (!track) {
      setError("分析対象の音源が見つかりません。");
      return;
    }

    const startSeconds = parseTimeInput(segmentStart);
    const endSeconds = parseTimeInput(segmentEnd);

    if (startSeconds === null || endSeconds === null) {
      setError("開始と終了は「分:秒」の形式で入力してください。例：1:11");
      return;
    }

    if (endSeconds <= startSeconds) {
      setError("終了時刻は開始時刻より後にしてください。");
      return;
    }

    if (startSeconds >= track.duration || endSeconds > track.duration) {
      setError(
        `指定時刻が音源の長さを超えています。音源の長さは${formatTime(track.duration)}です。`
      );
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    setSegmentAnalysis(null);

    try {
      const result = await analyzeAudioSegment(
        track.audioUrl,
        startSeconds,
        endSeconds
      );

      setSegmentAnalysis(result);
      setNotice("指定した時間範囲のBPM分析が完了しました。");
    } catch (err) {
      setSegmentAnalysis(null);
      setError(
        err instanceof Error
          ? err.message
          : "指定範囲を分析できませんでした。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(track: AudioTrack) {
    const confirmed = window.confirm(
      `「${track.title}」をライブラリから削除しますか？`
    );

    if (!confirmed) return;

    setError("");
    setNotice("");

    try {
      await removeTrack(track.id);
      setTracks(getTracks());

      if (selectedTrackId === track.id) {
        setSelectedTrackId(null);
      }

      if (analysisTrackId === track.id) {
        setAnalysis(null);
        setAnalysisTrackId(null);
        setSegmentAnalysis(null);
      }

      if (playingTrackId === track.id) {
        setPlayingTrackId(null);
        setIsPaused(false);
      }

      setNotice("音源を削除しました。");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "音源を削除できませんでした。"
      );
    }
  }

  async function handleClearLibrary() {
    if (tracks.length === 0) return;

    const confirmed = window.confirm(
      "ライブラリ内のすべての音源を削除します。この操作は取り消せません。"
    );

    if (!confirmed) return;

    try {
      await clearLibrary();
      setTracks([]);
      setSelectedTrackId(null);
      setPlayingTrackId(null);
      setIsPaused(false);
      setAnalysis(null);
      setAnalysisTrackId(null);
      setSegmentAnalysis(null);
      setNotice("ライブラリを空にしました。");
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ライブラリを消去できませんでした。"
      );
    }
  }

  const timeline = analysis?.tempoTimeline ?? [];

  const timelineWithReliability = timeline.map((point) => ({
    ...point,
    reliable:
      point.isReliable ?? point.confidence >= RELIABLE_THRESHOLD,
  }));

  const reliableCount = timelineWithReliability.filter(
    (point) => point.reliable
  ).length;

  const uncertainCount = timeline.length - reliableCount;

  const reliableBpms = timelineWithReliability
    .filter((point) => point.reliable)
    .map((point) => point.bpm);

  const minBpm =
    reliableBpms.length > 0 ? Math.min(...reliableBpms) : 80;

  const maxBpm =
    reliableBpms.length > 0 ? Math.max(...reliableBpms) : 120;

  const bpmRange = Math.max(20, maxBpm - minBpm);
  const chartMin = Math.max(0, minBpm - bpmRange * 0.25);
  const chartMax = maxBpm + bpmRange * 0.25;

  const chartWidth = 600;
  const chartHeight = 220;
  const chartPadding = 30;

  const chartPoints = timelineWithReliability.map((point, index) => {
    const x =
      timeline.length <= 1
        ? chartWidth / 2
        : chartPadding +
          (index / (timeline.length - 1)) *
            (chartWidth - chartPadding * 2);

    const y =
      chartHeight -
      chartPadding -
      ((point.bpm - chartMin) / (chartMax - chartMin)) *
        (chartHeight - chartPadding * 2);

    return { x, y, index, ...point };
  });

  const chartSegments: Array<typeof chartPoints> = [];
  let currentSegment: typeof chartPoints = [];

  chartPoints.forEach((point) => {
    if (!point.reliable) {
      if (currentSegment.length > 0) {
        chartSegments.push(currentSegment);
        currentSegment = [];
      }
      return;
    }

    currentSegment.push(point);
  });

  if (currentSegment.length > 0) {
    chartSegments.push(currentSegment);
  }

  const analyzedTrack = tracks.find(
    (track) => track.id === analysisTrackId
  );

  return (
    <main className="music-app">
      <header className="music-header">
        <div className="music-brand">
          <div className="music-brand-icon">♫</div>
          <div>
            <p className="music-eyebrow">COMMAND MASTERS</p>
            <h1>Music AI Lab</h1>
          </div>
        </div>
        <p className="music-header-description">
          音源を取り込み、聴いて、分析する。
        </p>
      </header>

      <section className="music-welcome">
        <div>
          <p className="music-eyebrow">YOUR PRIVATE MUSIC WORKSPACE</p>
          <h2>音楽を、もっと深く知る。</h2>
          <p>
            CD音源や購入済みの音源、GarageBandで書き出したファイルを
            このブラウザ内に保存して分析できます。
          </p>
        </div>
        <div className="music-welcome-symbol">♫</div>
      </section>

      {error && (
        <div className="music-message music-error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="music-message music-notice" role="status">
          {notice}
        </div>
      )}

      <section className="music-panel">
        <div className="music-section-heading">
          <div>
            <p className="music-eyebrow">IMPORT</p>
            <h2>音源を追加</h2>
          </div>
          <span className="music-section-icon">＋</span>
        </div>

        <div className="music-import-grid">
          <label className="music-field">
            <span>音源の種類</span>
            <select
              value={source}
              onChange={(event) =>
                setSource(event.target.value as MusicSource)
              }
            >
              <option value="cd-import">CD取り込み</option>
              <option value="store-purchase">ストア購入</option>
              <option value="garageband">GarageBand</option>
              <option value="other">その他</option>
            </select>
          </label>

          <label className="music-field">
            <span>アーティスト（任意）</span>
            <input
              value={artist}
              onChange={(event) => setArtist(event.target.value)}
              placeholder="アーティスト名"
            />
          </label>

          <label className="music-field">
            <span>アルバム（任意）</span>
            <input
              value={album}
              onChange={(event) => setAlbum(event.target.value)}
              placeholder="アルバム名"
            />
          </label>
        </div>

        <input
          ref={fileInputRef}
          className="music-hidden-input"
          type="file"
          accept=".mp3,.wav,.aiff,.aif,.m4a,.aac,audio/*"
          disabled={busy}
          onChange={(event) => handleImport(event.target.files?.[0])}
        />

        <button
          className="music-primary-button"
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          {busy ? "処理中..." : "＋ 音源ファイルを選択"}
        </button>

        <p className="music-help">
          MP3 / WAV / AIFF / M4A / AAC に対応。
          音源ファイルはこのブラウザのIndexedDBに保存します。
        </p>
      </section>

      <section className="music-panel">
        <div className="music-section-heading">
          <div>
            <p className="music-eyebrow">LIBRARY</p>
            <h2>マイライブラリ</h2>
          </div>
          <span className="music-count">{tracks.length} TRACKS</span>
        </div>

        {loading ? (
          <p className="music-empty">ライブラリを読み込んでいます...</p>
        ) : tracks.length === 0 ? (
          <div className="music-empty">
            <div className="music-empty-icon">♫</div>
            <strong>まだ音源がありません</strong>
            <p>上のボタンから音源ファイルを追加してください。</p>
          </div>
        ) : (
          <div className="music-track-list">
            {tracks.map((track) => (
              <article
                className={`music-track ${
                  selectedTrackId === track.id ? "is-selected" : ""
                }`}
                key={track.id}
              >
                <div className="music-track-art">♫</div>

                <div className="music-track-info">
                  <strong>{track.title}</strong>
                  <span>
                    {track.artist || "アーティスト未設定"}
                    {track.album ? ` · ${track.album}` : ""}
                  </span>
                  <small>
                    {sourceLabels[track.source]} ·{" "}
                    {formatDuration(track.duration)} ·{" "}
                    {formatFileSize(track.fileSize)}
                  </small>
                </div>

                <div className="music-track-actions">
                  <button
                    className="music-small-button"
                    type="button"
                    onClick={() => handlePlay(track)}
                    aria-label={
                      playingTrackId === track.id && !isPaused
                        ? "一時停止"
                        : "再生"
                    }
                  >
                    {playingTrackId === track.id && !isPaused ? "Ⅱ" : "▶"}
                  </button>

                  <button
                    className="music-small-button"
                    type="button"
                    disabled={busy}
                    onClick={() => handleAnalyze(track)}
                  >
                    分析
                  </button>

                  <button
                    className="music-small-button music-delete-button"
                    type="button"
                    onClick={() => handleRemove(track)}
                  >
                    削除
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {playingTrackId && (
          <div className="music-player-bar">
            <div>
              <small>NOW PLAYING</small>
              <strong>
                {tracks.find((track) => track.id === playingTrackId)?.title ??
                  "再生中"}
              </strong>
            </div>
            <button
              className="music-secondary-button"
              type="button"
              onClick={handleStop}
            >
              ■ 停止
            </button>
          </div>
        )}

        {tracks.length > 0 && (
          <button
            className="music-text-button"
            type="button"
            onClick={handleClearLibrary}
          >
            ライブラリをすべて削除
          </button>
        )}
      </section>

      <section className="music-panel">
        <div className="music-section-heading">
          <div>
            <p className="music-eyebrow">AUDIO ANALYSIS</p>
            <h2>音源分析</h2>
          </div>
          <span className="music-section-icon">⌁</span>
        </div>

        {!analysis || !analysisTrackId ? (
          <div className="music-empty music-analysis-empty">
            <div className="music-empty-icon">⌁</div>
            <strong>分析する音源を選んでください</strong>
            <p>ライブラリの「分析」ボタンから開始できます。</p>
          </div>
        ) : (
          <div className="music-analysis">
            <h3>{analyzedTrack?.title ?? "分析結果"}</h3>

            <div className="music-analysis-grid">
              <div className="music-stat">
                <span>推定BPM</span>
                <strong>
                  {analysis.bpm !== null
                    ? `${analysis.bpm} BPM`
                    : "測定できません"}
                </strong>
              </div>

              <div className="music-stat">
                <span>再生時間</span>
                <strong>{formatDuration(analysis.duration)}</strong>
              </div>

              <div className="music-stat">
                <span>サンプルレート</span>
                <strong>{analysis.sampleRate.toLocaleString()} Hz</strong>
              </div>

              <div className="music-stat">
                <span>チャンネル</span>
                <strong>{analysis.channels} ch</strong>
              </div>

              <div className="music-stat">
                <span>ピーク</span>
                <strong>{analysis.peak.toFixed(4)}</strong>
              </div>

              <div className="music-stat">
                <span>RMS</span>
                <strong>{analysis.rms.toFixed(4)}</strong>
              </div>
            </div>

            <div className="music-waveform">
              <div className="music-waveform-heading">
                <strong>BPM候補</strong>
                <span>最大3候補</span>
              </div>

              {analysis.bpmCandidates.length > 0 ? (
                <div className="music-analysis-grid">
                  {analysis.bpmCandidates.map((candidate, index) => (
                    <div className="music-stat" key={`${candidate}-${index}`}>
                      <span>
                        {index === 0 ? "第1候補" : `第${index + 1}候補`}
                      </span>
                      <strong>{candidate} BPM</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="music-help">
                  BPM候補を検出できませんでした。
                </p>
              )}
            </div>

            <p className="music-help">
              BPMは音源のリズムから推定した値です。曲によっては実際のテンポと
              半分または2倍程度ずれる場合があります。
              推定信頼度：{(analysis.bpmConfidence * 100).toFixed(1)}%
            </p>

            <div className="music-waveform">
              <div className="music-waveform-heading">
                <strong>指定範囲のBPM分析</strong>
                <span>区間分析</span>
              </div>

              <p className="music-help">
                曲の一部分だけを切り出してBPMを推定します。
                最初のサビを調べる場合は、開始を1:11、終了を1:45に設定してください。
              </p>

              <div className="music-import-grid">
                <label className="music-field">
                  <span>開始時刻（分:秒）</span>
                  <input
                    type="text"
                    value={segmentStart}
                    onChange={(event) => setSegmentStart(event.target.value)}
                    placeholder="1:11"
                    disabled={busy}
                  />
                </label>

                <label className="music-field">
                  <span>終了時刻（分:秒）</span>
                  <input
                    type="text"
                    value={segmentEnd}
                    onChange={(event) => setSegmentEnd(event.target.value)}
                    placeholder="1:45"
                    disabled={busy}
                  />
                </label>
              </div>

              <button
                className="music-primary-button"
                type="button"
                disabled={busy}
                onClick={handleAnalyzeSegment}
              >
                {busy ? "分析中..." : "指定範囲を分析"}
              </button>

              {segmentAnalysis && (
                <div className="music-waveform">
                  <div className="music-waveform-heading">
                    <strong>指定範囲の分析結果</strong>
                    <span>
                      {formatTime(segmentAnalysis.startTime)}〜
                      {formatTime(segmentAnalysis.endTime)}
                    </span>
                  </div>

                  <div className="music-analysis-grid">
                    <div className="music-stat">
                      <span>区間の推定BPM</span>
                      <strong>
                        {segmentAnalysis.bpm !== null
                          ? `${segmentAnalysis.bpm} BPM`
                          : "測定できません"}
                      </strong>
                    </div>

                    <div className="music-stat">
                      <span>分析区間の長さ</span>
                      <strong>
                        {formatTime(segmentAnalysis.duration)}
                      </strong>
                    </div>

                    <div className="music-stat">
                      <span>推定信頼度</span>
                      <strong>
                        {(segmentAnalysis.confidence * 100).toFixed(1)}%
                      </strong>
                    </div>
                  </div>

                  <div className="music-waveform-heading">
                    <strong>区間内のBPM候補</strong>
                    <span>最大3候補</span>
                  </div>

                  {segmentAnalysis.candidates.length > 0 ? (
                    <div className="music-analysis-grid">
                      {segmentAnalysis.candidates.map((candidate, index) => (
                        <div
                          className="music-stat"
                          key={`${candidate}-${index}`}
                        >
                          <span>
                            {index === 0
                              ? "第1候補"
                              : `第${index + 1}候補`}
                          </span>
                          <strong>{candidate.bpm} BPM</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="music-help">
                      この範囲ではBPM候補を検出できませんでした。
                    </p>
                  )}

                  <p className="music-help">
                    この値は指定範囲の音源から計算した参考値です。
                    信頼度は正解率を示す確率ではありません。
                  </p>
                </div>
              )}
            </div>

            <div className="music-waveform">
              <div className="music-waveform-heading">
                <strong>時間別BPM推移</strong>
                <span>{timeline.length} 区間</span>
              </div>

              <div className="music-analysis-grid">
                <div className="music-stat">
                  <span>推定できた区間</span>
                  <strong>{reliableCount} 区間</strong>
                  <small>信頼度40％以上</small>
                </div>

                <div className="music-stat">
                  <span>判定できない区間</span>
                  <strong>{uncertainCount} 区間</strong>
                  <small>信頼度40％未満</small>
                </div>
              </div>

              <p className="music-help">
                {reliableCount === 0
                  ? "この曲では、時間別テンポを十分な信頼度で検出できませんでした。"
                  : `${timeline.length}区間のうち${reliableCount}区間でテンポを推定できました。判定できない区間はグラフに含めていません。`}
              </p>

              {reliableCount > 0 ? (
                <>
                  <div className="music-analysis-legend">
                    <span>
                      <i className="music-legend-dot music-legend-reliable" />
                      信頼度40％以上の推定値
                    </span>
                    <span>
                      <i className="music-legend-dot music-legend-uncertain" />
                      判定できない区間
                    </span>
                  </div>

                  <div style={{ width: "100%", overflowX: "auto" }}>
                    <svg
                      viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                      role="img"
                      aria-label="信頼度の基準を満たした区間だけを表示するBPMグラフ"
                      style={{
                        display: "block",
                        width: "100%",
                        minWidth: "320px",
                        height: "auto",
                      }}
                    >
                      {[0, 0.5, 1].map((ratio) => {
                        const y =
                          chartPadding +
                          ratio * (chartHeight - chartPadding * 2);

                        const bpmValue = Math.round(
                          chartMax - ratio * (chartMax - chartMin)
                        );

                        return (
                          <g key={ratio}>
                            <line
                              x1={chartPadding}
                              y1={y}
                              x2={chartWidth - chartPadding}
                              y2={y}
                              stroke="currentColor"
                              opacity="0.15"
                              strokeDasharray="4 4"
                            />
                            <text
                              x="2"
                              y={y + 4}
                              fontSize="11"
                              fill="currentColor"
                            >
                              {bpmValue}
                            </text>
                          </g>
                        );
                      })}

                      {chartSegments.map((segment, index) =>
                        segment.length >= 2 ? (
                          <polyline
                            key={`segment-${index}`}
                            points={segment
                              .map((point) => `${point.x},${point.y}`)
                              .join(" ")}
                            fill="none"
                            stroke="#3978d5"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        ) : null
                      )}

                      {chartPoints
                        .filter((point) => point.reliable)
                        .map((point, index) => (
                          <g key={`${point.time}-${index}`}>
                            <circle
                              cx={point.x}
                              cy={point.y}
                              r="5"
                              fill="#3978d5"
                            />
                            <title>
                              {formatTime(point.time)}：{point.bpm} BPM
                              ／信頼度
                              {(point.confidence * 100).toFixed(1)}%
                            </title>
                          </g>
                        ))}

                      <text
                        x={chartPadding}
                        y={chartHeight - 5}
                        fontSize="11"
                        fill="currentColor"
                      >
                        {timeline.length > 0
                          ? formatTime(timeline[0].time)
                          : "0:00"}
                      </text>

                      <text
                        x={chartWidth - chartPadding}
                        y={chartHeight - 5}
                        textAnchor="end"
                        fontSize="11"
                        fill="currentColor"
                      >
                        {timeline.length > 0
                          ? formatTime(timeline[timeline.length - 1].time)
                          : "0:00"}
                      </text>
                    </svg>
                  </div>

                  <p className="music-help">
                    縦軸：推定BPM ／ 横軸：曲の時間
                    <br />
                    青い点と線：信頼度40％以上の区間
                    <br />
                    判定できない区間は線でつないでいません。
                  </p>
                </>
              ) : (
                <p className="music-help">
                  グラフに表示できる推定値がありません。別の音源でもお試しください。
                </p>
              )}

              <div className="music-waveform-heading">
                <strong>区間ごとの分析結果</strong>
                <span>{timeline.length} 区間</span>
              </div>

              <div className="music-analysis-grid">
                {timelineWithReliability.map((point, index) => (
                  <div
                    className="music-stat"
                    key={`${point.time}-${index}`}
                    style={{
                      borderLeft: `4px solid ${
                        point.reliable ? "#3978d5" : "#d99a36"
                      }`,
                    }}
                  >
                    <span>{formatTime(point.time)} 付近</span>
                    <strong>
                      {point.reliable ? `${point.bpm} BPM` : "判定できず"}
                    </strong>
                    <small>
                      {point.reliable ? "推定値" : "信頼度が不足"}
                    </small>
                    <small>
                      分析スコア {(point.confidence * 100).toFixed(1)}%
                    </small>
                  </div>
                ))}
              </div>
            </div>

            <div className="music-waveform">
              <div className="music-waveform-heading">
                <strong>波形プレビュー</strong>
                <span>64 POINTS</span>
              </div>

              <div className="music-waveform-bars">
                {analysis.waveform.map((value, index) => (
                  <span
                    key={index}
                    style={{
                      height: `${Math.max(4, value * 100)}%`,
                    }}
                  />
                ))}
              </div>
            </div>

            <p className="music-help">
              波形は各区間の最大振幅を表示しています。
              この分析は音量と基本情報の測定であり、曲名や歌詞の自動認識ではありません。
              BPMの時間別推定も、音源のリズムから算出した参考値です。
              分析スコアは正解率を示す確率ではありません。
            </p>
          </div>
        )}
        <StemSeparationPanel />
              </section>

      {/* AI楽器・パート分離 */}
      <StemSeparationPanel />

      <footer className="music-footer">
        <p>Music AI Lab · Command Masters</p>
        <span>音源データはこのブラウザ内に保存されます。</span>
      </footer>
    </main>
  );
}