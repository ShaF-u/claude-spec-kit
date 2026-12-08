#!/usr/bin/env node
// Installs the kit into user scope so every project can use it:
//   .claude/skills/speckit-* (+ skills they call) -> ~/.claude/skills/
//   .specify scaffold (no project constitution)   -> ~/.claude/speckit/specify/
//   user/hooks, user/statusline.js (copied)       -> ~/.claude/
//   user/CLAUDE.md, user/settings.json (merged)   -> ~/.claude/  (existing lines/values kept)
//   claude-auto / claude-auto-admin + auto-mode.md -> ~/.local/bin/, ~/.claude/
//   MCP context-reduction-core (built from context/) -> ~/.local/bin/ + claude mcp add --scope user
// "~/.claude" above is CLAUDE_CONFIG_DIR when it is set (one folder per account);
// the .specify scaffold always goes to ~/.claude/speckit/specify/ (the skills read it there).
// speckit-specify / speckit-constitution copy the scaffold into a project
// that has no .specify/ yet. Re-run after editing the kit here.
//
// Usage: node install.mjs [--rebuild-mcp] [--no-mcp]
//   CLAUDE_CONFIG_DIR=... node install.mjs   installs into that account's folder
import { cpSync, existsSync, readdirSync, rmSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const userClaude = process.env.CLAUDE_CONFIG_DIR ? path.resolve(process.env.CLAUDE_CONFIG_DIR) : path.join(os.homedir(), '.claude');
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

const scaffold = path.join(os.homedir(), '.claude', 'speckit', 'specify');
rmSync(scaffold, { recursive: true, force: true });
for (const item of ['.gitignore', 'init-options.json', 'templates', 'scripts']) {
  const src = path.join(root, '.specify', item);
  if (existsSync(src)) cpSync(src, path.join(scaffold, item), { recursive: true });
}

console.log(`skills   -> ${dstSkills}\n  ${skills.join('\n  ')}`);
console.log(`scaffold -> ${scaffold}`);

// User-scope config (user/): hooks and statusline are copied (the kit is the original);
// CLAUDE.md and settings.json are merged so lines/values already on this PC are kept.
const userSrc = path.join(root, 'user');
const claudeDirFwd = userClaude.replace(/\\/g, '/');

cpSync(path.join(userSrc, 'hooks'), path.join(userClaude, 'hooks'), { recursive: true });
cpSync(path.join(userSrc, 'statusline.js'), path.join(userClaude, 'statusline.js'));
console.log(`hooks    -> ${path.join(userClaude, 'hooks')}`);

// CLAUDE.md: add each "# heading" section that is missing, and each missing line
// at the end of a section that already exists. Nothing is removed or reordered.
const splitSections = (text) => {
  const sections = [];
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    if (line.startsWith('# ') || sections.length === 0) sections.push({ head: line.startsWith('# ') ? line : '', lines: [] });
    if (!line.startsWith('# ')) sections.at(-1).lines.push(line);
  }
  return sections;
};
const userMd = path.join(userClaude, 'CLAUDE.md');
const have = splitSections(existsSync(userMd) ? readFileSync(userMd, 'utf8') : '');
let added = 0;
for (const sec of splitSections(readFileSync(path.join(userSrc, 'CLAUDE.md'), 'utf8'))) {
  const body = sec.lines.filter((l) => l.trim() !== '');
  const mine = have.find((h) => h.head === sec.head);
  if (!mine) {
    have.push({ head: sec.head, lines: ['', ...body, ''] });
    added += body.length;
    continue;
  }
  const missing = body.filter((l) => !mine.lines.includes(l));
  if (!missing.length) continue;
  let end = mine.lines.length;
  while (end > 0 && mine.lines[end - 1].trim() === '') end--;
  mine.lines.splice(end, 0, ...missing);
  added += missing.length;
}
if (added) {
  const text = have.map((s) => (s.head ? [s.head, ...s.lines] : s.lines).join('\n')).join('\n').replace(/^\n+/, '').replace(/\n*$/, '\n');
  writeFileSync(userMd, text);
}
console.log(`CLAUDE.md -> ${userMd} (${added} 行追加)`);

