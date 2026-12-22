/**
 * Lazy-loaded unified social share modal.
 *
 * Imported dynamically only when a visitor clicks an existing Share button so
 * initial HTML, initial JS bundles, and unclicked DOM contain zero social links
 * and zero extra layout shifts.
 */

import {
  EXTERNAL_LINK_REL,
  EXTERNAL_LINK_TARGET,
  buildShareUrlWithAttribution,
  buildSocialShareEntries,
  normalizeShareUrl,
  stripTrailingShareUrl,
  trackSocialShare,
  type SocialShareChannel,
  type SocialShareGridChannel,
  type SocialSharePayload,
} from './social-share';

export interface OpenSocialShareOptions extends SocialSharePayload {
  /** Element that opened the modal; receives focus again on close. */
  trigger?: HTMLElement | null;
  /** Called after navigator.share resolves. */
  onNativeShare?: () => void;
  /** Called after copy_link succeeds. */
  onCopy?: () => void;
  /** Called whenever any channel action is triggered. */
  onChannel?: (channel: SocialShareChannel) => void;
}

const STYLE_ID = 'ra-social-share-styles';
const DIALOG_ATTR = 'data-social-share-dialog';
const SVG_NS = 'http://www.w3.org/2000/svg';

const PANEL_CSS = `
dialog[${DIALOG_ATTR}] {
  width: min(calc(100vw - 2rem), 28rem);
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 1.25rem;
  border: 1px solid hsl(var(--border));
  border-radius: calc(var(--radius, 0.875rem) + 0.125rem);
  background: hsl(var(--card));
  color: hsl(var(--card-foreground));
  box-shadow: 0 24px 56px -20px hsl(0 0% 0% / 0.55);
  overflow: visible;
}
dialog[${DIALOG_ATTR}][open] {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}
dialog[${DIALOG_ATTR}]::backdrop {
  background: hsl(var(--foreground) / 0.55);
  backdrop-filter: blur(4px);
}
.ra-ss-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
.ra-ss-title {
  margin: 0;
  font-family: Fraunces, "Iowan Old Style", Palatino, Georgia, serif;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.25;
  color: hsl(var(--foreground));
}
.ra-ss-title:focus {
  outline: none;
}
.ra-ss-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  border: 1px solid hsl(var(--border));
  background: hsl(var(--background));
  color: hsl(var(--muted-foreground));
  cursor: pointer;
  transition: border-color 150ms ease, color 150ms ease, background-color 150ms ease;
}
.ra-ss-close:hover {
  border-color: hsl(var(--brand) / 0.45);
  color: hsl(var(--foreground));
  background: hsl(var(--muted));
}
.ra-ss-preview {
  margin: 0;
  padding: 0.625rem 0.75rem;
  border: 1px solid hsl(var(--border));
  border-radius: calc(var(--radius, 0.875rem) - 0.25rem);
  background: hsl(var(--muted) / 0.55);
  font-size: 0.8125rem;
  line-height: 1.4;
  color: hsl(var(--muted-foreground));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ra-ss-native {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.625rem 1rem;
  border: 0;
  border-radius: 9999px;
  background: hsl(var(--brand-h) var(--brand-s) 40%);
  color: hsl(0 0% 100%);
  font-size: 0.9375rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 150ms ease, transform 150ms ease;
}
.ra-ss-native:hover {
  background: hsl(var(--brand-h) var(--brand-s) 34%);
}
.ra-ss-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}
@media (min-width: 640px) {
  .ra-ss-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.ra-ss-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 4.75rem;
  padding: 0.625rem 0.375rem;
  border: 1px solid hsl(var(--border));
  border-radius: calc(var(--radius, 0.875rem) - 0.125rem);
  background: hsl(var(--background));
  color: hsl(var(--foreground));
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  transition: border-color 150ms ease, background-color 150ms ease, color 150ms ease, transform 150ms ease;
}
.ra-ss-item:hover {
  border-color: hsl(var(--brand) / 0.5);
  background: hsl(var(--muted));
  color: hsl(var(--brand-text));
  transform: translateY(-1px);
}
.ra-ss-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 9999px;
  background: hsl(var(--brand) / 0.1);
  color: hsl(var(--brand-text));
}
.ra-ss-status {
  margin: 0;
  min-height: 1.25rem;
  font-size: 0.8125rem;
  font-weight: 500;
  color: hsl(var(--brand-text));
  text-align: center;
}
@media (prefers-reduced-motion: reduce) {
  .ra-ss-close,
  .ra-ss-native,
  .ra-ss-item {
    transition: none;
  }
  .ra-ss-item:hover {
    transform: none;
  }
}
`;

