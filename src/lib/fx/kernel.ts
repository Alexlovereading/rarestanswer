// fx-kernel.ts: reference contract. Copy into the site and adapt; never share across repos.
export type Voice = {
  wave: OscillatorType | 'noise';
  from: number; // Hz. For noise: band-pass centre
  to?: number; // Hz, exponential glide target
  at?: number; // ms offset from the cue start
  ms: number; // total length
  peak: number; // 0..1 before master gain
  q?: number; // noise band-pass Q
};
export type FxConfig = {
  key: string; // localStorage key, '1' on / '0' off
  defaultOn: boolean;
  master: number; // keep <= 0.16
  cues: Record<string, Voice[]>;
  tap: string; // selector that plays 'tap' on a trusted click
  silent: string; // selector whose subtree never plays a sound
  ambientSession?: boolean; // iOS: never true on a site that has its own player
  isBusy?: () => boolean; // extra "site audio is playing" test
};

let cfg: FxConfig | null = null;
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let noise: AudioBuffer | null = null;
let on = true;
let lastAt = 0;
let idle = 0;
const subs = new Set<() => void>();

export const isOn = () => on;
export const isUnlocked = () => ctx !== null && ctx.state !== 'closed';
export const onFxChange = (fn: () => void) => {
  subs.add(fn);
  return () => void subs.delete(fn);
};
export const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

function readPref(c: FxConfig): boolean {
  try {
    const v = localStorage.getItem(c.key);
    if (v === '0' || v === '1') return v === '1';
  } catch {
    /* storage blocked: fall through to the default */
  }
  return c.defaultOn && window.self === window.top; // embeds stay quiet
}

export function setOn(next: boolean, opts?: { playCue?: boolean }): void {
  on = next;
  try {
    if (cfg) localStorage.setItem(cfg.key, next ? '1' : '0');
  } catch {
    /* preference lasts for this page only */
  }
  if (!next) void ctx?.suspend().catch(() => {});
  subs.forEach((fn) => fn());
  if (next && opts?.playCue) play('toggle', true);
}

function mediaBusy(): boolean {
  if (cfg?.isBusy?.()) return true;
  return [...document.querySelectorAll<HTMLMediaElement>('audio,video')].some(
    (m) => !m.paused && !m.ended && !m.muted && m.volume > 0
  );
}

function graph(): AudioContext | null {
  if (ctx && ctx.state !== 'closed') return ctx;
  const w = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? w.webkitAudioContext;
  if (!Ctor || !cfg) return null;
  if (cfg.ambientSession) {
    const s = (navigator as Navigator & { audioSession?: { type: string } })
      .audioSession;
    if (s) s.type = 'ambient'; // mix with the visitor's own music
  }
  ctx = new Ctor({ latencyHint: 'interactive' });
  out = ctx.createGain();
  out.gain.value = cfg.master;
  out.connect(ctx.destination);
  noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.25), ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** Call from a trusted gesture handler, or after an await that a trusted gesture started. */
export function play(cue: string, trusted = false): void {
  if (!trusted) return;
  const voices = cfg?.cues[cue];
  if (!on || !voices || document.hidden) return;
  const now = performance.now();
  if (cue === 'tap' && now - lastAt < 45) return;
  if (mediaBusy()) return;
  try {
    const c = graph();
    if (!c || !out) return;
    lastAt = now;
    if (c.state !== 'running') void c.resume().catch(() => {});
    for (const v of voices) voice(c, out, v);
    clearTimeout(idle);
    idle = window.setTimeout(() => void c.suspend().catch(() => {}), 8000);
  } catch {
    /* sound is optional: never surface an error */
  }
}

function voice(c: AudioContext, dest: AudioNode, v: Voice): void {
  const t = c.currentTime + 0.004 + (v.at ?? 0) / 1000;
  const end = t + v.ms / 1000;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v.peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  g.connect(dest);
  let src: AudioScheduledSourceNode;
  let freq: AudioParam;
  if (v.wave === 'noise') {
    const n = c.createBufferSource();
    const f = c.createBiquadFilter();
    n.buffer = noise;
    f.type = 'bandpass';
    f.Q.value = v.q ?? 2;
    n.connect(f).connect(g);
    src = n;
    freq = f.frequency;
  } else {
    const o = c.createOscillator();
    o.type = v.wave;
    o.connect(g);
    src = o;
    freq = o.frequency;
  }
  freq.setValueAtTime(v.from, t);
  if (v.to) freq.exponentialRampToValueAtTime(v.to, end);
  src.onended = () => g.disconnect();
  src.start(t);
  src.stop(end + 0.02);
}

/** Small press-release pop. Uses `scale`, so an existing transform survives. */
export function pop(el: Element | null | undefined): void {
  if (!el?.animate || reducedMotion()) return;
  el.animate(
    { scale: ['1', '0.95', '1.03', '1'] },
    { duration: 260, easing: 'cubic-bezier(.34,1.4,.64,1)' }
  );
}

export function initFx(c: FxConfig): () => void {
  cfg = c;
  on = readPref(c);
  subs.forEach((fn) => fn());
  const click = (e: MouseEvent) => {
    if (!e.isTrusted || !(e.target instanceof Element)) return;
    const el = e.target.closest(`[data-sfx],${c.tap}`);
    if (!el || e.target.closest(c.silent)) return;
    if (el.matches(':disabled,[aria-disabled="true"]')) return;
    play(el.getAttribute('data-sfx') || 'tap', e.isTrusted); // data-sfx="none" is silent
  };
  const store = (e: StorageEvent) => {
    if (e.key !== c.key) return;
    on = readPref(c);
    subs.forEach((fn) => fn());
  };
  const hide = () => void ctx?.suspend().catch(() => {});
  document.addEventListener('click', click, { capture: true, passive: true });
  window.addEventListener('storage', store);
  window.addEventListener('pagehide', hide);
  return () => {
    document.removeEventListener('click', click, { capture: true });
    window.removeEventListener('storage', store);
    window.removeEventListener('pagehide', hide);
  };
}
