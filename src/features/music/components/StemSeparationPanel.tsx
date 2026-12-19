import { useEffect, useState } from "react";
import {
  getTracks,
  initializeLibrary,
  type AudioTrack,
} from "../engine/audioLibrary";
import {
  separateAudio,
  type SeparatedStem,
  type SeparationProgress,
} from "../engine/sourceSeparation";

type StemWithUrl = SeparatedStem & {
  url: string;
};

const STEM_ORDER = [
  "drums",
  "bass",
  "other",
  "vocals",
  "guitar",
  "piano",
];

export default function StemSeparationPanel() {
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState("");
  const [stems, setStems] = useState<StemWithUrl[]>([]);
  const [progress, setProgress] =
    useState<SeparationProgress | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTracks() {
      try {
        await initializeLibrary();
        const result = await getTracks();

        if (active) {
          setTracks(result);
          if (result.length > 0) {
            setSelectedTrackId(result[0].id);
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "ライブラリを読み込めませんでした。"
          );
        }
      }
    }

    void loadTracks();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      stems.forEach((stem) => URL.revokeObjectURL(stem.url));
    };
  }, [stems]);

  async function handleSeparation() {
    const track = tracks.find(
      (item) => item.id === selectedTrackId
    );

    if (!track) {
      setError("分離する音源を選択してください。");
      return;
    }

    setLoading(true);
    setError("");
    setProgress(null);

    try {
      const response = await fetch(track.audioUrl);

      if (!response.ok) {
        throw new Error("音源ファイルを読み込めませんでした。");
      }

      const blob = await response.blob();

      const file = new File(
        [blob],
        track.fileName,
        {
          type: blob.type || track.mimeType || "audio/mpeg",
        }
      );

      const result = await separateAudio(file, setProgress);

      const nextStems = result.map((stem) => ({
        ...stem,
        url: URL.createObjectURL(stem.blob),
      }));

      setStems(nextStems);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "音源の分離に失敗しました。"
      );
    } finally {
      setLoading(false);
    }
  }

  function downloadStem(stem: StemWithUrl) {
    const link = document.createElement("a");
    link.href = stem.url;
    link.download = stem.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const sortedStems = [...stems].sort(
    (a, b) =>
      STEM_ORDER.indexOf(a.id) - STEM_ORDER.indexOf(b.id)
  );

  return (
    <section className="stem-panel">
      <div className="stem-panel-header">
        <div>
          <p className="stem-eyebrow">AI SOURCE SEPARATION</p>
          <h2>楽器・パート分離</h2>
          <p className="stem-description">
            1つの音源から6種類のパートを分離します。
          </p>
        </div>
      </div>

      <div className="stem-controls">
        <label htmlFor="stem-track-select">
          分離する音源
        </label>

        <select
          id="stem-track-select"
          value={selectedTrackId}
          onChange={(event) =>
            setSelectedTrackId(event.target.value)
          }
          disabled={loading || tracks.length === 0}
        >
          {tracks.length === 0 && (
            <option value="">音源がありません</option>
          )}

          {tracks.map((track) => (
            <option key={track.id} value={track.id}>
              {track.title}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="stem-run-button"
          onClick={handleSeparation}
          disabled={loading || tracks.length === 0}
        >
          {loading ? "分離処理中..." : "6パートに分離する"}
        </button>
      </div>

      {loading && progress && (
        <div className="stem-progress">
          <div className="stem-progress-heading">
            <span>{progress.message}</span>
            <strong>
              {Math.round(progress.progress)}%
            </strong>
          </div>

          <div
            className="stem-progress-track"
            role="progressbar"
            aria-valuenow={progress.progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="stem-progress-value"
              style={{ width: `${progress.progress}%` }}
            />
          </div>
        </div>
      )}

      {loading && (
        <p className="stem-notice">
          初回は約136MBのAIモデルをダウンロードします。
          処理中はブラウザを閉じないでください。
        </p>
      )}

      {error && (
        <div className="stem-error" role="alert">
          {error}
        </div>
      )}

      {sortedStems.length > 0 && (
        <div className="stem-results">
          <div className="stem-results-heading">
            <div>
              <h3>分離結果</h3>
              <p>各パートを個別に再生・保存できます。</p>
            </div>
          </div>

          <div className="stem-list">
            {sortedStems.map((stem) => (
              <article className="stem-item" key={stem.id}>
                <div className="stem-item-heading">
                  <strong>{stem.name}</strong>

                  <button
                    type="button"
                    onClick={() => downloadStem(stem)}
                  >
                    WAVを保存
                  </button>
                </div>

                <audio
                  controls
                  preload="none"
                  src={stem.url}
                />
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}