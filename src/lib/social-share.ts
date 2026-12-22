/**
 * Pure URL builders and privacy-safe analytics helpers for the unified
 * social share modal (game results and article pages).
 *
 * No DOM access here so every URL, link attribute, and tracking contract is
 * directly unit-tested.
 */

export type SocialShareSurface = 'game_result' | 'article';

export type SocialShareChannel =
  | 'native_share'
  | 'x'
  | 'whatsapp'
  | 'reddit'
  | 'telegram'
  | 'facebook'
  | 'linkedin'
  | 'discord'
  | 'copy_link';

export type SocialShareGridChannel = Exclude<SocialShareChannel, 'native_share'>;

export interface SocialShareLabels {
  copied?: string;
  copyLink?: string;
  close?: string;
  systemShare?: string;
}

export interface SocialSharePayload {
  surface: SocialShareSurface;
  /** Editorial or round title (never user-typed guesses). */
  title: string;
  /** Optional spoiler-free share copy without the trailing URL. */
  text?: string;
  /** Clean canonical URL to share. */
  url: string;
  /** Optional modal heading (defaults to "Share"). */
  heading?: string;
  labels?: SocialShareLabels;
}

export interface SocialShareEntry {
  channel: SocialShareGridChannel;
  label: string;
  kind: 'link' | 'discord' | 'copy';
  href?: string;
  copyText?: string;
}

export const SOCIAL_SHARE_EVENT = 'social_share';
export const EXTERNAL_LINK_TARGET = '_blank';
export const EXTERNAL_LINK_REL = 'noopener noreferrer nofollow';
export const DISCORD_SHARE_URL = 'https://discord.com/channels/@me';

const ALLOWED_SURFACES = new Set<SocialShareSurface>(['game_result', 'article']);
const ALLOWED_CHANNELS = new Set<SocialShareChannel>([
  'native_share',
  'x',
  'whatsapp',
  'reddit',
  'telegram',
  'facebook',
  'linkedin',
  'discord',
  'copy_link',
]);

/**
 * Strips query strings and fragments so shared links always start from a clean
 * canonical URL and never leak arbitrary query parameters.
 */
export function normalizeShareUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return rawUrl;
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return rawUrl;
  }
}

/**
 * Appends privacy-safe referral parameters to a share URL.
 * Canonical <link rel="canonical"> on every page remains the clean URL.
 */
export function buildShareUrlWithAttribution(
  rawUrl: string,
  channel: SocialShareChannel,
): string {
  const clean = normalizeShareUrl(rawUrl);
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return clean;
    parsed.searchParams.set('ref', 'share');
    parsed.searchParams.set('utm_source', channel);
    parsed.searchParams.set('utm_medium', 'social');
    return parsed.toString();
  } catch {
    return clean;
  }
}

/**
 * Removes a trailing URL line from a multi-line share block so platforms that
 * accept `text` and `url` separately do not display the URL twice.
 */
export function stripTrailingShareUrl(text: string, url: string): string {
  const trimmed = text.trim();
  const cleanUrl = url.trim();
  if (!trimmed || !cleanUrl) return trimmed;
  if (trimmed === cleanUrl) return '';
  if (trimmed.endsWith(`\n${cleanUrl}`)) {
    return trimmed.slice(0, -(cleanUrl.length + 1)).trimEnd();
  }
  return trimmed;
}

/**
 * Builds the 8 unified share entries in fixed order:
 * X, WhatsApp, Reddit, Telegram, Facebook, LinkedIn, Discord, Copy link.
 * Desktop renders 4x2; mobile renders 2x4.
 */
export function buildSocialShareEntries(payload: SocialSharePayload): SocialShareEntry[] {
  const title = payload.title.trim();
  const baseText = (payload.text ? stripTrailingShareUrl(payload.text, payload.url) : '').trim();
  const message = baseText || title;

  const xUrl = buildShareUrlWithAttribution(payload.url, 'x');
  const xParams = new URLSearchParams();
  if (message) xParams.set('text', message);
  xParams.set('url', xUrl);

  const waUrl = buildShareUrlWithAttribution(payload.url, 'whatsapp');
  const waText = message ? `${message}\n${waUrl}` : waUrl;
  const waParams = new URLSearchParams({ text: waText });

  const redditUrl = buildShareUrlWithAttribution(payload.url, 'reddit');
  const redditParams = new URLSearchParams({ url: redditUrl });
  if (title) redditParams.set('title', title);

  const tgUrl = buildShareUrlWithAttribution(payload.url, 'telegram');
  const tgParams = new URLSearchParams({ url: tgUrl });
  if (message) tgParams.set('text', message);

  const fbUrl = buildShareUrlWithAttribution(payload.url, 'facebook');
  const fbParams = new URLSearchParams({ u: fbUrl });
  if (message) fbParams.set('quote', message);

  const liUrl = buildShareUrlWithAttribution(payload.url, 'linkedin');
  const liParams = new URLSearchParams({ url: liUrl });

  const discordUrl = buildShareUrlWithAttribution(payload.url, 'discord');
  const discordCopyText = message ? `${message}\n${discordUrl}` : discordUrl;

  const copyLinkUrl = buildShareUrlWithAttribution(payload.url, 'copy_link');

  return [
    {
      channel: 'x',
      label: 'X',
      kind: 'link',
      href: `https://x.com/intent/tweet?${xParams.toString()}`,
    },
    {
      channel: 'whatsapp',
      label: 'WhatsApp',
      kind: 'link',
      href: `https://wa.me/?${waParams.toString()}`,
    },
    {
      channel: 'reddit',
      label: 'Reddit',
      kind: 'link',
      href: `https://www.reddit.com/submit?${redditParams.toString()}`,
    },
    {
      channel: 'telegram',
      label: 'Telegram',
      kind: 'link',
      href: `https://t.me/share/url?${tgParams.toString()}`,
    },
    {
      channel: 'facebook',
      label: 'Facebook',
      kind: 'link',
      href: `https://www.facebook.com/sharer/sharer.php?${fbParams.toString()}`,
    },
    {
      channel: 'linkedin',
      label: 'LinkedIn',
      kind: 'link',
      href: `https://www.linkedin.com/sharing/share-offsite/?${liParams.toString()}`,
    },
    {
      channel: 'discord',
      label: 'Discord',
      kind: 'discord',
      href: DISCORD_SHARE_URL,
      copyText: discordCopyText,
    },
    {
      channel: 'copy_link',
      label: payload.labels?.copyLink || 'Copy link',
      kind: 'copy',
      copyText: copyLinkUrl,
    },
  ];
}

export type SocialShareTrackFn = (
  eventName: string,
  props: { surface: SocialShareSurface; channel: SocialShareChannel },
) => void;

function readWindowAlex(): SocialShareTrackFn | undefined {
  if (typeof window === 'undefined') return undefined;
  const candidate: unknown = Reflect.get(window, 'alex');
  if (typeof candidate !== 'function') return undefined;
  return (eventName, props) => {
    Reflect.apply(candidate, window, [eventName, props]);
  };
}

/**
 * Fires privacy-safe analytics directly via two-argument
 * window.alex('social_share', { surface, channel }).
 */
export function trackSocialShare(
  surface: SocialShareSurface,
  channel: SocialShareChannel,
  send: SocialShareTrackFn | undefined = readWindowAlex(),
): void {
  if (!ALLOWED_SURFACES.has(surface) || !ALLOWED_CHANNELS.has(channel)) return;
  if (typeof send !== 'function') return;
  try {
    send(SOCIAL_SHARE_EVENT, { surface, channel });
  } catch {
    /* analytics must never break the page */
  }
}
