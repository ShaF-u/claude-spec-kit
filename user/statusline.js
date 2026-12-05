#!/usr/bin/env node

const formatTokenCount = (tokens) =>
  tokens >= 1000000
    ? `${(tokens / 1000000).toFixed(1)}M`
    : tokens >= 1000
      ? `${(tokens / 1000).toFixed(1)}K`
      : tokens.toString();

const buildStatusLine = (input) => {
  let data;
  try {
    data = JSON.parse(input);
  } catch (e) {
    return '';
  }

  const model = (data.model && data.model.display_name) || 'Unknown';
  const dir = (data.workspace && data.workspace.current_dir) || data.cwd || '.';
  const dirName = dir.split(/[\\/]/).filter(Boolean).pop() || dir;

  const cw = data.context_window || {};
  const contextSize = cw.context_window_size;
  const currentUsage = cw.current_usage;

  let percentage;
  let tokenDisplay;

  if (contextSize && currentUsage) {
    const autoCompactLimit = contextSize * 0.8;
    const currentTokens =
      (currentUsage.input_tokens || 0) +
      (currentUsage.cache_creation_input_tokens || 0) +
      (currentUsage.cache_read_input_tokens || 0);
    percentage = Math.min(100, Math.round((currentTokens / autoCompactLimit) * 100));
    tokenDisplay = formatTokenCount(currentTokens);
  } else if (typeof cw.used_percentage === 'number') {
    percentage = Math.max(0, Math.min(100, Math.round(cw.used_percentage)));
    tokenDisplay = null;
  }

  if (percentage === undefined) {
    return `[${model}] 📁 ${dirName} | ctx: n/a`;
  }

  const color =
    percentage >= 90 ? '\x1b[31m' : percentage >= 70 ? '\x1b[33m' : '\x1b[32m';

  const tokenPart = tokenDisplay ? ` 🪙 ${tokenDisplay} |` : '';

  return `[${model}] 📁 ${dirName} |${tokenPart} ${color}${percentage}%\x1b[0m`;
};

const chunks = [];
process.stdin.on('data', (chunk) => chunks.push(chunk));
process.stdin.on('end', () => process.stdout.write(buildStatusLine(chunks.join(''))));
