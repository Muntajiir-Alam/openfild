const INTERNAL_ARTIFACT_PATTERN =
  /(Command failed:|Traceback \(most recent call last\)|import asyncio|node_modules|[\\/](?:home|Users|app|usr|tmp|var)[\\/]|[A-Za-z]:\\|at\s+\S+\s+\(|wss?:\/\/|https?:\/\/\S*\?|\.(?:ts|js|py):\d+)/i;

function sanitizeKnownError(raw: string, fallbackMessage: string): string | null {
  if (/ConnectionTimeoutError|ETIMEDOUT|timed out|AbortError/i.test(raw)) {
    if (/edge|tts|voice|speech|audio/i.test(raw)) {
      return 'Voice synthesis service timed out. Please retry in a moment.';
    }
    if (/visual|image|fal|pollinations/i.test(raw)) {
      return 'Image generation service timed out. Please retry in a moment.';
    }
    return 'External AI service timed out. Please retry in a moment.';
  }

  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|fetch failed|ECONNRESET|socket hang up/i.test(raw)) {
    return 'Unable to reach an external AI service. Check network connectivity and retry.';
  }

  if (/\b401\b|\b403\b|unauthorized|invalid api key|api key not valid/i.test(raw)) {
    return 'AI provider authentication failed. Please check your API key configuration.';
  }

  if (/\b402\b|payment required|insufficient|quota|\b429\b|rate limit/i.test(raw)) {
    return 'AI provider quota or rate limit reached. Please retry shortly.';
  }

  if (/ffmpeg|ffprobe|libx264|libmp3lame|silenceremove/i.test(raw)) {
    return 'Media processing failed while encoding audio or video.';
  }

  if (INTERNAL_ARTIFACT_PATTERN.test(raw)) {
    return fallbackMessage;
  }

  return null;
}

/**
 * Strips raw stack traces, CLI invocations, file paths, and tokenized URLs
 * before persisting or emitting job failures to the client UI.
 */
export function sanitizeJobErrorMessage(
  error: unknown,
  fallbackMessage = 'Pipeline step failed. Please retry.',
): string {
  const raw = (error instanceof Error ? error.message : String(error ?? ''))
    .replace(/\r/g, ' ')
    .trim();

  if (!raw) {
    return fallbackMessage;
  }

  const mapped = sanitizeKnownError(raw, fallbackMessage);
  if (mapped) {
    return mapped;
  }

  const firstLine = raw.split('\n')[0]?.trim() ?? '';
  if (!firstLine || INTERNAL_ARTIFACT_PATTERN.test(firstLine)) {
    return fallbackMessage;
  }

  return firstLine.length > 200 ? `${firstLine.slice(0, 197)}...` : firstLine;
}
