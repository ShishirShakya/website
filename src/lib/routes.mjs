import fs from 'node:fs';
import path from 'node:path';

// Old MyST URLs and where they now live.
export const redirects = {
  'book/cv': '/cv/',
  'book/cv/publications': '/research/',
  'book/cv/publications-healthcare-labor-economics': '/research/?topic=healthcare#publications',
  'book/cv/publications-substance-use-disorder': '/research/?topic=substance#publications',
  'book/cv/publications-institutional-economics': '/research/?topic=institutions#publications',
  'book/cv/publications-education-teaching-economics': '/research/?topic=education#publications',
  'book/cv/publications-veterans-health': '/research/?topic=healthcare#publications',
  'book/cv/publications-strategic-analysis': '/research/?topic=institutions#publications',
  'book/cv/book-chapters': '/research/#book-chapters',
  'book/cv/policy-briefs': '/policy/#policy-briefs',
  'book/cv/op-eds-and-popular-writing': '/policy/#op-eds',
  'book/cv/academic-positions-and-teaching': '/teaching/#courses',
  'book/cv/research-affiliations': '/cv/#affiliations',
  'book/cv/education': '/cv/#education',
  'book/cv/external-funding': '/research/#funding',
  'book/cv/internal-grants': '/research/#funding',
  'book/cv/awards': '/cv/#awards',
  'book/cv/presentations': '/cv/#presentations',
  'book/cv/media-coverage': '/policy/#media',
  'book/cv/service': '/cv/#service',
  'book/cv/mentorship': '/teaching/#mentorship',
  'book/cv/technical-expertise': '/tools/#expertise',
  'book/cv/research-software-and-web-platforms': '/tools/#research-software',
  'book/projects/us-state-ai-laws': '/tools/',
  'book/projects/con-court-opinions': '/tools/',
  'book/projects/oral-exam-mymerits': '/tools/#mymeritguide',
  'book/projects/us-immigration-narratives': '/tools/#immigration-narratives',
  'book/paper-notes': '/policy/#paper-notes',
  'book/grain-of-salt': '/writing/',
};

for (const [dir, to] of [['book/paper-notes', '/policy/notes/'], ['book/grain-of-salt', '/writing/']]) {
  for (const f of fs.readdirSync(path.join(process.cwd(), dir))) {
    if (/^20.*\.md$/.test(f)) {
      const slug = f.replace(/\.md$/, '');
      redirects[`${dir}/${slug}`] = `${to}${slug}/`;
    }
  }
}
