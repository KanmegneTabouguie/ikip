import Link from 'next/link';
import Script from 'next/script';
import { signupEnabled } from '@/lib/signup';
export const dynamic = 'force-dynamic';
export default function Register() {
  return (
    <main className="access card">
      <Link href="/access">← Back to sign in</Link>
      <h1>Register your organization</h1>
      {signupEnabled() ? (
        <>
          <p>
            You’ll be the first administrator. Continue to your identity provider to create your
            account and verify your work email.
          </p>
          <form action="/api/auth/register" method="post">
            <label>
              Organization name
              <input
                required
                minLength={2}
                maxLength={150}
                name="organization"
                autoComplete="organization"
              />
            </label>
            <label>
              Full name
              <input required minLength={2} maxLength={150} name="name" autoComplete="name" />
            </label>
            <label>
              Work email
              <input required maxLength={254} name="email" type="email" autoComplete="email" />
            </label>
            <Script
              src="https://challenges.cloudflare.com/turnstile/v0/api.js"
              strategy="afterInteractive"
            />
            <div
              className="cf-turnstile"
              data-action="register"
              data-sitekey={process.env.TURNSTILE_SITE_KEY}
            />
            <button type="submit">Continue to verification →</button>
          </form>
        </>
      ) : (
        <>
          <p>
            Self-service registration isn’t available yet. Ask your IKIP platform operator to create
            your organization.
          </p>
          <p>
            If your organization already uses IKIP, ask its administrator to add your work email.
          </p>
        </>
      )}
    </main>
  );
}
