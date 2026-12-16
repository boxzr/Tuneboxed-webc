/**
 * Stops a deploy that would take battle rooms down.
 *
 * A build made with no settings, or with the placeholders used for local
 * previews, looks perfect and cannot open a single room.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const problems = [];
const js = readdirSync('dist/assets').filter((f) => f.endsWith('.js'));
const all = js.map((f) => readFileSync(`dist/assets/${f}`, 'utf8')).join('\n');

if (!/https:\/\/[a-z0-9]{20}\.supabase\.co/.test(all)) {
  problems.push('The build has no real Supabase address. Run: node scripts/live-settings.mjs');
}
if (!/eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_publishable_[\w-]+/.test(all)) {
  problems.push('The build has no Supabase public key. Run: node scripts/live-settings.mjs');
}
if (js.some((f) => f.startsWith('_'))) {
  problems.push('A script name starts with an underscore, which GitHub Pages will not serve.');
}
if (!existsSync('dist/CNAME')) problems.push('dist/CNAME is missing, so tuneboxed.com would stop pointing here.');

if (problems.length) {
  console.error(`Not deploying:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('Build looks safe to deploy.');
