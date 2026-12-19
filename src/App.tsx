import { useEffect, useState } from "react";
import { levels } from "./data/levels";
import { runCommand } from "./engine/commandParser";
import { resetVirtualFileSystem } from "./engine/virtualFileSystem";

type HistoryItem = {
  command: string;
  output: string;
  success: boolean;
};

type PlayMode = "choice" | "input";

type ProgressData = {
  completedLevelIds: number[];
  xp: number;
  streak: number;
  bestStreak: number;
  currentLevelId: number;
  currentLevelCleared: boolean;
};

const PROGRESS_KEY = "command-master-progress-v1";

function loadProgress(): ProgressData {
  const defaultProgress: ProgressData = {
    completedLevelIds: [],
    xp: 0,
    streak: 0,
    bestStreak: 0,
    currentLevelId: levels[0].id,
    currentLevelCleared: false
  };

  try {
    const saved = localStorage.getItem(PROGRESS_KEY);
    if (!saved) return defaultProgress;

    const parsed = JSON.parse(saved) as Partial<ProgressData>;
    const completedLevelIds = Array.isArray(parsed.completedLevelIds)
      ? parsed.completedLevelIds.filter(
          (id): id is number =>
            typeof id === "number" && levels.some((level) => level.id === id)
        )
      : [];

    const currentLevelId =
      typeof parsed.currentLevelId === "number" &&
      levels.some((level) => level.id === parsed.currentLevelId)
        ? parsed.currentLevelId
        : levels[0].id;

    return {
      completedLevelIds,
      xp: completedLevelIds.length * 100,
      streak:
        typeof parsed.streak === "number" && parsed.streak >= 0
          ? parsed.streak
          : 0,
      bestStreak:
        typeof parsed.bestStreak === "number" && parsed.bestStreak >= 0
          ? parsed.bestStreak
          : 0,
      currentLevelId,
      currentLevelCleared: parsed.currentLevelCleared === true
    };
  } catch {
    return defaultProgress;
  }
}

function getRank(xp: number): string {
  if (xp >= 900) return "COMMAND MASTER";
  if (xp >= 600) return "SPECIALIST";
  if (xp >= 300) return "OPERATOR";
  return "ROOKIE";
}

