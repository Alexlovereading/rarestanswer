import type { APIRoute } from 'astro';
import { fullGuide, guideResponse } from '~/lib/public-guide';

export const GET: APIRoute = async () => guideResponse(await fullGuide(), 'text/plain');
