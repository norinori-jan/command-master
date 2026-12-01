export type Level = {
  id: number;
  title: string;
  description: string;
  task: string;
  hint: string;
  explanation: string;
  acceptedCommands: string[];
};

export const level1: Level = {
  id: 1,
  title: "ファイル一覧を表示しよう",
  description: "基本コマンド",
  task: "documents フォルダの中にあるファイルとフォルダの一覧を表示してください。",
  hint: "Linuxでは、一覧表示に使う短いコマンドがあります。",
  explanation: "ls documents は documents フォルダの中身を一覧表示するコマンドです。",
  acceptedCommands: ["ls documents", "ls ./documents", "dir documents", "dir ./documents", "get-childitem documents", "get-childitem ./documents"]
};
