import * as Sentry from '@sentry/react';

let sentryInitialized = false;
let metrikaId = null;

export function initErrorTracking(dsn = import.meta.env.VITE_SENTRY_DSN) {
  if (sentryInitialized || !dsn || import.meta.env.MODE === 'test') {
    return false;
  }

  Sentry.init({
    dsn: String(dsn).trim(),
    environment: import.meta.env.MODE || 'production',
    tracesSampleRate: 0.01,
    autoSessionTracking: false,
  });

  sentryInitialized = true;
  return true;
}

export function initYandexMetrika(rawId = import.meta.env.VITE_YM_ID) {
  const numericId = Number(rawId);
  if (!Number.isInteger(numericId) || numericId <= 0 || typeof document === 'undefined') {
    return false;
  }

  if (metrikaId === numericId) {
    return true;
  }

  metrikaId = numericId;

  window.ym =
    window.ym ||
    function ymStub(...args) {
      (window.ym.a = window.ym.a || []).push(args);
    };
  window.ym.l = Date.now();

  const scriptUrl = `https://mc.yandex.ru/metrika/tag.js?id=${numericId}`;
  if (!document.querySelector(`script[src="${scriptUrl}"]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = scriptUrl;
    document.head.appendChild(script);
  }

  window.ym(numericId, 'init', {
    webvisor: true,
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
  });

  return true;
}

export function trackPageView(path, overrideId = metrikaId) {
  if (!overrideId || typeof window === 'undefined' || typeof window.ym !== 'function') {
    return false;
  }

  window.ym(overrideId, 'hit', path);
  return true;
}
