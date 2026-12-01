export type VirtualEntry = {
  name: string;
  type: "file" | "directory";
};

const fileSystem: Record<string, VirtualEntry[]> = {
  "/": [
    { name: "documents", type: "directory" },
    { name: "downloads", type: "directory" },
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
  "/documents/projects": [
    { name: "plan.txt", type: "file" }
  ]
};

export function listDirectory(path: string): VirtualEntry[] | null {
  const normalized = path.replace(/\\/g, "/").replace(/\/$/, "") || "/";
  const entries = fileSystem[normalized];
  return entries ? [...entries] : null;
}
