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

const DEFAULT_PUBLIC_STOREFRONT_URL = 'https://younora.com';

/**
 * Builds a valid public HTTPS share URL for the current page.
 * Strips Android-container query flags (?app=true, ?isApp=true, ?mode=true)
 * and replaces non-public WebView origins (localhost, capacitor://, file://)
 * with the configured public storefront URL.
 *
 * @returns {string}
 */
export function getPublicShareUrl() {
  const configuredOrigin =
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_STOREFRONT_URL) ||
    DEFAULT_PUBLIC_STOREFRONT_URL;
  const fallbackOrigin = String(configuredOrigin).replace(/\/+$/, '');

  if (typeof window === 'undefined') {
    return fallbackOrigin;
  }

  const { protocol, hostname, origin, pathname, search } = window.location;
  const isLocalHost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '10.0.2.2' ||
    hostname === '';
  const isHttp = protocol === 'https:' || protocol === 'http:';

  const baseOrigin = isHttp && !isLocalHost ? origin : fallbackOrigin;

  const params = new window.URLSearchParams(search || '');
  params.delete('app');
  params.delete('isApp');
  params.delete('mode');
  const cleanQuery = params.toString();

  let cleanPath = pathname && pathname.startsWith('/') ? pathname : `/${pathname || ''}`;
  if (cleanPath.endsWith('/index.html')) {
    cleanPath = cleanPath.slice(0, -'/index.html'.length) || '/';
  }
  return `${baseOrigin}${cleanPath}${cleanQuery ? `?${cleanQuery}` : ''}`;
}

