import type { Metadata } from 'next';
import Link from 'next/link';

import s from './landing.module.css';

export const metadata: Metadata = {
  title: 'IKIP - Industrial Knowledge Intelligence Platform',
  description:
    'Grounded, cited answers from your equipment documentation. A multi-tenant RAG platform for industrial teams - ask in plain language, get answers backed by the exact source passage.',
};

// Inline Lucide-style icons (SVG, not emoji - per the design checklist).
function Icon({ path }: { path: React.ReactNode }): React.JSX.Element {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {path}
    </svg>
  );
}

export default function Landing(): React.JSX.Element {
  return (
    <div className={s.page}>
      {/* nav */}
      <header className={s.nav}>
        <div className={`${s.container} ${s.navInner}`}>
          <Link className={s.brand} href="/">
            <span className={s.brandDot} aria-hidden="true" />
            IKIP
          </Link>
          <nav className={s.navLinks} aria-label="Primary">
            <a className={`${s.navLink} ${s.navLinksText}`} href="#features">
              Platform
            </a>
            <a className={`${s.navLink} ${s.navLinksText}`} href="#how">
              How it works
            </a>
            <a className={`${s.navLink} ${s.navLinksText}`} href="#trust">
              Security
            </a>
            <Link className={`${s.btn} ${s.btnPrimary}`} href="/access">
              Open the app
            </Link>
          </nav>
        </div>
      </header>

      {/* hero */}
      <section className={s.container}>
        <div className={s.hero}>
          <div>
            <span className={s.eyebrow}>Industrial Knowledge Intelligence</span>
            <h1 className={s.h1}>
              Answers from your equipment docs - <em>grounded and cited.</em>
            </h1>
            <p className={s.lede}>
              Ask a question in plain language. IKIP retrieves the exact passage from your technical
              documentation and answers from it - or abstains. No hallucinated manuals.
            </p>
            <div className={s.ctaRow}>
              <Link className={`${s.btn} ${s.btnPrimary}`} href="/access">
                Open the app
              </Link>
              <Link className={`${s.btn} ${s.btnGhost}`} href="/register">
                Register your organization
              </Link>
            </div>
            <p className={s.trustLine}>
              <Icon path={<path d="M20 6 9 17l-5-5" />} />
              SSO sign-in · per-tenant isolation · every answer carries its source
            </p>
          </div>

          {/* answer-card mock */}
          <div className={s.mock} aria-hidden="true">
            <div className={s.mockBar}>
              <span className={s.dot} style={{ background: '#ef4444' }} />
              <span className={s.dot} style={{ background: '#f59e0b' }} />
              <span className={s.dot} style={{ background: '#22c55e' }} />
            </div>
            <div className={s.mockBody}>
              <p className={s.ask}>
                <b>ask ›</b> What does fault code E42 mean on the HX-200 compressor?
              </p>
              <p className={s.answer}>
                Fault <strong>E42</strong> indicates a discharge-pressure sensor fault. Inspect the
                sensor harness, then verify the reading against the service gauge before restart.
              </p>
              <span className={s.cite}>
                <Icon
                  path={<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />}
                />
                HX-200 Service Manual · r-9df54 · p.37
              </span>
              <span className={s.cite}>§ Diagnostics</span>
            </div>
          </div>
        </div>
      </section>

      {/* features */}
      <section id="features" className={`${s.section}`}>
        <div className={s.container}>
          <p className={s.kicker}>Why IKIP</p>
          <h2 className={s.h2}>Built for answers you can trust on the shop floor</h2>
          <p className={s.sectionLede}>
            Retrieval-grounded generation with guardrails - so technicians get precise, sourced
            answers, and the platform stays isolated and auditable per organization.
          </p>
          <div className={s.grid}>
            {[
              {
                title: 'Grounded & cited',
                text: 'Every answer links to the exact document, revision and page. If the docs do not cover it, IKIP abstains instead of guessing.',
                icon: (
                  <path d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 0 0 1.946-.806 3.42 3.42 0 0 1 4.438 0 3.42 3.42 0 0 0 1.946.806 3.42 3.42 0 0 1 3.138 3.138 3.42 3.42 0 0 0 .806 1.946 3.42 3.42 0 0 1 0 4.438 3.42 3.42 0 0 0-.806 1.946 3.42 3.42 0 0 1-3.138 3.138 3.42 3.42 0 0 0-1.946.806 3.42 3.42 0 0 1-4.438 0 3.42 3.42 0 0 0-1.946-.806 3.42 3.42 0 0 1-3.138-3.138 3.42 3.42 0 0 0-.806-1.946 3.42 3.42 0 0 1 0-4.438 3.42 3.42 0 0 0 .806-1.946 3.42 3.42 0 0 1 3.138-3.138z" />
                ),
              },
              {
                title: 'Multi-tenant by design',
                text: 'Each organization is fully isolated - data, users and roles. One user belongs to one org; admins manage their own people.',
                icon: <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-3M9 9v.01M9 12v.01M9 15v.01" />,
              },
              {
                title: 'Your documentation',
                text: 'Ingest PDFs and manuals; IKIP versions, chunks and indexes them with OCR and layout awareness for high-recall retrieval.',
                icon: (
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5z" />
                ),
              },
              {
                title: 'Governed & observable',
                text: 'SSO, role-based access, audited admin actions, PII scrubbing and per-tenant tracing - ready for the enterprise.',
                icon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
              },
            ].map((f) => (
              <article key={f.title} className={s.featureCard}>
                <div className={s.featureIcon}>
                  <Icon path={f.icon} />
                </div>
                <h3 className={s.featureTitle}>{f.title}</h3>
                <p className={s.featureText}>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* how it works */}
      <section id="how" className={s.section}>
        <div className={s.container}>
          <p className={s.kicker}>How it works</p>
          <h2 className={s.h2}>From a pile of manuals to a trusted answer</h2>
          <p className={s.sectionLede}>Three steps, no prompt engineering required.</p>
          <div className={s.steps}>
            {[
              {
                n: '01',
                t: 'Ingest your docs',
                d: 'Upload equipment manuals and technical PDFs. IKIP extracts, versions and indexes them per tenant.',
              },
              {
                n: '02',
                t: 'Ask in plain language',
                d: 'Technicians ask questions the way they speak - by model, fault code, or procedure.',
              },
              {
                n: '03',
                t: 'Get a cited answer',
                d: 'IKIP answers only from retrieved passages and shows the source - or abstains when unsure.',
              },
            ].map((st) => (
              <div key={st.n} className={s.step}>
                <span className={s.stepNum}>{st.n}</span>
                <h3 className={s.stepTitle}>{st.t}</h3>
                <p className={s.stepText}>{st.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* trust / security */}
      <section id="trust" className={s.section}>
        <div className={s.container}>
          <p className={s.kicker}>Security &amp; governance</p>
          <h2 className={s.h2}>Enterprise-ready, tenant-isolated</h2>
          <p className={s.sectionLede}>
            Authentication is SSO; authorization and tenancy live in IKIP, so every request is bound
            to the user&apos;s organization and role.
          </p>
          <div className={s.trustGrid}>
            {[
              {
                t: 'Single sign-on',
                d: 'OIDC login; no shared passwords. Access is granted by your org admin.',
                icon: <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />,
              },
              {
                t: 'Per-tenant isolation',
                d: 'Every query is scoped to your tenant_id - organizations never see each other.',
                icon: <path d="M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z" />,
              },
              {
                t: 'Audited & private',
                d: 'Admin actions are recorded; traces store hashes/IDs, not raw content (PII-safe).',
                icon: <path d="M12 20h9M3 20h4M3 20V4h18v16M8 12h8M8 8h8M8 16h5" />,
              },
            ].map((it) => (
              <div key={it.t} className={s.trustItem}>
                <Icon path={it.icon} />
                <div>
                  <b>{it.t}</b>
                  <span>{it.d}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* final CTA */}
      <section className={s.ctaBand}>
        <div className={s.container}>
          <h2 className={s.h2}>Put your equipment knowledge to work</h2>
          <p className={s.sectionLede}>
            Sign in to your organization and start asking - every answer comes with its source.
          </p>
          <Link className={`${s.btn} ${s.btnPrimary}`} href="/access">
            Open the app
          </Link>
        </div>
      </section>

      <footer className={`${s.container} ${s.footer}`}>
        <span className={s.brand}>
          <span className={s.brandDot} aria-hidden="true" />
          IKIP
        </span>
        <span>Industrial Knowledge Intelligence Platform · grounded, cited, multi-tenant</span>
      </footer>
    </div>
  );
}
