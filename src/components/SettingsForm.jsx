'use client';

import { useActionState } from 'react';
import { saveSettings } from '@/app/(dash)/actions';

export default function SettingsForm({ site, timezones }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={site._id} />
      <div className="field">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" type="text" defaultValue={site.name} />
      </div>
      <div className="field">
        <label htmlFor="domain">Domain</label>
        <input id="domain" name="domain" type="text" defaultValue={site.domain} />
        <p className="hint">Visits are only accepted from this domain and its subdomains.</p>
      </div>
      <div className="field">
        <label htmlFor="timezone">Time zone</label>
        <select id="timezone" name="timezone" defaultValue={site.timezone}>
          {timezones.map((tz) => (
            <option key={tz.value} value={tz.value}>{tz.label}</option>
          ))}
        </select>
        <p className="hint">Charts start each day at midnight in this time zone.</p>
      </div>
      <div className="row">
        <button className="btn primary" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
        {state?.ok && !pending && <span className="saved">Saved</span>}
        {state?.error && <span className="errorText">{state.error}</span>}
      </div>
    </form>
  );
}
