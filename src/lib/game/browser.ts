/**
 * Browser controller for one [data-game-root]. Pure rules stay in the
 * sibling modules. Presentation effects and canvas export have their own
 * DOM helpers in effects.ts and share-card.ts.
 */

import { CATEGORY_LABELS, isCategoryKey, type CategoryKey } from './categories';
import {
  dailyRoundNumber,
  formatCountdown,
  formatLocalDate,
  localDateKey,
  parseDateKey,
  msUntilNextLocalMidnight,
  selectCategory,
  selectDaily,
  selectUnlimited,
  withPinnedPrompt,
} from './daily';
import { createTried, matchGuess, rememberGuess, type Matchable, type Tried } from './match';
import {
  answerRank,
  couldHaveNamedLine,
  countRarer,
  isSlug,
  pickWarmupSlug,
  placementLine,
  promptDataPath,
  PROMPT_INDEX_PATH,
  reportAnswerHref,
  revealLists,
  toClientPrompt,
  isPromptIndexEntry,
  type ClientPrompt,
} from './prompts';
import {
  applyScore,
  effectiveTier,
  freshScore,
  maxRoundScore,
  PENALTY_MS,
  TIMER_MS,
  tierName,
  type RoundTier,
  type ScoreState,
} from './score';
import { buildShareText, sharePageUrl, type ShareMode } from './share';
import {
  PLAY,
  alreadyPlayedLine,
  answersLinkLabel,
  emptyCategoryLine,
  meterLabel,
  nextDailyLine,
  pointsLine,
  progressLine,
  resumeLine,
  revealAnswerLine,
  revealTierLabel,
  roundCompleteLive,
  shareHeading,
  streakLine,
  tierLive,
  timerLabel,
} from './copy';
import {
  readDaily,
  readSettings,
  readStats,
  recordDaily,
  recordFreeRound,
  writeDailyIfScored,
  writeSettings,
  writeStatsIfScored,
  type DailySave,
  type KeyValueStore,
  type PromptResult,
} from './stats';
import {
  TRACK,
  answerSubmitProps,
  gameStartProps,
  playAgainProps,
  roundCompleteProps,
  shareResultProps,
  trackEvent,
  warmupStartProps,
} from './track';
import type { PromptIndexEntry } from './types';
import { createGameEffects } from './effects';
import { isUnlocked, play as playSound, revealCue } from '../fx/config';
import { clockVisual, novaReaction } from './visuals';
import { drawShareCard } from './share-card';
import { createStatsView } from './stats-view';

type Mode = ShareMode;
type PlayAction = 'load' | 'retry' | 'start' | 'resume' | 'results' | 'empty';

interface Session {
  mode: Mode;
  category: CategoryKey | '';
  origin: string;
  dateKey: string;
  roundNumber: number;
  slugs: string[];
  index: PromptIndexEntry[];
  score: ScoreState;
  spotlightArmed: boolean;
  noTimer: boolean;
  seenRules: boolean;
  timerLocked: boolean;
  results: PromptResult[];
  recorded: boolean;
}

interface Ui {
  root: HTMLElement;
  date: HTMLElement;
  count: HTMLElement;
  streak: HTMLElement;
  best: HTMLElement;
  bestLabel: HTMLElement;
  status: HTMLElement;
  startCountdown: HTMLElement;
  play: HTMLButtonElement;
  playLabel: HTMLElement;
  playIcon: HTMLElement;
  helpOpen: HTMLButtonElement;
  noTimer: HTMLButtonElement;
  noTimerLabel: HTMLElement;
  progress: HTMLElement;
  playView: HTMLElement;
  revealView: HTMLElement;
  endView: HTMLElement;
  promptCat: HTMLElement;
  question: HTMLElement;
  form: HTMLFormElement;
  input: HTMLInputElement;
  hint: HTMLElement;
  pass: HTMLButtonElement;
  spotlight: HTMLButtonElement;
  spotlightLabel: HTMLElement;
  timer: HTMLElement;
  seconds: HTMLElement;
  ring: SVGCircleElement;
  revealKicker: HTMLElement;
  revealTier: HTMLElement;
  revealAnswer: HTMLElement;
  revealPoints: HTMLElement;
  meter: HTMLElement;
  could: HTMLElement;
  rarer: HTMLElement;
  answersLink: HTMLAnchorElement;
  rarestHeading: HTMLElement;
  rarest: HTMLOListElement;
  commonBlock: HTMLElement;
  common: HTMLOListElement;
  outside: HTMLElement;
  next: HTMLButtonElement;
  warmup: HTMLButtonElement;
  report: HTMLAnchorElement;
  noDataNote: HTMLElement;
  finalHeading: HTMLElement;
  cardTitle: HTMLElement;
  endStreak: HTMLElement;
  finalScore: HTMLElement;
  squares: HTMLElement[];
  tierCounts: HTMLElement[];
  countdown: HTMLElement;
  sharePreview: HTMLElement;
  share: HTMLButtonElement;
  copy: HTMLButtonElement;
  download: HTMLButtonElement;
  shareStatus: HTMLElement;
  canvas: HTMLCanvasElement;
  again: HTMLButtonElement | null;
  live: HTMLElement;
  dialog: HTMLDialogElement;
  dialogClose: HTMLButtonElement;
  dialogTitle: HTMLElement;
  statsOpen: HTMLButtonElement[];
  statsDialog: HTMLDialogElement;
  statsClose: HTMLButtonElement;
  statsTitle: HTMLElement;
}

export function mountGame(root: HTMLElement): void {
  if (root.dataset.mounted === '1') return;
  root.dataset.mounted = '1';
  let ui: Ui;
  try {
    ui = grab(root);
  } catch {
    const status = root.querySelector('[data-game-status]');
    if (status) status.textContent = PLAY.mountFailed;
    return;
  }
  void run(ui);
}

