// Personal invite links: join.tuneboxed.com/<username>
//
//   GET /i/:username            the invite page (also /:username on the join. host)
//   GET /invite/:username.png   the card a chat app shows as the link preview
//
// The page cannot hand the inviter's name to the App Store, so "Accept" copies it and the
// app offers to paste it after sign-up. With the app already installed, the page opens it
// straight on the invite.

const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const APP_STORE = 'https://apps.apple.com/us/app/tuneboxed/id6747647968';
const CARD = { width: 920, height: 1094 };
const KEEP_MS = 10 * 60 * 1000;
const MOST_PHOTO_BYTES = 4 * 1024 * 1024;

const fontFiles = ['ArchivoBlack-Regular.ttf', 'Poppins-SemiBold.ttf'].map((name) => path.join(__dirname, 'fonts', name));
const logo = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, 'assets', 'logo.png')).toString('base64')}`;

const escapeXml = (value) => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

// The card fonts cover Latin text only; anything else would draw as empty boxes.
const drawable = (text) => String(text).replace(/[^\u0020-\u024f\u2018-\u201d]/g, '').replace(/\s+/g, ' ').trim();

function shorten(text, most) {
  return text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text;
}

function cardSvg({ name, photo }) {
  const shown = escapeXml(shorten(drawable(name) || 'A friend', 18));
  // Archivo Black runs about 0.68 em per letter; long names shrink to stay inside the card.
  const size = Math.round(Math.min(76, 700 / (shown.length * 0.68)));
  const pill = Math.max(360, shown.length * size * 0.68 + 120);
  const cx = CARD.width / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CARD.width}" height="${CARD.height}" viewBox="0 0 ${CARD.width} ${CARD.height}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="42%" r="62%">
      <stop offset="0" stop-color="#ff7a1a" stop-opacity="0.95"/>
      <stop offset="0.55" stop-color="#7a2c08" stop-opacity="0.9"/>
      <stop offset="1" stop-color="#0d0a08"/>
    </radialGradient>
    <clipPath id="face"><circle cx="${cx}" cy="420" r="262"/></clipPath>
  </defs>
  <rect width="${CARD.width}" height="${CARD.height}" rx="72" fill="#0d0a08"/>
  <rect width="${CARD.width}" height="${CARD.height}" rx="72" fill="url(#glow)"/>
  <circle cx="${cx}" cy="420" r="274" fill="#ffffff" fill-opacity="0.92"/>
  <circle cx="${cx}" cy="420" r="262" fill="#1a1411"/>
  <image x="${cx - 262}" y="158" width="524" height="524" preserveAspectRatio="xMidYMid slice" clip-path="url(#face)" xlink:href="${photo || logo}"/>
  <circle cx="820" cy="96" r="58" fill="#ff3b30"/>
  <text x="820" y="122" text-anchor="middle" font-family="Archivo Black" font-size="76" fill="#ffffff">1</text>
  <rect x="${cx - pill / 2}" y="640" width="${pill}" height="132" rx="54" fill="#fbf8f2"/>
  <text x="${cx}" y="${706 + Math.round(size * 0.35)}" text-anchor="middle" font-family="Archivo Black" font-size="${size}" fill="#14110f">${shown}</text>
  <text x="${cx}" y="858" text-anchor="middle" font-family="Poppins" font-weight="600" font-size="46" fill="#ffffff">gave you an invite to TuneBoxed</text>
  <rect x="56" y="930" width="808" height="124" rx="62" fill="#ff7a1a"/>
  <text x="${cx}" y="1009" text-anchor="middle" font-family="Poppins" font-weight="600" font-size="50" fill="#14110f">accept</text>
</svg>`;
}

function cardPng(details) {
  return new Resvg(cardSvg(details), {
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Poppins' },
    fitTo: { mode: 'width', value: CARD.width }
  }).render().asPng();
}

