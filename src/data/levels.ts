export type LevelType = "list" | "find" | "copy" | "move" | "delete" | "grep" | "cat" | "filter" | "redirect" | "pipe";

export type Level = {
  id: number;
  title: string;
  description: string;
  task: string;
  hint: string;
  explanation: string;
  type: LevelType;
  syntax: string;
  guide: string;
  guideTag: string;
  choices: string[];
};

export const levels: Level[] = [
  {
    id: 1,
    title: "ファイル一覧を表示しよう",
    description: "基本コマンド",
    task: "documents フォルダの中にあるファイルとフォルダの一覧を表示してください。",
    hint: "Linuxでは、一覧表示に使う短いコマンドがあります。",
    explanation: "ls documents は documents フォルダの中身を一覧表示します。",
    type: "list",
    syntax: "ls フォルダ名",
    guide: "フォルダの中身を確認する操作です。目的のフォルダを指定しましょう。",
    guideTag: "FILE SYSTEM",
    choices: ["ls documents", "ls downloads", "pwd", "cat documents"]
  },
  {
    id: 2,
    title: "ファイルを探そう",
    description: "ファイル検索",
    task: "documents フォルダとその中のサブフォルダから、report.txt というファイルを探してください。",
    hint: "find コマンドはファイルやフォルダを検索できます。-name で名前を指定します。",
    explanation: "find documents -name report.txt は documents 以下から report.txt を検索します。",
    type: "find",
    syntax: "find 検索場所 -name ファイル名",
    guide: "ファイル名を指定して検索します。検索する場所と名前の両方を考えましょう。",
    guideTag: "FILE SEARCH",
    choices: [
      "find documents -name report.txt",
      "find downloads -name report.txt",
      "find documents -name todo.txt",
      "ls documents"
    ]
  },
  {
    id: 3,
    title: "ファイルをコピーしよう",
    description: "ファイル操作",
    task: "documents フォルダにある report.txt を、downloads フォルダに report-backup.txt という名前でコピーしてください。",
    hint: "cp の後にコピー元、コピー先の順番で指定します。",
    explanation: "cp documents/report.txt downloads/report-backup.txt は、指定したファイルを別の場所へコピーします。",
    type: "copy",
    syntax: "cp コピー元ファイル コピー先ファイル",
    guide: "コピー元とコピー先を指定します。ファイル名を変更してコピーすることもできます。",
    guideTag: "FILE COPY",
    choices: [
      "cp documents/report.txt downloads/report-backup.txt",
      "cp documents/todo.txt downloads/report-backup.txt",
      "cp documents/report.txt documents/report-backup.txt",
      "mv documents/report.txt downloads/report-backup.txt"
    ]
  },
  {
    id: 4,
    title: "ファイルを移動しよう",
    description: "ファイル操作",
    task: "documents フォルダの report.txt を archives フォルダへ移動してください。",
    hint: "mv はファイルの移動に使います。移動元と移動先を指定します。",
    explanation: "mv documents/report.txt archives/report.txt はファイルを archives に移動します。",
    type: "move",
    syntax: "mv 移動元ファイル 移動先ファイル",
    guide: "mv はファイルを移動するコマンドです。コピーとは違い、元の場所からなくなります。",
    guideTag: "FILE MOVE",
    choices: [
      "mv documents/report.txt archives/report.txt",
      "cp documents/report.txt archives/report.txt",
      "mv downloads/report.txt archives/report.txt",
      "mv documents/todo.txt archives/report.txt"
    ]
  },
  {
    id: 5,
    title: "不要なファイルを削除しよう",
    description: "ファイル操作",
    task: "downloads フォルダにある manual.pdf を削除してください。",
    hint: "rm はファイルを削除するコマンドです。削除対象のパスを指定します。",
    explanation: "rm downloads/manual.pdf は指定したファイルを削除します。",
    type: "delete",
    syntax: "rm 削除するファイル",
    guide: "rm はファイルを削除します。今回は指定されたファイルだけを対象にします。",
    guideTag: "FILE DELETE",
    choices: [
      "rm downloads/manual.pdf",
      "rm downloads/image.png",
      "rm documents/manual.pdf",
      "mv downloads/manual.pdf documents/manual.pdf"
    ]
  },
  {
    id: 6,
    title: "ファイルの中身を検索しよう",
    description: "文字列検索",
    task: "documents/todo.txt の中から urgent という文字列を検索してください。",
    hint: "grep はファイルの中から指定した文字列を探します。",
    explanation: "grep urgent documents/todo.txt はファイル内の urgent を含む行を表示します。",
    type: "grep",
    syntax: "grep 検索文字列 ファイル名",
    guide: "ファイル名だけでなく、ファイルの中に書かれている文字列を検索します。",
    guideTag: "TEXT SEARCH",
    choices: [
      "grep urgent documents/todo.txt",
      "grep report.txt documents/todo.txt",
      "find documents -name urgent",
      "cat documents/todo.txt"
    ]
  },
  {
    id: 7,
    title: "ファイルの内容を表示しよう",
    description: "ファイル閲覧",
    task: "documents フォルダにある todo.txt の内容を表示してください。",
    hint: "cat はファイルの内容をターミナルに表示します。",
    explanation: "cat documents/todo.txt は todo.txt の内容を表示します。",
    type: "cat",
    syntax: "cat ファイル名",
    guide: "cat はファイルの中身を表示します。フォルダではなくファイルを指定しましょう。",
    guideTag: "READ FILE",
    choices: [
      "cat documents/todo.txt",
      "ls documents/todo.txt",
      "cat downloads/todo.txt",
      "rm documents/todo.txt"
    ]
  },
  {
    id: 8,
    title: "条件を指定して検索しよう",
    description: "応用検索",
    task: "documents フォルダ以下から、拡張子が .txt のファイルだけを検索してください。",
    hint: "find に -type f と -name を組み合わせます。ワイルドカード * は任意の文字列を表します。",
    explanation: "find documents -type f -name \"*.txt\" は documents 以下のテキストファイルを検索します。",
    type: "filter",
    syntax: "find 場所 -type f -name \"*.txt\"",
    guide: "検索場所、ファイル種類、名前の条件を組み合わせて検索します。",
    guideTag: "FILTER SEARCH",
    choices: [
      "find documents -type f -name \"*.txt\"",
      "find documents -type d -name \"*.txt\"",
      "find downloads -type f -name \"*.txt\"",
      "ls documents"
    ]
  },
  {
    id: 9,
    title: "検索結果を保存しよう",
    description: "出力リダイレクト",
    task: "documents 以下の .txt ファイルを検索し、その結果を downloads/text-files.txt に保存してください。",
    hint: "> はコマンドの出力をファイルに保存する記号です。",
    explanation: "find documents -type f -name \"*.txt\" > downloads/text-files.txt は検索結果をファイルに保存します。",
    type: "redirect",
    syntax: "コマンド > 保存先ファイル",
    guide: "検索結果を画面に表示する代わりに、> でファイルへ保存します。",
    guideTag: "OUTPUT REDIRECT",
    choices: [
      "find documents -type f -name \"*.txt\" > downloads/text-files.txt",
      "find documents -type f -name \"*.txt\"",
      "cat documents > downloads/text-files.txt",
      "grep txt documents > downloads/text-files.txt"
    ]
  },
  {
    id: 10,
    title: "総合ミッションに挑戦しよう",
    description: "コマンド応用",
    task: "documents 以下の .txt ファイルを検索し、その結果から todo.txt を含む行だけを表示してください。",
    hint: "パイプ | を使うと、左側のコマンドの結果を右側のコマンドへ渡せます。",
    explanation: "find documents -type f -name \"*.txt\" | grep todo.txt は検索結果をさらに絞り込みます。",
    type: "pipe",
    syntax: "コマンド1 | コマンド2",
    guide: "複数のコマンドを | でつなぎ、前の結果を次の検索に渡します。",
    guideTag: "PIPELINE",
    choices: [
      "find documents -type f -name \"*.txt\" | grep todo.txt",
      "find documents -type f -name \"*.txt\"",
      "grep todo.txt documents",
      "cat documents/todo.txt | find documents"
    ]
  }
];
