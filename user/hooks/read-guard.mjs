// PreToolUse hook (Read): 探索不要なパスと、範囲指定なしの大きいファイルの読み込みを止める。
// 止めた理由はClaudeに返るので、Grepで場所を絞ってから offset/limit 付きで読み直させる。
import { statSync } from 'node:fs';
import path from 'node:path';

const MAX_BYTES = Number(process.env.CLAUDE_READ_MAX_BYTES || 50_000); // 約12k tokens
// プロジェクトに合わせて増減する（Unityなら Library/ Temp/ *.meta は必須）
const IGNORE = [
  /(^|[\\/])(build|out|obj|bin|node_modules|\.git|Library|Temp|Logs|\.vs)[\\/]/i,
  /\.(log|meta|db|sqlite3|lock|min\.js|map)$/i,
  /(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/i,
];
const BINARY_OK = /\.(png|jpe?g|gif|webp|pdf|ipynb)$/i; // Read側で別処理されるもの

let raw = '';
for await (const c of process.stdin) raw += c;
const data = JSON.parse(raw);
const input = data.tool_input || {};
const file = input.file_path || '';
// 除外パスはプロジェクト内の部分だけで判定する（AppData\Local\Temp 等のプロジェクト外を巻き込まない）
const root = process.env.CLAUDE_PROJECT_DIR || data.cwd || process.cwd();
const rel = path.relative(root, path.resolve(root, file));
const inProject = !rel.startsWith('..') && !path.isAbsolute(rel);

const deny = (reason) => {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }));
  process.exit(0);
};

if (inProject && IGNORE.some((re) => re.test(rel))) {
  deny(`${file} は探索不要なパス（ビルド成果物・ログ・自動生成物）として除外されています。本当に必要ならユーザーに確認してください。`);
}
if (!BINARY_OK.test(file) && input.limit == null) {
  let size = 0;
  try { size = statSync(file).size; } catch { process.exit(0); } // 無いファイルはRead自身に任せる
  if (size > MAX_BYTES) {
    deny(`${file} は ${Math.round(size / 1024)}KB あります。Grepで該当箇所の行番号を調べてから offset/limit を指定して読んでください。`);
  }
}
