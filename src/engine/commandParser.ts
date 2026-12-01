import { listDirectory } from "./virtualFileSystem";

export type CommandResult = {
  output: string;
  success: boolean;
};

function normalizePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

export function runCommand(input: string, levelId: number): CommandResult {
  const command = input.trim().replace(/\s+/g, " ");

  if (!command) {
    return { output: "コマンドを入力してください。", success: false };
  }

  if (levelId === 1) {
    const match = command.match(/^(ls|dir|get-childitem)\s+(.+)$/i);

    if (!match) {
      return {
        output: "フォルダの一覧を表示するコマンドを使ってください。",
        success: false
      };
    }

    const path = normalizePath(match[2]);
    const entries = listDirectory(`/${path}`);

    if (!entries) {
      return {
        output: `エラー: '${path}' というフォルダは見つかりません。`,
        success: false
      };
    }

    return {
      output: entries
        .map((entry) => entry.type === "directory" ? `${entry.name}/` : entry.name)
        .join("\n"),
      success: path === "documents"
    };
  }

  if (levelId === 2) {
    const match = command.match(/^find\s+(\S+)\s+-name\s+(\S+)$/i);

    if (!match) {
      return {
        output: "形式を確認してください。例: find documents -name report.txt",
        success: false
      };
    }

    const path = normalizePath(match[1]);
    const fileName = match[2].toLowerCase();

    if (path !== "documents") {
      return {
        output: `エラー: '${path}' は今回の検索対象ではありません。`,
        success: false
      };
    }

    const found = searchFiles("/documents", fileName);

    if (found.length === 0) {
      return {
        output: `ファイル '${fileName}' は見つかりませんでした。`,
        success: false
      };
    }

    return {
      output: found.join("\n"),
      success: fileName === "report.txt"
    };
  }

  return {
    output: "このレベルにはまだ対応していません。",
    success: false
  };
}

function searchFiles(directory: string, fileName: string): string[] {
  const entries = listDirectory(directory);

  if (!entries) return [];

  const results: string[] = [];

  for (const entry of entries) {
    const fullPath = `${directory}/${entry.name}`;

    if (entry.type === "file" && entry.name.toLowerCase() === fileName) {
      results.push(fullPath.replace(/^\//, ""));
    }

    if (entry.type === "directory") {
      results.push(...searchFiles(fullPath, fileName));
    }
  }

  return results;
}
