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
  } else {
    document.documentElement.classList.remove('android-app');
  }

  return active;
}
