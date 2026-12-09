const ANDROID_APP_SESSION_KEY = 'younora_android_app';

/**
 * Centralized Android App / WebView / TWA container detector.
 * Never uses screen width or viewport size to infer Android app mode.
 *
 * @returns {boolean}
 */
export function isAndroidApp() {
  if (typeof window === 'undefined') return false;

  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  const isWebView =
    /\bwv\b|WebView|AndroidApp|Capacitor|Cordova/i.test(ua) ||
    Boolean(window.Android) ||
    Boolean(window.AndroidInterface) ||
    Boolean(window.isNativeApp) ||
    Boolean(window.flutter_inappwebview) ||
    Boolean(window.Capacitor?.isNativePlatform?.());

  const isStandalone =
    Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
    Boolean(typeof navigator !== 'undefined' && navigator.standalone);

  const isQueryApp = /[?&](app|isApp|mode)=true/i.test(window.location.search || '');
  if (isQueryApp) {
    try {
      window.sessionStorage?.setItem(ANDROID_APP_SESSION_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
  }

  let hasSessionFlag = false;
  try {
    hasSessionFlag = window.sessionStorage?.getItem(ANDROID_APP_SESSION_KEY) === '1';
  } catch {
    hasSessionFlag = false;
  }

  return isWebView || isStandalone || isQueryApp || hasSessionFlag;
}

/**
 * Applies the `.android-app` root class and YOUNORA brand theme-color
 * only when running inside the Android application container.
 *
 * @returns {boolean}
 */
export function initAndroidAppEnvironment() {
  if (typeof document === 'undefined') return false;

  const active = isAndroidApp();
  if (active) {
    document.documentElement.classList.add('android-app');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', '#001244');
    }
    const metaViewport = document.querySelector('meta[name="viewport"]');
    if (metaViewport) {
      metaViewport.setAttribute(
        'content',
        'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
      );
    }
  } else {
    document.documentElement.classList.remove('android-app');
  }

  return active;
}

// const DEFAULT_PUBLIC_STOREFRONT_URL = 'https://younora.in';

/**
 * Builds a valid public HTTPS share URL for the current page.
 * Strips Android-container query flags (?app=true, ?isApp=true, ?mode=true)
 * and replaces non-public WebView origins (localhost, capacitor://, file://)
 * with the configured public storefront URL.
 *
 * @returns {string}
 */
// utils/androidApp.js
const PUBLIC_ORIGIN = String(import.meta.env.VITE_STOREFRONT_URL || '').replace(/\/+$/, '');

export function getPublicShareUrl() {
  if (!/^https:\/\/[^/]+$/i.test(PUBLIC_ORIGIN)) {
    throw new Error('VITE_STOREFRONT_URL must be your public https domain');
  }
  if (typeof window === 'undefined') return PUBLIC_ORIGIN;

  const { pathname, search, hash } = window.location;
  let path = pathname;
  let query = search;
  if (hash.startsWith('#/')) {            // hash-router support
    const [p, q = ''] = hash.slice(1).split('?');
    path = p;
    query = q ? `?${q}` : '';
  }
  const cleanPath = (path.replace(/\/index\.html$/, '') || '/');
  if (typeof window === 'undefined') return `${PUBLIC_ORIGIN}${cleanPath}`;
  const params = new window.URLSearchParams(query);
  ['app', 'isApp', 'mode'].forEach((k) => params.delete(k));
  const qs = params.toString();
  return `${PUBLIC_ORIGIN}${cleanPath}${qs ? `?${qs}` : ''}`;
}
