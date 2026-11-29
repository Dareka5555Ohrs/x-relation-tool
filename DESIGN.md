# X関係表ツール 設計書（v0.1 ドラフト）

> 完全無料・クライアント側のみ・ファイル共有型の X（旧Twitter）人物相関図エディタ。
> サーバー不要、X API 不使用。個人専用（端末内保存）とグループ専用（JSON/CSV共有）を切替。

---

## 1. 技術スタック（確定）

| 層 | 技術 | 補足 |
|---|---|---|
| 言語・ビルド | TypeScript + Vite | 純静的ビルド、どこでも無料公開 |
| UI | React 18 | 状態・テーマ管理が楽 |
| 相関図 | react-force-graph-2d（d3-force） | 物理演算アニメーション。代替: vis-network |
| 状態管理 | zustand（軽量） | または React Context + useReducer |
| テーマ | CSS変数 + data-theme 属性 | 依存ゼロ、localStorage 記憶 |
| 個人保存 | localStorage / IndexedDB | 端末内・プライベート |
| グループ共有 | JSON / CSV エクスポート・インポート | サーバー不要 |
| 公開 | GitHub Pages（推奨） | Vercel / Netlify も可 |

---

## 2. 画面構成（レイアウト）

```
┌──────────────────────────────────────────────────────────────┐
│ Header                                                       │
│  [Logo]  [個人|グループ]   [🔍 検索]            [🌙/☀️] [≡]  │
├───────────┬──────────────────────────────────┬──────────────┤
│ 左パネル   │                                  │ 右パネル      │
│ ノード一覧 │       相関図キャンバス            │ 詳細 / 編集   │
│ + 検索    │       (force-directed graph)      │ 選択Node      │
│           │                                  │ プロパティ    │
│ [+追加]   │                                  │ 関係一覧      │
│ グループ别 │                                  │              │
│ フィルタ  │                                  │              │
├───────────┴──────────────────────────────────┴──────────────┤
│ Toolbar                                                     │
│  [ノード追加][関係追加][再配置][ズームfit][リセット][IO]      │
└──────────────────────────────────────────────────────────────┘
```

### 各領域の役割
- **Header**: タイトル、個人/グループ切替、検索窓、テーマトグル、メニュー（IO・リセット）。
- **キャンバス**: 相関図を描画。ノードドラッグで物理演算により周囲が動く（動的アニメーション）。ホバーでツールチップ、クリックで選択。
- **左パネル**: ノード一覧＋検索＋グループ（分類）別フィルタ。ここから「+追加」。
- **右パネル**: 選択中ノードのプロパティ編集、そのノードの関係一覧。
- **Toolbar**: ノード追加 / 関係追加 / レイアウト再配置 / ズームfit / リセット / インポート・エクスポート。

### 主要インタラクション
- キャンバス上でノードをドラッグ → 周囲が物理演算で反応。
- ノードクリック → 右パネルに詳細。
- 2ノード間をドラッグ、または「関係追加」ボタンでエッジ生成。
- 新規ノードは中央から弾けるように出現（アニメーション）。

---

## 3. データ設計

### ノード（人物）
```ts
interface PersonNode {
  id: string;          // 一意ID（例: "@handle" または uuid）
  handle: string;      // @username
  displayName: string; // 表示名
  group: string;       // 分類（政治 / エンタメ / 友人 …）→ 色分けの基準
  avatarUrl?: string;  // 任意（画像URL または データURI）
  notes?: string;      // メモ
  fx?: number;         // 固定座標X（任意、保存可）
  fy?: number;         // 固定座標Y（任意、保存可）
}
```

### エッジ（関係）
```ts
interface RelationEdge {
  id: string;
  source: string;      // ノードID
  target: string;      // ノードID
  type: string;        // 関係の種類: 相互フォロー / 片思い / 親交 / 対立 / 取引 …
  weight?: number;     // 強さ 1–5（線の太さ）
  directed?: boolean;  // 有向 / 無向
  note?: string;
}
```

### グラフ全体（エクスポート単位）
```ts
interface RelationGraph {
  version: 1;
  meta: {
    title: string;
    mode: 'personal' | 'group';
    updatedAt: string;   // ISO日時
  };
  nodes: PersonNode[];
  edges: RelationEdge[];
}
```

### ファイル入出力フォーマット
- **JSON**: 上記 `RelationGraph` をそのまま出力（拡張子 `.json`）。インポートも同じ形。
- **CSV**: 2ファイルで出力（または zip）。
  - `nodes.csv`: `id,handle,displayName,group,notes`
  - `edges.csv`: `source,target,type,weight,directed,note`
  - インポート時は両方読み込み `RelationGraph` を再構成。

