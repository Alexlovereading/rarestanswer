import { getCollection } from 'astro:content';
import { answerAbsolute, getPrompts, triviaPath } from '~/components/answers/prompts';
import { isIndexableAnswerSlug } from '~/config/indexable-answers';
import { NAVIGATION_CONFIG } from '~/config/navigation';
import { site, siteUrl } from '~/config/site';
import { rarestKeywordAnchor } from '~/config/trending-prompts';
import { defaultLocale } from '~/i18n/routing';
import { getUi } from '~/i18n/ui';
import { newestFirst, parseEntryId } from '~/lib/content-utils';
import { CATEGORY_PAGE_LIST } from '~/lib/game/category-copy';
import { ROUND_SIZE } from '~/lib/game/daily';
import { geoPages } from '~/lib/game/geo-pages';
import { scoringGuide } from '~/lib/game/scoring-guide';
import { TIMER_MS } from '~/lib/game/score';
import { absoluteUrl, detailPath } from '~/lib/url';

const gameName = site.game.name;
const gameSummary = 'Rarest Answer is free browser trivia for phones and computers. Type one answer to each prompt. The browser checks it against that prompt’s accepted names and aliases. A correct guess earns points and moves you to the next prompt.';

const dailySummary = `The daily game deals up to ${ROUND_SIZE} shared prompts per local calendar date and resets at local midnight. Streaks and round stats are stored in this browser. Play requires no account.`;
const unlimitedSummary = `Unlimited is free without registration or a daily play limit. Choose Play again after the results to draw up to ${ROUND_SIZE} prompts from the same catalog. Topics can recur across rounds. Practice leaves your daily streak alone.`;
const raritySummary = 'Each prompt ranks its answers by recorded English Wikipedia pageviews (Wiktionary for interjections). Fewer views give a higher rarity rank. The stored tier determines the points, so other players’ guesses do not change your score.';
const example = 'In the October 2026 great-ape data, “chimp” matches Chimpanzee. Its 521,336 views put it in Familiar for 10 points. Sumatran orangutan has 97,433 views and earns Epic for 70 points. With Spotlight armed, those guesses would earn 20 and 140 points respectively.';
const comparison = 'If you enjoy finding obscure answers on Pointless, the scoring difference here is what gets counted. Rarest Answer awards points for an article’s readership rank within the prompt. No survey panel is needed. The November 2026 guide to the independent game at krillion.io describes a different method, with familiarity data or editorial judgment depending on the question.';
const timerSummary = `You can turn off the ${TIMER_MS / 1000}-second timer before starting a round.`;
const method =
  'Most accepted-answer lists are compiled from Wikidata (CC0). The Stranger Things character list comes from English Wikipedia, and English interjections come from Wikidata lexemes. Rarity uses a recorded 12-month window of English Wikipedia pageviews, or English Wiktionary pageviews for interjections. Each rank is relative to one prompt’s measured entries. Pageviews measure article readership. Some accepted entries lack usable pageview totals and appear unranked in the guides.';
const publishing =
  'Rarest Answer operates the daily, unlimited, and category games and publishes the generated answer rankings. Its unofficial coverage of third-party games, including Krillion and Roblox experiences, is independent editorial work. The editorial articles use AI assistance and cite their sources. The site labels affiliate offers and house promotions as sponsored placements.';

type Prompt = ReturnType<typeof getPrompts>[number];

function markdownLink(label: string, url: string, description?: string): string {
  const escaped = label
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\[\]]/g, '\\$&');
  return `- [${escaped}](${url})${description ? `: ${description}` : ''}`;
}

function pageLink(label: string, path: string, description?: string): string {
  return markdownLink(label, absoluteUrl(path, defaultLocale), description);
}

function categoryLinks(): string[] {
  return CATEGORY_PAGE_LIST.map((category) => pageLink(category.h1, triviaPath(category.key)));
}

