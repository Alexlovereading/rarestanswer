import type { APIRoute } from 'astro';
import { rarestAnswersGuide, guideResponse } from '~/lib/public-guide';

export const GET: APIRoute = () => guideResponse(rarestAnswersGuide(), 'text/markdown');