// settings.json: keys missing on this PC are added; existing values win.
// Hooks are added per event when no hook with the same command is there yet.
const settingsPath = path.join(userClaude, 'settings.json');
const settings = existsSync(settingsPath) ? JSON.parse(readFileSync(settingsPath, 'utf8')) : {};
const kitSettings = JSON.parse(readFileSync(path.join(userSrc, 'settings.json'), 'utf8').replaceAll('{{CLAUDE_DIR}}', claudeDirFwd));
const mergeMissing = (dst, src) => {
  for (const [k, v] of Object.entries(src)) {
    if (!(k in dst)) dst[k] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object') mergeMissing(dst[k], v);
  }
};
const { hooks: kitHooks = {}, ...kitRest } = kitSettings;
mergeMissing(settings, kitRest);
settings.hooks ??= {};
const norm = (c) => c.replace(/\\/g, '/').toLowerCase();
for (const [event, groups] of Object.entries(kitHooks)) {
  settings.hooks[event] ??= [];
  const present = new Set(settings.hooks[event].flatMap((g) => (g.hooks || []).map((h) => norm(h.command || ''))));
  for (const g of groups) if (!g.hooks.every((h) => present.has(norm(h.command)))) settings.hooks[event].push(g);
}
writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n');
console.log(`settings -> ${settingsPath}`);

// claude-auto: launches claude with no permission prompts and no "shall I?" questions.
// claude-auto-admin (Windows): the same, in a new console elevated by UAC (Windows administrator).
// ~/.local/bin is where the native claude installer puts claude itself, so it is on PATH.
// The launchers read auto-mode.md from CLAUDE_CONFIG_DIR, or ~/.claude when it is not set.
const autoDir = path.join(root, 'auto');
const binDir = path.join(os.homedir(), '.local', 'bin');
mkdirSync(binDir, { recursive: true });
cpSync(path.join(autoDir, 'auto-mode.md'), path.join(userClaude, 'auto-mode.md'));
cpSync(path.join(autoDir, 'claude-auto.cmd'), path.join(binDir, 'claude-auto.cmd'));
cpSync(path.join(autoDir, 'claude-auto-admin.cmd'), path.join(binDir, 'claude-auto-admin.cmd'));
cpSync(path.join(autoDir, 'claude-auto'), path.join(binDir, 'claude-auto'));
if (process.platform !== 'win32') chmodSync(path.join(binDir, 'claude-auto'), 0o755);
console.log(`claude-auto, claude-auto-admin -> ${binDir}`);

// MCP server context-reduction-core (C++, in the context/ submodule): build it,
// put the binary next to claude in ~/.local/bin and register it for all projects.
// Skipped when it is already registered and the binary exists; --rebuild-mcp forces it.
// Needs CMake and a C++ compiler (Visual Studio with C++ on Windows); without them
// the rest of the install still succeeds and this step only prints what is missing.
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { stdio: 'inherit', ...opts });
const quiet = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });
const mcpName = 'context-reduction-core';
const exeName = process.platform === 'win32' ? 'aistudio_core_cli.exe' : 'aistudio_core_cli';
const mcpExe = path.join(binDir, exeName);
const rebuild = process.argv.includes('--rebuild-mcp');

const installMcp = () => {
  const registered = quiet('claude', ['mcp', 'get', mcpName]).status === 0;
  if (registered && existsSync(mcpExe) && !rebuild) return 'already installed';
  const ctx = path.join(root, 'context');
  if (!existsSync(path.join(ctx, 'CMakeLists.txt'))) {
    run('git', ['-C', root, 'submodule', 'update', '--init', 'context']);
    if (!existsSync(path.join(ctx, 'CMakeLists.txt'))) return 'skipped: could not fetch the context submodule';
  }
  if (quiet('cmake', ['--version']).status !== 0) return 'skipped: CMake not found (install CMake and Visual Studio with C++, then re-run)';
  const build = path.join(ctx, 'build');
  console.log('MCP: building aistudio_core_cli (first time takes a few minutes)...');
  if (run('cmake', ['-S', ctx, '-B', build]).status !== 0) return 'failed: cmake configure (is a C++ compiler installed?)';
  if (run('cmake', ['--build', build, '--config', 'Release', '--target', 'aistudio_core_cli', '--parallel']).status !== 0) return 'failed: build';
  const built = [path.join(build, 'Core', 'Release', exeName), path.join(build, 'Core', exeName)].find(existsSync);
  if (!built) return 'failed: built binary not found';
  try {
    cpSync(built, mcpExe);
  } catch {
    return `failed: could not replace ${mcpExe} (close every Claude Code window, then re-run)`;
  }
  if (!registered) {
    if (run('claude', ['mcp', 'add', '--scope', 'user', mcpName, '--', mcpExe, '--mcp']).status !== 0) return 'failed: claude mcp add';
  }
  return `installed -> ${mcpExe}`;
};
console.log(`MCP ${mcpName}: ${process.argv.includes('--no-mcp') ? 'skipped (--no-mcp)' : installMcp()}`);
