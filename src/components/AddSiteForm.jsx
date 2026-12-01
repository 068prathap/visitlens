'use client';

import { useActionState, useEffect, useState } from 'react';
import { addSite } from '@/app/(dash)/actions';

export default function AddSiteForm() {
  const [state, action, pending] = useActionState(addSite, null);
  const [tz, setTz] = useState('');
  useEffect(() => setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || ''), []);

  return (
    <form action={action} className="card addForm">
      <div className="field">
        <label htmlFor="domain">Website domain</label>
        <input id="domain" name="domain" type="text" placeholder="example.com" required autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" type="text" placeholder="My website" autoComplete="off" />
      </div>
      <input type="hidden" name="timezone" value={tz} />
      <button className="btn primary" type="submit" disabled={pending}>{pending ? 'Adding…' : 'Add site'}</button>
      {state?.error && <p className="errorText">{state.error}</p>}
    </form>
  );
}
