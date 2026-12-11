
import { useRef, useState } from "react";
import {
  getTracks,
  importAudio,
  playTrack,
  pauseTrack,
  stopTrack,
  removeTrack,
  formatDuration,
  formatFileSize,
  type AudioTrack,
  type MusicSource,
} from "../engine/audioLibrary";

export default function MusicDashboard() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tracks, setTracks] = useState<AudioTrack[]>(getTracks());
  const [source, setSource] = useState<MusicSource>("cd-import");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [message, setMessage] = useState("");
  const [playingId, setPlayingId] = useState<string | null>(null);

  async function handleImport(file?: File) {
    if (!file) return;

    try {
      const track = await importAudio(file, source, artist, album);
      setTracks(getTracks());
      setMessage(`「${track.title}」を登録しました。`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "音源を登録できませんでした。"
      );
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handlePlay(track: AudioTrack) {
    if (playingId === track.id) {
      pauseTrack();
      setPlayingId(null);
      return;
    }

    playTrack(track);
    setPlayingId(track.id);
  }

  function handleRemove(track: AudioTrack) {
    removeTrack(track.id);
    setTracks(getTracks());
    setPlayingId(null);
    setMessage(`「${track.title}」を削除しました。`);
  }

  return (
    <main className="music-dashboard">
      <header className="music-header">
        <p className="music-eyebrow">COMMAND MASTERS</p>
        <h1>Music AI Lab</h1>
        <p>自分の音源を登録して、音楽分析の準備をしましょう。</p>
      </header>

      <section className="music-panel">
        <h2>音源を登録</h2>

        <label htmlFor="music-source">音源の種類</label>
        <select
          id="music-source"
          value={source}
          onChange={(event) => setSource(event.target.value as MusicSource)}
        >
          <option value="store-purchase">購入した音楽ファイル</option>
          <option value="cd-import">CDから取り込んだ音源</option>
          <option value="garageband">GarageBandから書き出した音源</option>
          <option value="other">その他の音源</option>
        </select>

        <label htmlFor="music-artist">アーティスト（任意）</label>
        <input
          id="music-artist"
          value={artist}
          onChange={(event) => setArtist(event.target.value)}
          placeholder="アーティスト名"
        />

        <label htmlFor="music-album">アルバム（任意）</label>
        <input
          id="music-album"
          value={album}
          onChange={(event) => setAlbum(event.target.value)}
          placeholder="アルバム名"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".mp3,.wav,.aiff,.aif,.m4a,.aac,audio/*"
          hidden
          onChange={(event) => handleImport(event.target.files?.[0])}
        />

        <button
          className="music-primary-button"
          onClick={() => fileInputRef.current?.click()}
        >
          ＋ 音源ファイルを選択
        </button>

        <p className="music-note">
          MP3・WAV・AIFF・M4A・AACに対応。
          Apple Musicのストリーミング音源は直接取り込めません。
        </p>

        {message && <p className="music-message">{message}</p>}
      </section>

      <section className="music-panel">
        <div className="music-library-heading">
          <h2>マイライブラリ</h2>
          <span>{tracks.length} 曲</span>
        </div>

        {tracks.length === 0 ? (
          <p className="music-empty">
            まだ音源がありません。最初の1曲を登録してみましょう。
          </p>
        ) : (
          <div className="music-track-list">
            {tracks.map((track) => (
              <article className="music-track" key={track.id}>
                <div className="music-track-info">
                  <strong>{track.title}</strong>
                  <span>
                    {track.artist || "アーティスト未設定"} ・{" "}
                    {formatDuration(track.duration)}
                  </span>
                  <small>
                    {track.fileName} ・ {formatFileSize(track.fileSize)}
                  </small>
                </div>

                <div className="music-track-actions">
                  <button onClick={() => handlePlay(track)}>
                    {playingId === track.id ? "一時停止" : "再生"}
                  </button>
                  <button onClick={() => handleRemove(track)}>
                    削除
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <button
          className="music-stop-button"
          onClick={() => {
            stopTrack();
            setPlayingId(null);
          }}
        >
          再生停止
        </button>
      </section>
    </main>
  );
}
