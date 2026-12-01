export type Level = {
  id: number;
  title: string;
  description: string;
  task: string;
  hint: string;
  explanation: string;
  type: "list" | "find";
};

export const levels: Level[] = [
  {
    id: 1,
    title: "ファイル一覧を表示しよう",
    description: "基本コマンド",
    task: "documents フォルダの中にあるファイルとフォルダの一覧を表示してください。",
    hint: "Linuxでは、一覧表示に使う短いコマンドがあります。",
    explanation: "ls documents は documents フォルダの中身を一覧表示します。",
    type: "list"
  },
  {
    id: 2,
    title: "ファイルを探そう",
    description: "ファイル検索",
    task: "documents フォルダとその中のサブフォルダから、report.txt というファイルを探してください。",
    hint: "Linuxの find コマンドは、ファイルやフォルダを検索できます。-name で名前を指定します。",
    explanation: "find documents -name report.txt は documents 以下から report.txt という名前のファイルを検索します。",
    type: "find"
  }
];
