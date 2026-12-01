'use client';

import { usePathname } from 'next/navigation';

export default function SiteTabs({ id }) {
  const path = usePathname();
  const tabs = [
    { href: `/sites/${id}`, label: 'Visitors' },
    { href: `/sites/${id}/settings`, label: 'Settings' },
  ];
  return (
    <nav className="tabs" aria-label="Site sections">
      {tabs.map((t) => (
        <a key={t.href} href={t.href} aria-current={path === t.href ? 'page' : undefined}>{t.label}</a>
      ))}
    </nav>
  );
}
