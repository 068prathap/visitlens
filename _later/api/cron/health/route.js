import { runAllSites } from '@/lib/health';

export const runtime = 'nodejs';

export function GET(req) {
  const key = new URL(req.url).searchParams.get('key');
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return new Response('Forbidden', { status: 403 });
  runAllSites();
  return Response.json({ started: true });
}