const ICON_PATHS: Record<SocialShareGridChannel | 'native_share' | 'close', string[]> = {
  x: ['M4 4l16 16', 'M20 4L4 20'],
  whatsapp: [
    'M20.5 11.5a8.5 8.5 0 0 1-12.5 7.5L4 20l1.1-3.8A8.5 8.5 0 1 1 20.5 11.5z',
    'M9.5 9.5c.4 2.2 2.8 4.6 5 5',
  ],
  reddit: [
    'M12 19c4.4 0 8-2.5 8-5.5S16.4 8 12 8s-8 2.5-8 5.5S7.6 19 12 19z',
    'M12 8l1.6-3.8 3.2.7',
    'M9.5 13h.01',
    'M14.5 13h.01',
    'M9.5 15.8c.8.6 1.6.9 2.5.9s1.7-.3 2.5-.9',
  ],
  telegram: ['M21 4L3 11l6.5 2.5L18 7l-6 8.5 5.5 4.5L21 4z'],
  facebook: ['M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v5h4v-5h3l1-4h-4V8z'],
  linkedin: [
    'M6 9v11',
    'M6 5h.01',
    'M10 20v-7a3 3 0 0 1 6 0v7',
    'M10 9v11',
    'M18 20v-7a3 3 0 0 0-3-3',
  ],
  discord: [
    'M8.5 17.5c-1.8-.6-3.2-1.5-4-2.5.4-3.3 1.4-6.3 3-8.5 1.3-.6 2.8-1 4.5-1s3.2.4 4.5 1c1.6 2.2 2.6 5.2 3 8.5-.8 1-2.2 1.9-4 2.5l-1-1.5',
    'M9.5 16l-1 1.5',
    'M9.5 12h.01',
    'M14.5 12h.01',
  ],
  copy_link: [
    'M10 14a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11 7.2',
    'M14 10a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7L13 16.8',
  ],
  native_share: [
    'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7',
    'M16 6l-4-4-4 4',
    'M12 2v13',
  ],
  close: ['M6 6l12 12', 'M18 6L6 18'],
};

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = PANEL_CSS;
  document.head.append(style);
}

function makeIcon(name: keyof typeof ICON_PATHS, size = 18): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* fall through to legacy textarea copy */
    }
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.append(area);
    area.select();
    const doc = document as Document & { execCommand?: (commandId: string) => boolean };
    const ok = typeof doc.execCommand === 'function' ? doc.execCommand('copy') : false;
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function focusableNodes(root: HTMLElement): HTMLElement[] {
  return [
    ...root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ].filter((el) => !el.hidden && el.offsetParent !== null);
}

/**
 * Dynamically creates, mounts, and opens the unified social share dialog.
 * Removes the dialog completely from the DOM on close and restores focus to
 * the triggering button.
 */
