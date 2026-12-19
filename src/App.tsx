import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, Link, Navigate, useLocation, useParams } from 'react-router-dom';
import './App.css';
import tuneboxedLogo from './assets/tuneboxed-battle-logo.png';
import { trackPageView } from './lib/analytics';
import BattleEntry from './battle/BattleEntry';
import FightDemo from './battle/ui/FightDemo';
import Rules from './pages/Rules';
import SongBattle from './pages/SongBattle';
import Faq from './pages/Faq';
import Streamers from './pages/Streamers';
import About from './pages/About';
import Winners from './pages/Winners';
import HowToPlayPage from './pages/HowToPlayPage';
import Stats from './components/Stats';
import HeroTitle, { type HeroTitleHandle } from './components/HeroTitle';
import HeroFight from './components/HeroFight';
import BoxerBuilder from './components/BoxerBuilder';
import TiltCard from './components/TiltCard';
import WhenNear from './components/WhenNear';
import { CONTENT_PAGES, CONTACT_EMAIL } from './pages/PageLayout';
import LanguagePicker from './i18n/LanguagePicker';
import { useCopy } from './i18n/LanguageContext';
import './battle/battle.css';
import './pages/pages.css';
import './styles/ring.css';
import './styles/glass.css';
import jabShot from './assets/ring/shot_jab.webp';
import comboShot from './assets/ring/shot_combo.webp';
import koShot from './assets/ring/shot_ko.webp';

// Pages most visitors never open load on demand, so the home page is not
// waiting on their code (or the 3D engine the room pages pull in).
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const PasswordReset = lazy(() => import('./pages/PasswordReset'));
const BattleHome = lazy(() => import('./pages/BattleHome'));
const BattleRoom = lazy(() => import('./pages/BattleRoom'));
const BattleTV = lazy(() => import('./pages/BattleTV'));
const DailyFightRoom = lazy(() => import('./pages/DailyFightRoom'));
const SharedSong = lazy(() => import('./pages/SharedSong'));

const APP_STORE_URL = 'https://apps.apple.com/us/app/tuneboxed/id6747647968';

/** Frames from the fight itself, one per entry in `copy.home.points`. Sharing a code has nothing to show. */
const POINT_SHOTS = [jabShot, comboShot, koShot, null];

