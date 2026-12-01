export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.HEALTH_DAILY !== '1') return;
  const { db } = await import('./lib/db');
  const { startHealthRun } = await import('./lib/health');
  const tick = () => {
    const due = db
      .prepare(
        `SELECT s.id FROM sites s WHERE NOT EXISTS (
           SELECT 1 FROM health_runs r WHERE r.site_id = s.id AND r.started_at > ?)`
      )
      .all(Date.now() - 24 * 3600 * 1000);
    for (const s of due) startHealthRun(s.id);
  };
  setTimeout(tick, 60 * 1000);
  setInterval(tick, 60 * 60 * 1000);
}
