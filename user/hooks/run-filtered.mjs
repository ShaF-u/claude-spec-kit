// ビルド・テストのコマンドを実行し、全出力はログファイルに残して、
// エラー行と末尾だけを表示する。終了コードはそのまま引き継ぐ。
// 使い方: node run-filtered.mjs <コマンド...>（bash-guard.mjs が自動で書き換える）
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// プロジェクトに合わせて増減する。ここに一致するコマンドしか実行しない
// （フックが自動で許可するため、任意のコマンドの抜け道にしない）
export const BUILD_OR_TEST = /^\s*(cmake\s+--build|ctest|msbuild|dotnet\s+(build|test)|npm\s+(test|run\s+(build|test))|npx\s+(jest|vitest|tsc)|pytest|cargo\s+(build|test)|\.?\/?gradlew?|\S*Unity(\.exe)?\b.*-batchmode)\b/i;
export const SAFE = (cmd) => BUILD_OR_TEST.test(cmd) && !/[;&|<>\n$`]/.test(cmd);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cmd = process.argv.slice(2).join(' ');
  if (!SAFE(cmd)) {
    console.error(`run-filtered: ビルド・テスト以外のコマンドは実行しません: ${cmd}`);
    process.exit(2);
  }
  const r = spawnSync(cmd, { shell: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const text = (r.stdout || '') + (r.stderr || '');
  const log = path.join(os.tmpdir(), 'claude-last-build.log');
  writeFileSync(log, text);
  const lines = text.split(/\r?\n/);
  const errors = lines.map((l, i) => [i + 1, l]).filter(([, l]) => /error|fail|exception/i.test(l)).slice(0, 40);
  const code = r.status ?? 1;
  console.log(`[結果: ${code === 0 ? '成功' : '失敗'} / 終了コード ${code} / ${lines.length}行 → 全出力: ${log}]`);
  if (errors.length) console.log('--- エラーらしき行 ---\n' + errors.map(([n, l]) => `${n}: ${l}`).join('\n'));
  console.log('--- 末尾20行 ---\n' + lines.slice(-20).join('\n'));
  process.exit(code);
}
