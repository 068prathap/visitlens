'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { endSession, requireUser } from '@/lib/auth';
import { cleanDomain, createSite, deleteSite, getSite, updateSite } from '@/lib/sites';
import { parseGoals } from '@/lib/stats';

function validTz(tz) {
  try {
    return tz ? new Intl.DateTimeFormat('en', { timeZone: tz }).resolvedOptions().timeZone && tz : null;
  } catch {
    return null;
  }
}

export async function addSite(_, formData) {
  const user = await requireUser();
  const domain = cleanDomain(formData.get('domain'));
  if (!domain) return { error: 'Enter a domain like example.com' };
  const timezone = validTz(String(formData.get('timezone') || '')) || undefined;
  const site = await createSite({ name: formData.get('name') || domain, domain, timezone, ownerId: user._id });
  redirect(`/sites/${site._id}/settings?new=1`);
}

export async function saveSettings(_, formData) {
  const user = await requireUser();
  const id = String(formData.get('id'));
  if (!(await getSite(id, user._id))) return { error: 'Site not found' };
  const domain = cleanDomain(formData.get('domain'));
  if (!domain) return { error: 'Enter a domain like example.com' };
  const timezone = validTz(String(formData.get('timezone') || '').trim());
  if (!timezone) return { error: 'Unknown time zone. Use a name like Asia/Kolkata or America/New_York' };
  const goalsText = String(formData.get('goals') || '');
  const bad = goalsText.split('\n').map((l) => l.trim()).filter(Boolean).filter((l) => !parseGoals(l).length);
  if (bad.length) return { error: `These goal lines are not valid: ${bad.join(', ')}` };
  await updateSite(id, user._id, {
    name: String(formData.get('name') || domain).trim().slice(0, 60),
    domain,
    timezone,
    goals: goalsText.trim(),
  });
  revalidatePath(`/sites/${id}`, 'layout');
  return { ok: Date.now() };
}

export async function removeSite(formData) {
  const user = await requireUser();
  const id = String(formData.get('id'));
  if (formData.get('confirm') !== 'delete') redirect(`/sites/${id}/settings?confirm=1`);
  await deleteSite(id, user._id);
  redirect('/');
}

export async function logout() {
  await endSession();
  redirect('/login');
}
