import { listDirectory } from "./virtualFileSystem";

export type CommandResult = {
  output: string;
  success: boolean;
};

export function runCommand(input: string): CommandResult {
  const command = input.trim().replace(/\s+/g, " ");

  if (!command) {
    return { output: "コマンドを入力してください。", success: false };
  }

  const normalized = command.toLowerCase();
  const match = normalized.match(/^(ls|dir|get-childitem)\s+(.+)$/);

  if (!match) {
    return {
      output: "この課題では、フォルダの一覧を表示するコマンドを使います。",
      success: false
    };
  }

  const path = match[2].replace(/\/$/, "").replace(/^\.\//, "");
  const entries = listDirectory(`/${path}`);

  if (!entries) {
    return {
      output: `エラー: '${path}' というフォルダは見つかりません。`,
      success: false
    };
  }

  const output = entries
    .map((entry) => entry.type === "directory" ? `${entry.name}/` : entry.name)
    .join("\n");

  const success = path === "documents";

  return {
    output: output || "(空のフォルダです)",
    success
  };
}
