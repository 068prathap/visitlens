import AddSiteForm from '@/components/AddSiteForm';
import { requireUser } from '@/lib/auth';
import { listSites } from '@/lib/sites';
import { siteCards } from '@/lib/stats';
import { ago, num } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Sites() {
  const user = await requireUser();
  const sites = await siteCards(await listSites(user._id));
  const fresh = (d) => d && Date.now() - new Date(d) < 24 * 3600 * 1000;

  return (
    <>
      <div className="pageHead">
        <div>
          <h1>Your websites</h1>
          <p className="muted">Add a website, paste one line of code into it, and visitors start showing up here.</p>
        </div>
      </div>

      {sites.length ? (
        <div className="siteGrid">
          {sites.map((s) => (
            <a key={s._id} href={`/sites/${s._id}`} className="card siteCard">
              <div>
                <h2>{s.name}</h2>
                <div className="domain">{s.domain}</div>
              </div>
              <div className="nums">
                <div><b>{num(s.visitors7)}</b><span className="muted small">visitors, 7 days</span></div>
                <div><b>{num(s.pageviews7)}</b><span className="muted small">page views</span></div>
              </div>
              <div className="small muted">
                <span className={`dot${fresh(s.lastEventAt) ? ' on' : ''}`} />
                {s.lastEventAt ? `Last visit ${ago(s.lastEventAt)}` : 'No data yet: add the code to your site'}
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div className="card empty">No websites yet. Add your first one below.</div>
      )}

      <AddSiteForm />
      <div className="footer">Visitlens</div>
    </>
  );
}
