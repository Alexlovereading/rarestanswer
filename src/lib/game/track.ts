/**
 * Alex Analytics custom events for Rarest Answer gameplay and navigation.
 *
 * Click events use the delegated [data-track] listener in BaseLayout.
 * Gameplay milestones (game_start, warmup_start, answer_submit, round_complete,
 * share_result, play_again) are sent from src/lib/game/browser.ts when the
 * action actually occurs.
 *
 * Privacy contract: props are strictly limited to safe gameplay/navigation
 * metadata (mode, category, public prompt slug, outcome, tier, score, method,
 * booleans). Typed guesses are never sent.
 */

import {
  ALEX_EVENT_NAME_MAX,
  trackAlexEvent,
  type AlexEventProps,
  type AlexFn,
} from '~/lib/alex-analytics';

/** Same shape as prompts.ts isSlug. Local so this file does not pull the prompt loader. */
export const TRACK_SLUG_PATTERN = '^[a-z0-9]+(?:[-_][a-z0-9]+)*$';
const TRACK_SLUG = new RegExp(TRACK_SLUG_PATTERN);

export const TRACK_NAME_MAX = ALEX_EVENT_NAME_MAX;

export const TRACK = {
  gameStart: 'game_start',
  warmupStart: 'warmup_start',
  answerSubmit: 'answer_submit',
  roundComplete: 'round_complete',
  shareResult: 'share_result',
  playAgain: 'play_again',
  playPromptClick: 'play_prompt_click',
  modeSwitchClick: 'mode_switch_click',
  moreGamesClick: 'more_games_click',
  reportWrongAnswer: 'report_wrong_answer',
} as const;

const MODES = new Set(['daily', 'unlimited', 'category']);
const OUTCOMES = new Set(['hit', 'pass', 'time']);
const SHARE_METHODS = new Set(['native_share', 'copy_text', 'download_card']);

export function isTrackSlug(value: string): boolean {
  return TRACK_SLUG.test(value);
}

export function gameStartProps(
  mode: string,
  firstSlug: string | undefined,
  requested: string | null,
  category?: string,
  noTimer?: boolean,
): AlexEventProps {
  const props: AlexEventProps = {};
  if (MODES.has(mode)) props.mode = mode;
  if (mode === 'category' && category && isTrackSlug(category)) props.category = category;
  if (requested && firstSlug === requested && isTrackSlug(requested)) props.prompt = requested;
  if (typeof noTimer === 'boolean') props.no_timer = noTimer;
  return props;
}

export function warmupStartProps(mode: string, slug: string): AlexEventProps {
  const props: AlexEventProps = {};
  if (MODES.has(mode)) props.mode = mode;
  if (isTrackSlug(slug)) props.prompt = slug;
  return props;
}

export function answerSubmitProps(input: {
  mode: string;
  slug: string;
  outcome: string;
  tier: number;
  points: number;
  spotlight: boolean;
  practice: boolean;
}): AlexEventProps {
  const props: AlexEventProps = {};
  if (MODES.has(input.mode)) props.mode = input.mode;
  if (isTrackSlug(input.slug)) props.prompt = input.slug;
  if (OUTCOMES.has(input.outcome)) props.outcome = input.outcome;
  if (Number.isInteger(input.tier) && input.tier >= 0 && input.tier <= 6) props.tier = input.tier;
  if (Number.isFinite(input.points) && input.points >= 0) props.points = input.points;
  props.spotlight = Boolean(input.spotlight);
  props.practice = Boolean(input.practice);
  return props;
}

export function roundCompleteProps(input: {
  mode: string;
  category?: string;
  score: number;
  hits: number;
  prompts: number;
  spotlightUsed: boolean;
  noTimer: boolean;
}): AlexEventProps {
  const props: AlexEventProps = {};
  if (MODES.has(input.mode)) props.mode = input.mode;
  if (input.mode === 'category' && input.category && isTrackSlug(input.category)) {
    props.category = input.category;
  }
  if (Number.isFinite(input.score) && input.score >= 0) props.score = input.score;
  if (Number.isInteger(input.hits) && input.hits >= 0) props.hits = input.hits;
  if (Number.isInteger(input.prompts) && input.prompts >= 0) props.prompts = input.prompts;
  props.spotlight_used = Boolean(input.spotlightUsed);
  props.no_timer = Boolean(input.noTimer);
  return props;
}

export function shareResultProps(input: {
  mode: string;
  method: string;
  score: number;
}): AlexEventProps {
  const props: AlexEventProps = {};
  if (MODES.has(input.mode)) props.mode = input.mode;
  if (SHARE_METHODS.has(input.method)) props.method = input.method;
  if (Number.isFinite(input.score) && input.score >= 0) props.score = input.score;
  return props;
}

export function playAgainProps(mode: string, category?: string): AlexEventProps {
  const props: AlexEventProps = {};
  if (MODES.has(mode)) props.mode = mode;
  if (mode === 'category' && category && isTrackSlug(category)) props.category = category;
  return props;
}

function cleanGameProps(props: AlexEventProps | undefined): AlexEventProps | undefined {
  if (!props) return undefined;
  const clean: AlexEventProps = {};
  if (typeof props.mode === 'string' && MODES.has(props.mode)) clean.mode = props.mode;
  if (typeof props.target_mode === 'string' && MODES.has(props.target_mode)) {
    clean.target_mode = props.target_mode;
  }
  if (typeof props.category === 'string' && isTrackSlug(props.category)) {
    clean.category = props.category;
  }
  if (typeof props.prompt === 'string' && isTrackSlug(props.prompt)) clean.prompt = props.prompt;
  if (typeof props.outcome === 'string' && OUTCOMES.has(props.outcome)) {
    clean.outcome = props.outcome;
  }
  if (typeof props.method === 'string' && SHARE_METHODS.has(props.method)) {
    clean.method = props.method;
  }
  if (typeof props.source === 'string' && isTrackSlug(props.source)) clean.source = props.source;
  if (typeof props.variant === 'string' && isTrackSlug(props.variant)) clean.variant = props.variant;
  if (typeof props.destination === 'string' && isTrackSlug(props.destination)) {
    clean.destination = props.destination;
  }
  if (typeof props.tier === 'number' && Number.isInteger(props.tier) && props.tier >= 0 && props.tier <= 6) {
    clean.tier = props.tier;
  }
  if (typeof props.points === 'number' && Number.isFinite(props.points) && props.points >= 0) {
    clean.points = props.points;
  }
  if (typeof props.score === 'number' && Number.isFinite(props.score) && props.score >= 0) {
    clean.score = props.score;
  }
  if (typeof props.hits === 'number' && Number.isInteger(props.hits) && props.hits >= 0) {
    clean.hits = props.hits;
  }
  if (typeof props.prompts === 'number' && Number.isInteger(props.prompts) && props.prompts >= 0) {
    clean.prompts = props.prompts;
  }
  if (typeof props.spotlight === 'boolean') clean.spotlight = props.spotlight;
  if (typeof props.spotlight_used === 'boolean') clean.spotlight_used = props.spotlight_used;
  if (typeof props.practice === 'boolean') clean.practice = props.practice;
  if (typeof props.no_timer === 'boolean') clean.no_timer = props.no_timer;
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/** Sends one allowlisted gameplay/navigation event via Alex Analytics. */
export function trackEvent(
  name: string,
  props?: AlexEventProps,
  send?: AlexFn,
): void {
  const clean = cleanGameProps(props);
  trackAlexEvent(name, clean, send);
}
