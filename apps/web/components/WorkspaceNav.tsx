'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import s from './workspace.module.css';

// Section nav with active-state highlighting. Admin + Platform appear only for admins
// (the backend still enforces RBAC; this just hides what the user can't use).
export function WorkspaceNav({ role }: { role: string | null }): React.JSX.Element {
  const pathname = usePathname();
  const links: Array<{ href: string; label: string }> = [
    { href: '/app', label: 'Assistant' },
    { href: '/documents', label: 'Documents' },
    { href: '/equipment', label: 'Equipment' },
  ];
  if (role === 'admin') {
    links.push({ href: '/admin', label: 'Admin' }, { href: '/platform', label: 'Platform' });
  }
  return (
    <nav className={s.nav} aria-label="Workspace">
      {links.map((l) => {
        const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={active ? `${s.navLink} ${s.navLinkActive}` : s.navLink}
            aria-current={active ? 'page' : undefined}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
