import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test, vi } from 'vitest';
import { buildShareText, sharePageUrl } from '~/lib/game/share';
import {
  DISCORD_SHARE_URL,
  EXTERNAL_LINK_REL,
  EXTERNAL_LINK_TARGET,
  SOCIAL_SHARE_EVENT,
  buildShareUrlWithAttribution,
  buildSocialShareEntries,
  normalizeShareUrl,
  stripTrailingShareUrl,
  trackSocialShare,
  type SocialShareChannel,
} from '~/lib/social-share';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('social share URL builders and attribution', () => {
  test('normalizeShareUrl strips query params and hash while preserving canonical trailing slash', () => {
    expect(
      normalizeShareUrl('https://rarestanswer.xyz/guides/how-to-play-rarest-answer/?foo=bar#top'),
    ).toBe('https://rarestanswer.xyz/guides/how-to-play-rarest-answer/');
    expect(normalizeShareUrl('https://rarestanswer.xyz/?prompt=us-states')).toBe(
      'https://rarestanswer.xyz/',
    );
  });

  test('buildShareUrlWithAttribution appends ref=share and channel UTM parameters cleanly', () => {
    const built = new URL(
      buildShareUrlWithAttribution('https://rarestanswer.xyz/unlimited/?prompt=abc', 'x'),
    );
    expect(built.origin + built.pathname).toBe('https://rarestanswer.xyz/unlimited/');
    expect(built.searchParams.get('ref')).toBe('share');
    expect(built.searchParams.get('utm_source')).toBe('x');
    expect(built.searchParams.get('utm_medium')).toBe('social');
    expect(built.searchParams.get('prompt')).toBeNull();
  });

  test('stripTrailingShareUrl removes duplicate trailing URL line from game share text', () => {
    const url = 'https://rarestanswer.xyz/';
    const text = buildShareText({
      mode: 'daily',
      roundNumber: 318,
      tiers: [6, 4, 0],
      score: 140,
      spotlightUsed: true,
      noTimer: false,
      url,
    });
    const stripped = stripTrailingShareUrl(text, url);
    expect(stripped).toContain('Rarest Answer #318');
    expect(stripped).toContain('🟧🟦⬛');
    expect(stripped).toContain('140 points');
    expect(stripped).not.toContain(url);
  });

  test('buildSocialShareEntries builds all 8 channels in order for game_result without duplicating URLs', () => {
    const url = sharePageUrl('https://rarestanswer.xyz', 'daily');
    const text = buildShareText({
      mode: 'daily',
      roundNumber: 42,
      tiers: [6, 5, 3],
      score: 190,
      spotlightUsed: false,
      noTimer: true,
      url,
    });

    const entries = buildSocialShareEntries({
      surface: 'game_result',
      title: 'Rarest Answer — Daily #42',
      text,
      url,
    });

    expect(entries.map((entry) => entry.channel)).toEqual([
      'x',
      'whatsapp',
      'reddit',
      'telegram',
      'facebook',
      'linkedin',
      'discord',
      'copy_link',
    ]);

    const byChannel = new Map(entries.map((entry) => [entry.channel, entry]));

    const xHref = new URL(byChannel.get('x')!.href!);
    expect(xHref.origin + xHref.pathname).toBe('https://x.com/intent/tweet');
    expect(xHref.searchParams.get('text')).toContain('Rarest Answer #42');
    expect(xHref.searchParams.get('text')).not.toContain('https://rarestanswer.xyz/');
    expect(xHref.searchParams.get('url')).toBe(
      'https://rarestanswer.xyz/?ref=share&utm_source=x&utm_medium=social',
    );

    const waHref = new URL(byChannel.get('whatsapp')!.href!);
    expect(waHref.origin + waHref.pathname).toBe('https://wa.me/');
    const waText = waHref.searchParams.get('text')!;
    expect(waText).toContain('Rarest Answer #42');
    expect(waText.match(/https:\/\/rarestanswer\.xyz\//g)).toHaveLength(1);
    expect(waText).toContain('utm_source=whatsapp');

    const redditHref = new URL(byChannel.get('reddit')!.href!);
    expect(redditHref.origin + redditHref.pathname).toBe('https://www.reddit.com/submit');
    expect(redditHref.searchParams.get('url')).toContain('utm_source=reddit');
    expect(redditHref.searchParams.get('title')).toBe('Rarest Answer — Daily #42');

    const tgHref = new URL(byChannel.get('telegram')!.href!);
    expect(tgHref.origin + tgHref.pathname).toBe('https://t.me/share/url');
    expect(tgHref.searchParams.get('url')).toContain('utm_source=telegram');
    expect(tgHref.searchParams.get('text')).toContain('190 points');
    expect(tgHref.searchParams.get('text')).not.toContain('https://rarestanswer.xyz/');

    const fbHref = new URL(byChannel.get('facebook')!.href!);
    expect(fbHref.origin + fbHref.pathname).toBe('https://www.facebook.com/sharer/sharer.php');
    expect(fbHref.searchParams.get('u')).toContain('utm_source=facebook');
    expect(fbHref.searchParams.get('quote')).toContain('Rarest Answer #42');

    const liHref = new URL(byChannel.get('linkedin')!.href!);
    expect(liHref.origin + liHref.pathname).toBe('https://www.linkedin.com/sharing/share-offsite/');
    expect(liHref.searchParams.get('url')).toContain('utm_source=linkedin');

    const discord = byChannel.get('discord')!;
    expect(discord.kind).toBe('discord');
    expect(discord.href).toBe(DISCORD_SHARE_URL);
    expect(discord.copyText).toContain('Rarest Answer #42');
    expect(discord.copyText).toContain('utm_source=discord');

    const copyLink = byChannel.get('copy_link')!;
    expect(copyLink.kind).toBe('copy');
    expect(copyLink.href).toBeUndefined();
    expect(copyLink.copyText).toBe(
      'https://rarestanswer.xyz/?ref=share&utm_source=copy_link&utm_medium=social',
    );
  });

  test('buildSocialShareEntries works cleanly for article pages with custom copyLink label', () => {
    const entries = buildSocialShareEntries({
      surface: 'article',
      title: 'How to Play the Rarest Answer Game',
      url: 'https://rarestanswer.xyz/guides/how-to-play-rarest-answer/',
      labels: { copyLink: 'Copy guide link' },
    });

    expect(entries).toHaveLength(8);
    const xHref = new URL(entries[0]!.href!);
    expect(xHref.searchParams.get('text')).toBe('How to Play the Rarest Answer Game');
    expect(xHref.searchParams.get('url')).toBe(
      'https://rarestanswer.xyz/guides/how-to-play-rarest-answer/?ref=share&utm_source=x&utm_medium=social',
    );
    expect(entries[7]!.label).toBe('Copy guide link');
  });
});

describe('social share privacy analytics and zero-SEO DOM contracts', () => {
  test('trackSocialShare sends only allowlisted surface and channel via two-arg window.alex', () => {
    const send = vi.fn();
    trackSocialShare('game_result', 'x', send);
    expect(send).toHaveBeenCalledWith(SOCIAL_SHARE_EVENT, {
      surface: 'game_result',
      channel: 'x',
    });

    send.mockClear();
    trackSocialShare('article', 'discord', send);
    expect(send).toHaveBeenCalledWith('social_share', {
      surface: 'article',
      channel: 'discord',
    });

    send.mockClear();
    trackSocialShare('article', 'invalid_channel' as SocialShareChannel, send);
    expect(send).not.toHaveBeenCalled();

    expect(() =>
      trackSocialShare('article', 'x', () => {
        throw new Error('blocked');
      }),
    ).not.toThrow();
  });

  test('external link constants enforce target=_blank and rel=noopener noreferrer nofollow', () => {
    expect(EXTERNAL_LINK_TARGET).toBe('_blank');
    expect(EXTERNAL_LINK_REL).toBe('noopener noreferrer nofollow');
  });

  test('ShareButton and GameApp have zero static social links and load share panel dynamically', () => {
    const shareButton = readFileSync(
      join(root, 'src/components/article/ShareButton.astro'),
      'utf8',
    );
    const gameApp = readFileSync(join(root, 'src/components/game/GameApp.astro'), 'utf8');
    const browser = readFileSync(join(root, 'src/lib/game/browser.ts'), 'utf8');
    const panel = readFileSync(join(root, 'src/lib/social-share-panel.ts'), 'utf8');

    const socialDomainRe =
      /x\.com\/intent|twitter\.com\/intent|wa\.me|reddit\.com\/submit|t\.me\/share|facebook\.com\/sharer|linkedin\.com\/sharing|discord\.com\/channels/i;
    expect(shareButton).not.toMatch(socialDomainRe);
    expect(gameApp).not.toMatch(socialDomainRe);
    expect(browser).not.toMatch(socialDomainRe);

    // Dynamic import only — never statically pulled into initial page bundle.
    expect(shareButton).toContain("import('~/lib/social-share-panel')");
    expect(shareButton).not.toMatch(/^\s*import\s+.*social-share-panel/m);
    expect(browser).toContain("import('../social-share-panel')");
    expect(browser).not.toMatch(/^\s*import\s+.*social-share-panel/m);

    // Panel enforces target/rel constants, Esc close + focus restore, and CSS token styling.
    expect(panel).toContain('EXTERNAL_LINK_TARGET');
    expect(panel).toContain('EXTERNAL_LINK_REL');
    expect(panel).toContain("event.key === 'Escape'");
    expect(panel).toContain('trigger.focus()');
    expect(panel).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
  });
});
