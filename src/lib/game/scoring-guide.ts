import { rarityOf, tierFor, VIEW_END, VIEW_START } from '../../../scripts/data/prompt-defs';
import { ROUND_SIZE } from './daily';
import {
  effectiveTier,
  maxRoundScore,
  PENALTY_MS,
  pointsForTier,
  scorePrompt,
  tierName,
  TIMER_MS,
} from './score';
import { TIERS } from './types';

const monthFormat = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function formatSnapshotMonth(date: string): string {
  return monthFormat.format(new Date(`${date.slice(0, 4)}-${date.slice(4, 6)}-01T00:00:00Z`));
}

const tierPoints = new Intl.ListFormat('en', { type: 'conjunction' }).format(
  TIERS.map(({ name, points }) => `${name} (${points})`),
);
const unmeasuredTier = effectiveTier({ tier: 3, noData: true });
const exampleViews = [10, 20, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const exampleRarity = rarityOf(20, exampleViews);
const exampleTier = tierFor(exampleRarity);

export const scoringGuide = [
  `Rarest Answer awards more points for higher rarity tiers within each prompt. The published snapshot sums English Wikipedia article views from ${formatSnapshotMonth(VIEW_START)} through ${formatSnapshotMonth(VIEW_END)}, inclusive. The interjections prompt uses English Wiktionary views for the same period. These totals measure article traffic, which can vary with English-language coverage and public attention. Scores are fixed for the snapshot and independent of what other players guess.`,
  `The game converts each answer’s pageview rank into a percentile, with fewer views earning a higher rarity. Equal view totals share an average rank, and different ranks can still land in the same tier. The tiers are ${tierPoints}. An accepted answer without a verified pageview signal is left out of the ranking and scores ${tierName(unmeasuredTier)} (${pointsForTier(unmeasuredTier)} points).`,
  'Each prompt has a finite answer list. Most lists come from topic-specific Wikidata queries that filter out entries such as list and disambiguation pages. Living species prompts require species rank and exclude extinct taxa. The Stranger Things list uses Wikipedia cast and character entries, and the interjections list uses Wikidata lexemes. A plausible answer can be missing from the game’s list. An accepted alias earns the same points as the name it matches.',
  `Suppose a fictional prompt has ${exampleViews.length} ranked answers. Two names tie for second and third lowest view totals. Their average rank gives both a rarity of ${exampleRarity}, which is ${tierName(exampleTier)}. Either earns ${pointsForTier(exampleTier)} points, or ${scorePrompt(exampleTier, true)} with Spotlight. Spotlight doubles one accepted answer per round. A rejected guess leaves it armed. Pass or timeout clears the switch and lets you arm it again on a later prompt. The theoretical ceiling for a ${ROUND_SIZE}-prompt round is ${maxRoundScore(ROUND_SIZE)} points with one Spotlight.`,
  `With the timer on, you have ${TIMER_MS / 1_000} seconds per prompt and lose ${PENALTY_MS / 1_000} second for each new wrong guess. A repeat costs no additional time. Pass and timeout score zero. Choose No timer before pressing Play to remove the time limit and wrong-guess penalty. The same tier points apply.`,
];
