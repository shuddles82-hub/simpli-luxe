import Footer from '@/components/Footer';
import { getPortfolioContent } from '@/lib/content';
import { SOCIAL_LINKS } from '@/lib/social';

export const revalidate = 600;

const DESCRIPTION =
  'Simpli Luxe Studio: polished, real-life UGC for fashion, beauty, home and wellness brands, by Staci Huddleston.';

export const metadata = {
  title: 'Simpli Luxe Studio · UGC Portfolio',
  description: DESCRIPTION,
  openGraph: { title: 'Simpli Luxe Studio · UGC Portfolio', description: DESCRIPTION },
  // Shared by direct link with brands only, so keep it out of search results.
  robots: { index: false, follow: false },
};

// Matches the Category options in the Portfolio Pipeline table.
const CATEGORIES = [
  { name: 'Fashion, styling and workwear', note: 'Outfit formulas, try-ons and desk-to-dinner styling.' },
  { name: 'Beauty, skincare and self-care', note: 'Routines, textures and honest first impressions.' },
  { name: 'Home, rituals and entertaining', note: 'Cozy corners, table settings and everyday rituals.' },
  { name: 'Mocktails, wellness and planners', note: 'Recipes, resets and slow, intentional mornings.' },
];

// Matches the Deliverable options. Rates are shared by email only.
const DELIVERABLES = [
  'UGC video, 15 to 30 seconds',
  'UGC video, 45 to 60 seconds',
  'Voiceover video',
  'Lifestyle photo set',
  'Product photo set',
];

const CONTACT_EMAIL = SOCIAL_LINKS.Email.replace('mailto:', '');
const CONTACT_HREF = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('UGC inquiry for Simpli Luxe Studio')}`;

export default async function StudioPage() {
  const pieces = await getPortfolioContent();

  return (
    <div className="st-page">
      <div className="st-top">
        <img src="/logo.png" alt="Simpli Luxe" className="st-logo" />
      </div>
      <div className="ph2" style={{ minHeight: 'auto', padding: '64px 24px 52px' }}>
        <div className="pi">
          <div className="p-ey">Simpli Luxe Studio · UGC</div>
          <h1 className="p-title">
            Real life, <em>beautifully told.</em>
          </h1>
          <p className="p-sub">Content by Staci Huddleston</p>
          <div className="p-div" />
          <p className="p-desc">
            Polished, real-life content for fashion, beauty, home and wellness brands. Every
            video comes with two hooks, ready to test, and is shot the way your customer actually
            lives: warm, calm and a little elevated.
          </p>
          <a href={CONTACT_HREF} className="hcta">
            Request the Rate Card
          </a>
        </div>
      </div>

      <section className="st-sec">
        <div className="st-ey">The Work</div>
        <h2 className="st-h">Portfolio</h2>
        {pieces.length === 0 ? (
          <p className="st-empty">
            New pieces are being filmed now. Write to me for recent samples in the meantime.
          </p>
        ) : (
          <div className="st-grid">
            {pieces.map((p) => (
              <article key={p.id} className="st-card">
                {p.embedUrl ? (
                  <div className="st-frame">
                    <iframe
                      src={p.embedUrl}
                      title={p.title || 'Portfolio video'}
                      loading="lazy"
                      allow="encrypted-media; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : null}
                <div className="st-meta">
                  {p.category ? <div className="st-cat">{p.category}</div> : null}
                  {p.title ? <h3 className="st-title">{p.title}</h3> : null}
                  {p.brand || p.deliverable ? (
                    <p className="st-detail">{[p.brand, p.deliverable].filter(Boolean).join(' · ')}</p>
                  ) : null}
                  <a href={p.link} className="st-link" target="_blank" rel="noreferrer">
                    {p.platform ? `Watch on ${p.platform}` : 'Watch'}
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="st-sec st-alt">
        <div className="st-ey">What I Create</div>
        <h2 className="st-h">Categories</h2>
        <div className="st-cats">
          {CATEGORIES.map((c) => (
            <div key={c.name} className="st-catcard">
              <div className="st-catname">{c.name}</div>
              <p className="st-catnote">{c.note}</p>
            </div>
          ))}
        </div>
        <h2 className="st-h" style={{ marginTop: 40 }}>
          Deliverables
        </h2>
        <ul className="st-list">
          {DELIVERABLES.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </section>

      <section className="st-sec st-contact">
        <h2 className="st-h">Let&apos;s create together</h2>
        <p className="st-empty">
          Tell me about your product and I&apos;ll send the 2026 rate card with an idea or two.
        </p>
        <a href={CONTACT_HREF} className="hcta">
          Email Staci
        </a>
        <p className="st-mail">{CONTACT_EMAIL}</p>
      </section>

      <Footer series="Simpli Luxe Studio" links={['Instagram', 'TikTok']} />
    </div>
  );
}
