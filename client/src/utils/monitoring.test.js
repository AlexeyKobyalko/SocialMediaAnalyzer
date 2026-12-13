import { describe, it, expect, vi, beforeEach } from 'vitest';
import { initErrorTracking, initYandexMetrika, trackPageView } from './monitoring';

describe('monitoring utilities', () => {
  beforeEach(() => {
    delete window.ym;
    document.head.innerHTML = '';
  });

  it('skips error tracking when DSN is empty or in test mode', () => {
    expect(initErrorTracking('')).toBe(false);
    expect(initErrorTracking('https://example@app.glitchtip.com/1')).toBe(false);
  });

  it('validates Yandex Metrika counter id and tracks SPA page views', () => {
    expect(initYandexMetrika('')).toBe(false);
    expect(initYandexMetrika('abc')).toBe(false);

    expect(initYandexMetrika('12345678')).toBe(true);
    expect(
      document.querySelector('script[src="https://mc.yandex.ru/metrika/tag.js?id=12345678"]')
    ).not.toBeNull();

    const ymSpy = vi.fn();
    window.ym = ymSpy;
    expect(trackPageView('/bookmarks', 12345678)).toBe(true);
    expect(ymSpy).toHaveBeenCalledWith(12345678, 'hit', '/bookmarks');
    expect(trackPageView('/bookmarks', null)).toBe(false);
  });
});
