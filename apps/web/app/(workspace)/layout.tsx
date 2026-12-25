import Link from 'next/link';

import { WorkspaceNav } from '@/components/WorkspaceNav';
import s from '@/components/workspace.module.css';
import { getPrincipal } from '@/lib/session';

// Shared chrome for every authenticated screen (/app, /documents, /equipment, /admin,
// /platform). The public landing at / is outside this route group, so it keeps its own design.
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}): Promise<React.JSX.Element> {
  const principal = await getPrincipal();
  return (
    <>
      <header className={s.header}>
        <div className={s.inner}>
          <Link href="/app" className={s.brand}>
            <span className={s.brandDot} aria-hidden="true" />
            IKIP
          </Link>
          <WorkspaceNav role={principal?.role ?? null} />
          <div className={s.right}>
            {principal?.role ? <span className={s.role}>{principal.role}</span> : null}
            <a className={s.signout} href="/api/auth/logout">
              Sign out
            </a>
          </div>
        </div>
      </header>
      {children}
    </>
  );
}