function featuredGuideSections(featured: readonly Prompt[]): string[] {
  return CATEGORY_PAGE_LIST.flatMap((category) => {
    const prompts = featured.filter((prompt) => prompt.category === category.key);
    if (prompts.length === 0) return [];
    return [
      `### ${category.label}`,
      '',
      ...prompts.map((prompt) =>
        markdownLink(
          rarestKeywordAnchor(prompt.nounPhrase || prompt.nounTitle),
          answerAbsolute(prompt.slug),
          `${prompt.answers.length} accepted names. Data source: ${prompt.source.replace(/\s+/g, ' ').trim()}.`,
        ),
      ),
      '',
    ];
  });
}

const guideLabels = {
  daily: 'Daily game',
  unlimited: 'Unlimited mode',
  answers: 'Rarest answers',
} as const;
const daily = pageLink(guideLabels.daily, geoPages.daily.path, 'Play the shared round.');
const unlimited = pageLink(
  guideLabels.unlimited,
  geoPages.unlimited.path,
  'Start a new round whenever you like.',
);
const answerHub = pageLink(
  guideLabels.answers,
  geoPages.answers.path,
  'Browse featured answer guides.',
);
const rules = pageLink('How to play', '/guides/how-to-play-rarest-answer/');
const corrections = pageLink('Data updates and corrections', '/data-updates/');
const about = pageLink('About Rarest Answer', '/about/');
const faq = pageLink('Frequently asked questions', '/faq/');
const exampleGuide = pageLink('Check the great-ape rankings', '/answers/great-ape-species/');
const playExample = markdownLink('Play the great-ape prompt first', `${siteUrl}/unlimited/?prompt=great-ape-species`);
const krillion = pageLink('Krillion daily dive and scoring comparison', '/games/krillion/');
const markdownGuides = (['daily', 'unlimited', 'answers'] as const).map((page) =>
  markdownLink(`${guideLabels[page]} in Markdown`, `${siteUrl}${geoPages[page].markdown}`),
);

export function shortGuide(): string[] {
  return [
    `# ${gameName}`,
    '',
    `> ${gameSummary}`,
    '',
    dailySummary,
    '',
    unlimitedSummary,
    '',
    raritySummary,
    '',
    example,
    exampleGuide,
    playExample,
    '',
    comparison,
    krillion,
    '',
    '## Play',
    '',
    daily,
    unlimited,
    ...categoryLinks(),
    '',
    '## Rules, rankings, and editorial guides',
    '',
    rules,
    answerHub,
    corrections,
    pageLink('Games', '/games/', 'Independent coverage of other trivia and puzzle games.'),
    pageLink('Guides', '/guides/', 'How to play, practice, and compare trivia games.'),
    about,
    '',
    '## Text guides',
    '',
    markdownLink(
      'Full site guide',
      `${siteUrl}/llms-full.txt`,
      'Rules, data sources, and the public guide directory.',
    ),
    ...markdownGuides,
  ];
}

export function homeGuide(): string[] {
  return [
    `# ${gameName}`,
    '',
    daily,
    '',
    gameSummary,
    '',
    dailySummary,
    timerSummary,
    '',
    '## Can I play without signing in?',
    '',
    'Yes. Daily, Unlimited and category rounds are free. This browser saves daily progress and stats in local storage. Clearing site storage removes that history.',
    '',
    '## Scoring',
    '',
    ...scoringGuide.map((line) => `- ${line}`),
    '',
    '## Keep playing',
    '',
    unlimited,
    ...categoryLinks(),
    '',
    '## Rules and data',
    '',
    method,
    '',
    example,
    exampleGuide,
    playExample,
    '',
    '## How does this compare with Pointless or Krillion?',
    '',
    comparison,
    krillion,
    '',
    rules,
    answerHub,
    corrections,
  ];
}

export function unlimitedGuide(): string[] {
  return [
    `# ${gameName} Unlimited`,
    '',
    unlimited,
    '',
    unlimitedSummary,
    timerSummary,
    '',
    '## Can I practice a particular prompt?',
    '',
    'Yes. Open the practice link below to start with the great-ape question. Type a species name, then submit it to see the tier and points. Category rounds draw from a single topic.',
    '',
    playExample,
    '',
    '## Scoring',
    '',
    ...scoringGuide.map((line) => `- ${line}`),
    '',
    '## Practice by category',
    '',
    ...categoryLinks(),
    '',
    daily,
    answerHub,
    rules,
  ];
}

