export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'so-studio-color-scheme';

function modeToMetaContent(mode: ThemeMode): string {
  return mode === 'system' ? 'light dark' : mode;
}

function metaContentToMode(content: string | null): ThemeMode {
  if (content === 'dark') return 'dark';
  if (content === 'light') return 'light';
  return 'system';
}

export function getStoredThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return 'light'; // Default projector-friendly light mode
    return metaContentToMode(saved);
  } catch {
    return 'light';
  }
}

export function applyThemeMode(mode: ThemeMode): void {
  const metaValue = modeToMetaContent(mode);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = metaValue;
  }
  try {
    localStorage.setItem(STORAGE_KEY, metaValue);
  } catch {
    // Ignore storage block errors while still applying theme in DOM
  }
}

export function subscribeThemeSync(onChange: (mode: ThemeMode) => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      const mode = event.newValue === null ? 'light' : metaContentToMode(event.newValue);
      const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      if (meta) meta.content = modeToMetaContent(mode);
      onChange(mode);
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => window.removeEventListener('storage', handleStorage);
}
