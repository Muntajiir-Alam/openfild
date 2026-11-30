export const LEGACY_AUTH_TOKEN_STORAGE_KEY = 'openfild_auth_token';

export function clearLegacyAuthToken(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(LEGACY_AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
