const PASSCODE_KEY = 'flowcraft_app_passcode_v1';
const CUSTOM_KEY_STORAGE = 'flowcraft_custom_gemini_key_v1';

export function getStoredPasscode(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(PASSCODE_KEY) ?? '';
}

export function setStoredPasscode(code: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = code.trim();
  if (trimmed) {
    window.localStorage.setItem(PASSCODE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(PASSCODE_KEY);
  }
}

export function getStoredCustomApiKey(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(CUSTOM_KEY_STORAGE) ?? '';
}

export function setStoredCustomApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = key.trim();
  if (trimmed) {
    window.localStorage.setItem(CUSTOM_KEY_STORAGE, trimmed);
  } else {
    window.localStorage.removeItem(CUSTOM_KEY_STORAGE);
  }
}

export function hasAiCredentials(): boolean {
  return Boolean(getStoredCustomApiKey() || getStoredPasscode());
}
