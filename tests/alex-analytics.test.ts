import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  ALEX_DEFAULT_URL,
  ALEX_EVENT_NAME_MAX,
  ALEX_SITE_KEY,
  ALEX_WEBSITE_ID,
  getAlexVisitorId,
  identifyAlexUser,
  resetAlexIdentifyCache,
  resolveAlexConfig,
  trackAlexEvent,
} from '~/lib/alex-analytics';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('alex analytics helper', () => {
  afterEach(() => {
    resetAlexIdentifyCache();
    vi.unstubAllGlobals();
  });

  test('resolveAlexConfig defaults to production analytics host and gates dev properly', () => {
    expect(resolveAlexConfig({ PROD: true, DEV: false })).toEqual({
      enabled: true,
      baseUrl: ALEX_DEFAULT_URL,
      debug: false,
    });
    expect(
      resolveAlexConfig({
        PROD: true,
        DEV: false,
        PUBLIC_ALEX_URL: 'https://custom.analytics.example/',
      }),
    ).toEqual({
      enabled: true,
      baseUrl: 'https://custom.analytics.example',
      debug: false,
    });
    expect(resolveAlexConfig({ DEV: true, PROD: false })).toEqual({
      enabled: false,
      baseUrl: '',
      debug: false,
    });
    expect(
      resolveAlexConfig({
        DEV: true,
        PROD: false,
        PUBLIC_ALEX_URL: 'https://analytics.dlecentral.com/',
      }),
    ).toEqual({
      enabled: true,
      baseUrl: 'https://analytics.dlecentral.com',
      debug: true,
    });
  });

  test('trackAlexEvent sends sanitized scalar props and never throws', () => {
    const send = vi.fn();
    trackAlexEvent('game_start', { mode: 'daily', score: 12, no_timer: false }, send);
    expect(send).toHaveBeenCalledWith('event', 'game_start', {
      mode: 'daily',
      score: 12,
      no_timer: false,
    });

    send.mockClear();
    trackAlexEvent('round_complete', { empty: '', badNum: Number.NaN, ok: true }, send);
    expect(send).toHaveBeenCalledWith('event', 'round_complete', { ok: true });

    send.mockClear();
    trackAlexEvent('share_result', undefined, send);
    expect(send).toHaveBeenCalledWith('event', 'share_result');

    send.mockClear();
    trackAlexEvent('', { mode: 'daily' }, send);
    trackAlexEvent('a'.repeat(ALEX_EVENT_NAME_MAX + 1), { mode: 'daily' }, send);
    expect(send).not.toHaveBeenCalled();

    expect(() => trackAlexEvent('game_start', { mode: 'daily' })).not.toThrow();
    expect(() =>
      trackAlexEvent('game_start', { mode: 'daily' }, () => {
        throw new Error('blocked');
      }),
    ).not.toThrow();
  });

  test('identifyAlexUser normalizes email, deduplicates per session, and stays fail-safe', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    });

    const send = vi.fn();
    identifyAlexUser('  Player@Example.COM  ', { source: 'newsletter' }, send);
    identifyAlexUser('player@example.com', { source: 'newsletter' }, send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('identify', 'player@example.com', {
      source: 'newsletter',
      email: 'player@example.com',
    });

    // Session storage dedupe still prevents duplicate identify after cache reset.
    resetAlexIdentifyCache();
    identifyAlexUser('PLAYER@example.com', { source: 'newsletter' }, send);
    expect(send).toHaveBeenCalledTimes(1);

    // Invalid emails are ignored.
    identifyAlexUser('not-an-email', { source: 'test' }, send);
    identifyAlexUser('   ', undefined, send);
    expect(send).toHaveBeenCalledTimes(1);

    expect(() =>
      identifyAlexUser('user@example.com', undefined, () => {
        throw new Error('blocked');
      }),
    ).not.toThrow();
  });

  test('getAlexVisitorId reads alex_vid with a7_vid fallback and handles unavailable storage', () => {
    expect(getAlexVisitorId()).toBeNull();

    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
    });

    expect(getAlexVisitorId()).toBeNull();
    store.set('a7_vid', 'legacy-vid-123');
    expect(getAlexVisitorId()).toBe('legacy-vid-123');
    store.set('alex_vid', 'alex-vid-456');
    expect(getAlexVisitorId()).toBe('alex-vid-456');

    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError');
      },
    });
    expect(getAlexVisitorId()).toBeNull();
  });
});

describe('alex analytics layout and heatmap CSP headers', () => {
  test('BaseLayout installs queue stub, alex-privacy.js, and recorder.js in order with zero Plausible code', () => {
    const layout = readFileSync(join(root, 'src/components/layout/BaseLayout.astro'), 'utf8');
    const stubIdx = layout.indexOf('window.alex=window.alex||function()');
    const privacyIdx = layout.indexOf('/js/alex-privacy.js');
    const recorderIdx = layout.indexOf('/recorder.js');

    expect(stubIdx).toBeGreaterThan(-1);
    expect(privacyIdx).toBeGreaterThan(stubIdx);
    expect(recorderIdx).toBeGreaterThan(privacyIdx);

    expect(layout).toContain('data-site={ALEX_SITE_KEY}');
    expect(layout).toContain('data-scroll-depth');
    expect(layout).toContain('data-outbound-links');
    expect(layout).toContain('data-url-privacy="standard"');
    expect(layout).toContain('referrerpolicy="no-referrer"');
    expect(layout).toContain('data-website-id={ALEX_WEBSITE_ID}');
    expect(ALEX_SITE_KEY).toBe('s_owv2i9i9');
    expect(ALEX_WEBSITE_ID).toBe('6f902877-eafb-4ab0-9110-990eb89322eb');

    expect(layout).not.toMatch(/plausible|posthog|clarity\.ms/i);
  });

  test('public/_headers removes X-Frame-Options and allows Alex Analytics Heatmaps via frame-ancestors', () => {
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    const globalSection = headers.match(/(?:^|\n)\/\*\r?\n([\s\S]*?)(?:\r?\n\r?\n|$)/)?.[1] ?? '';

    expect(globalSection).not.toMatch(/X-Frame-Options/i);
    expect(globalSection).toContain(
      "Content-Security-Policy: frame-ancestors 'self' https://analytics.dlecentral.com",
    );
  });
});
