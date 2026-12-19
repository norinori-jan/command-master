import {
  listDirectory,
  fileExists,
  directoryExists,
  readFile,
  moveFile,
  copyFile,
  deleteFile,
  writeFile
} from "./virtualFileSystem";

export type CommandResult = {
  output: string;
  success: boolean;
};

function normalizePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

function searchFiles(directory: string, pattern: string): string[] {
  const entries = listDirectory(directory);

  if (!entries) return [];

  const matcher = new RegExp(
    "^" +
      pattern
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")
        .replace(/\?/g, ".") +
      "$",
    "i"
  );

  const results: string[] = [];

  for (const entry of entries) {
    const fullPath = `${directory}/${entry.name}`;

    if (entry.type === "file" && matcher.test(entry.name)) {
      results.push(fullPath.replace(/^\//, ""));
    }

    if (entry.type === "directory") {
      results.push(...searchFiles(fullPath, pattern));
    }
  }

  return results;
}

function findCommand(command: string): string[] | null {
  const match = command.match(
    /^find\s+(\S+)\s+(?:-type\s+f\s+)?-name\s+("[^"]+"|'[^']+'|\S+)$/i
  );

  if (!match) return null;

  const path = normalizePath(match[1]);
  const pattern = match[2].replace(/^["']|["']$/g, "");

  if (!directoryExists(path)) return [];

  return searchFiles(`/${path}`, pattern);
}

function grepText(pattern: string, content: string): string[] {
  return content
    .split(/\r?\n/)
    .filter((line) => line.toLowerCase().includes(pattern.toLowerCase()));
}

function parseGrep(
  command: string
): { pattern: string; path: string } | null {
  const match = command.match(
    /^grep\s+("(?:[^"]*)"|'(?:[^']*)'|\S+)\s+(\S+)$/i
  );

  if (!match) return null;

  return {
    pattern: match[1].replace(/^["']|["']$/g, ""),
    path: normalizePath(match[2])
  };
}

export function runCommand(
  input: string,
  levelId: number
): CommandResult {
  const command = input.trim().replace(/\s+/g, " ");

  if (!command) {
    return {
      output: "コマンドを入力してください。",
      success: false
    };
  }

  if (levelId === 1) {
    const match = command.match(/^(ls|dir|get-childitem)\s+(.+)$/i);

    if (!match) {
      return {
        output: "一覧表示コマンドを使ってください。例: ls documents",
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
        .map((entry) =>
          entry.type === "directory" ? `${entry.name}/` : entry.name
        )
        .join("\n"),
      success: path === "documents"
    };
  }

  if (levelId === 2) {
    const match = command.match(
      /^find\s+(\S+)\s+-name\s+(\S+)$/i
    );

    if (!match) {
      return {
        output: "形式を確認してください。例: find documents -name report.txt",
        success: false
      };
    }

    const path = normalizePath(match[1]);
    const name = match[2].toLowerCase();

    if (path !== "documents") {
      return {
        output: `エラー: '${path}' は今回の検索対象ではありません。`,
        success: false
      };
    }

    const found = searchFiles("/documents", name);

    return {
      output: found.length
        ? found.join("\n")
        : "ファイルが見つかりませんでした。",
      success: name === "report.txt" && found.length > 0
    };
  }

  if (levelId === 3) {
    const match = command.match(/^cp\s+(\S+)\s+(\S+)$/i);

    if (!match) {
      return {
        output: "形式を確認してください。例: cp documents/report.txt downloads/report-backup.txt",
        success: false
      };
    }

    const source = normalizePath(match[1]);
    const destination = normalizePath(match[2]);
    const destinationFolder = destination.slice(
      0,
      destination.lastIndexOf("/")
    );

    if (!fileExists(`/${source}`)) {
      return {
        output: `エラー: コピー元 '${source}' が見つかりません。`,
        success: false
      };
    }

    if (!directoryExists(`/${destinationFolder}`)) {
      return {
        output: "エラー: コピー先のフォルダが見つかりません。",
        success: false
      };
    }

    const success = copyFile(source, destination);

    return {
      output: success
        ? `Copied: ${source} -> ${destination}`
        : "コピーできませんでした。コピー先に同名ファイルがないか確認してください。",
      success
    };
  }

  if (levelId === 4) {
    const match = command.match(/^mv\s+(\S+)\s+(\S+)$/i);

    if (!match) {
      return {
        output: "形式を確認してください。例: mv documents/report.txt archives/report.txt",
        success: false
      };
    }

    const source = normalizePath(match[1]);
    const destination = normalizePath(match[2]);

    if (!fileExists(`/${source}`)) {
      return {
        output: "エラー: 移動元ファイルが見つかりません。",
        success: false
      };
    }

    if (!directoryExists("/archives")) {
      return {
        output: "エラー: archives フォルダがありません。",
        success: false
      };
    }

    if (
      source !== "documents/report.txt" ||
      destination !== "archives/report.txt"
    ) {
      return {
        output: "移動元または移動先がミッションと異なります。",
        success: false
      };
    }

    const success = moveFile(source, destination);

    return {
      output: success
        ? `Moved: ${source} -> ${destination}`
        : "移動できませんでした。",
      success
    };
  }

  if (levelId === 5) {
    const match = command.match(/^rm\s+(\S+)$/i);

    if (!match) {
      return {
        output: "形式を確認してください。例: rm downloads/manual.pdf",
        success: false
      };
    }

    const path = normalizePath(match[1]);

    if (!fileExists(`/${path}`)) {
      return {
        output: "エラー: 削除対象ファイルが見つかりません。",
        success: false
      };
    }

    if (path !== "downloads/manual.pdf") {
      return {
        output: "今回の削除対象は downloads/manual.pdf です。",
        success: false
      };
    }

    const success = deleteFile(path);

    return {
      output: success
        ? `Deleted: ${path}`
        : "削除できませんでした。",
      success
    };
  }

  if (levelId === 6) {
    const parsed = parseGrep(command);

    if (!parsed) {
      return {
        output: "形式を確認してください。例: grep urgent documents/todo.txt",
        success: false
      };
    }

    const content = readFile(`/${parsed.path}`);

    if (content === null) {
      return {
        output: "エラー: ファイルが見つかりません。",
        success: false
      };
    }

    const matches = grepText(parsed.pattern, content);
    const success =
      parsed.pattern.toLowerCase() === "urgent" &&
      parsed.path === "documents/todo.txt" &&
      matches.length > 0;

    return {
      output: matches.length
        ? matches.join("\n")
        : "一致する文字列は見つかりませんでした。",
      success
    };
  }

  if (levelId === 7) {
    const match = command.match(/^cat\s+(\S+)$/i);

    if (!match) {
      return {
        output: "形式を確認してください。例: cat documents/todo.txt",
        success: false
      };
    }

    const path = normalizePath(match[1]);
    const content = readFile(`/${path}`);

    if (content === null) {
      return {
        output: "エラー: ファイルが見つかりません。",
        success: false
      };
    }

    return {
      output: content,
      success: path === "documents/todo.txt"
    };
  }

  if (levelId === 8) {
    const found = findCommand(command);

    if (found === null) {
      return {
        output: "形式を確認してください。例: find documents -type f -name \"*.txt\"",
        success: false
      };
    }

    const success =
      command.includes("-type f") &&
      normalizePath(command.split(/\s+/)[1]) === "documents" &&
      command.toLowerCase().includes("*.txt");

    return {
      output: found.length
        ? found.join("\n")
        : "該当するファイルはありません。",
      success: success && found.length > 0
    };
  }

  if (levelId === 9) {
    const match = command.match(
      /^(find\s+.+?)\s*>\s*(\S+)$/i
    );

    if (!match) {
      return {
        output: "形式を確認してください。例: find documents -type f -name \"*.txt\" > downloads/text-files.txt",
        success: false
      };
    }

    const found = findCommand(match[1]);

    if (found === null) {
      return {
        output: "検索コマンドの形式を確認してください。",
        success: false
      };
    }

    const destination = normalizePath(match[2]);
    const successTarget =
      destination === "downloads/text-files.txt" &&
      match[1].includes("-type f") &&
      match[1].includes("*.txt");

    if (!successTarget) {
      return {
        output: "検索条件または保存先を確認してください。",
        success: false
      };
    }

    if (!directoryExists("/downloads")) {
      return {
        output: "保存先フォルダがありません。",
        success: false
      };
    }

    const saved = writeFile(
      `/${destination}`,
      found.join("\n")
    );

    return {
      output: saved
        ? `検索結果を ${destination} に保存しました。\n${found.join("\n")}`
        : "保存できませんでした。",
      success: saved
    };
  }

  if (levelId === 10) {
    const parts = command.split("|").map((part) => part.trim());

    if (parts.length !== 2) {
      return {
        output: "パイプ | で2つのコマンドをつないでください。",
        success: false
      };
    }

    const found = findCommand(parts[0]);
    const grep = parseGrep(parts[1]);

    if (found === null || !grep) {
      return {
        output: "形式を確認してください。例: find documents -type f -name \"*.txt\" | grep todo.txt",
        success: false
      };
    }

    const filtered = found.filter((path) =>
      path.toLowerCase().includes(grep.pattern.toLowerCase())
    );

    const success =
      parts[0].includes("-type f") &&
      parts[0].toLowerCase().includes("*.txt") &&
      grep.pattern.toLowerCase() === "todo.txt" &&
      filtered.some((path) => path === "documents/todo.txt");

    return {
      output: filtered.length
        ? filtered.join("\n")
        : "一致する結果はありません。",
      success
    };
  }

  return {
    output: "このレベルにはまだ対応していません。",
    success: false
  };
}
