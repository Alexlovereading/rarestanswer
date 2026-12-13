import type { APIRoute } from 'astro';
import { homeGuide, guideResponse } from '~/lib/public-guide';

export const GET: APIRoute = () => guideResponse(homeGuide(), 'text/markdown');
