/**
 * Alex Analytics client helper (https://analytics.dlecentral.com).
 *
 * Fail-safe wrappers around window.alex('event', ...), window.alex('identify', ...),
 * and visitor ID storage. Never throws or delays play/navigation.
 */

export const ALEX_DEFAULT_URL = 'https://analytics.dlecentral.com';
export const ALEX_SITE_KEY = 's_owv2i9i9';
export const ALEX_WEBSITE_ID = '6f902877-eafb-4ab0-9110-990eb89322eb';
export const ALEX_EVENT_NAME_MAX = 50;

export type AlexPropValue = string | number | boolean;
export type AlexEventProps = Record<string, AlexPropValue>;

export type AlexCommand =
  | ['event', string]
  | ['event', string, AlexEventProps]
  | ['identify', string, AlexEventProps];

export type AlexFn = (...args: AlexCommand) => void;

declare global {
  interface Window {
    alex?: AlexFn & { q?: unknown[] };
  }
}

export interface AlexScriptConfig {
  enabled: boolean;
  baseUrl: string;
  debug: boolean;
}

/**
 * Resolves whether Alex Analytics scripts should be injected into <head> and
 * which base URL to load from.
 *
 * - Production builds ALWAYS enable Alex Analytics and default to
 *   https://analytics.dlecentral.com unless overridden by PUBLIC_ALEX_URL.
 * - Local development skips injection when PUBLIC_ALEX_URL is unset, or enables
 *   it with data-debug when PUBLIC_ALEX_URL is explicitly configured.
 */
export function resolveAlexConfig(env: {
  PUBLIC_ALEX_URL?: string;
  DEV?: boolean;
  PROD?: boolean;
}): AlexScriptConfig {
  const configured = (env.PUBLIC_ALEX_URL ?? '').trim().replace(/\/+$/, '');
  const isDev = Boolean(env.DEV) && !env.PROD;
  if (isDev) {
    if (!configured) {
      return { enabled: false, baseUrl: '', debug: false };
    }
    return { enabled: true, baseUrl: configured, debug: true };
  }
  return {
    enabled: true,
    baseUrl: configured || ALEX_DEFAULT_URL,
    debug: false,
  };
}

const IDENTIFY_SESSION_KEY = 'alex_identified_email';
const identifiedEmails = new Set<string>();

function readAlex(): AlexFn | undefined {
  if (typeof window === 'undefined') return undefined;
  return typeof window.alex === 'function' ? window.alex : undefined;
}

function sanitizeProps(props?: Record<string, unknown>): AlexEventProps | undefined {
  if (!props) return undefined;
  const clean: AlexEventProps = {};
  let count = 0;
  for (const [key, value] of Object.entries(props)) {
    if (!key) continue;
    if (typeof value === 'string') {
      if (value.length > 0) {
        clean[key] = value;
        count++;
      }
    } else if (typeof value === 'number') {
      if (Number.isFinite(value)) {
        clean[key] = value;
        count++;
      }
    } else if (typeof value === 'boolean') {
      clean[key] = value;
      count++;
    }
  }
  return count > 0 ? clean : undefined;
}

/**
 * Sends one custom event via window.alex('event', eventName, props).
 * No-ops when eventName is empty/too long or Alex Analytics is absent.
 */
export function trackAlexEvent(
  eventName: string,
  props?: AlexEventProps,
  send: AlexFn | undefined = readAlex(),
): void {
  if (!eventName || eventName.length > ALEX_EVENT_NAME_MAX || typeof send !== 'function') return;
  const clean = sanitizeProps(props);
  try {
    if (clean) send('event', eventName, clean);
    else send('event', eventName);
  } catch {
    /* analytics must never break the page */
  }
}

/**
 * Identifies a user by normalized email once per session.
 */
export function identifyAlexUser(
  email: string,
  traits?: AlexEventProps,
  send: AlexFn | undefined = readAlex(),
): void {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes('@') || typeof send !== 'function') return;
  if (identifiedEmails.has(normalized)) return;
  try {
    if (
      typeof sessionStorage !== 'undefined' &&
      sessionStorage.getItem(IDENTIFY_SESSION_KEY) === normalized
    ) {
      identifiedEmails.add(normalized);
      return;
    }
  } catch {
    /* sessionStorage may be blocked */
  }
  const cleanTraits = sanitizeProps(traits) ?? {};
  try {
    send('identify', normalized, { ...cleanTraits, email: normalized });
    identifiedEmails.add(normalized);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(IDENTIFY_SESSION_KEY, normalized);
      }
    } catch {
      /* sessionStorage may be blocked */
    }
  } catch {
    /* analytics must never break the page */
  }
}

/**
 * Reads the Alex Analytics visitor ID from localStorage safely.
 */
export function getAlexVisitorId(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const id = localStorage.getItem('alex_vid') || localStorage.getItem('a7_vid');
    return id && id.trim().length > 0 ? id.trim() : null;
  } catch {
    return null;
  }
}

/** Resets the in-memory identify dedupe cache (for unit tests). */
export function resetAlexIdentifyCache(): void {
  identifiedEmails.clear();
}
