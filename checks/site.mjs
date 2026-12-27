// Checks the built site in dist/ for broken internal links, missing redirects, and missing DOIs.
import fs from 'node:fs';
import path from 'node:path';
import { publications, notes, noteUrl, site } from '../src/lib/content.mjs';

const dist = 'dist';
const errors = [];

const fileFor = (url) => {
  const p = decodeURIComponent(url.split(/[?#]/)[0]);
  const f = path.join(dist, p);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  const idx = path.join(f, 'index.html');
  return fs.existsSync(idx) ? idx : null;
};

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

const pages = walk(dist).filter((f) => f.endsWith('.html') && !f.startsWith(path.join(dist, 'files')));
const cache = new Map();
const html = (f) => cache.get(f) ?? cache.set(f, fs.readFileSync(f, 'utf8')).get(f);

for (const page of pages) {
  const doc = html(page);
  const ids = [...doc.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) errors.push(`${page}: duplicate id ${dup}`);
  if (/:{3,}\{|http:\/\/localhost|pre\.render/.test(doc)) errors.push(`${page}: unconverted content`);
  if (/[\u2013\u2014]/.test(doc)) errors.push(`${page}: contains an en or em dash`);

  const refs = [...doc.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  const refresh = doc.match(/http-equiv="refresh" content="0; url=([^"]+)"/);
  if (refresh) refs.push(refresh[1]);
  for (const ref of refs) {
    if (ref.startsWith('#')) {
      if (ref.length > 1 && !ids.includes(ref.slice(1))) errors.push(`${page}: missing anchor ${ref}`);
      continue;
    }
    const local = ref.startsWith(site.url) ? ref.slice(site.url.length) || '/' : ref;
    if (!local.startsWith('/') || local.startsWith('//')) continue;
    const target = fileFor(local);
    if (!target) {
      errors.push(`${page}: broken link ${ref}`);
      continue;
    }
    const hash = local.split('#')[1];
    if (hash && target.endsWith('.html') && !html(target).includes(`id="${hash}"`)) errors.push(`${page}: missing anchor ${ref}`);
    const audio = local.match(/src=(\/audio\/[^&]+)/);
    if (audio && !fileFor(audio[1])) errors.push(`${page}: missing audio ${audio[1]}`);
  }
}

for (const url of fs.readFileSync('checks/legacy-urls.txt', 'utf8').trim().split('\n')) {
  if (!fileFor(url)) errors.push(`Legacy URL ${url} is gone`);
}
for (const url of ['/cv.pdf', '/build/cv-2e88f2601aed64f2ff6cbc6e0b82cc7d.pdf', '/feed.xml', '/og.png', '/files/MessyData.xlsx', '/files/ShakyaMetricData.xlsx', '/404.html', '/sitemap.xml', '/robots.txt']) {
  if (!fileFor(url)) errors.push(`Missing ${url}`);
}
for (const n of notes) {
  const doc = html(fileFor(noteUrl(n.slug)));
  if (n.publication.doi && !doc.includes(`https://doi.org/${n.publication.doi}`)) errors.push(`${n.slug}: missing DOI`);
  const related = doc.match(/data-related-notes[^>]*>([\s\S]*?)<\/ul>/)?.[1] ?? '';
  if ((related.match(/href="\/policy\/notes\//g) ?? []).length < 2) errors.push(`${n.slug}: fewer than two related notes`);
  if (!doc.includes('data-topic-links')) errors.push(`${n.slug}: missing topic link`);
}

const titles = new Map();
for (const [, loc] of fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const doc = html(fileFor(loc.slice(site.url.length)));
  const title = doc.match(/<title>([^<]*)<\/title>/)?.[1];
  if (titles.has(title)) errors.push(`${loc}: duplicate title`);
  titles.set(title, loc);
  const desc = doc.match(/name="description" content="([^"]*)"/)?.[1] ?? '';
  if (!desc || desc.replace(/&[#a-z0-9]+;/g, '_').length > 160) errors.push(`${loc}: missing or long description`);
  if (!doc.includes(`<link rel="canonical" href="${loc}"`)) errors.push(`${loc}: canonical mismatch`);
  const ld = doc.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  if (!ld) {
    errors.push(`${loc}: missing structured data`);
    continue;
  }
  try {
    const nodes = JSON.parse(ld)['@graph'];
    if (!nodes?.length || nodes.some((x) => !x['@type'])) errors.push(`${loc}: invalid structured data`);
    const note = nodes.find((x) => x['@type'] === 'Article');
    if (note && note.about?.['@type'] !== 'ScholarlyArticle') errors.push(`${loc}: Paper note does not reference its publication`);
  } catch {
    errors.push(`${loc}: unparsable structured data`);
  }
}
for (const page of pages) {
  if (html(page).includes('http-equiv="refresh"') && html(page).includes('noindex')) errors.push(`${page}: redirect is noindex`);
}
for (const p of publications.filter((x) => x.free_pdf)) {
  if (!html(fileFor('/research/')).includes(p.free_pdf.replace(/&/g, '&amp;'))) errors.push(`${p.id}: Free PDF missing from Research`);
}
const research = html(fileFor('/research/'));
for (const p of publications) if (!research.includes(`id="${p.id}"`)) errors.push(`${p.id} missing from Research`);

const thin = notes.filter((n) => !/\d/.test(n.finding));
console.log(`${thin.length} of ${notes.length} Paper notes have no number in the main finding:`);
for (const n of thin) console.log(`  ${n.slug}`);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Checked ${pages.length} HTML files with no errors.`);