function run(ui: Ui): void {
  const store = browserStore();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effects = createGameEffects(ui.root);
  const mode = readMode(ui.root.dataset.mode);
  const categoryAttr = ui.root.dataset.category ?? '';
  const category = isCategoryKey(categoryAttr) ? categoryAttr : '';
  const promptCache = new Map<string, Promise<ClientPrompt>>();
  const statsView = createStatsView(ui.root, loadPrompt);
  let indexLoaded = false;
  let stats = readStats(store);
  let action: PlayAction = 'load';
  let starting = false;
  let locked = false;
  let token = 0;
  let liveMs = TIMER_MS;
  let deadline = 0;
  let timerId = 0;
  let countdownId = 0;
  let announcedSecond = -1;
  let tried: Tried = createTried();
  let current: ClientPrompt | null = null;
  let hitTimer = 0;
  let statsReturn: HTMLElement | null = null;
  let practicing = false;
  let practiceArmed = false;
  const settings = readSettings(store);
  const session: Session = {
    mode,
    category: mode === 'category' ? category : '',
    origin: ui.root.dataset.origin ?? '',
    dateKey: localDateKey(new Date()),
    roundNumber: 1,
    slugs: [],
    index: [],
    score: freshScore(),
    spotlightArmed: false,
    noTimer: settings.noTimer,
    seenRules: settings.seenRules,
    timerLocked: false,
    results: [],
    recorded: false,
  };

  ui.helpOpen.addEventListener('click', () => openHowTo());
  ui.dialogClose.addEventListener('click', () => ui.dialog.close());
  ui.dialog.addEventListener('close', () => {
    markRulesSeen();
    if (!ui.play.disabled && !ui.playView.hidden) return;
    if (!ui.play.disabled) ui.play.focus();
  });
  ui.dialog.addEventListener('click', (event) => {
    if (event.target === ui.dialog) ui.dialog.close();
  });
  ui.noTimer.addEventListener('click', () => {
    if (ui.noTimer.disabled) return;
    session.noTimer = !session.noTimer;
    persistSettings();
    paintSwitch();
  });
  for (const button of ui.statsOpen) {
    button.addEventListener('click', () => openStats(button));
  }
  ui.statsClose.addEventListener('click', () => ui.statsDialog.close());
  ui.statsDialog.addEventListener('close', () => {
    statsReturn?.focus();
  });
  ui.statsDialog.addEventListener('click', (event) => {
    if (event.target === ui.statsDialog) ui.statsDialog.close();
  });
  ui.play.addEventListener('click', () => {
    void onPlay();
  });
  ui.warmup.addEventListener('click', () => {
    void onWarmup();
  });
  let submitTrusted = false;
  let submitTrustTimer = 0;
  function markSubmitTrust(trusted: boolean): void {
    submitTrusted = trusted;
    if (submitTrustTimer) window.clearTimeout(submitTrustTimer);
    submitTrustTimer = trusted
      ? window.setTimeout(() => {
          submitTrusted = false;
          submitTrustTimer = 0;
        }, 0)
      : 0;
  }

  ui.form.addEventListener(
    'click',
    (event) => {
      if (
        event.target instanceof Element &&
        event.target.closest('button[type="submit"], button:not([type]), input[type="submit"]')
      ) {
        markSubmitTrust(event.isTrusted);
      }
    },
    { capture: true },
  );
  ui.form.addEventListener(
    'keydown',
    (event) => {
      if (
        event.key === 'Enter' &&
        !event.isComposing &&
        !(event.target instanceof HTMLButtonElement && event.target.type === 'button')
      ) {
        markSubmitTrust(event.isTrusted);
      }
    },
    { capture: true },
  );
  ui.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const trusted = event.isTrusted && submitTrusted;
    markSubmitTrust(false);
    onGuess(ui.input.value, trusted);
  });
  ui.pass.addEventListener('click', (event) =>
    resolve('pass', undefined, ui.input.value, event.isTrusted),
  );
  ui.spotlight.addEventListener('click', () => {
    if (practicing) {
      practiceArmed = !practiceArmed;
      paintSpotlight();
      return;
    }
    if (session.score.spotlightUsed) return;
    session.spotlightArmed = !session.spotlightArmed;
    paintSpotlight();
  });
  ui.next.addEventListener('click', (event) => {
    if (practicing) {
      endPractice();
      return;
    }
    if (session.results.length >= session.slugs.length) {
      showEnd();
      playSound('finish', event.isTrusted);
    } else void startPrompt();
  });
  ui.share.addEventListener('click', (event) => {
    void onShare(event.isTrusted);
  });
  ui.copy.addEventListener('click', (event) => {
    void copyText(currentShareText(), event.isTrusted);
  });
  ui.download.addEventListener('click', (event) => {
    void downloadCard(event.isTrusted);
  });
  if (ui.again) {
    ui.again.addEventListener('click', () => {
      stopCountdown();
      trackEvent(TRACK.playAgain, playAgainProps(session.mode, session.category));
      dealFree(randomSeed());
      void startPrompt();
    });
  }

  session.roundNumber = dailyRoundNumber(session.dateKey);
  paintSwitch();
  paintStats();
  paintDate();
  void loadIndex();

  async function loadIndex(): Promise<void> {
    action = 'load';
    ui.root.setAttribute('aria-busy', 'true');
    paintPlay();
    ui.status.textContent = PLAY.loadingStatus;
    try {
      const res = await fetch(PROMPT_INDEX_PATH);
      if (!res.ok) throw new Error('index');
      const body: unknown = await res.json();
      if (!Array.isArray(body)) throw new Error('index');
      session.index = body.filter(isPromptIndexEntry);
      indexLoaded = true;
      session.dateKey = localDateKey(new Date());
      session.roundNumber = dailyRoundNumber(session.dateKey);
      prepareRound();
    } catch {
      action = 'retry';
      ui.status.textContent = PLAY.loadError;
      paintPlay();
    } finally {
      ui.root.setAttribute('aria-busy', 'false');
    }
  }

  function prepareRound(): void {
    stats = readStats(store);
    paintDate();
    session.results = [];
    session.score = freshScore();
    session.spotlightArmed = false;
    session.recorded = false;
    session.timerLocked = false;
    session.noTimer = readSettings(store).noTimer;

    if (session.mode === 'daily') {
      const save = readDaily(store, session.dateKey);
      if (save && save.slugs.every((slug) => session.index.some((entry) => entry.slug === slug))) {
        restoreSave(save);
      } else {
        session.slugs = selectDaily(session.index, new Date()).map((entry) => entry.slug);
      }
    } else if (session.mode === 'category' && session.category) {
      session.slugs = selectCategory(session.index, session.category, randomSeed()).map(
        (entry) => entry.slug,
      );
    } else if (session.mode === 'unlimited') {
      const round = selectUnlimited(session.index, randomSeed());
      session.slugs = withPinnedPrompt(round, requestedPrompt(), session.index).map(
        (entry) => entry.slug,
      );
    } else {
      session.slugs = [];
    }

    const entries = new Map(session.index.map((entry) => [entry.slug, entry]));
    effects.lineup(
      session.slugs.flatMap((slug) => {
        const entry = entries.get(slug);
        return entry ? [entry] : [];
      }),
    );
    paintStats();
    effects.score(session.score.total, false);
    effects.combo(session.results);
    ui.count.textContent = session.slugs.length > 0 ? String(session.slugs.length) : '0';
    if (session.slugs.length === 0) {
      action = 'empty';
      ui.status.textContent = emptyMessage();
      paintSwitch();
      paintPlay();
      return;
    }
    if (
      session.recorded ||
      (session.mode === 'daily' &&
        session.results.length >= session.slugs.length &&
        session.slugs.length > 0)
    ) {
      action = 'results';
      ui.status.textContent = alreadyPlayedLine(session.score.total);
      paintCountdownLine();
      startCountdown();
    } else if (session.results.length > 0) {
      action = 'resume';
      ui.status.textContent = resumeLine(session.results.length + 1, session.slugs.length);
    } else {
      action = 'start';
      ui.status.textContent = session.mode === 'daily' ? PLAY.samePrompts : PLAY.freshSet;
    }
    paintSwitch();
    paintPlay();
    prefetch(session.slugs[session.results.length]);
    if (action === 'resume' || action === 'results') markRulesSeen();
    else if (action === 'start') maybeCoach();
  }

  function restoreSave(save: DailySave): void {
    session.slugs = save.slugs.slice();
    session.results = save.results.map((row) => ({ ...row }));
    session.score = { total: save.score, spotlightUsed: save.spotlightUsed };
    session.noTimer = save.noTimer;
    session.timerLocked = true;
    session.recorded = save.recorded;
    if (save.completed && !save.recorded) finalizeStats();
  }

  async function onWarmup(): Promise<void> {
    if (practicing || starting || action === 'load') return;
    const slug = pickWarmupSlug(session.index);
    if (!slug) return;
    practicing = true;
    practiceArmed = false;
    starting = true;
    paintWarmup();
    try {
      await startPrompt(slug);
    } finally {
      starting = false;
      paintWarmup();
    }
  }

  function endPractice(): void {
    stopTimer();
    clearHit();
    locked = true;
    writeStatsIfScored(store, stats, true);
    writeDailyIfScored(store, readDaily(store, session.dateKey), true);
    practicing = false;
    practiceArmed = false;
    locked = false;
    current = null;
    showView(ui.root, 'start');
    effects.clearBurst();
    effects.score(session.score.total, false);
    effects.combo(session.results);
    paintSpotlight();
    paintPlay();
    ui.play.focus();
  }

  async function onPlay(): Promise<void> {
    if (practicing) return;
    if (action === 'retry') {
      await loadIndex();
      return;
    }
    if (action === 'results') {
      showEnd();
      return;
    }
    if (action === 'empty' || action === 'load' || starting) return;
    markRulesSeen();
    if (ui.dialog.open) ui.dialog.close();
    starting = true;
    if (session.mode === 'daily' && session.results.length === 0) {
      session.dateKey = localDateKey(new Date());
      session.roundNumber = dailyRoundNumber(session.dateKey);
      session.slugs = selectDaily(session.index, new Date()).map((entry) => entry.slug);
      session.noTimer = ui.noTimer.getAttribute('aria-checked') === 'true';
      session.timerLocked = true;
      persistDaily();
    } else if (session.mode !== 'daily' && session.results.length === 0) {
      session.noTimer = ui.noTimer.getAttribute('aria-checked') === 'true';
      session.timerLocked = true;
    }
    try {
      await startPrompt();
    } finally {
      starting = false;
    }
  }

  async function startPrompt(practiceSlug?: string): Promise<void> {
    const slug = practiceSlug ?? session.slugs[session.results.length];
    if (!slug) {
      if (practiceSlug) {
        endPractice();
        return;
      }
      if (session.results.length === 0) {
        action = 'empty';
        ui.status.textContent = emptyMessage();
        showView(ui.root, 'start');
        paintPlay();
        return;
      }
      showEnd();
      return;
    }
    const my = ++token;
    effects.clearBurst();
    effects.score(session.score.total, false);
    effects.combo(session.results);
    effects.art(
      ui.root.querySelector('[data-game-prompt-art]'),
      'category',
      session.index.find((entry) => entry.slug === slug)?.category ?? '',
    );
    showView(ui.root, 'play');
    locked = true;
    stopTimer();
    clearHit();
    ui.question.textContent = PLAY.loadingPrompt;
    ui.input.disabled = true;
    ui.input.removeAttribute('aria-invalid');
    ui.progress.textContent = practiceSlug
      ? PLAY.warmup
      : progressLine(session.results.length + 1, session.slugs.length);
    let prompt: ClientPrompt;
    try {
      prompt = await loadPrompt(slug);
    } catch {
      if (my !== token) return;
      if (practicing) {
        practicing = false;
        practiceArmed = false;
        ui.status.textContent = PLAY.promptError;
        showView(ui.root, 'start');
        paintPlay();
        return;
      }
      action = 'retry';
      ui.status.textContent = PLAY.promptError;
      showView(ui.root, 'start');
      paintPlay();
      return;
    }
    if (my !== token) return;
    current = prompt;
    tried = createTried();
    liveMs = TIMER_MS;
    announcedSecond = session.noTimer ? -1 : Math.ceil(TIMER_MS / 1000);
    locked = false;
    ui.input.disabled = false;
    ui.input.value = '';
    ui.question.textContent = prompt.question;
    ui.promptCat.textContent = CATEGORY_LABELS[prompt.category];
    effects.art(ui.root.querySelector('[data-game-prompt-art]'), 'category', prompt.category);
    paintHint();
    paintSpotlight();
    paintTimer(session.noTimer ? null : liveMs);
    if (!practiceSlug) prefetch(session.slugs[session.results.length + 1]);
    startTimer();
    ui.input.focus();
    // Count the round only after this prompt is on screen. A failed load,
    // a resume (results already exist), and See results do not start a round.
    if (practiceSlug) trackEvent(TRACK.warmupStart, warmupStartProps(session.mode, practiceSlug));
    else if (session.results.length === 0) {
      trackEvent(
        TRACK.gameStart,
        gameStartProps(session.mode, slug, requestedPrompt(), session.category, session.noTimer),
      );
    }
  }

  function onGuess(raw: string, trusted: boolean): void {
    if (locked || !current) return;
    const result = matchGuess(current.answers, raw, tried);
    if (result.status === 'empty') return;
    rememberGuess(tried, raw, result);
    if (result.status === 'duplicate') {
      playSound('miss', trusted);
      shake(ui.form);
      ui.input.setAttribute('aria-invalid', 'true');
      ui.hint.textContent = PLAY.duplicate;
      announce(ui, PLAY.alreadyTried);
      ui.input.select();
      return;
    }
    if (result.status === 'miss') {
      shake(ui.form);
      ui.input.setAttribute('aria-invalid', 'true');
      if (!session.noTimer) {
        liveMs = Math.max(0, liveMs - PENALTY_MS);
        if (liveMs <= 0) {
          resolve('time', undefined, raw, trusted);
          return;
        }
        deadline = performance.now() + liveMs;
        paintTimer(liveMs);
      }
      playSound('miss', trusted);
      ui.hint.textContent = session.noTimer ? PLAY.missUntimed : PLAY.missTimed;
      announce(ui, ui.hint.textContent);
      ui.input.select();
      return;
    }
    ui.input.removeAttribute('aria-invalid');
    resolve('hit', result.answer, raw, trusted);
  }

  function resolve(
    outcome: 'hit' | 'time' | 'pass',
    answer?: Matchable,
    typed?: string,
    trusted = false,
  ): void {
    if (locked || !current) return;
    locked = true;
    stopTimer();
    const typedAnswer = typed ?? ui.input.value;
    const practice = practicing;
    const tier: RoundTier = outcome === 'hit' && answer ? effectiveTier(answer) : 0;
    const before = practice ? false : session.score.spotlightUsed;
    const applied = applyScore(
      practice ? freshScore() : session.score,
      tier,
      practice ? practiceArmed : session.spotlightArmed,
    );
    if (practice) practiceArmed = false;
    else {
      session.score = applied.state;
      session.spotlightArmed = false;
    }
    const spotlight = !before && applied.state.spotlightUsed;
    const row: PromptResult = {
      slug: current.slug,
      tier,
      points: applied.points,
      answer: outcome === 'hit' && answer ? answer.name : null,
      outcome,
      spotlight,
    };
    if (!practice) {
      session.results.push(row);
      persistDaily();
    }
    trackEvent(
      TRACK.answerSubmit,
      answerSubmitProps({
        mode: session.mode,
        slug: current.slug,
        outcome,
        tier,
        points: applied.points,
        spotlight,
        practice,
      }),
    );
    const prompt = current;
    const go = () => showReveal(prompt, row, typedAnswer, practice, trusted);
    if (row.outcome === 'hit' && !reduceMotion) {
      ui.playView.classList.add('ra-hit');
      ui.hint.textContent = PLAY.lockedIn;
      hitTimer = window.setTimeout(() => {
        hitTimer = 0;
        ui.playView.classList.remove('ra-hit');
        go();
      }, 220);
      return;
    }
    go();
  }

  function showReveal(
    prompt: ClientPrompt,
    result: PromptResult,
    typed: string,
    practice: boolean,
    trusted: boolean,
  ): void {
    const mine =
      result.outcome === 'hit'
        ? prompt.answers.find((row) => row.name === result.answer)
        : undefined;
    const noDataHit = mine?.noData === true;
    const label = noDataHit ? PLAY.noDataReveal : tierName(result.tier);
    ui.revealKicker.textContent = CATEGORY_LABELS[prompt.category];
    if (noDataHit) ui.revealTier.dataset.nodata = 'true';
    else delete ui.revealTier.dataset.nodata;
    ui.revealTier.textContent = result.tier === 0 ? PLAY.noPoints : label;
    ui.revealAnswer.textContent = revealAnswerLine(result.outcome, result.answer);
    ui.revealPoints.textContent = practice
      ? PLAY.warmupNote
      : pointsLine(result.points, result.spotlight);
    ui.meter.setAttribute('aria-label', meterLabel(result.tier, noDataHit ? tierName(3) : label));
    ui.meter.querySelectorAll<HTMLElement>('[data-tier]').forEach((seg) => {
      const n = Number(seg.dataset.tier);
      if (result.tier > 0 && n <= result.tier) seg.dataset.on = 'true';
      else delete seg.dataset.on;
    });
    const ranked = prompt.answers.filter((row) => row.noData !== true);
    ui.could.textContent = couldHaveNamedLine(prompt.answers.length);
    if (result.outcome === 'hit' && !noDataHit) {
      ui.rarer.hidden = false;
      ui.rarer.textContent = placementLine(
        answerRank(countRarer(ranked, mine?.rarity ?? 1)),
        ranked.length,
      );
    } else {
      ui.rarer.hidden = true;
      ui.rarer.textContent = '';
    }
    const excluded = prompt.answers.some((row) => row.noData === true);
    ui.noDataNote.hidden = !excluded || noDataHit;
    ui.noDataNote.textContent = excluded ? PLAY.noDataReveal : '';
    ui.answersLink.href = `/answers/${encodeURIComponent(prompt.slug)}/`;
    ui.answersLink.textContent = answersLinkLabel(prompt.answers.length);
    ui.report.href = reportAnswerHref(prompt.slug, prompt.question, typed);
    const lists = revealLists(prompt.answers);
    ui.rarestHeading.textContent =
      lists.complete && !excluded ? PLAY.everyAnswer : PLAY.rarestHeading;
    ui.commonBlock.hidden = lists.complete;
    fillList(ui.rarest, lists.rarest, result.answer);
    fillList(ui.common, lists.common, result.answer);
    const listed =
      !result.answer ||
      lists.rarest.some((row) => row.name === result.answer) ||
      lists.common.some((row) => row.name === result.answer);
    ui.outside.hidden = result.outcome !== 'hit' || listed || noDataHit;
    const last = !practice && session.results.length >= session.slugs.length;
    ui.next.textContent = practice ? PLAY.warmupBack : last ? PLAY.seeResults : PLAY.nextPrompt;
    ui.root.dataset.revealHit = result.tier > 0 ? 'true' : 'false';
    effects.badge(ui.root.querySelector('[data-game-reveal-badge]'), result.tier);
    effects.mascot(ui.root.querySelector('[data-game-reveal-mascot]'), novaReaction(result.tier));
    showView(ui.root, 'reveal');
    effects.score(session.score.total);
    effects.combo(session.results);
    effects.burst(result.tier);
    playSound(revealCue(result.tier), trusted);
    if (practice) announce(ui, PLAY.warmupNote);
    else if (noDataHit) announce(ui, PLAY.noDataReveal);
    else announce(ui, result.tier === 0 ? PLAY.noPointsLive : tierLive(label, result.points));
    ui.next.focus();
  }

  function showEnd(): void {
    finalizeStats();
    const tiers = session.results.map((row) => row.tier);
    const bestTier = tiers.reduce<RoundTier>((best, tier) => tier > best ? tier : best, 0);
    effects.mascot(ui.root.querySelector('[data-game-end-mascot]'), novaReaction(bestTier));
    if (session.mode === 'daily') {
      effects.mascot(ui.root.querySelector('[data-game-sleeping-mascot]'), 'sleeping');
    }
    ui.cardTitle.textContent = shareHeading(
      session.mode,
      session.roundNumber,
      session.category ? CATEGORY_LABELS[session.category] : undefined,
    );
    ui.endStreak.textContent =
      session.mode === 'daily' && stats.streak > 0 ? streakLine(stats.streak) : '';
    ui.squares.forEach((square, index) => {
      const tier = tiers[index];
      if (tier === undefined) {
        square.hidden = true;
        return;
      }
      square.hidden = false;
      square.dataset.tier = String(tier);
      effects.resultBadge(square, tier, index);
    });
    const grid = ui.squares[0]?.parentElement;
    if (grid) {
      grid.setAttribute(
        'aria-label',
        tiers.map((tier) => (tier === 0 ? 'Passed' : tierName(tier))).join(', '),
      );
    }
    const counts = new Map<number, number>();
    for (const tier of tiers) counts.set(tier, (counts.get(tier) ?? 0) + 1);
    for (const node of ui.tierCounts) {
      const tier = Number(node.dataset.tier);
      node.textContent = String(counts.get(tier) ?? 0);
    }
    ui.sharePreview.textContent = currentShareText();
    ui.shareStatus.textContent = '';
    showView(ui.root, 'end');
    effects.clearBurst();
    effects.score(0, false);
    effects.score(session.score.total);
    if (session.mode === 'daily') {
      ui.countdown.hidden = false;
      startCountdown();
    } else {
      ui.countdown.hidden = true;
      ui.countdown.textContent = '';
    }
    announce(ui, roundCompleteLive(session.score.total));
    ui.finalHeading.focus();
  }

  function finalizeStats(): void {
    if (session.recorded || practicing) {
      if (practicing) writeStatsIfScored(store, stats, true);
      return;
    }
    const tiers = session.results.map((row) => row.tier);
    if (session.mode === 'daily') {
      stats = recordDaily(stats, {
        dateKey: session.dateKey,
        score: session.score.total,
        tiers,
      });
    } else {
      stats = recordFreeRound(stats, { score: session.score.total, tiers });
    }
    writeStatsIfScored(store, stats, false);
    session.recorded = true;
    persistDaily();
    paintStats();
    // Once per scored round. A later See results hits the recorded guard above.
    const hits = session.results.filter((row) => row.tier > 0).length;
    trackEvent(
      TRACK.roundComplete,
      roundCompleteProps({
        mode: session.mode,
        category: session.category,
        score: session.score.total,
        hits,
        prompts: session.results.length,
        spotlightUsed: session.score.spotlightUsed,
        noTimer: session.noTimer,
      }),
    );
  }

  function dealFree(seed: number): void {
    session.results = [];
    session.score = freshScore();
    session.spotlightArmed = false;
    session.recorded = false;
    session.dateKey = localDateKey(new Date());
    if (session.mode === 'category' && session.category) {
      session.slugs = selectCategory(session.index, session.category, seed).map(
        (entry) => entry.slug,
      );
    } else {
      session.slugs = selectUnlimited(session.index, seed).map((entry) => entry.slug);
    }
  }

  function persistDaily(): void {
    if (session.mode !== 'daily') return;
    const save: DailySave = {
      version: 1,
      date: session.dateKey,
      slugs: session.slugs.slice(),
      cursor: session.results.length,
      score: session.score.total,
      spotlightUsed: session.score.spotlightUsed,
      noTimer: session.noTimer,
      results: session.results.map((row) => ({ ...row })),
      completed: session.results.length >= session.slugs.length && session.slugs.length > 0,
      recorded: session.recorded,
    };
    writeDailyIfScored(store, save, practicing);
  }

  function startTimer(): void {
    stopTimer();
    if (session.noTimer) {
      paintTimer(null);
      return;
    }
    deadline = performance.now() + liveMs;
    timerId = window.setInterval(
      () => {
        liveMs = Math.max(0, deadline - performance.now());
        paintTimer(liveMs);
        if (liveMs <= 0) resolve('time', undefined, undefined, isUnlocked());
      },
      reduceMotion ? 250 : 100,
    );
  }

  function stopTimer(): void {
    if (timerId) window.clearInterval(timerId);
    timerId = 0;
  }

  function paintTimer(ms: number | null): void {
    const visual = clockVisual(ms, TIMER_MS);
    ui.timer.dataset.phase = visual.phase;
    ui.ring.style.strokeDashoffset = String(visual.offset);
    if (ms === null) {
      ui.seconds.textContent = PLAY.clockOff;
      ui.timer.setAttribute('aria-label', timerLabel(null));
      return;
    }
    const second = Math.ceil(ms / 1000);
    ui.seconds.textContent = String(second);
    ui.timer.setAttribute('aria-label', timerLabel(second));
    if (second !== announcedSecond) {
      announcedSecond = second;
      if (second === 10 || second === 5) announce(ui, timerLabel(second));
    }
  }

  function paintSwitch(): void {
    ui.noTimer.disabled = session.timerLocked;
    ui.noTimer.setAttribute('aria-checked', session.noTimer ? 'true' : 'false');
    ui.noTimerLabel.textContent = session.noTimer ? PLAY.noTimer : PLAY.timerOn;
  }

  function paintWarmup(): void {
    const slug = indexLoaded ? pickWarmupSlug(session.index) : null;
    ui.warmup.hidden = !slug;
    ui.warmup.disabled = !slug || action === 'load' || practicing || starting;
  }

  function paintSpotlight(): void {
    if (practicing) {
      ui.spotlight.disabled = false;
      ui.spotlight.setAttribute('aria-pressed', practiceArmed ? 'true' : 'false');
      ui.spotlightLabel.textContent = practiceArmed ? PLAY.spotlightArmed : PLAY.spotlight;
      ui.spotlight.classList.toggle('btn-primary', practiceArmed);
      ui.spotlight.classList.toggle('btn-outline', !practiceArmed);
      return;
    }
    if (session.score.spotlightUsed) {
      ui.spotlight.disabled = true;
      ui.spotlight.setAttribute('aria-pressed', 'false');
      ui.spotlightLabel.textContent = PLAY.spotlightUsed;
      ui.spotlight.classList.remove('btn-primary');
      ui.spotlight.classList.add('btn-outline');
      return;
    }
    ui.spotlight.disabled = false;
    if (session.spotlightArmed) {
      ui.spotlight.setAttribute('aria-pressed', 'true');
      ui.spotlightLabel.textContent = PLAY.spotlightArmed;
      ui.spotlight.classList.add('btn-primary');
      ui.spotlight.classList.remove('btn-outline');
      return;
    }
    ui.spotlight.setAttribute('aria-pressed', 'false');
    ui.spotlightLabel.textContent = PLAY.spotlight;
    ui.spotlight.classList.remove('btn-primary');
    ui.spotlight.classList.add('btn-outline');
  }

  function paintHint(): void {
    ui.hint.textContent = session.noTimer ? PLAY.hintUntimed : PLAY.hintTimed;
  }

  function paintPlay(): void {
    const phase =
      action === 'load'
        ? 'loading'
        : action === 'retry'
          ? 'error'
          : action === 'empty'
            ? 'empty'
            : 'ready';
    ui.root.dataset.gamePhase = phase;
    ui.play.disabled = action === 'load' || action === 'empty';
    ui.playIcon.hidden = action === 'results' || action === 'retry' || action === 'empty';
    const labels: Record<PlayAction, string> = {
      load: PLAY.loadingRound,
      retry: PLAY.tryAgain,
      start: PLAY.play,
      resume: PLAY.continue,
      results: PLAY.seeYourResult,
      empty: PLAY.nothingToPlay,
    };
    ui.playLabel.textContent = labels[action];
    paintWarmup();
  }

  function paintDate(): void {
    const formatted = formatLocalDate(new Date());
    ui.date.textContent =
      session.mode === 'daily' ? `${formatted} · #${session.roundNumber}` : formatted;
  }

  function paintStats(): void {
    const daily = todaysEntries();
    ui.streak.textContent = String(stats.streak);
    ui.bestLabel.textContent = stats.dailyPlayed > 0 ? PLAY.best : PLAY.maxToday;
    ui.best.textContent =
      stats.dailyPlayed > 0
        ? String(stats.bestDailyScore)
        : indexLoaded
          ? String(maxRoundScore(daily.length))
          : '…';
    const hits = stats.tierHits.slice();
    if (!session.recorded) {
      for (const result of session.results) {
        if (result.tier > 0) hits[result.tier - 1] = (hits[result.tier - 1] ?? 0) + 1;
      }
    }
    statsView.paint({ stats, index: session.index, daily, loaded: indexLoaded, hits });
    if (ui.statsDialog.open) void statsView.loadRound();
  }

  function todaysEntries(): PromptIndexEntry[] {
    const entries = new Map(session.index.map((entry) => [entry.slug, entry]));
    const save = readDaily(store, session.dateKey);
    const slugs = session.mode === 'daily' ? session.slugs : save?.slugs;
    if (slugs?.length && slugs.every((slug) => entries.has(slug))) {
      return slugs.flatMap((slug) => {
        const entry = entries.get(slug);
        return entry ? [entry] : [];
      });
    }
    return selectDaily(session.index, parseDateKey(session.dateKey));
  }

  function paintCountdownLine(): void {
    if (session.mode !== 'daily' || !session.recorded) {
      ui.startCountdown.textContent = '';
      return;
    }
    const ms = msUntilNextLocalMidnight(new Date());
    ui.startCountdown.textContent = nextDailyLine(ms <= 0 ? null : formatCountdown(ms));
  }

  function startCountdown(): void {
    stopCountdown();
    const tick = () => {
      const ms = msUntilNextLocalMidnight(new Date());
      const text = nextDailyLine(ms <= 0 ? null : formatCountdown(ms));
      ui.countdown.textContent = text;
      paintCountdownLine();
    };
    tick();
    countdownId = window.setInterval(tick, 1000);
  }

  function stopCountdown(): void {
    if (countdownId) window.clearInterval(countdownId);
    countdownId = 0;
  }

  function currentShareText(): string {
    return buildShareText({
      mode: session.mode,
      roundNumber: session.roundNumber,
      categoryLabel: session.category ? CATEGORY_LABELS[session.category] : undefined,
      tiers: session.results.map((row) => row.tier),
      score: session.score.total,
      spotlightUsed: session.score.spotlightUsed,
      noTimer: session.noTimer,
      url: sharePageUrl(session.origin, session.mode, session.category || undefined),
    });
  }

  async function onShare(trusted: boolean): Promise<void> {
    const text = currentShareText();
    const url = sharePageUrl(session.origin, session.mode, session.category || undefined);
    const heading = shareHeading(
      session.mode,
      session.roundNumber,
      session.category ? CATEGORY_LABELS[session.category] : undefined,
    );
    try {
      const { openSocialSharePanel } = await import('../social-share-panel');
      let shareCopyTrusted = false;
      const dialog = openSocialSharePanel({
        surface: 'game_result',
        title: `${PLAY.wordmark} — ${heading}`,
        text,
        url,
        heading: PLAY.share,
        trigger: ui.share,
        labels: { copied: PLAY.copied, close: PLAY.close },
        onNativeShare: () => {
          trackEvent(
            TRACK.shareResult,
            shareResultProps({
              mode: session.mode,
              method: 'native_share',
              score: session.score.total,
            }),
          );
          ui.shareStatus.textContent = PLAY.shared;
          announce(ui, PLAY.shared);
        },
        onCopy: () => {
          const copyTrusted = shareCopyTrusted;
          shareCopyTrusted = false;
          playSound('copy', copyTrusted);
          ui.shareStatus.textContent = PLAY.copied;
          announce(ui, PLAY.resultCopied);
        },
      });
      dialog.addEventListener(
        'click',
        (ev) => {
          if (ev.target instanceof Element && ev.target.closest('[data-share-channel="copy_link"]')) {
            shareCopyTrusted = ev.isTrusted;
          }
        },
        { capture: true },
      );
    } catch {
      await copyText(text, trusted);
    }
  }

  async function copyText(text: string, trusted: boolean): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      trackEvent(
        TRACK.shareResult,
        shareResultProps({ mode: session.mode, method: 'copy_text', score: session.score.total }),
      );
      playSound('copy', trusted);
      ui.shareStatus.textContent = PLAY.copied;
      announce(ui, PLAY.resultCopied);
    } catch {
      ui.shareStatus.textContent = PLAY.copyFallback;
      announce(ui, PLAY.selectToCopy);
    }
  }

  async function downloadCard(trusted: boolean): Promise<void> {
    ui.download.disabled = true;
    try {
      await drawShareCard(ui.canvas, ui.root, {
        title: shareHeading(
          session.mode,
          session.roundNumber,
          session.category ? CATEGORY_LABELS[session.category] : undefined,
        ),
        score: session.score.total,
        tiers: session.results.map((row) => row.tier),
        spotlight: session.score.spotlightUsed,
        noTimer: session.noTimer,
        url: sharePageUrl(session.origin, session.mode, session.category || undefined),
      });
      const blob = await new Promise<Blob | null>((resolve) => ui.canvas.toBlob(resolve));
      if (!blob) {
        ui.shareStatus.textContent = PLAY.imageFailed;
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = downloadName();
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      trackEvent(
        TRACK.shareResult,
        shareResultProps({ mode: session.mode, method: 'download_card', score: session.score.total }),
      );
      playSound('copy', trusted);
      ui.shareStatus.textContent = PLAY.downloaded;
      announce(ui, PLAY.downloaded);
    } catch {
      ui.shareStatus.textContent = PLAY.imageFailed;
    } finally {
      ui.download.disabled = false;
    }
  }

  function downloadName(): string {
    if (session.mode === 'daily') return `rarest-answer-${session.dateKey}.png`;
    if (session.mode === 'category' && session.category)
      return `rarest-answer-${session.category}.png`;
    return 'rarest-answer-unlimited.png';
  }

  function emptyMessage(): string {
    if (session.mode === 'category' && session.category) {
      return emptyCategoryLine(CATEGORY_LABELS[session.category]);
    }
    return PLAY.emptyAll;
  }

  function loadPrompt(slug: string): Promise<ClientPrompt> {
    const cached = promptCache.get(slug);
    if (cached) return cached;
    const pending = fetch(promptDataPath(slug)).then(async (res) => {
      if (!res.ok) throw new Error(slug);
      const body: unknown = await res.json();
      const prompt = toClientPrompt(body);
      if (!prompt || prompt.slug !== slug) throw new Error(slug);
      return prompt;
    });
    promptCache.set(slug, pending);
    pending.catch(() => {
      promptCache.delete(slug);
    });
    return pending;
  }

  function prefetch(slug: string | undefined): void {
    if (!slug) return;
    void loadPrompt(slug).catch(() => {});
  }

  function persistSettings(): void {
    writeSettings(store, { version: 1, noTimer: session.noTimer, seenRules: session.seenRules });
  }

  function markRulesSeen(): void {
    if (session.seenRules) return;
    session.seenRules = true;
    persistSettings();
  }

  // The start card already shows the three short rules under Play, so the
  // full How-to dialog opens only on request. Auto-opening it covered the
  // game on first visit (2026-11-15 review). First visit just records that
  // the rules were shown on the card.
  function maybeCoach(): void {
    markRulesSeen();
  }

  function openHowTo(): void {
    if (ui.dialog.open) return;
    ui.dialog.showModal();
    ui.dialogTitle.focus();
  }

  function openStats(from: HTMLElement): void {
    statsReturn = from;
    paintStats();
    if (ui.statsDialog.open) return;
    ui.statsDialog.showModal();
    ui.statsTitle.focus();
    void statsView.loadRound();
  }

  function clearHit(): void {
    if (hitTimer) window.clearTimeout(hitTimer);
    hitTimer = 0;
    ui.playView.classList.remove('ra-hit');
  }
}