---

## 4. 個人専用 / グループ専用の動き

- **同じスキーマ**を使用。UI上の「個人 | グループ」トグルで表示対象を切替。
- **個人専用**: `localStorage["xrel:personal"]` に自動保存。他人には出ない。
- **グループ専用**: `localStorage["xrel:group"]` に保存しつつ、以下で共有。
  - **エクスポート**: `RelationGraph` を JSON/CSV で出力 → メンバーに共有（チャット等）。
  - **インポート**: 受け取ったファイルを読み込み。戦略は **マージ** を推奨（同じ `id` は統合、異なる `id` は追加）。上書きも選択可。
  - サーバー不要のため「保存→読み込み」の疑似同期。同時編集は不可（設計上の制限、完全無料のトレードオフ）。

---

## 5. テーマ・アニメーション方針

- CSS変数で色を定義: `:root`（ライト）と `[data-theme="dark"]`（ダーク）。
  - 変数例: `--bg`, `--fg`, `--panel`, `--node`, `--edge`, `--accent`。
- トグルで `<html data-theme="dark">` を付与し `localStorage` に記憶。
- アニメーション: d3-force の tick で毎フレーム再描画。
  - ノード追加: 中央から弾けるように出現。
  - エッジ: 結線アニメーション。
  - テーマ切替: 色は CSS トランジションでなめらかに変化。

---

## 6. 機能一覧

### MVP（最初に作る）
1. ノード追加 / 編集 / 削除
2. エッジ追加 / 編集 / 削除（関係の種類・強さ）
3. force-directed キャンバス（ドラッグ・ズーム・fit）
4. ダーク / ライト切替（記憶付き）
5. 個人 / グループ モード切替
6. 個人: localStorage 自動保存
7. JSON / CSV エクスポート・インポート（マージ対応）
8. 検索・グループ別フィルタ（該当ノードをハイライト）
9. **情報取り込み（API不使用）**: テキスト / URL 貼り付け → `@handle` ・表示名を抽出してノード一括追加
10. **アバター自動取得**: `handle` から `unavatar.io` 等で自動解決（手動アップロードと共存）
11. **画像出力 → X 投稿**: キャンバスを PNG 書き出し → Web Share（対応環境はXへ直接共有）/ 非対応時はダウンロード ＋ X 投稿画面誘導

### 拡張（あとで）
- 関係の種類ごとに色 / 線種を変える
- レイアウトプリセット（階層 / 円 / グループ別クラスタ）
- SVG エクスポート
- 複数グラフ管理（プロジェクト切替）
- ショートカットキー・アクセシビリティ
- 情報取り込みの拡張: プロフURLからの実験的フェッチ（CORSプロキシ経由・オプトイン・非保証）

---

## 7. ファイル構成（スキャフォールド予定）

```
x-relation-tool/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── favicon.svg
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── types.ts                  # PersonNode / RelationEdge / RelationGraph
│   ├── store/
│   │   ├── useGraphStore.ts      # zustand 状態管理
│   │   └── storage.ts            # localStorage / インポート・エクスポート
│   ├── components/
│   │   ├── Header.tsx            # モード / テーマ / 検索
│   │   ├── GraphCanvas.tsx       # react-force-graph ラップ
│   │   ├── NodeList.tsx          # 左パネル
│   │   ├── DetailPanel.tsx       # 右パネル（選択ノード編集）
│   │   ├── Toolbar.tsx
│   │   └── ImportExportModal.tsx
│   ├── theme/
│   │   └── theme.css             # CSS変数 dark/light
│   └── utils/
│       ├── csv.ts                # CSV parse/serialize
│       ├── merge.ts              # インポート時マージ
│       ├── ingest.ts             # テキスト/URL → @handle 抽出
│       ├── avatar.ts             # handle → 自動アバター解決
│       ├── imageExport.ts        # キャンバス → PNG/SVG
│       └── share.ts              # navigator.share / X 投稿画面誘導
└── README.md
```

---

## 8. 開発マイルストーン

1. **スキャフォールド**: Vite + React + TS、テーマ切替の骨組み
2. **型定義 + ストア + localStorage**
3. **GraphCanvas**: force graph 描画・ドラッグ・ズーム
4. **CRUD UI**: ノード / エッジ の追加・編集・削除＋パネル
5. **IO + 取り込み**: JSON / CSV 入出力（マージ）＋ 情報取り込み（テキスト/URL抽出）
6. **画像・共有**: アバター自動取得 ＋ PNG 出力 ＋ Web Share / X 投稿誘導
7. **ポリッシュ**: 検索 / フィルタ・アニメーション・動作確認
8. **公開**: GitHub Pages へデプロイ

