# Organization registration

Anonymous visitors use /access to sign in or open /register. Registration is disabled by default.
The existing hosted OIDC login must offer enrollment that creates an identity, verifies email
with a single-use expiring email link and resumes the original authorization request. Require
verified ownership for every new account and every email change. Map email_verified to a real
verification result. An unconditional true value is unsafe. Keep enrollment isolated from other
applications on the shared IdP. No password, mail API key or IdP admin token goes through IKIP.

## Enable in a test deployment first

1. Configure the hosted enrollment and mail delivery. Register the exact callback URL and issue
   a single-audience ID token for the client. Configure Turnstile for that same host.
2. On the API configure IKIP_RESOLVE_SECRET, Redis 7 or later, IKIP_SIGNUP_ENABLED=true and
   optionally IKIP_SIGNUP_DENY_DOMAINS as a comma-separated list. Use a private Redis instance
   with expiry and restricted access. The API accepts only BFF-authenticated requests.
3. On the web deployment set TURNSTILE_SITE_KEY, TURNSTILE_SECRET, IKIP_SIGNUP_ENABLED=true,
   the matching IKIP_RESOLVE_SECRET and the normal OIDC and IKIP_API_URL settings.
   Keep the app behind Vercel and verify the forwarded client address. Missing addresses
   share a single rate limit. Apply an edge rate limit to POST /api/auth/register.
4. Verify that invalid challenges, unverified emails, expired state, mismatched email,
   duplicate accounts, replayed callbacks and excessive attempts create no tenant. Pending
   requests expire in Redis after ten minutes. Complete an enrollment with a new test mailbox.
   Confirm the session belongs to the new tenant as admin and the platform audit contains
   organization.signup. Check that the account cannot access another tenant.
5. Complete a security review of enrollment, mail, rate limits and data retention before enabling
   production. Disable the web and API flags to stop registration without affecting login.

## Assistant streaming

IKIP_STREAM_ANSWERS=true on the web deployment selects the authenticated NDJSON endpoint.
The grounding validator must finish before any text is released. Safety-critical answers and
abstentions are delivered as a complete object. Disable the flag to use JSON for all answers.
