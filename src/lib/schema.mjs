import { site, noteUrl, essayUrl, topicUrl } from './content.mjs';

const abs = (p) => new URL(p, site.url).href;
const personId = `${site.url}/#person`;
const author = { '@type': 'Person', '@id': personId, name: site.name, url: `${site.url}/` };

export const person = {
  ...author,
  jobTitle: site.role,
  worksFor: { '@type': 'CollegeOrUniversity', name: site.affiliation, url: 'https://www.appstate.edu/' },
  alumniOf: [
    { '@type': 'CollegeOrUniversity', name: 'West Virginia University' },
    { '@type': 'CollegeOrUniversity', name: 'Tribhuvan University' },
  ],
  image: abs('/files/headshot.webp'),
  email: `mailto:${site.email}`,
  identifier: { '@type': 'PropertyValue', propertyID: 'ORCID', value: '0000-0002-6272-6654' },
  sameAs: site.profiles,
  knowsAbout: [
    'Applied econometrics and causal inference',
    'Health economics',
    'Healthcare workforce and regulation',
    'Opioid crisis and substance use',
    'Public choice and regulatory economics',
    'Institutional economics',
  ],
};

const graph = (...nodes) => ({ '@context': 'https://schema.org', '@graph': nodes });

export const homeSchema = () =>
  graph(
    { '@type': 'WebSite', '@id': `${site.url}/#website`, name: site.name, url: `${site.url}/`, publisher: { '@id': personId } },
    { '@type': 'ProfilePage', url: `${site.url}/`, mainEntity: person },
  );

export function scholarly(p) {
  const authors = p.authors.includes('...')
    ? [author]
    : [...p.authors.matchAll(/([^,&]+?),\s*((?:[A-Z]\.\s*)+)/g)].map((m) => {
        const family = m[1].replace(/^\s*and\s+/, '').trim();
        return family === 'Shakya' ? author : { '@type': 'Person', name: `${family}, ${m[2].trim()}` };
      });
  return {
    '@type': 'ScholarlyArticle',
    ...(p.doi && { '@id': `https://doi.org/${p.doi}`, sameAs: `https://doi.org/${p.doi}` }),
    headline: p.title,
    name: p.title,
    author: authors,
    ...(p.year && { datePublished: String(p.year) }),
    isPartOf: { '@type': 'Periodical', name: p.venue },
  };
}

const crumbs = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })),
});

export const noteSchema = (n) =>
  graph(
    {
      '@type': 'Article',
      headline: n.title,
      description: n.description,
      url: abs(noteUrl(n.slug)),
      author,
      about: scholarly(n.publication),
      keywords: n.tags.join(', '),
    },
    crumbs([['Home', '/'], ['Policy', '/policy/'], [n.title, noteUrl(n.slug)]]),
  );

export const essaySchema = (e) =>
  graph(
    {
      '@type': 'BlogPosting',
      headline: e.title,
      description: e.description,
      url: abs(essayUrl(e.slug)),
      datePublished: e.date,
      author,
      isPartOf: { '@type': 'Blog', name: 'Grain of Salt', url: abs('/writing/') },
    },
    crumbs([['Home', '/'], ['Writing', '/writing/'], [e.title, essayUrl(e.slug)]]),
  );

export const collectionSchema = (name, path, pubs, trail = []) =>
  graph(
    {
      '@type': 'CollectionPage',
      name,
      url: abs(path),
      author,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: pubs.map((p, i) => ({ '@type': 'ListItem', position: i + 1, item: scholarly(p) })),
      },
    },
    crumbs([['Home', '/'], ...trail, [name, path]]),
  );

export const topicSchema = (t) => collectionSchema(t.title, topicUrl(t.slug), t.items, [['Topics', '/topics/']]);

export const pageSchema = (name, path) =>
  graph({ '@type': 'WebPage', name, url: abs(path), author, about: author }, crumbs([['Home', '/'], [name, path]]));
