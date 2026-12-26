import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionToken } from '@/lib/session';

export default async function Access() {
  if (await getSessionToken()) redirect('/app');
  return (
    <main className="access card">
      <Link href="/">← IKIP</Link>
      <h1>Open your workspace</h1>
      <p>Already have access? Sign in with your organization’s identity provider.</p>
      <a className="access-action" href="/api/auth/login">
        Sign in with SSO →
      </a>
      <hr />
      <h2>New to IKIP?</h2>
      <Link href="/register">Register your organization →</Link>
    </main>
  );
}
