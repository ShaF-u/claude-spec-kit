#!/usr/bin/env node
// Installs the kit into user scope so every project can use it:
//   .claude/skills/speckit-* (+ skills they call) -> ~/.claude/skills/
//   .specify scaffold (no project constitution)   -> ~/.claude/speckit/specify/
//   Japanese-reply rule (appended once)           -> ~/.claude/CLAUDE.md
//   claude-auto launcher + auto-mode.md           -> ~/.local/bin/, ~/.claude/
// speckit-specify / speckit-constitution copy the scaffold into a project
// that has no .specify/ yet. Re-run after editing the kit here.
//
// Usage: node install.mjs
import { cpSync, existsSync, readdirSync, rmSync, mkdirSync, readFileSync, appendFileSync, chmodSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const userClaude = path.join(os.homedir(), '.claude');
const srcSkills = path.join(root, '.claude', 'skills');
const dstSkills = path.join(userClaude, 'skills');

// speckit-implement uses these two.
const deps = ['test-driven-development', 'verification-before-completion'];
const skills = [...readdirSync(srcSkills).filter((d) => d.startsWith('speckit-')), ...deps];

mkdirSync(dstSkills, { recursive: true });
for (const name of skills) {
  const dst = path.join(dstSkills, name);
  rmSync(dst, { recursive: true, force: true }); // drop files removed from the kit
  cpSync(path.join(srcSkills, name), dst, { recursive: true });
}

const scaffold = path.join(userClaude, 'speckit', 'specify');
rmSync(scaffold, { recursive: true, force: true });
for (const item of ['.gitignore', 'init-options.json', 'templates', 'scripts']) {
  const src = path.join(root, '.specify', item);
  if (existsSync(src)) cpSync(src, path.join(scaffold, item), { recursive: true });
}

console.log(`skills   -> ${dstSkills}\n  ${skills.join('\n  ')}`);
console.log(`scaffold -> ${scaffold}`);

// Reply in Japanese in every session, not only inside speckit skills.
const userMd = path.join(userClaude, 'CLAUDE.md');
const jaRule = '- 返答は必ず日本語で行うこと（コード・識別子・コマンドは除く）。';
const current = existsSync(userMd) ? readFileSync(userMd, 'utf8') : '';
if (!current.includes(jaRule)) {
  const sep = current === '' || current.endsWith('\n') ? '' : '\n';
  appendFileSync(userMd, `${sep}\n# 言語\n\n${jaRule}\n`);
  console.log(`CLAUDE.md -> ${userMd} (日本語ルールを追記)`);
} else {
  console.log(`CLAUDE.md -> ${userMd} (日本語ルールは追記済み)`);
}

// claude-auto: launches claude with no permission prompts and no "shall I?" questions.
// ~/.local/bin is where the native claude installer puts claude itself, so it is on PATH.
const autoDir = path.join(root, 'auto');
const binDir = path.join(os.homedir(), '.local', 'bin');
mkdirSync(binDir, { recursive: true });
cpSync(path.join(autoDir, 'auto-mode.md'), path.join(userClaude, 'auto-mode.md'));
cpSync(path.join(autoDir, 'claude-auto.cmd'), path.join(binDir, 'claude-auto.cmd'));
cpSync(path.join(autoDir, 'claude-auto'), path.join(binDir, 'claude-auto'));
if (process.platform !== 'win32') chmodSync(path.join(binDir, 'claude-auto'), 0o755);
console.log(`claude-auto -> ${binDir}`);