function MainWebsite() {
  const [isAdminVisible, setIsAdminVisible] = useState(false);
  const title = useRef<HeroTitleHandle>(null);
  const copy = useCopy();
  const { nav, home } = copy;

  useEffect(() => {
    void trackPageView('home');
  }, []);

  useEffect(() => {
    // English is kept in step with ROUTES in scripts/seo.mjs, which is what
    // the prerendered HTML and the sitemap are built from.
    document.title = home.title;
  }, [home.title]);

  // Admin access with Alt+Shift+A+T
  useEffect(() => {
    let keysPressed: string[] = [];

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey) {
        const key = e.key.toUpperCase();
        keysPressed.push(key);

        if (keysPressed.includes('A') && keysPressed.includes('T')) {
          const aIndex = keysPressed.lastIndexOf('A');
          const tIndex = keysPressed.lastIndexOf('T');

          if (tIndex > aIndex) {
            keysPressed = [];
            setIsAdminVisible(prevState => !prevState);
          }
        }

        if (keysPressed.length > 10) {
          keysPressed = keysPressed.slice(-10);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!e.altKey || !e.shiftKey) {
        keysPressed = [];
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  if (isAdminVisible) {
    return (
      <div className="App">
        <nav className="nav-menu">
          <a href="/" className="nav-logo">
            <img src={tuneboxedLogo} alt="TuneBoxed" className="nav-logo-image" />
          </a>
          <div className="nav-links">
            <button className="nav-link nav-link--plain" onClick={() => setIsAdminVisible(false)}>
              {nav.backToSite}
            </button>
          </div>
        </nav>
        <Suspense fallback={null}>
          <AdminDashboard />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="App">
      <nav className="nav-menu">
        <a href="/" className="nav-logo">
          <img src={tuneboxedLogo} alt="TuneBoxed" className="nav-logo-image" />
        </a>
        <div className="nav-links">
          <nav className="nav-sitelinks" aria-label="TuneBoxed">
            {CONTENT_PAGES.map((p) => (
              <Link key={p.path} to={p.path} className="nav-link">
                {nav[p.key]}
              </Link>
            ))}
          </nav>
          <LanguagePicker />
          <a
            href={APP_STORE_URL}
            className="app-store-btn app-store-btn--nav"
            target="_blank"
            rel="noopener noreferrer"
          >
            {nav.appStore}
          </a>
        </div>
      </nav>

      <main className="home">
        <section className="hero">
          <div className="hero__pitch">
            <HeroTitle ref={title} lead={home.headline} punch={home.headlineEm} />
            <p className="hero__lede">{home.lede}</p>
            <div className="battle battle--embedded ring-form">
              <BattleEntry showIntro={false} />
            </div>
          </div>
          <HeroFight title={title} />
        </section>

        <BoxerBuilder />

        <section className="moves">
          <header className="moves__head">
            <h2>{home.howTitle}</h2>
            <p>{home.howSub}</p>
          </header>
          <ol className="moves__list">
            {home.points.map((pt, n) => (
              <li key={pt.title}>
                {POINT_SHOTS[n] && <img src={POINT_SHOTS[n]!} alt="" width={1200} height={675} loading="lazy" />}
                <h3>{pt.title}</h3>
                <p>{pt.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* The real BoxingMatch, not a picture of one, so the pitch cannot
            promise something the game does not do. */}
        <section className="live">
          <div className="live__head">
            <h2>{home.ringTag}</h2>
            <p>{home.sub}</p>
          </div>
          <WhenNear>
            <TiltCard deg={2}>
              <FightDemo />
            </TiltCard>
          </WhenNear>
        </section>

        <section className="closing">
          <Stats />
          <div className="closing__cta">
            <Link to="/battle" className="app-store-btn">
              {nav.startBattle}
            </Link>
            <Link to="/how-to-play" className="text-link">
              {nav.howToPlay}
            </Link>
            <Link to="/streamers" className="text-link">
              {home.streamersLink}
            </Link>
          </div>
        </section>
      </main>

      <div>
        <footer className="page-footer">
          {/* Same list the sitemap is built from, so every content page is
              reachable by a crawler from the home page. */}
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

/**
 * Jump to the top on every route change.
 *
 * The homepage nav is `position: fixed`, so a leftover scroll is invisible
 * there. Content pages pin their nav in the document flow, so arriving at
 * /rules still scrolled to where the footer was leaves the bar off-screen
 * and no way back. `behavior: 'auto'` also overrides the site-wide smooth
 * scroll, which would otherwise animate the jump and leave the nav missing
 * for a beat.
 */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function OverlayRedirect() {
  const { code = '' } = useParams<{ code: string }>();
  return <Navigate to={`/tv/${code}`} replace />;
}

function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={null}>
      <Routes>
      <Route path="/reset-password" element={<PasswordReset />} />
      {/* /join/:code is the shareable form a streamer reads out on air. */}
      <Route path="/join/:code" element={<BattleHome />} />
      <Route path="/battle" element={<BattleHome />} />
      <Route path="/battle/:code" element={<BattleRoom />} />
      {/* The board an audience watches: shared as a tab, or added as a browser
          source. Takes no session, so it can never occupy a player slot. */}
      <Route path="/tv/:code" element={<BattleTV />} />
      {/* The app's nightly fight, replayed for a streamer to start on air. */}
      <Route path="/fight" element={<DailyFightRoom />} />
      {/* A song shared from the app. The details ride in the query string. */}
      <Route path="/s/:postId" element={<SharedSong />} />
      {/* The transparent overlay this replaced. Anyone who already pasted an
          /overlay URL into OBS keeps working rather than getting the site. */}
      <Route path="/overlay/:code" element={<OverlayRedirect />} />
      {/* Content routes. scripts/prerender.mjs emits a real HTML file for each
          of these, so they return 200 and can be indexed rather than being
          served by GitHub's 404 handler. Keep the two lists in step. */}
      <Route path="/how-to-play" element={<HowToPlayPage />} />
      <Route path="/song-battle" element={<SongBattle />} />
      <Route path="/rules" element={<Rules />} />
      <Route path="/faq" element={<Faq />} />
      <Route path="/streamers" element={<Streamers />} />
      <Route path="/about" element={<About />} />
      <Route path="/winners" element={<Winners />} />
      <Route path="/*" element={<MainWebsite />} />
    </Routes>
      </Suspense>
    </>
  );
}

export default App;
