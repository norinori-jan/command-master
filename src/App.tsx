import { useState } from "react";
import { level1 } from "./data/level1";
import { runCommand } from "./engine/commandParser";

type HistoryItem = {
  command: string;
  output: string;
  success: boolean;
};

function App() {
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [cleared, setCleared] = useState(false);
  const [showHint, setShowHint] = useState(false);

  function executeCommand() {
    if (!command.trim() || cleared) return;

    const result = runCommand(command);
    setHistory((current) => [
      ...current,
      { command: command.trim(), output: result.output, success: result.success }
    ]);

    if (result.success) setCleared(true);
    setCommand("");
  }

  function resetGame() {
    setCommand("");
    setHistory([]);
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
        <div className="eyebrow">COMMAND LINE TRAINING / 001</div>
        <h1>コマンドを、<span>使いこなせ。</span></h1>
        <p>暗記ではなく、考えて組み立てる。実践型コマンドトレーニング。</p>
      </section>

      <section className="game-layout">
        <div className="main-column">
          <div className="level-row">
            <div>
              <div className="section-label">CURRENT MISSION</div>
              <h2>LEVEL {level1.id} <span className="level-title">{level1.title}</span></h2>
            </div>
            <span className={`level-badge ${cleared ? "cleared" : ""}`}>
              {cleared ? "CLEARED" : "BEGINNER"}
            </span>
          </div>

          <article className="mission-card">
            <div className="mission-icon">⌘</div>
            <div className="section-label">MISSION BRIEFING</div>
            <h3>{level1.task}</h3>
            <p>目的を達成できるコマンドを考えて入力してください。</p>
            <button className="hint-button" onClick={() => setShowHint((value) => !value)}>
              {showHint ? "ヒントを閉じる" : "ヒントを見る"}
            </button>
            {showHint && <div className="hint-box">{level1.hint}</div>}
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
                    {item.success ? "✓ MISSION COMPLETE" : "✕ 目的を達成できませんでした。もう一度試してください。"}
                  </div>
                </div>
              ))}

              {!cleared && (
                <form className="command-form" onSubmit={(event) => { event.preventDefault(); executeCommand(); }}>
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
                  <p>課題クリア！目的に合ったコマンドを実行できました。</p>
                  <button onClick={resetGame}>もう一度プレイ</button>
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="side-column">
          <section className="info-card">
            <div className="section-label">PLAYER STATUS</div>
            <div className="rank">ROOKIE <span>01</span></div>
            <div className="progress-label"><span>LEVEL PROGRESS</span><span>{cleared ? "100%" : "0%"}</span></div>
            <div className="progress-track"><div style={{ width: cleared ? "100%" : "0%" }} /></div>
            <div className="stat-line"><span>クリアした課題</span><strong>{cleared ? "1" : "0"} / 1</strong></div>
          </section>

          <section className="info-card">
            <div className="section-label">MISSION GUIDE</div>
            <h3>今回のポイント</h3>
            <p>コマンドは「何をしたいか」から考えましょう。今回はフォルダの中身を確認する操作です。</p>
            <div className="guide-tag">FILE SYSTEM</div>
          </section>

          {cleared && (
            <section className="info-card explanation-card">
              <div className="section-label">解説</div>
              <p>{level1.explanation}</p>
            </section>
          )}
        </aside>
      </section>

      <footer>COMMAND MASTER <span>・</span> LEARN BY DOING.</footer>
    </main>
  );
}

export default App;
