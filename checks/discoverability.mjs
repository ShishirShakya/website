// Reports gaps between the site's publication record and ORCID.
import { publications, workingPapers } from '../src/lib/content.mjs';

const res = await fetch('https://pub.orcid.org/v3.0/0000-0002-6272-6654/works', {
  headers: { Accept: 'application/json' },
  signal: AbortSignal.timeout(30000),
});
if (!res.ok) throw new Error(`ORCID responded ${res.status}`);
const works = (await res.json()).group.map((g) => ({
  title: g['work-summary'][0].title.title.value,
  type: g['work-summary'][0].type,
  dois: g['external-ids']['external-id'].filter((e) => e['external-id-type'] === 'doi').map((e) => e['external-id-value'].toLowerCase()),
}));
const orcidDois = new Set(works.flatMap((w) => w.dois));
const siteDois = new Set(publications.filter((p) => p.doi).map((p) => p.doi.toLowerCase()));

console.log('## Site DOIs missing from ORCID');
for (const p of publications.filter((p) => p.doi && !orcidDois.has(p.doi.toLowerCase()))) console.log(`- ${p.title} (${p.doi})`);

console.log('\n## ORCID journal articles missing from the site');
for (const w of works.filter((w) => w.type === 'journal-article' && w.dois.length && !w.dois.some((d) => siteDois.has(d) || d.startsWith('10.2139/ssrn')))) {
  console.log(`- ${w.title} (${w.dois[0]})`);
}

console.log('\n## Publications without a Paper note');
for (const p of publications.filter((p) => !p.note)) console.log(`- ${p.title}`);

console.log('\n## Working papers without a public draft');
for (const w of workingPapers.filter((w) => !w.preprint)) console.log(`- ${w.title}`);
