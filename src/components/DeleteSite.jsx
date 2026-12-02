'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { removeSite } from '@/app/(dash)/actions';

function ConfirmButton({ domain }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn danger" type="submit" disabled={pending}>
      {pending ? 'Deleting…' : `Yes, delete ${domain}`}
    </button>
  );
}

export default function DeleteSite({ id, domain }) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <div className="row">
        <button className="btn danger" type="button" onClick={() => setAsking(true)}>Delete site</button>
      </div>
    );
  }

  return (
    <form action={removeSite} className="row">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="confirm" value="delete" />
      <ConfirmButton domain={domain} />
      <button className="btn" type="button" onClick={() => setAsking(false)}>Cancel</button>
    </form>
  );
}