function App() {
  const [progress, setProgress] = useState<ProgressData>(() => loadProgress());

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [command, setCommand] = useState("");
  const [cleared, setCleared] = useState(
    () => loadProgress().currentLevelCleared
  );
  const [hintLevel, setHintLevel] = useState(0);

  const [mode, setMode] = useState<PlayMode>(() => {
    try {
      return localStorage.getItem("command-master-mode") === "choice"
        ? "choice"
        : "input";
    } catch {
      return "input";
    }
  });

  const levelIndex = Math.max(
    0,
    levels.findIndex((item) => item.id === progress.currentLevelId)
  );
  const level = levels[levelIndex];
  const isLastLevel = levelIndex === levels.length - 1;

  const completedCount = progress.completedLevelIds.length;
  const progressPercent = Math.round(
    (completedCount / levels.length) * 100
  );

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // 保存できない環境でもゲームは続行できます
    }
  }, [progress]);

  useEffect(() => {
    try {
      localStorage.setItem("command-master-mode", mode);
    } catch {
      // 保存できない環境でもゲームは続行できます
    }
  }, [mode]);

  const hints = [
    "今回の課題で必要な操作を考えてみましょう。",
    level.hint,
    `構文例：${level.syntax}`
  ];

  function executeCommand(value: string = command) {
    const submitted = value.trim();
    if (!submitted || cleared) return;

    const result = runCommand(submitted, level.id);

    setHistory((current) => [
      ...current,
      {
        command: submitted,
        output: result.output,
        success: result.success
      }
    ]);

    if (result.success) {
      setCleared(true);

      setProgress((current) => {
        const alreadyCompleted =
          current.completedLevelIds.includes(level.id);

        if (alreadyCompleted) {
          return {
            ...current,
            currentLevelCleared: true
          };
        }

        const nextStreak = current.streak + 1;

        return {
          ...current,
          completedLevelIds: [
            ...current.completedLevelIds,
            level.id
          ],
          xp: (current.completedLevelIds.length + 1) * 100,
          streak: nextStreak,
          bestStreak: Math.max(current.bestStreak, nextStreak),
          currentLevelCleared: true
        };
      });
    }

    setCommand("");
  }

  function nextLevel() {
    if (isLastLevel) return;

    const next = levels[levelIndex + 1];

    setProgress((current) => ({
      ...current,
      currentLevelId: next.id,
      currentLevelCleared: false
    }));

    setHistory([]);
    setCommand("");
    setCleared(false);
    setHintLevel(0);
  }

  function restartGame() {
    resetVirtualFileSystem();

    setProgress((current) => ({
      ...current,
      currentLevelId: levels[0].id,
      currentLevelCleared: false
    }));

    setHistory([]);
    setCommand("");
    setCleared(false);
    setHintLevel(0);
  }

  function changeMode(nextMode: PlayMode) {
    setMode(nextMode);
    setCommand("");
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">&gt;_</span>
          COMMAND MASTER
        </a>
        <div className="topbar-right">
          <span className="status-dot" />
          TRAINING MODE
        </div>
      </header>

      <section className="hero">
        <div className="eyebrow">
          COMMAND LINE TRAINING / {String(level.id).padStart(3, "0")}
        </div>
        <h1>コマンドを、<span>使いこなせ。</span></h1>
        <p>暗記ではなく、考えて組み立てる。実践型コマンドトレーニング。</p>
      </section>

      <section className="game-layout">
        <div className="main-column">
          <div className="level-row">
            <div>
              <div className="section-label">CURRENT MISSION</div>
              <h2>
                LEVEL {level.id}
                <span className="level-title">{level.title}</span>
              </h2>
            </div>
            <span className={`level-badge ${cleared ? "cleared" : ""}`}>
              {cleared ? "CLEARED" : level.description.toUpperCase()}
            </span>
          </div>

          <article className="mission-card">
            <div className="mission-icon">⌘</div>
            <div className="section-label">MISSION BRIEFING</div>
            <h3>{level.task}</h3>
            <p>目的を達成できる方法を考えてください。</p>

            <div className="hint-controls">
              <button
                className="hint-button"
                onClick={() =>
                  setHintLevel((current) => current >= 3 ? 0 : current + 1)
                }
                type="button"
              >
                {hintLevel === 0
                  ? "ヒントを見る"
                  : hintLevel === 3
                    ? "ヒントを最初に戻す"
                    : "次のヒントを見る"}
              </button>
              <span className="hint-count">HINT {hintLevel}/3</span>
            </div>

            {hintLevel > 0 && (
              <div className="hint-box">
                <strong>ヒント {hintLevel}</strong>
                <p>{hints[hintLevel - 1]}</p>
                {hintLevel === 3 && (
                  <p className="hint-warning">
                    構文の形を参考に、自分で完成させてみましょう。
                  </p>
                )}
              </div>
            )}
          </article>

          <section className="play-mode-card">
            <div>
              <div className="section-label">PLAY STYLE</div>
              <strong>プレイ方法</strong>
              <p>いつでも切り替えできます</p>
            </div>
            <div className="mode-buttons">
              <button
                type="button"
                className={mode === "choice" ? "mode-button active" : "mode-button"}
                aria-pressed={mode === "choice"}
                onClick={() => changeMode("choice")}
              >
                選択式
              </button>
              <button
                type="button"
                className={mode === "input" ? "mode-button active" : "mode-button"}
                aria-pressed={mode === "input"}
                onClick={() => changeMode("input")}
              >
                自由入力
              </button>
            </div>
          </section>

          <section className="terminal">
            <div className="terminal-bar">
              <div className="terminal-lights"><i /><i /><i /></div>
              <span>COMMAND MASTER TERMINAL</span>
              <span className="terminal-live">● LIVE</span>
            </div>

            <div className="terminal-body">
              <div className="terminal-welcome">
                <span className="terminal-green">COMMAND MASTER SYSTEM</span>
                <br />
                仮想ターミナルへようこそ。
                <br />
                <span className="terminal-muted">
                  {mode === "choice"
                    ? "正しいコマンドを選択してください。"
                    : "課題に合うコマンドを入力してください。"}
                </span>
              </div>

              {history.map((item, index) => (
                <div className="history-entry" key={`${index}-${item.command}`}>
                  <div className="command-line">
                    <span className="prompt">player@master:~$</span> {item.command}
                  </div>
                  <pre className="command-output">{item.output}</pre>
                  <div className={item.success ? "result-success" : "result-error"}>
                    {item.success
                      ? "✓ MISSION COMPLETE"
                      : "✕ 目的を達成できませんでした。もう一度試してください。"}
                  </div>
                </div>
              ))}

              {!cleared && mode === "choice" && (
                <div className="choice-area">
                  <div className="choice-heading">コマンドを選択</div>
                  {level.choices.map((option, index) => (
                    <button
                      type="button"
                      className="choice-button"
                      key={option}
                      onClick={() => executeCommand(option)}
                    >
                      <span className="choice-number">{index + 1}</span>
                      <code>{option}</code>
                    </button>
                  ))}
                </div>
              )}

              {!cleared && mode === "input" && (
                <form
                  className="command-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    executeCommand();
                  }}
                >
                  <label htmlFor="command-input" className="prompt">
                    player@master:~$
                  </label>
                  <input
                    id="command-input"
                    value={command}
                    onChange={(event) => setCommand(event.target.value)}
                    placeholder="コマンドを入力..."
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="go"
                  />
                  <button type="submit">実行 ↵</button>
                </form>
              )}

              {cleared && (
                <div className="clear-panel">
                  <div className="clear-icon">✓</div>
                  <h3>MISSION COMPLETE</h3>
                  <p>{level.explanation}</p>
                  <p>
                    {progress.completedLevelIds.includes(level.id)
                      ? "クリア記録を保存しました。"
                      : "ミッションをクリアしました！"}
                  </p>
                  {isLastLevel ? (
                    <>
                      <p>全10ステージをクリアしました！おめでとうございます！</p>
                      <button onClick={restartGame}>最初からプレイ</button>
                    </>
                  ) : (
                    <button onClick={nextLevel}>次のレベルへ →</button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="side-column">
          <section className="info-card">
            <div className="section-label">PLAYER STATUS</div>
            <div className="rank">
              {getRank(progress.xp)} <span>01</span>
            </div>

            <div className="stat-line">
              <span>獲得 XP</span>
              <strong>{progress.xp} XP</strong>
            </div>

            <div className="progress-label">
              <span>LEVEL PROGRESS</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="progress-track">
              <div style={{ width: `${progressPercent}%` }} />
            </div>

            <div className="stat-line">
              <span>クリアした課題</span>
              <strong>{completedCount} / {levels.length}</strong>
            </div>
            <div className="stat-line">
              <span>連続クリア</span>
              <strong>{progress.streak}</strong>
            </div>
            <div className="stat-line">
              <span>最高連続クリア</span>
              <strong>{progress.bestStreak}</strong>
            </div>
          </section>

          <section className="info-card">
            <div className="section-label">MISSION GUIDE</div>
            <h3>今回のポイント</h3>
            <p>{level.guide}</p>
            <div className="guide-tag">{level.guideTag}</div>
          </section>

          <section className="info-card">
            <div className="section-label">LEVEL SELECT</div>
            {levels.map((item, index) => {
              const isCompleted =
                progress.completedLevelIds.includes(item.id);

              return (
                <div className="level-select-row" key={item.id}>
                  <span>LEVEL {item.id} — {item.title}</span>
                  <strong>
                    {isCompleted
                      ? "✓"
                      : index === levelIndex
                        ? "NOW"
                        : "LOCK"}
                  </strong>
                </div>
              );
            })}
          </section>
        </aside>
      </section>

      <footer>COMMAND MASTER <span>・</span> LEARN BY DOING.</footer>
    </main>
  );
}

export default App;
