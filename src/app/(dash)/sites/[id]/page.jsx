import BarList from '@/components/BarList';
import CustomRange from '@/components/CustomRange';
import { notFound } from 'next/navigation';
import VisitorsChart from '@/components/VisitorsChart';
import { requireUser } from '@/lib/auth';
import { getSite } from '@/lib/sites';
import { dayIn, overview, rangeFromParam, RANGES } from '@/lib/stats';
import { countryName, duration, num } from '@/lib/format';

export const dynamic = 'force-dynamic';

function Delta({ now, prev, lowerIsBetter }) {
  if (now == null || prev == null || prev === 0) return <span className="delta">&nbsp;</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  if (pct === 0) return <span className="delta">No change</span>;
  const good = lowerIsBetter ? pct < 0 : pct > 0;
  return (
    <span className={`delta ${good ? 'up' : 'down'}`}>
      {pct > 0 ? '↑' : '↓'} {Math.abs(pct)}% <span className="muted">vs before</span>
    </span>
  );
}

function Card({ title, children, right }) {
  return (
    <section className="card">
      <div className="cardHead"><h2>{title}</h2>{right}</div>
      <div className="cardBody">{children}</div>
    </section>
  );
}

export default async function Overview({ params, searchParams }) {
  const { id } = await params;
  const { range: r, from, to } = await searchParams;
  const user = await requireUser();
  const site = await getSite(id, user._id);
  if (!site) notFound();
  const timeZone = site.timezone || process.env.DEFAULT_TIMEZONE || 'UTC';
  const range = rangeFromParam(r, from, to, timeZone);
  const today = dayIn(timeZone);
  const d = await overview(site, range);
  const { now, prev } = d;

  const kpis = [
    { label: 'Visitors', value: num(now.visitors), n: now.visitors, p: prev.visitors },
    { label: 'Visits', value: num(now.sessions), n: now.sessions, p: prev.sessions },
    { label: 'Page views', value: num(now.pageviews), n: now.pageviews, p: prev.pageviews },
    { label: 'Avg. time on site', value: duration(now.visitSeconds), n: now.visitSeconds, p: prev.visitSeconds },
  ];

  const noData = !site.lastEventAt;

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <div className="rangeBar">
          <nav className="seg" aria-label="Date range">
            {RANGES.map((x) => (
              <a key={x.value} href={`?range=${x.value}`} aria-current={!range.custom && String(range.days) === x.value ? 'true' : undefined}>{x.label}</a>
            ))}
          </nav>
          <CustomRange
            active={!!range.custom}
            start={range.custom ? range.start : dayIn(timeZone, range.from)}
            end={range.custom ? range.end : today}
            today={today}
          />
        </div>
        <span className="live"><span className={`dot${d.live ? ' on' : ''}`} />{d.live} on the site now</span>
      </div>

      {noData && (
        <div className="card" style={{ padding: 16, marginBottom: 14 }}>
          <b>No visits yet.</b> <span className="muted">Add the tracking code to your website from </span>
          <a href={`/sites/${id}/settings`}>Settings</a>
          <span className="muted">, then open your site once.</span>
        </div>
      )}

      <section className="card">
        <div className="kpis">
          {kpis.map((k) => (
            <div key={k.label} className="kpi">
              <div className="label">{k.label}</div>
              <div className="value">{k.value}</div>
              <Delta now={k.n} prev={k.p} lowerIsBetter={k.lowerIsBetter} />
            </div>
          ))}
        </div>
        <VisitorsChart series={d.series} hourly={range.days === 1} />
      </section>

      {d.goals.length > 0 && (
        <div className="full">
          <Card title="Goals">
            <div className="goalList">
              {d.goals.map((g) => (
                <div key={g.line} className="goal">
                  <div className="gname" title={g.line}>{g.line}</div>
                  <div className="gval">{num(g.visitors)} <span className="small muted">visitors · {g.rate.toFixed(1)}%</span></div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      <div className="full">
        <Card title="Pages">
          {d.pages.length ? (
            <div className="tableWrap">
              <table>
                <thead>
                  <tr>
                    <th>Page</th>
                    <th className="num">Views</th>
                    <th className="num hideSm">Visitors</th>
                    <th className="num">Avg. time on page</th>
                    <th className="num hideSm">Avg. scrolled</th>
                  </tr>
                </thead>
                <tbody>
                  {d.pages.map((p) => (
                    <tr key={p.path}>
                      <td className="pathCell" title={p.path}>{p.path}</td>
                      <td className="num">{num(p.views)}</td>
                      <td className="num hideSm">{num(p.visitors)}</td>
                      <td className="num">{duration(p.seconds)}</td>
                      <td className="num hideSm">{p.scroll == null ? '–' : `${p.scroll}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No page views in this period.</p>
          )}
        </Card>
      </div>

      <div className="grid2">
        <Card title="Where visitors come from">
          <BarList rows={d.sources} nameHead="Source" valueHead="Visits" />
        </Card>
        <Card title="First page they see">
          <BarList rows={d.entries} nameHead="Page" valueHead="Visits" />
        </Card>
      </div>

      <div className="full">
        <Card title="Clicks">
          {d.clicks.length ? (
            <div className="tableWrap">
              <table>
                <thead>
                  <tr><th>Button or link</th><th className="num">Clicks</th><th className="num hideSm">Visitors</th></tr>
                </thead>
                <tbody>
                  {d.clicks.map((c, i) => (
                    <tr key={i}>
                      <td>
                        {c.label || <span className="muted">(no text)</span>}
                        {c.type === 'custom' && <span className="muted small"> · custom event</span>}
                        {c.href && <span className="sub" title={c.href}>{c.href}</span>}
                      </td>
                      <td className="num">{num(c.n)}</td>
                      <td className="num hideSm">{num(c.visitors)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No clicks in this period.</p>
          )}
        </Card>
      </div>

      <div className="grid2">
        <Card title="Form submits">
          <BarList rows={d.forms} nameHead="Form" valueHead="Submits" empty="No form submits in this period"
            render={(f) => <>{f.label} <span className="muted small">on {f.path}</span></>} />
        </Card>
        <Card title="Campaigns (UTM)">
          <BarList rows={d.campaigns} nameHead="Campaign" valueHead="Visits" empty="No visits with utm_campaign in this period"
            render={(c) => <>{c.campaign} <span className="muted small">{[c.source, c.medium].filter(Boolean).join(' / ')}</span></>} />
        </Card>
      </div>

      <div className="grid2">
        <Card title="Countries">
          <BarList rows={d.countries} nameHead="Country" valueHead="Visitors" render={(c) => countryName(c.name)} />
        </Card>
        <Card title="Devices">
          <BarList rows={d.devices} nameHead="Device" valueHead="Visitors" />
        </Card>
        <Card title="Browsers">
          <BarList rows={d.browsers} nameHead="Browser" valueHead="Visitors" />
        </Card>
        <Card title="Operating systems">
          <BarList rows={d.os} nameHead="System" valueHead="Visitors" />
        </Card>
      </div>
      <div className="footer">Times shown in {d.timeZone}</div>
    </>
  );
}
