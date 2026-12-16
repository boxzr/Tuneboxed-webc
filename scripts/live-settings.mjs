/**
 * Copies the two public Supabase settings out of the live site and into
 * .env.production.local, so a production build talks to the real database.
 *
 * Both are public by design (see .env.example): every visitor's browser
 * already downloads them. The file is gitignored and nothing is printed.
 *
 *   node scripts/live-settings.mjs            write the file
 *   node scripts/live-settings.mjs --check    only say whether they were found
 */
import { writeFileSync } from 'node:fs';

const SITE = 'https://tuneboxed.com/';
const text = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
};

const seen = new Set();
const queue = [...(await text(SITE)).matchAll(/assets\/[\w.-]+\.js/g)].map((m) => m[0]);
let url = null;
let key = null;
while (queue.length && !(url && key)) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  const js = await text(SITE + file);
  url ??= js.match(/https:\/\/[a-z0-9]{20}\.supabase\.co/)?.[0] ?? null;
  for (const [token] of js.matchAll(/eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_publishable_[\w-]+/g)) {
    if (token.startsWith('sb_publishable_')) key ??= token;
    else {
      const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      // Anything but the public role has no business in a browser build.
      if (claims.role === 'anon') key ??= token;
    }
  }
  for (const m of js.matchAll(/assets\/[\w.-]+\.js/g)) queue.push(m[0]);
}

if (!url || !key) {
  console.error('Could not find the live settings. Fill in .env.production.local by hand.');
  process.exit(1);
}
if (process.argv.includes('--check')) {
  console.log('Found both live settings. Nothing written.');
} else {
  writeFileSync('.env.production.local', `VITE_SUPABASE_URL=${url}\nVITE_SUPABASE_ANON_KEY=${key}\n`);
  console.log('Saved the live settings to .env.production.local.');
}
