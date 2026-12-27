// Compares each publication DOI with Crossref on title, year, and author order.
import { publications } from '../src/lib/content.mjs';

const norm = (s) => s.normalize('NFKD').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').toLowerCase().replace(/[^a-z0-9]/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function lookup(doi) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {
      headers: { 'User-Agent': 'shishirshakya.github.io publication check' },
      signal: AbortSignal.timeout(30000),
    }).catch(() => null);
    if (res?.ok) return (await res.json()).message;
    if (res?.status === 404) return null;
    await sleep(1500 * (i + 1));
  }
  throw new Error(`Crossref unavailable for ${doi}`);
}

function authorsOf(s) {
  return [...s.matchAll(/([^,&]+?),\s*(?:[A-Z]\.\s*)+/g)].map((m) => m[1].replace(/^\s*and\s+/, '').trim());
}

const problems = [];
for (const p of publications.filter((x) => x.doi)) {
  const m = await lookup(p.doi);
  await sleep(200);
  if (!m) {
    problems.push(`${p.id}: DOI ${p.doi} not found in Crossref`);
    continue;
  }
  const found = [];
  const title = m.title?.[0] ?? '';
  const full = m.subtitle?.[0] ? `${title}: ${m.subtitle[0]}` : title;
  if (![title, full].some((t) => norm(t) === norm(p.title))) found.push(`title is "${full}"`);

  const years = ['issued', 'published-print', 'published-online'].map((k) => m[k]?.['date-parts']?.[0]?.[0]).filter(Boolean);
  if (!years.includes(p.year)) found.push(`year is ${[...new Set(years)].join(' or ')}`);

  const theirs = (m.author ?? []).map((a) => a.family ?? a.name ?? '');
  if (p.authors.includes('...')) {
    if (!theirs.some((a) => norm(a) === 'shakya')) found.push('Shakya is not in the author list');
  } else {
    const ours = authorsOf(p.authors);
    const same = ours.length === theirs.length && ours.every((a, i) => norm(a) === norm(theirs[i]) || norm(theirs[i]).includes(norm(a)) || norm(a).includes(norm(theirs[i])));
    if (!same) found.push(`authors are ${theirs.join(', ')}`);
  }
  if (found.length) {
    const line = `${p.id}: Crossref ${found.join('; ')}`;
    if (p.crossref_exception) console.log(`Accepted ${line} (${p.crossref_exception})`);
    else problems.push(line);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('All DOIs match Crossref.');
