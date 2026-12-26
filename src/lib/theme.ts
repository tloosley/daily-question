// The theme is stored as a bare word rather than JSON, so the script in index.html can read it
// before the app loads.

export type Theme = 'system' | 'light' | 'dark';

const KEY = 'dq:theme';
const BACKGROUND = { light: '#f9eef0', dark: '#1a1016' };
const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)');

export function getTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}

export function setTheme(theme: Theme): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // The choice still applies until the app is closed.
  }
  apply(theme);
}

function apply(theme: Theme): void {
  const resolved = theme === 'system' ? (prefersDark().matches ? 'dark' : 'light') : theme;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BACKGROUND[resolved]);
}

/** Follows the phone when it switches between light and dark. */
export function followSystemTheme(): void {
  prefersDark().addEventListener('change', () => apply(getTheme()));
}
