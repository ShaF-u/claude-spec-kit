# 全プロジェクト共通（コンテキスト削減）

- 構造はプロジェクトの `AI/STRUCTURE.md` や `CLAUDE.md` の地図を先に見る。ディレクトリを一から探索しない。
- 新機能は実装前にspecを回す：/speckit-specify → /speckit-plan（データがあれば Mermaid erDiagram でER図）→ /speckit-tasks。
- サブエージェントは原則使わない（利用枠優先）。使うなら難易度で選ぶ：簡単→`light`(Haiku) / 普通→`standard`(Sonnet) / 難しい→`heavy`(Opus)。
- Web検索は必要な時だけ `web-research` スキルの手順で行う。
- 大きいファイルはGrepで場所を絞ってから offset/limit 付きで読む（フックで強制）。

# 言語

- 返答は必ず日本語で行うこと（コード・識別子・コマンドは除く）。
