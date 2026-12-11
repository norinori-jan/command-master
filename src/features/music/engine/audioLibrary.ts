export type MusicSource =
  | "store-purchase"
  | "cd-import"
  | "garageband"
  | "other";

export type AudioTrack = {
  id: string;
  title: string;
  artist: string;
  album: string;
  source: MusicSource;
  fileName: string;
  mimeType: string;
  fileSize: number;
  duration: number;
  addedAt: number;
  audioUrl: string;
};

const STORAGE_KEY = "command-masters-music-library";

const SUPPORTED_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/aiff",
  "audio/x-aiff",
  "audio/mp4",
  "audio/aac",
  "audio/x-m4a",
];

const SUPPORTED_EXTENSIONS = [
  ".mp3",
  ".wav",
  ".aiff",
  ".aif",
  ".m4a",
  ".aac",
];

const tracks: AudioTrack[] = [];

let currentAudio: HTMLAudioElement | null = null;
let currentObjectUrl: string | null = null;

function createId(): string {
  return crypto.randomUUID();
}

function isSupportedAudio(file: File): boolean {
  const name = file.name.toLowerCase();

  return (
    SUPPORTED_TYPES.includes(file.type) ||
    SUPPORTED_EXTENSIONS.some((ext) => name.endsWith(ext))
  );
}

function getTitle(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, "");
}

export function getTracks(): AudioTrack[] {
  return [...tracks];
}

export function importAudio(
  file: File,
  source: MusicSource = "other",
  artist = "",
  album = ""
): Promise<AudioTrack> {
  return new Promise((resolve, reject) => {
    if (!isSupportedAudio(file)) {
      reject(new Error("対応していない音声形式です。"));
      return;
    }

    const audioUrl = URL.createObjectURL(file);
    const audio = new Audio();

    audio.preload = "metadata";
    audio.src = audioUrl;

    audio.onloadedmetadata = () => {
      const track: AudioTrack = {
        id: createId(),
        title: getTitle(file.name),
        artist,
        album,
        source,
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        duration: Number.isFinite(audio.duration)
          ? audio.duration
          : 0,
        addedAt: Date.now(),
        audioUrl,
      };

      tracks.push(track);
      resolve(track);
    };

    audio.onerror = () => {
      URL.revokeObjectURL(audioUrl);
      reject(new Error("音源を読み込めませんでした。"));
    };
  });
}

export function playTrack(track: AudioTrack): void {
  stopTrack();

  currentObjectUrl = track.audioUrl;
  currentAudio = new Audio(track.audioUrl);

  void currentAudio.play().catch((error) => {
    console.error("音源の再生に失敗しました:", error);
  });
}

export function pauseTrack(): void {
  currentAudio?.pause();
}

export function resumeTrack(): void {
  if (currentAudio) {
    void currentAudio.play().catch((error) => {
      console.error("再生を再開できませんでした:", error);
    });
  }
}

export function stopTrack(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }

  currentObjectUrl = null;
}

export function removeTrack(id: string): void {
  const index = tracks.findIndex((track) => track.id === id);

  if (index === -1) return;

  const track = tracks[index];

  if (currentObjectUrl === track.audioUrl) {
    stopTrack();
  }

  URL.revokeObjectURL(track.audioUrl);
  tracks.splice(index, 1);
}

export function clearLibrary(): void {
  stopTrack();

  tracks.forEach((track) => {
    URL.revokeObjectURL(track.audioUrl);
  });

  tracks.length = 0;
  localStorage.removeItem(STORAGE_KEY);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}