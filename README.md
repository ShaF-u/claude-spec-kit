# claude-spec-kit

[github/spec-kit](https://github.com/github/spec-kit) を Claude Code 向けに、コンテキスト消費を抑える方向で最適化したスペックキット。
仕様（spec）→ 計画（plan）→ タスク（tasks）→ 実装（implement）の流れはそのまま、指示に使うトークンを約4割にした。

| | 素の spec-kit | このキット |
|---|---|---|
| 起動時に毎回乗る量（スキル一覧） | 339 | 約360（+汎用・GitHub スキル7個で 772） |
| core ワークフロー1周の指示コスト | 18,145 | **6,895**（うち constitution.md の読み込み 958×2） |

core の値は constitution.md の分量で変わる（制定前は 6,113）。

**動作環境: Windows 専用。** `.specify/scripts/` は PowerShell 版だけで、スキルもそれを呼ぶ。

他キットとの比較と、どこから何を取り込んだかは `Docs/kit-comparison.md`。

## 使い方

```
/speckit-constitution   プロジェクト原則を .specify/memory/constitution.md に
/speckit-specify <説明>  specs/NNN-name/spec.md を作る（既存 spec なら追記）
/speckit-clarify        曖昧な点を最大5問で潰す（任意、plan の前に）
/speckit-plan           plan.md / research.md / data-model.md / contracts / quickstart.md
/speckit-tasks          tasks.md
/speckit-implement      tasks.md をサブエージェントに委譲して実行し、検証してから完了報告
```

生成物と報告は日本語。ブランチの作成・切替はスキルは行わない。

## 全プロジェクトで使う

プラグインとして入れる（推奨。ここの `.claude/skills/` 全部が入り、`/plugin` から更新できる）:

```
claude plugin marketplace add ShaF-u/claude-spec-kit
claude plugin install speckit@speckit
```

コマンドは `/speckit:speckit-plan` の形になる（`/speckit-plan` と打てば補完される）。`.specify/` が無ければ初回の `/speckit-specify` か `/speckit-constitution` がプラグイン内の雛形から作る。

プラグインを使わない場合:

```
node install.mjs
```

speckit スキル（と implement が使う TDD・verification）を `~/.claude/skills/` へ、`.specify/` の雛形を `~/.claude/speckit/specify/` へコピーする。どのプロジェクトでも `/speckit-*` が使え、`.specify/` が無ければ `/speckit-specify` か `/speckit-constitution` の初回で自動で作られる。

あわせて次も入れる（何度実行しても重複しない）:

- `user/` のユーザー設定（別 PC でも同じ環境にするため）:
  - `CLAUDE.md` → `~/.claude/CLAUDE.md` に**無い行だけ追記**（「返答は必ず日本語」やコンテキスト削減のルール）。返答の言語は `settings.json` の `"language": "japanese"` でも全体に指定する（スキル側には書かない。スキルは成果物を日本語で書くことだけ指定する）。既にある行・自分で足した行は消さない。
  - `settings.json` → `~/.claude/settings.json` に**無いキーだけ追加**（フック・ステータスライン・ADHD プラグイン・モデル等）。既にある値はそのまま。パスの `{{CLAUDE_DIR}}` はその PC の `~/.claude` に置き換わる。
  - `hooks/`（read-guard・bash-guard・run-filtered）と `statusline.js` → `~/.claude/` へコピー（原本はここ）。
  - この PC で設定を変えたら `user/` にも反映してコミットする。
- `claude-auto` コマンド（`~/.local/bin/`）と `~/.claude/auto-mode.md`。`claude` の代わりに `claude-auto` で起動すると、ツールの許可確認なし（`--dangerously-skip-permissions`）、かつ「コミットしていい？」などの確認なしで push まで進める。main への force push・履歴の書き換え・対象外の削除だけはしない。普段は `claude`、任せきりにしたい時だけ `claude-auto`。
- `claude-auto-admin`（Windows）：`claude-auto` を **Windows の管理者として**新しいコンソールで起動する（UAC の確認が1回出る）。winget でのインストールやシステム設定の変更まで止まらずに任せたい時に使う。今のフォルダと `CLAUDE_CONFIG_DIR` は引き継ぐ。
- MCP サーバー `context-reduction-core`：`context/` サブモジュールを取得し、Release でビルドして `~/.local/bin/` に置き、`claude mcp add --scope user` で登録する。登録済みなら何もしない。作り直すときは Claude Code を全部閉じてから `node install.mjs --rebuild-mcp`。**CMake と Visual Studio（C++ によるデスクトップ開発）が必要**。無ければこの手順だけ飛ばし、ほかは入る。初回のビルドは数分。

**アカウントごとに設定フォルダを分けている場合**（`CLAUDE_CONFIG_DIR`）：`CLAUDE_CONFIG_DIR` を付けて実行すると、上の `~/.claude` の代わりにそのフォルダへ入る（`.specify` の雛形だけは常に `~/.claude/speckit/specify/`）。`claude-auto` も `CLAUDE_CONFIG_DIR` の `auto-mode.md` を読む。MCP のビルドを飛ばすときは `--no-mcp`。

```
set CLAUDE_CONFIG_DIR=%USERPROFILE%\.claude-account1
node install.mjs --no-mcp
```

**キットを変更するときはこのリポジトリで編集する**（原本はここ）。`bench` で計測・検査してから `node install.mjs` で反映。ユーザースコープの方が優先されるので、このリポジトリ内でも install するまで変更は効かない。`~/.claude/skills/speckit-*` を直接編集しても次の install で上書きされる。

`context/`（Core MCP）のビルドと登録は `node install.mjs` が行う（手動の手順は `context/README.md`）。プロジェクト側に置くのは `aistudio.config` だけ。

## 計測

```
node bench/measure.mjs            # このプロジェクト
node bench/measure.mjs --root DIR # 他のプロジェクト/キット
node bench/measure.mjs --save     # 結果を bench/results/ に残す（比較の基準にしたい時だけ）
node bench/validate.mjs           # specs/ の生成物の構造を検査
```

詳細は `bench/README.md`。スキルを書き換えたら `bench/requirements/<skill>.md` で振る舞いが落ちていないか照合し、固定のお題で1周回して `validate.mjs` を通す（手順は `bench/README.md` の「回帰確認」）。

## Core（MCP サーバー）のビルド

```
cd context
cmake -S . -B build -G "Visual Studio 17 2022" -A x64
cmake --build build --config Debug --target aistudio_core_cli
```

Core はユーザースコープに登録してあり（`~/.claude.json` の `context-reduction-core`）、このリポジトリに `.mcp.json` は無い。以前はあったが `command` が相対パスで、カレントディレクトリがこのリポジトリのときしか解決せず他プロジェクトから使えなかったため削除した。このプロジェクト向けのチューニングはルートの `aistudio.config` にある。
