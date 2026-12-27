import type { Metadata } from 'next';
import Link from 'next/link';

import s from './landing.module.css';

export const metadata: Metadata = {
  title: 'IKIP | AI maintenance intelligence for industrial teams',
  description:
    'Help reduce equipment downtime. Ask IKIP about a fault code or equipment model and check the answer against the exact page in your service manual.',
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
            <a className={`${s.navLink} ${s.navLinksText}`} href="#roadmap">
              Roadmap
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
            <span className={s.eyebrow}>For industrial maintenance teams</span>
            <h1 className={s.h1}>
              Reduce equipment <em>downtime</em> with AI-powered maintenance intelligence.
            </h1>
            <p className={s.lede}>
              When a machine stops, ask IKIP about the fault code and model. Get an answer from your
              manuals and open the exact page to check it. If the evidence falls short, IKIP says
              so.
            </p>
            <div className={s.ctaRow}>
              <Link className={`${s.btn} ${s.btnPrimary}`} href="/access">
                Open the app
              </Link>
              <Link className={`${s.btn} ${s.btnGhost}`} href="/register">
                Registration options
              </Link>
            </div>
            <p className={s.trustLine}>
              <Icon path={<path d="M20 6 9 17l-5-5" />} />
              Single sign-on · Private workspace for each organization
            </p>
          </div>

          {/* answer-card mock */}
          <aside className={s.mock} aria-label="Example troubleshooting conversation">
            <div className={s.mockBar}>Example · Compressor diagnostics</div>
            <div className={s.mockBody}>
              <p className={s.ask}>
                <b>ask ›</b> What does fault code E42 mean on the HX-200 compressor?
              </p>
              <p className={s.answer}>
                The HX-200 manual lists <strong>E42</strong> as a discharge pressure sensor fault.
                The diagnostic table is on page 37.
              </p>
              <span className={s.cite}>
                <Icon
                  path={<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />}
                />
                HX-200 Service Manual · Rev 9 · p. 37
              </span>
              <span className={s.cite}>§ Diagnostics</span>
              <div className={s.followUp}>
                <p className={s.ask}>
                  <b>ask ›</b> Does that code mean the same thing on the HX-220?
                </p>
                <p className={s.answer}>
                  I couldn’t find an HX-220 fault table in your manuals. I can’t confirm what E42
                  means for that model.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* features */}
      <section id="features" className={`${s.section}`}>
        <div className={s.container}>
          <p className={s.kicker}>Available today</p>
          <h2 className={s.h2}>Find the right manual while the line is down</h2>
          <p className={s.sectionLede}>
            Search across your technical PDFs by equipment model, fault code or procedure. Check the
            revision and share the source with the next shift.
          </p>
          <div className={s.grid}>
            {[
              {
                title: 'Check the source',
                text: 'Every answer links to the exact document, revision and page. If the docs do not cover it, IKIP abstains instead of guessing.',
                icon: (
                  <path d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 0 0 1.946-.806 3.42 3.42 0 0 1 4.438 0 3.42 3.42 0 0 0 1.946.806 3.42 3.42 0 0 1 3.138 3.138 3.42 3.42 0 0 0 .806 1.946 3.42 3.42 0 0 1 0 4.438 3.42 3.42 0 0 0-.806 1.946 3.42 3.42 0 0 1-3.138 3.138 3.42 3.42 0 0 0-1.946.806 3.42 3.42 0 0 1-4.438 0 3.42 3.42 0 0 0-1.946-.806 3.42 3.42 0 0 1-3.138-3.138 3.42 3.42 0 0 0-.806-1.946 3.42 3.42 0 0 1 0-4.438 3.42 3.42 0 0 0 .806-1.946 3.42 3.42 0 0 1 3.138-3.138z" />
                ),
              },
              {
                title: 'Separate workspaces',
                text: 'Each organization manages its own users, roles and document library.',
                icon: <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-3M9 9v.01M9 12v.01M9 15v.01" />,
              },
              {
                title: 'Search scanned manuals',
                text: 'Upload technical PDFs, including scans. IKIP reads the text and keeps track of document revisions.',
                icon: (
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5z" />
                ),
              },
              {
                title: 'Control access',
                text: 'Assign roles to technicians and managers, then review changes in the audit log.',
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
          <h2 className={s.h2}>From fault code to source page</h2>
          <p className={s.sectionLede}>
            Here’s how a maintenance team can use IKIP during a breakdown.
          </p>
          <div className={s.steps}>
            {[
              {
                n: '01',
                t: 'Add your manuals',
                d: 'Upload the service manual and associate it with the equipment in your library.',
              },
              {
                n: '02',
                t: 'Ask in plain language',
                d: 'Enter the code on the display and the model on the nameplate. Select a revision if needed.',
              },
              {
                n: '03',
                t: 'Verify the answer',
                d: 'Open the citation and check the relevant passage against the equipment in front of you.',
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

      <section id="roadmap" aria-labelledby="roadmap-heading" className={s.section}>
        <div className={s.container}>
          <p className={s.kicker}>Roadmap · Planned features</p>
          <h2 id="roadmap-heading" className={s.h2}>
            What did we fix the last time this machine stopped?
          </h2>
          <p className={s.sectionLede}>
            Today, IKIP searches your manuals. Next, we plan to connect those instructions with the
            experience of your technicians and the cost of each stoppage.
          </p>
          <div className={s.grid}>
            {[
              [
                'Revision conflicts',
                'Flag conflicting instructions across manual revisions and show both passages for review.',
              ],
              [
                'Machine profiles',
                'Use serial numbers and configurations to identify which guidance applies to each machine.',
              ],
              [
                'Repair history',
                'Turn reviewed intervention reports into searchable records of symptoms, causes and fixes.',
              ],
              [
                'Downtime and cost',
                'Track repair time, first-time fixes and time spent finding information. Compare downtime costs with a baseline to estimate savings.',
              ],
            ].map(([title, text]) => (
              <article key={title} className={s.step}>
                <span className={s.stepNum}>Planned</span>
                <h3 className={s.stepTitle}>{title}</h3>
                <p className={s.stepText}>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* trust / security */}
      <section id="trust" className={s.section}>
        <div className={s.container}>
          <p className={s.kicker}>Security &amp; governance</p>
          <h2 className={s.h2}>Your organization controls access</h2>
          <p className={s.sectionLede}>
            Your team signs in with its existing identity provider. IKIP checks each request against
            the user’s organization and role.
          </p>
          <div className={s.trustGrid}>
            {[
              {
                t: 'Single sign-on',
                d: 'Use your own SSO account. Your administrator grants access.',
                icon: <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />,
              },
              {
                t: 'Per-tenant isolation',
                d: 'Searches stay within your organization’s library.',
                icon: <path d="M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z" />,
              },
              {
                t: 'Audit trail',
                d: 'Review who made administrative changes and when.',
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
          <h2 className={s.h2}>Start with a fault code you know</h2>
          <p className={s.sectionLede}>
            Open your workspace, ask about a familiar machine and check the cited page in your
            manual.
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
        <span>Industrial Knowledge Intelligence Platform</span>
      </footer>
    </div>
  );
}
