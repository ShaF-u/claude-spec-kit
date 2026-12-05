// PreToolUse hook (Bash / PowerShell):
// 1. 再帰的なディレクトリ一覧（ls -R / tree / Get-ChildItem -Recurse）を止め、構造マップか索引ツールを使わせる。
// 2. Bashのビルド・テストのコマンドは run-filtered.mjs 経由に書き換え、エラー行と末尾だけを返す。
// 生の出力が必要なときはコマンド末尾に「# raw」を付けると素通しする。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAFE } from './run-filtered.mjs';

let raw = '';
for await (const c of process.stdin) raw += c;
const data = JSON.parse(raw);
const cmd = (data.tool_input || {}).command || '';
const isPowerShell = data.tool_name === 'PowerShell';

const out = (o) => { process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', ...o } })); process.exit(0); };

if (/#\s*raw\s*$/.test(cmd)) process.exit(0);

const RECURSIVE_LIST = /(^|[;&|]\s*)(ls\s+(-\w*R|--recursive)|tree\b|(Get-ChildItem|gci|dir|ls)\b[^;|]*\s-(Recurse|r)\b|dir\s+\/s)/i;
if (RECURSIVE_LIST.test(cmd)) {
  out({
    permissionDecision: 'deny',
    permissionDecisionReason: '再帰的なディレクトリ一覧は禁止です。AI/STRUCTURE.md（構造マップ）か索引ツール（symbol_search等）、または範囲を絞ったGlobを使ってください。',
  });
}
if (isPowerShell) process.exit(0);

// シェルで包む方式（{ } や $? を使う）は権限チェックが中身を検査できず止まるため、
// Nodeの実行役に渡す。実行役はビルド・テスト以外を拒否するので、ここで許可してよい。
// 自動許可したくなければ CLAUDE_BUILD_AUTO_ALLOW=0（毎回確認になる）。
if (SAFE(cmd)) {
  const runner = path.join(path.dirname(fileURLToPath(import.meta.url)), 'run-filtered.mjs').replace(/\\/g, '/');
  out({
    permissionDecision: process.env.CLAUDE_BUILD_AUTO_ALLOW === '0' ? 'ask' : 'allow',
    permissionDecisionReason: 'ビルド・テストの出力をエラー行と末尾に絞って実行します',
    updatedInput: { command: `node "${runner}" ${cmd}` },
  });
}