function invitePage({ username, name, base, link }) {
  const safeName = escapeXml(name);
  const safeUser = escapeXml(username);
  const image = `${base}/invite/${encodeURIComponent(username)}.png`;
  const title = `${safeName} got you in`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0d0a08">
<title>${title}</title>
<meta name="description" content="Tap to accept your TuneBoxed invite">
<meta property="og:title" content="${title}">
<meta property="og:description" content="Tap to accept your TuneBoxed invite">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TuneBoxed">
<meta property="og:url" content="${escapeXml(link)}">
<meta property="og:image" content="${escapeXml(image)}">
<meta property="og:image:width" content="${CARD.width}">
<meta property="og:image:height" content="${CARD.height}">
<meta property="og:image:alt" content="${title}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:image" content="${escapeXml(image)}">
<meta name="apple-itunes-app" content="app-id=6747647968, app-argument=tuneboxed://invite?code=${encodeURIComponent(username)}">
<link rel="icon" href="https://tuneboxed.com/favicon.ico">
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; min-height: 100%; background: #0d0a08; color: #fff;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
  main { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 22px; padding: 28px 22px calc(28px + env(safe-area-inset-bottom)); text-align: center;
    background: radial-gradient(120% 70% at 50% 30%, rgba(255,122,26,.55), rgba(122,44,8,.35) 45%, #0d0a08 78%); }
  .eyebrow { font-size: 13px; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; color: rgba(255,255,255,.7); }
  h1 { margin: 0; font-size: 34px; line-height: 1.08; font-weight: 800; letter-spacing: -.5px; }
  .card { width: min(300px, 78vw); height: auto; border-radius: 26px; display: block;
    box-shadow: 0 24px 60px rgba(255,122,26,.35), 0 8px 24px rgba(0,0,0,.5);
    animation: rise .7s cubic-bezier(.2,.9,.2,1) both; }
  @keyframes rise { from { opacity: 0; transform: translateY(26px) scale(.94) rotate(-3deg); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
  .accept { appearance: none; border: 0; width: min(340px, 86vw); padding: 17px 20px; border-radius: 999px;
    background: #ff7a1a; color: #14110f; font-size: 18px; font-weight: 800; cursor: pointer; text-decoration: none; display: block; }
  .accept:active { transform: scale(.98); }
  .code { font-size: 14px; color: rgba(255,255,255,.72); line-height: 1.45; max-width: 320px; }
  .code b { color: #fff; }
  .open { font-size: 14px; font-weight: 600; color: rgba(255,255,255,.8); }
</style>
</head>
<body>
<main>
  <div class="eyebrow">${safeName} got you in</div>
  <h1>You’re invited to TuneBoxed</h1>
  <a class="js-accept" href="${APP_STORE}"><img class="card" src="${escapeXml(image)}" width="${CARD.width / 2}" height="${CARD.height / 2}" alt="${title}"></a>
  <a class="accept js-accept" href="${APP_STORE}">Accept invite</a>
  <div class="code">After you sign up, TuneBoxed asks who invited you. Enter <b>${safeUser}</b> so they get credit.</div>
  <a class="open" href="tuneboxed://invite?code=${encodeURIComponent(username)}">Already have TuneBoxed? Open the app</a>
</main>
<script>
  document.querySelectorAll('.js-accept').forEach(function (link) {
    link.addEventListener('click', function () {
      try { navigator.clipboard && navigator.clipboard.writeText(${JSON.stringify(username)}); } catch (e) {}
    });
  });
</script>
</body>
</html>`;
}

function mountInvites(app, { findUserByUsername, supabaseRequest, supabaseUrl, rateLimit, normalizeUsername }) {
  const people = new Map(); // username -> { at, value: { username, name, photoUrl } | null }
  const cards = new Map();  // username -> { at, png }
  const fresh = (entry) => entry && Date.now() - entry.at < KEEP_MS;

  async function person(raw) {
    const username = normalizeUsername(raw);
    if (!username || username.length > 40 || !/^[a-z0-9._-]+$/.test(username)) return null;
    const cached = people.get(username);
    if (fresh(cached)) return cached.value;
    const user = await findUserByUsername(username);
    let value = null;
    if (user) {
      const first = drawable(user.fields?.firstName?.value || '');
      let photoUrl = null;
      try {
        const rows = await supabaseRequest(`user_avatars?username=eq.${encodeURIComponent(username)}&select=photo_url&limit=1`);
        const found = rows?.[0]?.photo_url;
        if (typeof found === 'string' && found.startsWith(`${supabaseUrl}/storage/v1/object/public/`)) photoUrl = found;
      } catch (error) {
        console.error('⚠️ Invite photo lookup failed:', error.message);
      }
      value = { username, name: first || username, photoUrl };
    }
    if (people.size > 5000) people.clear();
    people.set(username, { at: Date.now(), value });
    return value;
  }

  async function photoData(url) {
    if (!url) return null;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return null;
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > MOST_PHOTO_BYTES) return null;
      const type = bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg'
        : bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'image/png' : null;
      return type ? `data:${type};base64,${bytes.toString('base64')}` : null;
    } catch {
      return null;
    }
  }

  const addresses = (req, username) => {
    const base = `${req.protocol}://${req.get('host')}`;
    return { base, link: `${base}${req.hostname.startsWith('join.') ? '' : '/i'}/${encodeURIComponent(username)}` };
  };

  async function page(req, res) {
    try {
      const found = await person(req.params.username);
      if (!found) return res.redirect(302, 'https://tuneboxed.com');
      res.set('Cache-Control', 'public, max-age=300');
      res.type('html').send(invitePage({ ...found, ...addresses(req, found.username) }));
    } catch (error) {
      console.error('❌ Invite page failed:', error.message);
      res.redirect(302, 'https://tuneboxed.com');
    }
  }

  app.get('/invite/:file', rateLimit('invite-card', 120, 60 * 1000), async (req, res) => {
    const match = /^(.+)\.png$/.exec(req.params.file);
    if (!match) return res.status(404).end();
    try {
      const found = await person(match[1]);
      if (!found) return res.status(404).end();
      let card = cards.get(found.username);
      if (!fresh(card)) {
        card = { at: Date.now(), png: cardPng({ name: found.name, photo: await photoData(found.photoUrl) }) };
        if (cards.size > 500) cards.clear();
        cards.set(found.username, card);
      }
      res.set('Cache-Control', 'public, max-age=600');
      res.type('png').send(card.png);
    } catch (error) {
      console.error('❌ Invite card failed:', error.message);
      res.status(502).end();
    }
  });

  app.get('/i/:username', rateLimit('invite-page', 120, 60 * 1000), page);
  // join.tuneboxed.com/<username>; every other host keeps its own single-segment paths.
  app.get('/:username', rateLimit('invite-page', 120, 60 * 1000), (req, res, next) =>
    (req.hostname.startsWith('join.') && req.params.username !== 'health' ? page(req, res) : next()));
  app.get('/', (req, res, next) => (req.hostname.startsWith('join.') ? res.redirect(302, 'https://tuneboxed.com') : next()));
}

module.exports = { mountInvites, cardSvg, cardPng, invitePage };
