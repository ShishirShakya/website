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
for (const url of ['/cv.pdf', '/files/MessyData.xlsx', '/files/ShakyaMetricData.xlsx', '/404.html', '/sitemap.xml', '/robots.txt']) {
  if (!fileFor(url)) errors.push(`Missing ${url}`);
}
for (const n of notes) {
  const doc = html(fileFor(noteUrl(n.slug)));
  if (n.publication.doi && !doc.includes(`https://doi.org/${n.publication.doi}`)) errors.push(`${n.slug}: missing DOI`);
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
