@echo off
claude --dangerously-skip-permissions --append-system-prompt-file "%USERPROFILE%\.claude\auto-mode.md" %*
