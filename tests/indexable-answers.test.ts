import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
  INDEXABLE_ANSWER_SLUGS,
  INDEXABLE_ANSWER_SLUG_SET,
  isIndexableAnswerPath,
  isIndexableAnswerSlug,
} from '~/config/indexable-answers';
import { ANSWER_INSIGHTS } from '~/config/answer-insights';
import { TRENDING_PROMPT_SLUGS } from '~/config/trending-prompts';
import { answerPageLinks, loadCatalog, popularAnswerLinks, promptsFor } from '~/lib/game/category-copy';
import catalog from '~/data/prompts/index.json';

const source = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

describe('featured answer index policy', () => {
  test('contains 30 unique slugs, each appearing exactly once in the full catalog', () => {
    expect(INDEXABLE_ANSWER_SLUGS).toHaveLength(30);
    expect(INDEXABLE_ANSWER_SLUG_SET.size).toBe(30);
    expect(catalog).toHaveLength(276);
    for (const slug of INDEXABLE_ANSWER_SLUGS) {
      expect(catalog.filter((entry) => entry.slug === slug), slug).toHaveLength(1);
      expect(isIndexableAnswerSlug(slug)).toBe(true);
    }
    expect(catalog.filter((entry) => !isIndexableAnswerSlug(entry.slug))).toHaveLength(246);
  });

  test('includes all trending prompts', () => {
    for (const slug of TRENDING_PROMPT_SLUGS) {
      expect(isIndexableAnswerSlug(slug), slug).toBe(true);
    }
  });

  test('features at least two prompts in every category', () => {
    for (const category of [
      'geography', 'animals', 'food', 'sports', 'screen', 'music', 'science', 'history',
    ]) {
      const featured = catalog.filter(
        (entry) => entry.category === category && isIndexableAnswerSlug(entry.slug),
      );
      expect(featured.length, category).toBeGreaterThanOrEqual(2);
    }
  });

  test('matches only featured single-slug answer paths, with an optional trailing slash', () => {
    for (const slug of INDEXABLE_ANSWER_SLUGS) {
      expect(isIndexableAnswerPath(`/answers/${slug}`)).toBe(true);
      expect(isIndexableAnswerPath(`/answers/${slug}/`)).toBe(true);
    }
    for (const path of [
      '/answers/actinides', '/answers/actinides/', '/answers/not-a-prompt/',
      '/answers/', '/answers', '/rarest-answers/', '/great-ape-species/',
      '/ja/answers/great-ape-species/', '/answers/great-ape-species/extra/',
      '/answers/great-ape-species//', '/answers/great-ape-species/?prompt=actinides',
      '/answers/great-ape-species/#answers', 'https://example.com/answers/great-ape-species/',
      '/answers/great-ape-species/\n',
    ]) {
      expect(isIndexableAnswerPath(path), path).toBe(false);
    }
    expect(isIndexableAnswerSlug('actinides')).toBe(false);
  });

  test('sitemap and answer meta share the whitelist without pruning routes', () => {
    const config = source('astro.config.ts');
    expect(config).toContain("from './src/config/indexable-answers'");
    const filter = config.slice(config.indexOf('filter: (url)'), config.indexOf('serialize(item)'));
    expect(filter).toContain("if (pagePath.startsWith('/answers/') && !isIndexableAnswerPath(pagePath)) return false;");
    expect(filter).not.toMatch(/pagePath\s*===\s*['"]\/rarest-answers/);
    const page = source('src/pages/answers/[slug].astro');
    expect(page).toContain("from '~/config/indexable-answers'");
    expect(page).toContain('const indexable = isIndexableAnswerSlug(prompt.slug);');
    expect(page).toContain('noindexFollow={!indexable}');
    expect(page).toContain('indexable ? answerRankingJsonLd(prompt) : undefined');
    expect(page).toContain('indexable ? prompt.faq.slice(0, 1) : []');
    expect(page).toContain('return getPrompts().map(');
  });

  test('noindex keeps nofollow precedence and defaults stay indexable', () => {
    const base = source('src/components/layout/BaseLayout.astro');
    const locale = source('src/components/layout/LocaleLayout.astro');
    for (const layout of [base, locale]) expect(layout).toContain('noindexFollow?: boolean;');
    expect(base).toContain('noindexFollow = false');
    expect(base).toMatch(/noindex\s*\?\s*\(\s*<meta name="robots" content="noindex, nofollow"\s*\/>\s*\)\s*:\s*noindexFollow\s*\?\s*\(\s*<meta name="robots" content="noindex, follow"\s*\/>/);
    expect(base).toContain('content="max-image-preview:large"');
    expect(locale).toContain('<BaseLayout locale={locale} fullBleed={fullBleed} {...rest}>');
  });

  test('llms.txt links to the full guide, which lists only featured answer pages', () => {
    const shortEndpoint = source('src/pages/llms.txt.ts');
    const fullEndpoint = source('src/pages/llms-full.txt.ts');
    const answerEndpoint = source('src/pages/rarest-answers.md.ts');
    const guide = source('src/lib/public-guide.ts');
    const short = guide.slice(guide.indexOf('export function shortGuide'), guide.indexOf('export function homeGuide'));
    const full = guide.slice(guide.indexOf('export async function fullGuide'));

    expect(shortEndpoint).toContain("guideResponse(shortGuide(), 'text/plain')");
    expect(fullEndpoint).toContain("guideResponse(await fullGuide(), 'text/plain')");
    expect(answerEndpoint).toContain("guideResponse(rarestAnswersGuide(), 'text/markdown')");
    expect(short).toContain('${siteUrl}/llms-full.txt');
    expect(short).not.toContain('answerDirectory()');
    expect(full).toContain('...answerDirectory()');
    expect(guide).toContain('prompts.filter((prompt) => isIndexableAnswerSlug(prompt.slug))');
    expect(guide).toContain('...featuredGuideSections(featured)');
    expect(guide).toContain('${featured.length} answer guides from the game’s ${prompts.length}-prompt catalog');
  });
});

describe('lobby template deduplication', () => {
  test.each(['src/pages/unlimited.astro', 'src/pages/trivia/[category].astro'])(
    '%s keeps its unique content and omits homepage strips',
    (path) => {
      const page = source(path);
      for (const component of ['HowToStrip', 'TierLadder', 'CategoryDeck', 'SpotlightStrip']) {
        expect(page, component).not.toContain(component);
      }
      for (const component of ['LobbyHero', 'GameApp', 'LobbyContent', 'GameFaq', 'RelatedLinks', 'NovaCta']) {
        expect(page).toContain(`<${component}`);
      }
      expect(page).toContain('class="reading-grid"');
      expect(page).toContain('id="tips"');
      expect(page).not.toContain('href="#ways"');
      if (path.includes('unlimited')) {
        expect(page).not.toContain('BrowseAnswers');
        expect(page).toContain('id="what"');
        expect(page).toContain('id="krillion-unlimited-game"');
      } else {
        expect(page).toContain('<PopularPrompts');
        expect(page).toContain('<CategoryPrompts');
        expect(page).toContain('id="neighbor"');
      }
    },
  );

  test('robots excludes unlimited prompt parameter copies and does not block /answers/', () => {
    const robots = source('src/pages/robots.txt.ts');
    expect(robots).toContain('Disallow: /unlimited/?prompt=');
    expect(robots).not.toContain('Disallow: /answers');
  });
});

describe('internal link equity concentration and core page coverage', () => {
  test('popularAnswerLinks and answerPageLinks only emit indexable answer paths', () => {
    const fullCatalog = loadCatalog();
    const popular = popularAnswerLinks(fullCatalog, 8);
    expect(popular.length).toBeGreaterThan(0);
    for (const link of popular) {
      expect(isIndexableAnswerPath(link.href), link.href).toBe(true);
    }
    for (const category of [
      'geography', 'animals', 'food', 'sports', 'screen', 'music', 'science', 'history',
    ] as const) {
      const links = answerPageLinks(promptsFor(fullCatalog, category));
      expect(links.length, category).toBeGreaterThanOrEqual(2);
      for (const link of links) {
        expect(isIndexableAnswerPath(link.href), `${category}: ${link.href}`).toBe(true);
      }
    }
  });

  test('hub, category, and related prompt templates filter answer links to indexable slugs', () => {
    expect(source('src/pages/rarest-answers.astro')).toContain('isIndexableAnswerSlug');
    expect(source('src/pages/trivia/[category].astro')).toContain('isIndexableAnswerSlug');
    expect(source('src/components/answers/prompts.ts')).toContain('isIndexableAnswerSlug');
  });

  test('MDX content files do not link to non-indexable /answers/ pages', () => {
    const wikiRoot = fileURLToPath(new URL('../src/content/wiki', import.meta.url));
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.mdx') || entry.name.endsWith('.md')) {
          const text = readFileSync(full, 'utf8');
          for (const match of text.matchAll(/\]\((\/answers\/[a-z0-9-]+\/)\)/g)) {
            const href = match[1];
            if (href && !isIndexableAnswerPath(href)) {
              offenders.push(`${entry.name} -> ${href}`);
            }
          }
        }
      }
    };
    walk(wikiRoot);
    expect(offenders).toEqual([]);
  });

  test('homepage and answer pages link to core hubs (/unlimited/, /faq/, /guides/how-to-find-rare-answers/, /trivia/)', () => {
    const home = source('src/pages/index.astro');
    expect(home).toContain('/unlimited/');
    expect(home).toContain('/faq/');
    expect(home).toContain('/guides/how-to-find-rare-answers/');

    const answerArticle = source('src/components/answers/PromptArticle.astro');
    expect(answerArticle).toContain("'/unlimited/'");
    expect(answerArticle).toContain("'/faq/'");
    expect(answerArticle).toContain("'/guides/how-to-find-rare-answers/'");
    expect(answerArticle).toContain("triviaPath('animals')");
    expect(answerArticle).toContain("triviaPath('sports')");
    expect(answerArticle).toContain('rel="nofollow"');
  });

  test('every featured answer slug has a unique editorial insight', () => {
    const headings = new Set<string>();
    const summaries = new Set<string>();
    for (const slug of INDEXABLE_ANSWER_SLUGS) {
      const insight = ANSWER_INSIGHTS[slug];
      expect(insight, slug).toBeDefined();
      expect(insight!.heading.length, slug).toBeGreaterThan(15);
      expect(insight!.summary.length, slug).toBeGreaterThan(80);
      expect(insight!.strategy.length, slug).toBeGreaterThan(40);
      expect(headings.has(insight!.heading), `duplicate heading on ${slug}`).toBe(false);
      expect(summaries.has(insight!.summary), `duplicate summary on ${slug}`).toBe(false);
      headings.add(insight!.heading);
      summaries.add(insight!.summary);
    }
  });

  test('sitemap excludes legal, utility, and thin taxonomy routes', () => {
    const config = source('astro.config.ts');
    for (const excluded of [
      '/privacy-policy',
      '/terms-of-service',
      '/copyright',
      '/contact',
      '/recent',
      '/tags',
    ]) {
      expect(config, excluded).toContain(`'${excluded}'`);
    }
    expect(config).toContain("if (isExcludedUtilityPath(pagePath)) return false;");
  });
});
