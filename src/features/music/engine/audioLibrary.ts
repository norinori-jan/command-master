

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

type StoredAudioTrack = Omit<AudioTrack, "audioUrl"> & {
  blob: Blob;
};

const DB_NAME = "command-masters-music-library";
const DB_VERSION = 1;
const STORE_NAME = "tracks";

let databasePromise: Promise<IDBDatabase> | null = null;
let tracks: AudioTrack[] = [];
let currentAudio: HTMLAudioElement | null = null;
let currentTrackId: string | null = null;

const objectUrls = new Map<string, string>();

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getDatabase(): Promise<IDBDatabase> {
  if (databasePromise) {
    return databasePromise;
  }

  databasePromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("このブラウザはIndexedDBに対応していません。"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, {
          keyPath: "id",
        });

        store.createIndex("addedAt", "addedAt", {
          unique: false,
        });
      }
    };

    request.onsuccess = () => {
      const database = request.result;

      database.onversionchange = () => {
        database.close();
        databasePromise = null;
      };

      resolve(database);
    };

    request.onerror = () => {
      databasePromise = null;
      reject(request.error ?? new Error("音源データベースを開けませんでした。"));
    };

    request.onblocked = () => {
      databasePromise = null;
      reject(new Error("別のタブがデータベースを使用しています。"));
    };
  });

  return databasePromise;
}

function createTrackUrl(
  id: string,
  blob: Blob
): string {
  const existingUrl = objectUrls.get(id);

  if (existingUrl) {
    return existingUrl;
  }

  const url = URL.createObjectURL(blob);
  objectUrls.set(id, url);

  return url;
}

export async function initializeLibrary(): Promise<AudioTrack[]> {
  const database = await getDatabase();

  const storedTracks = await new Promise<StoredAudioTrack[]>(
    (resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();

      request.onsuccess = () => {
        resolve(request.result as StoredAudioTrack[]);
      };

      request.onerror = () => {
        reject(request.error ?? new Error("音源一覧を読み込めませんでした。"));
      };
    }
  );

  const nextTracks = storedTracks
    .sort((a, b) => b.addedAt - a.addedAt)
    .map((stored) => {
      return {
        id: stored.id,
        title: stored.title,
        artist: stored.artist,
        album: stored.album,
        source: stored.source,
        fileName: stored.fileName,
        mimeType: stored.mimeType,
        fileSize: stored.fileSize,
        duration: stored.duration,
        addedAt: stored.addedAt,
        audioUrl: createTrackUrl(stored.id, stored.blob),
      };
    });

  const activeIds = new Set(nextTracks.map((track) => track.id));

  for (const [id, url] of objectUrls) {
    if (!activeIds.has(id)) {
      URL.revokeObjectURL(url);
      objectUrls.delete(id);
    }
  }

  tracks = nextTracks;
  return [...tracks];
}

export function getTracks(): AudioTrack[] {
  return [...tracks];
}

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const temporaryUrl = URL.createObjectURL(file);
    const audio = new Audio();

    audio.preload = "metadata";
    audio.src = temporaryUrl;

    const cleanup = () => {
      URL.revokeObjectURL(temporaryUrl);
      audio.removeAttribute("src");
      audio.load();
    };

    audio.onloadedmetadata = () => {
      const duration = Number.isFinite(audio.duration)
        ? audio.duration
        : 0;

      cleanup();
      resolve(duration);
    };

    audio.onerror = () => {
      cleanup();
      resolve(0);
    };
  });
}

export async function importAudio(
  file: File,
  source: MusicSource = "other",
  artist = "",
  album = ""
): Promise<AudioTrack> {
  const supportedExtensions = [
    ".mp3",
    ".wav",
    ".aiff",
    ".aif",
    ".m4a",
    ".aac",
  ];

  const extension = file.name
    .toLowerCase()
    .slice(file.name.lastIndexOf("."));

  if (!supportedExtensions.includes(extension)) {
    throw new Error("対応していない音声形式です。");
  }

  if (file.size === 0) {
    throw new Error("ファイルの中身が空です。");
  }

  await initializeLibrary();

  const duration = await readAudioDuration(file);
  const id = createId();

  const storedTrack: StoredAudioTrack = {
    id,
    title: file.name.replace(/\.[^.]+$/, ""),
    artist,
    album,
    source,
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    fileSize: file.size,
    duration,
    addedAt: Date.now(),
    blob: file,
  };

  const database = await getDatabase();

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).add(storedTrack);

    transaction.oncomplete = () => resolve();

    transaction.onerror = () => {
      reject(transaction.error ?? new Error("音源を保存できませんでした。"));
    };

    transaction.onabort = () => {
      reject(transaction.error ?? new Error("音源の保存が中断されました。"));
    };
  });

  await initializeLibrary();

  const importedTrack = tracks.find((track) => track.id === id);

  if (!importedTrack) {
    throw new Error("保存した音源を一覧に追加できませんでした。");
  }

  return importedTrack;
}

export async function playTrack(track: AudioTrack): Promise<void> {
  stopTrack();

  const audio = new Audio(track.audioUrl);

  currentAudio = audio;
  currentTrackId = track.id;

  audio.onended = () => {
    if (currentAudio === audio) {
      currentAudio = null;
      currentTrackId = null;
    }
  };

  audio.onerror = () => {
    if (currentAudio === audio) {
      currentAudio = null;
      currentTrackId = null;
    }
  };

  try {
    await audio.play();
  } catch (error) {
    if (currentAudio === audio) {
      currentAudio = null;
      currentTrackId = null;
    }

    throw error;
  }
}

export function pauseTrack(): void {
  currentAudio?.pause();
}

export async function resumeTrack(): Promise<void> {
  if (!currentAudio) {
    return;
  }

  await currentAudio.play();
}

export function stopTrack(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.removeAttribute("src");
    currentAudio.load();
  }

  currentAudio = null;
  currentTrackId = null;
}

export function getCurrentTrackId(): string | null {
  return currentTrackId;
}

export async function removeTrack(id: string): Promise<void> {
  if (currentTrackId === id) {
    stopTrack();
  }

  const database = await getDatabase();

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => resolve();

    transaction.onerror = () => {
      reject(transaction.error ?? new Error("音源を削除できませんでした。"));
    };

    transaction.onabort = () => {
      reject(transaction.error ?? new Error("音源の削除が中断されました。"));
    };
  });

  const url = objectUrls.get(id);

  if (url) {
    URL.revokeObjectURL(url);
    objectUrls.delete(id);
  }

  tracks = tracks.filter((track) => track.id !== id);
}

export async function clearLibrary(): Promise<void> {
  stopTrack();

  const database = await getDatabase();

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).clear();

    transaction.oncomplete = () => resolve();

    transaction.onerror = () => {
      reject(transaction.error ?? new Error("ライブラリを消去できませんでした。"));
    };

    transaction.onabort = () => {
      reject(transaction.error ?? new Error("消去処理が中断されました。"));
    };
  });

  for (const url of objectUrls.values()) {
    URL.revokeObjectURL(url);
  }

  objectUrls.clear();
  tracks = [];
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
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
