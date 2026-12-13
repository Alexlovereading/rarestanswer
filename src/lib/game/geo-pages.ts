export const geoPages = {
  daily: {
    path: '/',
    guideAnchor: '#what',
    markdown: '/index.md',
    practice: ['geography', 'animals'],
  },
  unlimited: {
    path: '/unlimited/',
    guideAnchor: '#practice-plan',
    markdown: '/unlimited.md',
    practice: ['animals', 'sports'],
  },
  answers: {
    path: '/rarest-answers/',
    guideAnchor: '#rarity',
    markdown: '/rarest-answers.md',
    practice: ['geography', 'science'],
  },
} as const;

export type GeoPageKey = keyof typeof geoPages;
