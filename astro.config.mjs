import { defineConfig } from 'astro/config';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { redirects } from './src/lib/routes.mjs';

const origin = 'https://shishirshakya.github.io';

const copies = [
  ['files', 'files'],
  ['fonts', 'fonts'],
  ['audio', 'audio'],
  ['book/images', 'book/images'],
  ['book/paper-notes/images', 'book/paper-notes/images'],
  ['book/cv/cv.pdf', 'cv.pdf'],
  // The previous site's CV address, which search engines still index.
  ['book/cv/cv.pdf', 'build/cv-2e88f2601aed64f2ff6cbc6e0b82cc7d.pdf'],
];

function lastModified(page) {
  const note = page.match(/^\/policy\/notes\/([^/]+)\/$/);
  const essay = page.match(/^\/writing\/([^/]+)\/$/);
  const sources = note ? [`book/paper-notes/${note[1]}.md`, 'data/publications.yml']
    : essay ? [`book/grain-of-salt/${essay[1]}.md`]
    : ['src', 'data', 'book'];
  try {
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', ...sources], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

const types = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf', '.html': 'text/html',
};

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

const siteAssets = {
  name: 'site-assets',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent(req.url.split('?')[0]).slice(1);
        const hit = copies.find(([, to]) => url === to || url.startsWith(`${to}/`));
        if (!hit) return next();
        const file = path.join(process.cwd(), hit[0], url.slice(hit[1].length));
        if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return next();
        res.setHeader('Content-Type', types[path.extname(file)] ?? 'application/octet-stream');
        fs.createReadStream(file).pipe(res);
      });
    },
    'astro:build:done': async ({ dir }) => {
      const out = fileURLToPath(dir);
      const pages = walk(out)
        .filter((f) => f.endsWith('index.html'))
        .map((f) => '/' + path.relative(out, path.dirname(f)).split(path.sep).join('/'))
        .map((p) => (p === '/' ? p : `${p}/`))
        .sort();

      const html = walk(out).filter((f) => f.endsWith('.html')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
      for (const [from, to] of copies) {
        fs.cpSync(from, path.join(out, to), {
          recursive: true,
          filter: (src) => {
            if (/(\.gitkeep|README\.md)$/.test(src)) return false;
            if (from.startsWith('book/') && from.endsWith('images') && fs.statSync(src).isFile()) {
              return html.includes(`/${src.split(path.sep).join('/')}`);
            }
            return true;
          },
        });
      }
      await sharp('logo.png').resize(64, 64, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(out, 'favicon.png'));

      for (const [from, to] of Object.entries(redirects)) {
        const target = path.join(out, from, 'index.html');
        fs.mkdirSync(path.dirname(target), { recursive: true });
        const canonical = origin + to.split(/[?#]/)[0];
        fs.writeFileSync(target, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page moved</title><link rel="canonical" href="${canonical}"><meta http-equiv="refresh" content="0; url=${to}"></head><body><p><a href="${to}">This page has moved.</a></p></body></html>\n`);
      }

      fs.writeFileSync(path.join(out, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => {
          const mod = lastModified(p);
          return `  <url><loc>${origin}${p}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`;
        }).join('\n')}\n</urlset>\n`);
      fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
      fs.writeFileSync(path.join(out, '.nojekyll'), '');
    },
  },
};

export default defineConfig({
  site: origin,
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'always' },
  integrations: [siteAssets],
  devToolbar: { enabled: false },
});
