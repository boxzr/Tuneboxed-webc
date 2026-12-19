import { Children, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import logo from '../assets/tuneboxed-battle-logo.png';
import Reveal, { MOTION } from '../components/Reveal';
import LanguagePicker from '../i18n/LanguagePicker';
import { useCopy } from '../i18n/LanguageContext';
import './pages.css';
import '../styles/ring.css';
import rulesArt from '../assets/ring/page_rules.webp';
import faqArt from '../assets/ring/page_faq.webp';
import streamersArt from '../assets/ring/page_streamers.webp';
import winnersArt from '../assets/ring/page_winners.webp';
import aboutArt from '../assets/ring/page_about.webp';
import songArt from '../assets/ring/page_song.webp';

/** A frame of the fight itself beside each page's title. */
const PAGE_ART: Record<string, string> = {
  '/rules': rulesArt,
  '/faq': faqArt,
  '/streamers': streamersArt,
  '/winners': winnersArt,
  '/about': aboutArt,
  '/song-battle': songArt,
};

export const APP_STORE_URL = 'https://apps.apple.com/us/app/tuneboxed/id6747647968';
export const CONTACT_EMAIL = 'jonah@tuneboxed.com';

/** Every content route, in the order they appear in the footer and sitemap. Labels come from `copy.nav`. */
export const CONTENT_PAGES = [
  { path: '/battle', key: 'play' },
  { path: '/how-to-play', key: 'howToPlay' },
  { path: '/song-battle', key: 'songBattle' },
  { path: '/rules', key: 'rules' },
  { path: '/faq', key: 'faq' },
  { path: '/streamers', key: 'streamers' },
  { path: '/winners', key: 'winners' },
  { path: '/about', key: 'about' },
] as const;

const headItem = {
  hidden: { opacity: 0, y: MOTION.rise },
  shown: { opacity: 1, y: 0 },
};
const headTransition = { duration: MOTION.duration, ease: MOTION.easeOut };

/**
 * Chrome shared by the content pages.
 *
 * Sets the document title and meta description on mount as well as at
 * prerender time. The prerendered HTML is what search engines read, but a
 * visitor moving between routes in the SPA never reloads, so without this the
 * tab would keep the title of whichever page they landed on first.
 */
export default function PageLayout({
  title,
  description,
  heading,
  intro,
  wide = false,
  children,
}: {
  title: string;
  description: string;
  /** Left out by a page that draws its own heading. */
  heading?: string;
  intro?: string;
  /** A page built around the ring rather than a column of text. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const nav = useCopy().nav;
  const art = PAGE_ART[useLocation().pathname.replace(/\/$/, '')];

  useEffect(() => {
    document.title = title;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', description);
  }, [title, description]);

  return (
    <div className={`page${wide ? ' page--wide' : ''}`}>
      <nav className="page-nav">
        <Link to="/" className="page-nav-logo">
          <img src={logo} alt="TuneBoxed" />
        </Link>
        <div className="page-nav-links">
          <nav className="page-nav-sitelinks" aria-label="TuneBoxed">
            {CONTENT_PAGES.filter((p) => p.path !== '/battle').map((p) => (
              <Link key={p.path} to={p.path}>
                {nav[p.key]}
              </Link>
            ))}
          </nav>
          <LanguagePicker />
          <Link to="/battle" className="page-nav-cta">
            {nav.startBattle}
          </Link>
        </div>
      </nav>

      {/* Heading and intro are above the fold, so they arrive on mount. */}
        {heading && (
        <header className="page-head">
        <motion.div
          className="page-head__text"
          initial={reduced ? undefined : 'hidden'}
          animate={reduced ? undefined : 'shown'}
          variants={{ hidden: {}, shown: { transition: { staggerChildren: MOTION.stagger } } }}
        >
          <motion.h1 className="page-title" variants={headItem} transition={headTransition}>
            {heading}
          </motion.h1>
          {intro && (
            <motion.p className="page-intro" variants={headItem} transition={headTransition}>
              {intro}
            </motion.p>
          )}
        </motion.div>
        {art && <img className="page-head__art" src={art} alt="" width={1600} height={900} />}
        </header>
        )}

      <main className={`page-main${wide ? ' page-main--wide' : ''}`}>
        {/* Each page hands over its sections as separate children, so revealing
            them one at a time here means no page has to wire up its own motion.
            Wrapping rather than cloning keeps this working whatever a child is,
            including plain strings and fragments. */}
        {Children.map(children, (child, i) => (
          <Reveal key={i}>{child}</Reveal>
        ))}
      </main>

      <div>
        <footer className="page-footer">
          <nav className="page-footer-links">
            {CONTENT_PAGES.map((p) => (
              <Link key={p.path} to={p.path}>
                {nav[p.key]}
              </Link>
            ))}
            <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">
              {nav.iosApp}
            </a>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </nav>
          <p>Aura Brand LLC © {new Date().getFullYear()}</p>
        </footer>
      </div>
    </div>
  );
}
