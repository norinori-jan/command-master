
import {
  listDirectory,
  readFile,
  copyFile,
  moveFile,
  deleteFile,
  writeFile,
  getAllEntries
} from "./virtualFileSystem";

export type PowerShellResult = {
  output: string;
  success: boolean;
};

function cleanPath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\/+/, "").replace(/^\/+/, "");
}

function allFilesUnder(path: string): string[] {
  const base = cleanPath(path).toLowerCase();
  return getAllEntries()
    .filter((entry) => entry.type === "file")
    .map((entry) => cleanPath(entry.path))
    .filter((entry) => entry.toLowerCase().startsWith(base + "/"));
}

export function runPowerShellCommand(
  input: string,
  levelId: number
): PowerShellResult {
  const command = input.trim().replace(/\s+/g, " ");
  const lower = command.toLowerCase();

  if (!command) {
    return { output: "Please enter a command.", success: false };
  }

  if (levelId === 1) {
    if (
      !/^(get-childitem|gci|dir)\s+(documents|-path documents)$/i.test(command)
    ) {
      return { output: "Try: Get-ChildItem documents", success: false };
    }

    const entries = listDirectory("documents");
    if (!entries) {
      return { output: "Folder not found.", success: false };
    }

    return {
      output: entries.map((entry) => entry.name).join("\n"),
      success: true
    };
  }

  if (levelId === 2) {
    if (
      !lower.includes("get-childitem") ||
      !lower.includes("-recurse") ||
      !lower.includes("documents") ||
      !lower.includes("report.txt")
    ) {
      return {
        output: "Try: Get-ChildItem documents -Recurse -Filter report.txt",
        success: false
      };
    }

    const found = allFilesUnder("documents").filter(
      (path) => path.toLowerCase().endsWith("/report.txt")
    );

    return {
      output: found.join("\n") || "No matching files found.",
      success: found.length > 0
    };
  }

  if (levelId === 3) {
    if (
      !lower.includes("copy-item") ||
      !lower.includes("documents/report.txt") ||
      !lower.includes("downloads/report-backup.txt")
    ) {
      return {
        output: "Try: Copy-Item documents/report.txt downloads/report-backup.txt",
        success: false
      };
    }

    const success = copyFile(
      "documents/report.txt",
      "downloads/report-backup.txt"
    );

    return {
      output: success ? "File copied successfully." : "Copy failed.",
      success
    };
  }

  if (levelId === 4) {
    if (
      !lower.includes("move-item") ||
      !lower.includes("documents/report.txt") ||
      !lower.includes("archives/report.txt")
    ) {
      return {
        output: "Try: Move-Item documents/report.txt archives/report.txt",
        success: false
      };
    }

    const success = moveFile(
      "documents/report.txt",
      "archives/report.txt"
    );

    return {
      output: success ? "File moved successfully." : "Move failed.",
      success
    };
  }

  if (levelId === 5) {
    if (
      !lower.includes("remove-item") ||
      !lower.includes("downloads/manual.pdf")
    ) {
      return {
        output: "Try: Remove-Item downloads/manual.pdf",
        success: false
      };
    }

    const success = deleteFile("downloads/manual.pdf");

    return {
      output: success ? "File removed successfully." : "Remove failed.",
      success
    };
  }

  if (levelId === 6) {
    if (
      !lower.includes("select-string") ||
      !lower.includes("urgent") ||
      !lower.includes("documents/todo.txt")
    ) {
      return {
        output: "Try: Select-String -Path documents/todo.txt -Pattern urgent",
        success: false
      };
    }

    const content = readFile("documents/todo.txt");
    if (content === null) {
      return { output: "File not found.", success: false };
    }

    const matches = content
      .split("\n")
      .filter((line) => line.toLowerCase().includes("urgent"));

    return {
      output: matches.join("\n") || "No matches found.",
      success: matches.length > 0
    };
  }

  if (levelId === 7) {
    if (
      !lower.includes("get-content") ||
      !lower.includes("documents/todo.txt")
    ) {
      return {
        output: "Try: Get-Content documents/todo.txt",
        success: false
      };
    }

    const content = readFile("documents/todo.txt");

    return {
      output: content ?? "File not found.",
      success: content !== null
    };
  }

  if (levelId === 8) {
    if (
      !lower.includes("get-childitem") ||
      !lower.includes("-recurse") ||
      !lower.includes("documents") ||
      !lower.includes(".txt")
    ) {
      return {
        output: 'Try: Get-ChildItem documents -Recurse -Filter "*.txt"',
        success: false
      };
    }

    const found = allFilesUnder("documents").filter((path) =>
      path.toLowerCase().endsWith(".txt")
    );

    return {
      output: found.join("\n") || "No text files found.",
      success: found.length > 0
    };
  }

  if (levelId === 9) {
    if (
      !lower.includes("get-childitem") ||
      !lower.includes("-recurse") ||
      !lower.includes(".txt") ||
      !lower.includes("out-file") ||
      !lower.includes("downloads/text-files.txt")
    ) {
      return {
        output: 'Try: Get-ChildItem documents -Recurse -Filter "*.txt" | Out-File downloads/text-files.txt',
        success: false
      };
    }

    const found = allFilesUnder("documents").filter((path) =>
      path.toLowerCase().endsWith(".txt")
    );

    const success = writeFile(
      "downloads/text-files.txt",
      found.join("\n")
    );

    return {
      output: success
        ? "Search results saved to downloads/text-files.txt"
        : "Could not save the results.",
      success
    };
  }

  if (levelId === 10) {
    if (
      !lower.includes("get-childitem") ||
      !lower.includes("-recurse") ||
      !lower.includes(".txt") ||
      !lower.includes("where-object") ||
      !lower.includes("todo.txt")
    ) {
      return {
        output: 'Try: Get-ChildItem documents -Recurse -Filter "*.txt" | Where-Object { $_.Name -like "*todo.txt" }',
        success: false
      };
    }

    const found = allFilesUnder("documents").filter(
      (path) =>
        path.toLowerCase().endsWith(".txt") &&
        path.toLowerCase().endsWith("todo.txt")
    );

    return {
      output: found.join("\n") || "No matching files found.",
      success: found.length > 0
    };
  }

  return {
    output: "This mission is not supported in PowerShell mode yet.",
    success: false
  };
}