function answerDirectory(): string[] {
  const prompts = getPrompts();
  const featured = prompts.filter((prompt) => isIndexableAnswerSlug(prompt.slug));
  return [
    answerHub,
    '',
    `The hub features ${featured.length} answer guides from the game’s ${prompts.length}-prompt catalog. Each guide describes the accepted set and shows the ranking and data source for that topic.`,
    '',
    method,
    '',
    example,
    exampleGuide,
    playExample,
    '',
    corrections,
    '',
    ...featuredGuideSections(featured),
  ];
}

export function rarestAnswersGuide(): string[] {
  return [
    '# Rarest Answers',
    '',
    '## Rankings and data',
    '',
    ...answerDirectory(),
    '## Play a practice round',
    '',
    unlimited,
    ...categoryLinks(),
  ];
}

export async function fullGuide(): Promise<string[]> {
  const articles = (await getCollection('wiki')).sort(newestFirst).flatMap((entry) => {
    const parsed = parseEntryId(entry.id);
    if (parsed?.locale !== defaultLocale || entry.data.draft || entry.data.noindex) return [];
    // Article descriptions and summaries can contain example answers. Publish titles and links.
    return [
      {
        category: parsed.category,
        link: pageLink(entry.data.title, detailPath(parsed.category, parsed.slug, defaultLocale)),
      },
    ];
  });
  const { nav } = getUi(defaultLocale);
  const articleSections = NAVIGATION_CONFIG.flatMap(({ key, path }) => {
    const links = articles
      .filter((article) => article.category === key)
      .map((article) => article.link);
    if (links.length === 0) return [];
    const title = nav[key as keyof typeof nav] ?? key;
    return [`### ${title}`, '', pageLink(`Browse ${title}`, path), ...links, ''];
  });

  return [
    `# ${gameName} site guide`,
    '',
    `> ${gameSummary}`,
    '',
    '## Play',
    '',
    dailySummary,
    '',
    unlimitedSummary,
    timerSummary,
    '',
    daily,
    unlimited,
    '',
    '## Scoring',
    '',
    ...scoringGuide.map((line) => `- ${line}`),
    '',
    'On the 0–1 rarity scale, the inclusive tier cutoffs are 0 for Common, 0.20 for Familiar, 0.40 for Uncommon, 0.60 for Rare, 0.80 for Epic, and 0.93 for Legendary. The builder assigns the tier before rounding the displayed rarity. If a list has just one measured answer, that answer gets rarity 1.',
    '',
    'The builder merges duplicate names and drops ambiguous aliases. A missing or mismatched article, a redirect back into the character list, or zero or one view may leave an accepted answer unranked. For the lexeme list, the builder keeps only entries with more than one view if enough remain. If a list requires trimming, the builder keeps unranked answers and takes measured answers from both ends of the pageview range.',
    '',
    rules,
    '',
    '## Trivia categories',
    '',
    ...CATEGORY_PAGE_LIST.map((category) =>
      pageLink(
        category.h1,
        triviaPath(category.key),
        `Play a round of ${category.label} prompts.`,
      ),
    ),
    '',
    '## Rarest answers and data sources',
    '',
    ...answerDirectory(),
    '## Editorial guides and game coverage',
    '',
    comparison,
    krillion,
    '',
    publishing,
    '',
    ...articleSections,
    '## Site information',
    '',
    about,
    faq,
    pageLink('Contact', '/contact/'),
    pageLink('Privacy policy', '/privacy-policy/'),
    pageLink('Terms of service', '/terms-of-service/'),
    pageLink('Copyright and licensing', '/copyright/'),
    '',
    '## Markdown guides',
    '',
    ...markdownGuides,
  ];
}

export function guideResponse(
  lines: string[],
  mediaType: 'text/plain' | 'text/markdown',
): Response {
  return new Response(`${lines.join('\n').trimEnd()}\n`, {
    headers: { 'Content-Type': `${mediaType}; charset=utf-8` },
  });
}
