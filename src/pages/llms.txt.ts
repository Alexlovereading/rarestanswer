import type { APIRoute } from 'astro';
import { shortGuide, guideResponse } from '~/lib/public-guide';

export const GET: APIRoute = () => guideResponse(shortGuide(), 'text/plain');
