export type VirtualEntry = {
  name: string;
  type: "file" | "directory";
};

const initialFileSystem: Record<string, VirtualEntry[]> = {
  "/": [
    { name: "documents", type: "directory" },
    { name: "downloads", type: "directory" },
    { name: "archives", type: "directory" },
    { name: "readme.txt", type: "file" }
  ],
  "/documents": [
    { name: "report.txt", type: "file" },
    { name: "todo.txt", type: "file" },
    { name: "projects", type: "directory" }
  ],
  "/downloads": [
    { name: "image.png", type: "file" },
    { name: "manual.pdf", type: "file" }
  ],
  "/archives": [],
  "/documents/projects": [
    { name: "plan.txt", type: "file" }
  ]
};

const initialContents: Record<string, string> = {
  "/readme.txt": "COMMAND MASTER virtual file system",
  "/documents/report.txt": "Project report: COMMAND MASTER",
  "/documents/todo.txt": "1. Review the project\n2. Fix urgent issues\n3. Prepare the next release",
  "/documents/projects/plan.txt": "Project plan and milestones",
  "/downloads/image.png": "[Virtual image file]",
  "/downloads/manual.pdf": "[Virtual PDF file]"
};

let fileSystem: Record<string, VirtualEntry[]> = {};
let fileContents: Record<string, string> = {};

function normalize(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/");
  const result: string[] = [];

  for (const part of parts) {
    if (!part || part === ".") continue;

    if (part === "..") {
      result.pop();
    } else {
      result.push(part);
    }
  }

  return "/" + result.join("/");
}

export function resetVirtualFileSystem(): void {
  fileSystem = Object.fromEntries(
    Object.entries(initialFileSystem).map(([key, value]) => [
      key,
      value.map((entry) => ({ ...entry }))
    ])
  );

  fileContents = { ...initialContents };
}

resetVirtualFileSystem();

export function listDirectory(path: string): VirtualEntry[] | null {
  const normalized = normalize(path);
  const entries = fileSystem[normalized];

  return entries ? entries.map((entry) => ({ ...entry })) : null;
}

export function readFile(path: string): string | null {
  const normalized = normalize(path);

  return Object.prototype.hasOwnProperty.call(fileContents, normalized)
    ? fileContents[normalized]
    : null;
}

export function fileExists(path: string): boolean {
  const normalized = normalize(path);
  const slash = normalized.lastIndexOf("/");
  const parent = slash === 0 ? "/" : normalized.slice(0, slash);
  const name = normalized.slice(slash + 1);

  return listDirectory(parent)?.some(
    (entry) => entry.type === "file" && entry.name === name
  ) ?? false;
}

export function directoryExists(path: string): boolean {
  return listDirectory(path) !== null;
}

export function copyFile(source: string, destination: string): boolean {
  const from = normalize(source);
  const to = normalize(destination);

  const fromSlash = from.lastIndexOf("/");
  const toSlash = to.lastIndexOf("/");

  const fromParent = fromSlash === 0 ? "/" : from.slice(0, fromSlash);
  const toParent = toSlash === 0 ? "/" : to.slice(0, toSlash);

  const fromName = from.slice(fromSlash + 1);
  const toName = to.slice(toSlash + 1);

  const sourceEntries = fileSystem[fromParent];
  const destinationEntries = fileSystem[toParent];

  if (!sourceEntries || !destinationEntries || !toName) return false;
  if (fileContents[from] === undefined) return false;

  if (destinationEntries.some((entry) => entry.name === toName)) {
    return false;
  }

  const sourceExists = sourceEntries.some(
    (entry) => entry.type === "file" && entry.name === fromName
  );

  if (!sourceExists) return false;

  destinationEntries.push({
    name: toName,
    type: "file"
  });

  fileContents[to] = fileContents[from];

  return true;
}

export function moveFile(source: string, destination: string): boolean {
  const from = normalize(source);
  const to = normalize(destination);

  const fromSlash = from.lastIndexOf("/");
  const toSlash = to.lastIndexOf("/");

  const fromParent = fromSlash === 0 ? "/" : from.slice(0, fromSlash);
  const toParent = toSlash === 0 ? "/" : to.slice(0, toSlash);

  const fromName = from.slice(fromSlash + 1);
  const toName = to.slice(toSlash + 1);

  const sourceEntries = fileSystem[fromParent];
  const destinationEntries = fileSystem[toParent];

  if (!sourceEntries || !destinationEntries || !toName) return false;
  if (fileContents[from] === undefined) return false;

  if (destinationEntries.some((entry) => entry.name === toName)) {
    return false;
  }

  const index = sourceEntries.findIndex(
    (entry) => entry.type === "file" && entry.name === fromName
  );

  if (index < 0) return false;

  sourceEntries.splice(index, 1);
  destinationEntries.push({ name: toName, type: "file" });

  fileContents[to] = fileContents[from];
  delete fileContents[from];

  return true;
}

export function deleteFile(path: string): boolean {
  const normalized = normalize(path);
  const slash = normalized.lastIndexOf("/");
  const parent = slash === 0 ? "/" : normalized.slice(0, slash);
  const name = normalized.slice(slash + 1);

  const entries = fileSystem[parent];

  if (!entries) return false;

  const index = entries.findIndex(
    (entry) => entry.type === "file" && entry.name === name
  );

  if (index < 0) return false;

  entries.splice(index, 1);
  delete fileContents[normalized];

  return true;
}

export function writeFile(path: string, content: string): boolean {
  const normalized = normalize(path);
  const slash = normalized.lastIndexOf("/");
  const parent = slash === 0 ? "/" : normalized.slice(0, slash);
  const name = normalized.slice(slash + 1);

  const entries = fileSystem[parent];

  if (!entries || !name) return false;

  const existing = entries.find((entry) => entry.name === name);

  if (existing && existing.type !== "file") return false;

  if (!existing) {
    entries.push({ name, type: "file" });
  }

  fileContents[normalized] = content;

  return true;
}

export function getAllEntries(): Array<{
  path: string;
  name: string;
  type: "file" | "directory";
}> {
  const result: Array<{
    path: string;
    name: string;
    type: "file" | "directory";
  }> = [];

  for (const [directory, entries] of Object.entries(fileSystem)) {
    for (const entry of entries) {
      const path =
        directory === "/"
          ? `/${entry.name}`
          : `${directory}/${entry.name}`;

      result.push({
        path,
        name: entry.name,
        type: entry.type
      });
    }
  }

  return result;
}