export function openSocialSharePanel(options: OpenSocialShareOptions): HTMLDialogElement {
  document.querySelectorAll<HTMLDialogElement>(`dialog[${DIALOG_ATTR}]`).forEach((existing) => {
    if (existing.open) existing.close();
    existing.remove();
  });

  ensureStyles();

  const trigger =
    options.trigger ??
    (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const cleanUrl = normalizeShareUrl(options.url);
  const entries = buildSocialShareEntries({
    ...options,
    url: cleanUrl,
  });

  const dialog = document.createElement('dialog');
  dialog.setAttribute(DIALOG_ATTR, '');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'ra-social-share-title');

  const head = document.createElement('div');
  head.className = 'ra-ss-head';

  const title = document.createElement('h2');
  title.id = 'ra-social-share-title';
  title.className = 'ra-ss-title';
  title.tabIndex = -1;
  title.textContent = options.heading || 'Share';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ra-ss-close';
  closeBtn.setAttribute('aria-label', options.labels?.close || 'Close');
  closeBtn.setAttribute('data-social-share-close', '');
  closeBtn.append(makeIcon('close', 16));
  closeBtn.addEventListener('click', () => dialog.close());

  head.append(title, closeBtn);
  dialog.append(head);

  const preview = document.createElement('p');
  preview.className = 'ra-ss-preview';
  preview.textContent = options.title || cleanUrl;
  dialog.append(preview);

  const status = document.createElement('p');
  status.className = 'ra-ss-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (typeof nav.share === 'function') {
    const nativeBtn = document.createElement('button');
    nativeBtn.type = 'button';
    nativeBtn.className = 'ra-ss-native';
    nativeBtn.setAttribute('data-share-channel', 'native_share');
    nativeBtn.append(makeIcon('native_share', 18));
    const nativeLabel = document.createElement('span');
    nativeLabel.textContent = options.labels?.systemShare || 'System share';
    nativeBtn.append(nativeLabel);
    nativeBtn.addEventListener('click', async () => {
      const shareUrl = buildShareUrlWithAttribution(cleanUrl, 'native_share');
      const bodyText = options.text ? stripTrailingShareUrl(options.text, cleanUrl) : '';
      try {
        await nav.share!({
          title: options.title,
          text: bodyText ? `${bodyText}\n${shareUrl}` : options.title,
          url: bodyText ? undefined : shareUrl,
        });
        trackSocialShare(options.surface, 'native_share');
        options.onChannel?.('native_share');
        options.onNativeShare?.();
        status.textContent = 'Shared';
        dialog.close();
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        status.textContent = 'Unable to open system share.';
      }
    });
    dialog.append(nativeBtn);
  }

  const grid = document.createElement('div');
  grid.className = 'ra-ss-grid';
  grid.setAttribute('data-social-share-grid', '');

  for (const entry of entries) {
    const iconWrap = document.createElement('span');
    iconWrap.className = 'ra-ss-icon';
    iconWrap.append(makeIcon(entry.channel, 18));

    const labelEl = document.createElement('span');
    labelEl.textContent = entry.label;

    if (entry.kind === 'copy') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ra-ss-item';
      btn.setAttribute('data-share-channel', entry.channel);
      btn.append(iconWrap, labelEl);
      btn.addEventListener('click', async () => {
        const ok = await copyToClipboard(entry.copyText || cleanUrl);
        if (ok) {
          trackSocialShare(options.surface, 'copy_link');
          options.onChannel?.('copy_link');
          options.onCopy?.();
          const copiedText = options.labels?.copied || 'Copied!';
          status.textContent = copiedText;
          labelEl.textContent = copiedText;
          window.setTimeout(() => {
            if (labelEl.isConnected) labelEl.textContent = entry.label;
          }, 1800);
        } else {
          status.textContent = 'Copy unavailable in this browser.';
        }
      });
      grid.append(btn);
      continue;
    }

    const anchor = document.createElement('a');
    anchor.className = 'ra-ss-item';
    anchor.href = entry.href || '#';
    anchor.target = EXTERNAL_LINK_TARGET;
    anchor.rel = EXTERNAL_LINK_REL;
    anchor.setAttribute('data-share-channel', entry.channel);
    anchor.append(iconWrap, labelEl);

    if (entry.kind === 'discord') {
      anchor.addEventListener('click', () => {
        void copyToClipboard(entry.copyText || cleanUrl).then((ok) => {
          status.textContent = ok
            ? 'Copied! Paste into Discord.'
            : 'Opening Discord…';
        });
        trackSocialShare(options.surface, 'discord');
        options.onChannel?.('discord');
      });
    } else {
      anchor.addEventListener('click', () => {
        trackSocialShare(options.surface, entry.channel);
        options.onChannel?.(entry.channel);
      });
    }

    grid.append(anchor);
  }

  dialog.append(grid, status);

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusables = focusableNodes(dialog);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === title)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });

  dialog.addEventListener('close', () => {
    dialog.remove();
    if (trigger && trigger.isConnected) {
      trigger.focus();
    }
  });

  document.body.append(dialog);
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
  title.focus();
  return dialog;
}
