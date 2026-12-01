import { notFound } from 'next/navigation';
import SiteTabs from '@/components/SiteTabs';
import { getUser, requireUser } from '@/lib/auth';
import { getSite } from '@/lib/sites';

export async function generateMetadata({ params }) {
  const user = await getUser();
  const site = user && (await getSite((await params).id, user._id));
  return { title: site ? `${site.name} · Visitlens` : 'Visitlens' };
}

export default async function SiteLayout({ children, params }) {
  const { id } = await params;
  const user = await requireUser();
  const site = await getSite(id, user._id);
  if (!site) notFound();
  return (
    <>
      <div className="siteHead">
        <div className="title">
          <h1>{site.name}</h1>
          <span className="muted">{site.domain}</span>
        </div>
      </div>
      <SiteTabs id={id} />
      {children}
    </>
  );
}