---

## 9. 設計の確定事項（レビュー済み）

| 項目 | 決定 |
|---|---|
| 相関図ライブラリ | **react-force-graph-2d**（d3-force ベース） |
| 状態管理 | **zustand** |
| アバター画像 | **MVP に含める**（アップロード → データURI で保存） |
| グループ共有 | **マージ優先**（同じ `id` は統合、異なる `id` は追加）。上書きも選択可 |
| CSV フォーマット | **2ファイル**（nodes.csv / edges.csv）をまとめて入出力 |
| ホスティング | **GitHub Pages**（未定だが推奨。Vercel/Netlify も可） |

> 補足: アバターはデータURI（base64）で `PersonNode.avatarUrl` に保持するため、
> 外部ストレージ不要で完全無料を維持。ファイル共有時も画像ごと JSON/CSV に含まれる。

---

## 10. 追加要件の詳細（情報取り込み・画像自動取得・X投稿）

いずれも **X API を使わず・完全無料** の範囲で実現する。前提の制約と対応策を明記する。

### 10.1 情報取り込みツール（X API 不使用）
X の情報を「プログラムで取る」のではなく、「X の画面からコピーしたものを解析する」アプローチ。

- **入力モード**:
  1. **テキスト貼り付け**: X のプロフィール文・ツイート・フォロー一覧などをコピーして貼り付け。`@handle` と表示名を正規表現で抽出し、確認リストを生成 → ノード一括追加。
  2. **プロフィールURL貼り付け**: `x.com/{handle}` から handle を抜き出しノード作成（本文情報は手動補完）。
  3. **（拡張・実験）プロフURLフェッチ**: CORS プロキシ経由でページを取得し情報を抜く試験的機能。オプトイン・非保証・ToS 要注意のため MVP 外。
- **抽出ロジック**（`utils/ingest.ts`）:
  - `@([A-Za-z0-9_]{1,15})` でハンドル抽出。
  - 表示名は「`@handle 表示名`」のパターンや `x.com/handle` の周辺テキストから推定（あくまで補助）。
  - 重複ハンドルはまとめる。既存ノードと重複する場合はスキップ/更新を選択。
- **UI**: 「情報取り込み」モーダル。貼り付け欄 ＋ 抽出プレビュー ＋ 「ノードとして追加」。

### 10.2 画像の自動取得（アバター自動解決）
- `handle` があるノードに対し、アバターを自動解決: `https://unavatar.io/x/{handle}`（または `/twitter/{handle}`）。
  - これは X API 不要な第三者無料サービス。X のアバター画像を `handle` だけで返す。
- **優先順位**: 手動アップロード画像 ＞ 自動解決画像。手動があれば自動は上書きしない。
- **オプトイン**: 設定で「アバター自動取得」ON/OFF（既定ON）。オフラインやサービス死時は手動画像のみ。
- **保存**: 自動解決した URL を `avatarUrl` に保持。共有ファイルには URL のまま（受け手側でも再取得）か、必要ならデータURI化して同梱（容量注意）。
- **注意**: 外部サービス依存のため可用性・ToS は提供側に準拠。不安定時は手動へフォールバック。

### 10.3 画像出力 → X アップロード（API 不使用）
- **画像で出力**: キャンバスを PNG（必要に応じ SVG）に書き出し。`react-force-graph` の `toBlob` / `toDataURL`（裏の canvas 経由）を利用。高解像度オプション付き。
- **X への投稿**:
  - **対応環境（スマホ・Web Share 対応ブラウザ）**: `navigator.share({ files: [png], text })` で X アプリへ直接共有（共有先に X を選択）。これが「APIなしでXへ画像投稿」の主経路。
  - **非対応環境（デスクトップ等）**: PNG を自動ダウンロードし、X の投稿画面（`https://x.com/compose`）を新規タブで開く。ユーザーがダウンロードした画像をドラッグ＆ドロップで添付。
    - 注: セキュリティ上、ブラウザは他サイトの file input へプログラムから画像を自動添付できない。そのため「自動ダウンロード ＋ 投稿画面誘導」が現実的な上限。
- **UI**: Toolbar の「画像で出力」と「X へ投稿」ボタン。X投稿は内部的に共有→フォールバック順で処理。
- **前提**: `navigator.share` は HTTPS 必須。公開時（GitHub Pages 等 HTTPS）は問題なし。ローカル開発時は `localhost` でも動作。
