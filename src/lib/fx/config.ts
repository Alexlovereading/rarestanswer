import type { RoundTier } from '../game/score';
import {
  initFx,
  isOn,
  isUnlocked,
  onFxChange,
  play,
  setOn,
  type FxConfig,
  type Voice,
} from './kernel';

export const SOUND_STORAGE_KEY = 'rarestanswer.sound.v1';

const bell = (from: number, at: number, ms: number, peak: number): Voice => ({
  wave: 'sine',
  from,
  at,
  ms,
  peak,
});

/** Cut-gem palette: short glassy ticks, and a bell that climbs with rarity. */
export const FX: FxConfig = {
  key: SOUND_STORAGE_KEY,
  defaultOn: true,
  master: 0.14,
  ambientSession: true,
  tap: '.game-shell button, .site-chrome-header button, .site-chrome-header summary',
  silent:
    'a, [data-track-destination], [data-game-form] button[type="submit"], [data-game-pass], [data-game-copy], [data-game-share], [data-game-download], [data-share-channel], [data-sound-toggle]',
  cues: {
    tap: [{ wave: 'triangle', from: 1320, to: 990, ms: 32, peak: 0.45 }],
    toggle: [{ wave: 'sine', from: 660, to: 880, ms: 55, peak: 0.5 }],
    miss: [{ wave: 'triangle', from: 247, to: 196, ms: 110, peak: 0.5 }],
    blank: [{ wave: 'sine', from: 294, to: 220, ms: 150, peak: 0.45 }],
    reveal1: [bell(784, 0, 120, 0.6)],
    reveal2: [bell(784, 0, 90, 0.55), bell(1047, 70, 150, 0.6)],
    reveal3: [bell(784, 0, 90, 0.55), bell(1047, 70, 90, 0.6), bell(1319, 140, 240, 0.65)],
    copy: [bell(988, 0, 70, 0.5), bell(1319, 65, 130, 0.55)],
    finish: [bell(523, 0, 110, 0.5), bell(784, 95, 110, 0.55), bell(1047, 190, 230, 0.6)],
  },
};

export function revealCue(tier: RoundTier): string {
  if (tier === 0) return 'blank';
  if (tier <= 2) return 'reveal1';
  return tier <= 4 ? 'reveal2' : 'reveal3';
}

/** Starts the click listener and wires the header button. Creates no AudioContext. */
export function mountFx(): void {
  initFx(FX);
  const button = document.querySelector<HTMLButtonElement>('[data-sound-toggle]');
  if (!button) return;
  const paint = () => button.setAttribute('aria-pressed', isOn() ? 'true' : 'false');
  paint();
  onFxChange(paint);
  button.addEventListener('click', (event) => setOn(!isOn(), { playCue: event.isTrusted }));
}

export { isUnlocked, play };
