import type { APIRoute } from 'astro';
import { unlimitedGuide, guideResponse } from '~/lib/public-guide';

export const GET: APIRoute = () => guideResponse(unlimitedGuide(), 'text/markdown');
