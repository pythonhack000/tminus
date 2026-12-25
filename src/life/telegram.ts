/** The parts of Telegram.WebApp this app uses (core.telegram.org/bots/webapps). */
type HomeScreenStatus = 'unsupported' | 'unknown' | 'added' | 'missed';

type WebApp = {
  initData: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  isVersionAtLeast(version: string): boolean;
  ready(): void;
  expand(): void;
  setHeaderColor(color: string): void;
  setBackgroundColor(color: string): void;
  setBottomBarColor(color: string): void;
  disableVerticalSwipes(): void;
  requestFullscreen(): void;
  addToHomeScreen(): void;
  checkHomeScreenStatus(callback: (status: HomeScreenStatus) => void): void;
  openLink(url: string): void;
  showConfirm(message: string, callback: (confirmed: boolean) => void): void;
  onEvent(event: 'themeChanged', handler: () => void): void;
  offEvent(event: 'themeChanged', handler: () => void): void;
  HapticFeedback: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
  };
};

declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp };
    /** life.html: Telegram's script has come, or there is none to wait for. */
    telegramReady?: Promise<void>;
    /** life.html: the theme of the chat, read from the address before that script comes. */
    chatTheme?: Theme;
  }
}

export type Theme = 'light' | 'dark';

/** Present only when the page was opened from Telegram: outside it the script still loads, with empty launch data. */
function webApp(): WebApp | null {
  const app = window.Telegram?.WebApp;
  return app?.initData ? app : null;
}

const supports = (version: string) => webApp()?.isVersionAtLeast(version) ?? false;

export const launchData = (): string => webApp()?.initData ?? '';

export function currentTheme(): Theme {
  const app = webApp();
  if (app) return app.colorScheme;
  if (window.chatTheme) return window.chatTheme;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Tells Telegram the page is up, takes the full height and paints the frame in the page's desk colour. */
export function startTelegram(deskColor: string): void {
  const app = webApp();
  if (!app) return;
  app.ready();
  app.expand();
  paintFrame(deskColor);
  // Cards are swiped and lists scroll; without this a downward drag at the top closes the app.
  if (supports('7.7')) app.disableVerticalSwipes();
  // On a phone the app takes the whole screen. Telegram keeps its own controls on top and reports the
  // space they take as --tg-safe-area-inset-* and --tg-content-safe-area-inset-* for the layout.
  if (supports('8.0') && PHONES.has(app.platform)) app.requestFullscreen();
}

const PHONES = new Set(['ios', 'android', 'android_x']);

export function paintFrame(deskColor: string): void {
  const app = webApp();
  if (!app || !supports('6.1')) return;
  app.setHeaderColor(deskColor);
  app.setBackgroundColor(deskColor);
  if (supports('7.10')) app.setBottomBarColor(deskColor);
}

export function onThemeChange(handler: () => void): () => void {
  const app = webApp();
  if (app) {
    app.onEvent('themeChanged', handler);
    return () => app.offEvent('themeChanged', handler);
  }
  const query = window.matchMedia?.('(prefers-color-scheme: dark)');
  query?.addEventListener('change', handler);
  return () => query?.removeEventListener('change', handler);
}

export const haptic = {
  /** A decision that changes nothing real yet. */
  tap: () => { if (supports('6.1')) webApp()?.HapticFeedback.impactOccurred('light'); },
  /** A decision that records a real event. */
  success: () => { if (supports('6.1')) webApp()?.HapticFeedback.notificationOccurred('success'); },
};

/** The home screen shortcut: whether it can be offered, and the prompt that adds it. */
export const homeScreen = {
  status: (): Promise<HomeScreenStatus> => {
    const app = webApp();
    if (!app || !supports('8.0')) return Promise.resolve('unsupported');
    return new Promise((resolve) => app.checkHomeScreenStatus(resolve));
  },
  add: () => { if (supports('8.0')) webApp()?.addToHomeScreen(); },
};

export function openLink(url: string): void {
  const app = webApp();
  if (app) app.openLink(url);
  else window.open(url, '_blank', 'noopener');
}

export function confirmAction(message: string): Promise<boolean> {
  const app = webApp();
  if (app && supports('6.2')) return new Promise((resolve) => app.showConfirm(message, resolve));
  return Promise.resolve(window.confirm(message));
}
