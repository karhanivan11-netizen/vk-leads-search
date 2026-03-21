/**
 * Единый модуль инициализации VK Bridge.
 * Безопасно работает вне VK WebView (не падает).
 */
import bridge from '@vkontakte/vk-bridge';

const DEBUG = import.meta.env.DEV && import.meta.env.VITE_VK_DEBUG === 'true';

function log(msg: string) {
  if (DEBUG) {
    console.log('[vk]', msg);
  }
}

export function isVkWebView(): boolean {
  try {
    return bridge.isWebView();
  } catch {
    return false;
  }
}

/**
 * Инициализация VK Mini App: Init + Ready.
 * Вызывать при старте приложения (main.tsx).
 */
export function initVkApp(): void {
  if (!isVkWebView()) return;
  try {
    (bridge.send as (m: string, p?: object) => Promise<unknown>)('VKWebAppInit');
    log('init');
    (bridge.send as (m: string, p?: object) => Promise<unknown>)('VKWebAppReady');
    log('ready');
  } catch (e) {
    if (DEBUG) console.warn('[vk] init error:', e);
  }
}

/**
 * Сигнал о завершении загрузки.
 * Вызывать после первого рендера (в течение ~8 сек).
 */
export function sendLoadingCompleted(): void {
  if (!isVkWebView()) return;
  try {
    (bridge.send as (m: string, p?: object) => Promise<unknown>)('VKWebAppLoadingCompleted', { status: 'ok' });
    log('loading completed');
  } catch (e) {
    if (DEBUG) console.warn('[vk] loading completed error:', e);
  }
}
