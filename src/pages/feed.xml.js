import { essays, essayUrl, notes, noteUrl, site } from '../lib/content.mjs';
import { escapeHtml } from '../lib/markdown.mjs';

export function GET() {
  const items = [
    ...essays.map((e) => ({ title: e.title, url: essayUrl(e.slug), date: e.date, description: e.description, category: 'Grain of Salt' })),
    ...notes.map((n) => ({ title: n.title, url: noteUrl(n.slug), date: n.date, description: n.description, category: 'Paper note' })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const body = items.map((i) => `    <item>
      <title>${escapeHtml(i.title)}</title>
      <link>${site.url}${i.url}</link>
      <guid>${site.url}${i.url}</guid>
      <pubDate>${new Date(`${i.date}T12:00:00Z`).toUTCString()}</pubDate>
      <category>${i.category}</category>
      <description>${escapeHtml(i.description)}</description>
    </item>`).join('\n');

  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${site.name}: research and writing</title>
    <link>${site.url}/</link>
    <atom:link href="${site.url}/feed.xml" rel="self" type="application/rss+xml" />
    <description>${escapeHtml(site.description)}</description>
    <language>en-us</language>
${body}
  </channel>
</rss>
`, { headers: { 'Content-Type': 'application/rss+xml' } });
}