function readMode(value: string | undefined): Mode {
  if (value === 'unlimited' || value === 'category') return value;
  return 'daily';
}

function showView(root: HTMLElement, name: string): void {
  const celebrate = root.dataset.revealHit === 'true';
  root.querySelectorAll<HTMLElement>('[data-game-view]').forEach((node) => {
    const on = node.dataset.gameView === name;
    node.hidden = !on;
    node.classList.toggle('ra-reveal-in', on && name === 'reveal' && celebrate);
    node.classList.toggle('ra-end-in', on && name === 'end');
  });
}

function announce(ui: Ui, message: string): void {
  ui.live.textContent = '';
  window.setTimeout(() => {
    ui.live.textContent = message;
  }, 30);
}

function shake(form: HTMLElement): void {
  form.classList.remove('ra-shake');
  void form.offsetWidth;
  form.classList.add('ra-shake');
}

function fillList(
  list: HTMLOListElement,
  answers: ClientPrompt['answers'],
  player: string | null,
): void {
  list.replaceChildren();
  for (const answer of answers) {
    const yours = player !== null && answer.name === player;
    const item = document.createElement('li');
    item.className = 'ra-row flex items-center justify-between gap-3 py-2 text-sm';
    if (yours) {
      item.dataset.yours = 'true';
      item.setAttribute('aria-current', 'true');
    }
    const name = document.createElement('span');
    name.className = 'min-w-0 flex-1 break-words text-foreground';
    name.textContent = answer.name;
    if (yours) {
      const mark = document.createElement('span');
      mark.className = 'ml-2 text-xs font-semibold text-nav';
      mark.textContent = PLAY.you;
      name.append(mark);
    }
    const tier = document.createElement('span');
    const noData = answer.noData === true;
    tier.className = noData
      ? 'max-w-[14rem] shrink text-right text-xs font-semibold leading-snug text-foreground'
      : 'tier-pill shrink-0';
    tier.dataset.tier = String(noData ? 3 : answer.tier);
    tier.textContent = revealTierLabel(answer);
    item.append(name, tier);
    list.append(item);
  }
}

