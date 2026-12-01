import { useState } from "react";
import { levels } from "./data/levels";
import { runCommand } from "./engine/commandParser";

type HistoryItem = {
  command: string;
  output: string;
  success: boolean;
};

function App() {
  const [levelIndex, setLevelIndex] = useState(0);
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [cleared, setCleared] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const level = levels[levelIndex];
  const isLastLevel = levelIndex === levels.length - 1;

  function executeCommand() {
    if (!command.trim() || cleared) return;

    const result = runCommand(command, level.id);

    setHistory((current) => [
      ...current,
      {
        command: command.trim(),
        output: result.output,
        success: result.success
      }
    ]);

    if (result.success) setCleared(true);
    setCommand("");
  }

  function nextLevel() {
    if (isLastLevel) return;

    setLevelIndex((current) => current + 1);
    setHistory([]);
    setCommand("");
    setCleared(false);
    setShowHint(false);
  }

  function restartGame() {
    setLevelIndex(0);
    setHistory([]);
    setCommand("");
    setCleared(false);
    setShowHint(false);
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
        <div className="eyebrow">COMMAND LINE TRAINING / {String(level.id).padStart(3, "0")}</div>
        <h1>コマンドを、<span>使いこなせ。</span></h1>
        <p>暗記ではなく、考えて組み立てる。実践型コマンドトレーニング。</p>
      </section>

      <section className="game-layout">
        <div className="main-column">
          <div className="level-row">
            <div>
              <div className="section-label">CURRENT MISSION</div>
              <h2>LEVEL {level.id} <span className="level-title">{level.title}</span></h2>
            </div>
            <span className={`level-badge ${cleared ? "cleared" : ""}`}>
              {cleared ? "CLEARED" : level.description.toUpperCase()}
            </span>
          </div>

          <article className="mission-card">
            <div className="mission-icon">⌘</div>
            <div className="section-label">MISSION BRIEFING</div>
            <h3>{level.task}</h3>
            <p>目的を達成できるコマンドを考えて入力してください。</p>
            <button className="hint-button" onClick={() => setShowHint((value) => !value)}>
              {showHint ? "ヒントを閉じる" : "ヒントを見る"}
            </button>
            {showHint && <div className="hint-box">{level.hint}</div>}
          </article>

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
                <span className="terminal-muted">課題に合うコマンドを入力してください。</span>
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

              {!cleared && (
                <form
                  className="command-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    executeCommand();
                  }}
                >
                  <label htmlFor="command-input" className="prompt">player@master:~$</label>
                  <input
                    id="command-input"
                    value={command}
                    onChange={(event) => setCommand(event.target.value)}
                    placeholder="コマンドを入力..."
                    autoComplete="off"
                    spellCheck={false}
                    autoFocus
                  />
                  <button type="submit">実行 ↵</button>
                </form>
              )}

              {cleared && (
                <div className="clear-panel">
                  <div className="clear-icon">✓</div>
                  <h3>MISSION COMPLETE</h3>
                  <p>{level.explanation}</p>
                  {isLastLevel ? (
                    <>
                      <p>現在公開されている課題をすべてクリアしました！</p>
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
            <div className="rank">ROOKIE <span>01</span></div>
            <div className="progress-label">
              <span>LEVEL PROGRESS</span>
              <span>{Math.round(((levelIndex + (cleared ? 1 : 0)) / levels.length) * 100)}%</span>
            </div>
            <div className="progress-track">
              <div style={{ width: `${((levelIndex + (cleared ? 1 : 0)) / levels.length) * 100}%` }} />
            </div>
            <div className="stat-line">
              <span>クリアした課題</span>
              <strong>{levelIndex + (cleared ? 1 : 0)} / {levels.length}</strong>
            </div>
          </section>

          <section className="info-card">
            <div className="section-label">MISSION GUIDE</div>
            <h3>今回のポイント</h3>
            <p>
              {level.id === 1
                ? "フォルダの中身を確認する操作です。目的のフォルダを指定しましょう。"
                : "ファイル名を指定して検索します。検索する場所と名前の両方を考えましょう。"}
            </p>
            <div className="guide-tag">{level.id === 1 ? "FILE SYSTEM" : "FILE SEARCH"}</div>
          </section>

          <section className="info-card">
            <div className="section-label">LEVEL SELECT</div>
            {levels.map((item, index) => (
              <div className="level-select-row" key={item.id}>
                <span>LEVEL {item.id} — {item.title}</span>
                <strong>
                  {index < levelIndex || (index === levelIndex && cleared) ? "✓" : index === levelIndex ? "NOW" : "LOCK"}
                </strong>
              </div>
            ))}
          </section>
        </aside>
      </section>

      <footer>COMMAND MASTER <span>・</span> LEARN BY DOING.</footer>
    </main>
  );
}

export default App;
