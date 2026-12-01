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
      <div className="field" id="goals">
        <label htmlFor="goalsText">Goals</label>
        <textarea id="goalsText" name="goals" defaultValue={site.goals} placeholder={'click:Book a demo\npage:/thank-you/\nform:*'} />
        <p className="hint">
          One per line. <code>click:Book a demo</code> = clicked a button or link with that text.{' '}
          <code>page:/pricing/</code> = opened that page (<code>page:/blog/*</code> for a whole section).{' '}
          <code>form:*</code> = sent any form. <code>custom:Signed up</code> = your own event.
        </p>
      </div>
      <div className="row">
        <button className="btn primary" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
        {state?.ok && !pending && <span className="saved">Saved</span>}
        {state?.error && <span className="errorText">{state.error}</span>}
      </div>
    </form>
  );
}