function randomSeed(): number {
  try {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] || 1;
  } catch {
    return Date.now() % 4294967295 || 1;
  }
}

function browserStore(): KeyValueStore {
  return {
    getItem(key) {
      return localStorage.getItem(key);
    },
    setItem(key, value) {
      localStorage.setItem(key, value);
    },
  };
}

function grab(root: HTMLElement): Ui {
  return {
    root,
    date: must(root, '[data-game-date]'),
    count: must(root, '[data-game-prompt-count]'),
    streak: must(root, '[data-game-streak]'),
    best: must(root, '[data-game-best]'),
    bestLabel: must(root, '[data-game-best-label]'),
    status: must(root, '[data-game-status]'),
    startCountdown: must(root, '[data-game-start-countdown]'),
    play: mustButton(root, '[data-game-play]'),
    playLabel: must(root, '[data-game-play-label]'),
    playIcon: must(root, '[data-game-play-icon]'),
    helpOpen: mustButton(root, '[data-game-help-open]'),
    noTimer: mustButton(root, '[data-game-notimer]'),
    noTimerLabel: must(root, '[data-game-notimer-label]'),
    progress: must(root, '[data-game-progress]'),
    playView: must(root, '[data-game-view="play"]'),
    revealView: must(root, '[data-game-view="reveal"]'),
    endView: must(root, '[data-game-view="end"]'),
    promptCat: must(root, '[data-game-prompt-cat]'),
    question: must(root, '[data-game-question]'),
    form: mustForm(root, '[data-game-form]'),
    input: mustInput(root, '[data-game-input]'),
    hint: must(root, '[data-game-hint]'),
    pass: mustButton(root, '[data-game-pass]'),
    spotlight: mustButton(root, '[data-game-spotlight]'),
    spotlightLabel: must(root, '[data-game-spotlight-label]'),
    timer: must(root, '[data-game-timer]'),
    seconds: must(root, '[data-game-seconds]'),
    ring: mustCircle(root, '[data-game-ring]'),
    revealKicker: must(root, '[data-game-reveal-kicker]'),
    revealTier: must(root, '[data-game-reveal-tier]'),
    revealAnswer: must(root, '[data-game-reveal-answer]'),
    revealPoints: must(root, '[data-game-reveal-points]'),
    meter: must(root, '[data-game-meter]'),
    could: must(root, '[data-game-could]'),
    rarer: must(root, '[data-game-rarer]'),
    answersLink: mustAnchor(root, '[data-game-answers]'),
    rarestHeading: must(root, '[data-game-rarest-heading]'),
    rarest: mustList(root, '[data-game-rarest]'),
    commonBlock: must(root, '[data-game-common-block]'),
    common: mustList(root, '[data-game-common]'),
    outside: must(root, '[data-game-outside]'),
    next: mustButton(root, '[data-game-next]'),
    warmup: mustButton(root, '[data-game-warmup]'),
    report: mustAnchor(root, '[data-game-report]'),
    noDataNote: must(root, '[data-game-nodata]'),
    finalHeading: must(root, '[data-game-final-heading]'),
    cardTitle: must(root, '[data-game-card-title]'),
    endStreak: must(root, '[data-game-end-streak]'),
    finalScore: must(root, '[data-game-final-score]'),
    squares: mustAll(root, '[data-game-sq]'),
    tierCounts: mustAll(root, '[data-game-tier-count]'),
    countdown: must(root, '[data-game-countdown]'),
    sharePreview: must(root, '[data-game-share-preview]'),
    share: mustButton(root, '[data-game-share]'),
    copy: mustButton(root, '[data-game-copy]'),
    download: mustButton(root, '[data-game-download]'),
    shareStatus: must(root, '[data-game-share-status]'),
    canvas: mustCanvas(root, '[data-game-canvas]'),
    again: optionalButton(root, '[data-game-again]'),
    live: must(root, '[data-game-live]'),
    dialog: mustDialog(root, '[data-game-dialog]'),
    dialogClose: mustButton(root, '[data-game-dialog-close]'),
    dialogTitle: must(root, '[data-game-dialog-title]'),
    statsOpen: mustButtons(root, '[data-game-stats-open]'),
    statsDialog: mustDialog(root, '[data-game-stats-dialog]'),
    statsClose: mustButton(root, '[data-game-stats-close]'),
    statsTitle: must(root, '[data-game-stats-title]'),
  };
}

