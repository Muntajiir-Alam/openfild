export function extractAuthErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null) {
    const maybeRtk = error as {
      data?: { error?: { message?: string }; message?: string };
      message?: string;
    };
    if (maybeRtk.data?.error?.message) {
      return maybeRtk.data.error.message;
    }
    if (maybeRtk.data?.message) {
      return maybeRtk.data.message;
    }
    if (maybeRtk.message) {
      return maybeRtk.message;
    }
  }
  return fallback;
}
