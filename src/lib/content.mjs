import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { escapeHtml, parseFile, plain, render, stripTitle } from './markdown.mjs';

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

export const site = {
  name: 'Shishir Shakya',
  role: 'Assistant Professor of Economics',
  affiliation: 'Appalachian State University',
  url: 'https://shishirshakya.github.io',
  email: 'shakyas@appstate.edu',
  orcid: 'https://orcid.org/0000-0002-6272-6654',
  scholar: 'https://scholar.google.com/citations?user=mvYtqK8AAAAJ&hl=en',
  cv: '/cv.pdf',
  profiles: [
    'https://orcid.org/0000-0002-6272-6654',
    'https://scholar.google.com/citations?user=mvYtqK8AAAAJ&hl=en',
    'https://ideas.repec.org/f/psh1252.html',
    'https://openalex.org/A5059316632',
    'https://economics.appstate.edu/directory/shishir-shakya-phd',
    'https://theconversation.com/profiles/shishir-shakya-2611985',
    'https://www.ndsu.edu/people/shishir-shakya',
    'https://www.archbridgeinstitute.org/shishir-shakya/',
  ],
  description:
    'Shishir Shakya is an applied economist at Appalachian State University who studies how regulation shapes healthcare access and outcomes.',
};

export const topics = [
  { id: 'healthcare', label: 'Healthcare workforce and regulation', blurb: 'Licensing, scope of practice, Certificate-of-Need laws, and access to care.' },
  { id: 'substance', label: 'Substance use and mental health', blurb: 'Opioid policy, treatment access, and mental health care.' },
  { id: 'institutions', label: 'Institutions and political economy', blurb: 'Revolutions, social movements, and political institutions.' },
  { id: 'education', label: 'Education and AI', blurb: 'Assessment, grading, and generative AI in learning.' },
  { id: 'reproducibility', label: 'Reproducibility', blurb: 'Replication and reproducibility in the social sciences.' },
  { id: 'regional', label: 'Regional, energy, and development', blurb: 'Local economies, energy markets, and development.' },
];

const data = parse(read('data/publications.yml'));
const topicIds = new Set(topics.map((t) => t.id));

export const noteUrl = (slug) => `/policy/notes/${slug}/`;
export const essayUrl = (slug) => `/writing/${slug}/`;

export function links(p, { note = true } = {}) {
  const out = [];
  if (p.doi) out.push({ label: 'DOI', url: `https://doi.org/${p.doi}` });
  if (p.publisher) out.push({ label: 'Publisher', url: p.publisher });
  if (p.pdf) out.push({ label: 'PDF', url: p.pdf });
  if (p.preprint) out.push({ label: 'Preprint', url: p.preprint });
  if (p.project) out.push({ label: 'OSF project', url: p.project });
  if (p.free_pdf) out.push({ label: 'Free PDF', url: p.free_pdf });
  if (note && p.note) out.push({ label: 'Paper note', url: noteUrl(p.note) });
  for (const r of p.related ?? []) out.push(r);
  return out;
}

export const authorsHtml = (a) => escapeHtml(a).replace('Shakya, S.', '<strong>Shakya, S.</strong>');

export const statusLabel = {
  published: '',
  forthcoming: 'Forthcoming',
  pending: '',
  'revise-and-resubmit': 'Revise and resubmit',
  'under-review': 'Under review',
};

const ids = new Set();
export const publications = data.publications.map((p) => {
  if (ids.has(p.id)) throw new Error(`Duplicate publication id ${p.id}`);
  ids.add(p.id);
  if (!p.topics?.length) throw new Error(`Publication ${p.id} has no topic`);
  for (const t of p.topics) if (!topicIds.has(t)) throw new Error(`Unknown topic ${t} on ${p.id}`);
  if (!(p.status in statusLabel)) throw new Error(`Unknown status ${p.status} on ${p.id}`);
  return p;
});
export const workingPapers = data.working_papers ?? [];
export const featured = publications.filter((p) => p.featured).sort((a, b) => a.featured - b.featured);
export const byId = (id) => {
  const p = publications.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown publication ${id}`);
  return p;
};

function loadDir(dir) {
  return fs
    .readdirSync(path.join(root, dir))
    .filter((f) => /^20.*\.md$/.test(f))
    .sort()
    .reverse()
    .map((f) => {
      const { data: meta, body } = parseFile(read(`${dir}/${f}`));
      const slug = f.replace(/\.md$/, '');
      const content = stripTitle(body);
      return {
        slug,
        title: plain(meta.title),
        shortTitle: plain(meta.short_title ?? meta.title),
        description: plain(meta.description),
        date: String(meta.date),
        status: meta.status,
        tags: meta.tags ?? [],
        body: content,
        html: render(content, dir),
      };
    });
}

export const notes = loadDir('book/paper-notes').map((n) => {
  const publication = publications.find((p) => p.note === n.slug);
  if (!publication) throw new Error(`Paper note ${n.slug} has no publication`);
  const finding = plain(n.body.match(/### Main finding\s+([\s\S]*?)\n\s*\n/)?.[1] ?? '').replace(/\*/g, '');
  const headline = finding.split(/(?<=[a-z0-9)%])\.\s/)[0].replace(/\.?$/, '.');
  return { ...n, publication, finding, headline };
});
for (const p of publications) {
  if (p.note && !notes.some((n) => n.slug === p.note)) throw new Error(`Missing Paper note ${p.note}`);
}
export const noteFor = (id) => notes.find((n) => n.publication.id === id);

export const essays = loadDir('book/grain-of-salt').map((e) => ({
  ...e,
  hasReading: e.body.includes('/files/reading-player.html'),
}));
export const essay = (slug) => {
  const e = essays.find((x) => x.slug === slug);
  if (!e) throw new Error(`Unknown essay ${slug}`);
  return e;
};

export const topicUrl = (slug) => `/topics/${slug}/`;
export const topicPages = parse(read('data/topics.yml')).map((t) => ({
  ...t,
  items: t.publications.map(byId),
  essayItems: (t.essays ?? []).map(essay),
}));
export const topicsFor = (p) => topicPages.filter((t) => t.publications.includes(p.id));

export function relatedNotes(note, count = 3) {
  const mine = new Set(topicsFor(note.publication).map((t) => t.slug));
  const score = (o) =>
    topicsFor(o.publication).filter((t) => mine.has(t.slug)).length * 3 +
    o.publication.topics.filter((t) => note.publication.topics.includes(t)).length * 2 +
    o.tags.filter((t) => note.tags.includes(t)).length;
  return notes
    .filter((o) => o !== note)
    .map((o) => [score(o), o])
    .sort((a, b) => b[0] - a[0])
    .slice(0, count)
    .map(([, o]) => o);
}

export function section(name, { shift = 0, filter } = {}) {
  const { data: meta, body } = parseFile(read(`book/cv/${name}.md`));
  let content = stripTitle(body);
  if (filter) content = filter(content);
  if (shift) content = content.replace(/^(#{2,5}) /gm, (h) => '#'.repeat(shift) + h);
  return { title: meta.title, html: render(content, 'book/cv') };
}

export const fundedOnly = (s) => s.split(/\n\n/).filter((b) => !b.includes('Not Funded')).join('\n\n');

export const formatDate = (d) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
