import { notFound } from 'next/navigation';
import CopyButton from '@/components/CopyButton';
import DeleteSite from '@/components/DeleteSite';
import SettingsForm from '@/components/SettingsForm';
import { requireUser } from '@/lib/auth';
import { appOrigin } from '@/lib/origin';
import { getSite, snippet } from '@/lib/sites';
import { ago } from '@/lib/format';
import { timezoneOptions } from '@/lib/timezones';

export const dynamic = 'force-dynamic';

export default async function Settings({ params, searchParams }) {
  const { id } = await params;
  const { new: isNew } = await searchParams;
  const user = await requireUser();
  const site = await getSite(id, user._id);
  if (!site) notFound();
  const code = snippet(await appOrigin(), site._id);

  return (
    <div className="settings">
      <section className="card">
        <h2>{isNew ? 'Site added. Now connect your website' : 'Tracking code'}</h2>
        <ol className="steps">
          <li>Copy this code.</li>
          <li>
            Add it to the <code>&lt;head&gt;</code> of every page on your website.
            Using Google Tag Manager instead? Create a new tag, choose <b>Custom HTML</b>, paste the code, and set it to run on <b>All Pages</b>.
          </li>
          <li>Open your website once. The dot below turns green when the first visit comes in.</li>
        </ol>
        <div className="codeBox">
          <pre>{code}</pre>
          <CopyButton text={code} />
        </div>
        <div className="status">
          <span className={`dot${site.lastEventAt ? ' on' : ''}`} />
          {site.lastEventAt ? `Working. Last visit ${ago(site.lastEventAt)}.` : 'No visits yet.'}
        </div>
      </section>

      <section className="card">
        <h2>Site details</h2>
        <SettingsForm site={JSON.parse(JSON.stringify(site))} timezones={timezoneOptions(site.timezone)} />
      </section>

      <section className="card">
        <h2>Delete site</h2>
        <p>Deletes this site and all its visitor data. This cannot be undone.</p>
        <DeleteSite id={site._id} domain={site.domain} />
      </section>
    </div>
  );
}