function must(root: ParentNode, selector: string): HTMLElement {
  const node = root.querySelector(selector);
  if (!(node instanceof HTMLElement)) throw new Error(selector);
  return node;
}

function mustAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll(selector)].filter((node) => node instanceof HTMLElement);
}

function mustButtons(root: ParentNode, selector: string): HTMLButtonElement[] {
  const nodes = [...root.querySelectorAll(selector)].filter(
    (node) => node instanceof HTMLButtonElement,
  );
  if (nodes.length === 0) throw new Error(selector);
  return nodes;
}

function mustButton(root: ParentNode, selector: string): HTMLButtonElement {
  const node = root.querySelector(selector);
  if (!(node instanceof HTMLButtonElement)) throw new Error(selector);
  return node;
}

function optionalButton(root: ParentNode, selector: string): HTMLButtonElement | null {
  const node = root.querySelector(selector);
  return node instanceof HTMLButtonElement ? node : null;
}

function mustForm(root: ParentNode, selector: string): HTMLFormElement {
  const node = root.querySelector(selector);
  if (!(node instanceof HTMLFormElement)) throw new Error(selector);
  return node;
}

function mustInput(root: ParentNode, selector: string): HTMLInputElement {
  const node = root.querySelector(selector);
  if (!(node instanceof HTMLInputElement)) throw new Error(selector);
  return node;
}

function requestedPrompt(): string | null {
  try {
    const value = new URLSearchParams(window.location.search).get('prompt');
    return value && isSlug(value) ? value : null;
  } catch {
    return null;
  }
}

function mustAnchor(root: ParentNode, selector: string): HTMLAnchorElement {
  const node = root.querySelector(selector);
  if (!(node instanceof HTMLAnchorElement)) throw new Error(selector);
  return node;
}

function mustList(root: ParentNode, selector: string): HTMLOListElement {
  const node = root.querySelector(selector);
  if (!(node instanceof HTMLOListElement)) throw new Error(selector);
  return node;
}

function mustCircle(root: ParentNode, selector: string): SVGCircleElement {
  const node = root.querySelector(selector);
  if (!(node instanceof SVGCircleElement)) throw new Error(selector);
  return node;
}

function mustCanvas(root: ParentNode, selector: string): HTMLCanvasElement {
  const node = root.querySelector(selector);
  if (!(node instanceof HTMLCanvasElement)) throw new Error(selector);
  return node;
}

function mustDialog(root: ParentNode, selector: string): HTMLDialogElement {
  const node = root.querySelector(selector);
  if (!(node instanceof HTMLDialogElement)) throw new Error(selector);
  return node;
}
