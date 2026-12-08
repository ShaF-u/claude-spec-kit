@echo off
setlocal
set "CLAUDE_DIR=%USERPROFILE%\.claude"
if defined CLAUDE_CONFIG_DIR set "CLAUDE_DIR=%CLAUDE_CONFIG_DIR%"
claude --dangerously-skip-permissions --append-system-prompt-file "%CLAUDE_DIR%\auto-mode.md" %*
