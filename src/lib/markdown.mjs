import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import katex from 'katex';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const slugify = (s) =>
  s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const md = new MarkdownIt({ html: true, linkify: false, typographer: false }).use(footnote);

// Inline math written as $...$.
md.inline.ruler.before('escape', 'math_inline', (state, silent) => {
  const { src, pos } = state;
  if (src[pos] !== '$' || src[pos + 1] === '$' || /\s/.test(src[pos + 1] ?? ' ')) return false;
  let end = src.indexOf('$', pos + 1);
  while (end > 0 && src[end - 1] === '\\') end = src.indexOf('$', end + 1);
  if (end < 0 || /\s/.test(src[end - 1]) || /\d/.test(src[end + 1] ?? '')) return false;
  if (!silent) {
    const token = state.push('math_inline', 'math', 0);
    token.content = src.slice(pos + 1, end);
  }
  state.pos = end + 1;
  return true;
});
md.renderer.rules.math_inline = (tokens, i) =>
  katex.renderToString(tokens[i].content, { throwOnError: false, output: 'mathml' });

md.renderer.rules.table_open = () => '<div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';

const defaultHeading = md.renderer.rules.heading_open;
md.renderer.rules.heading_open = (tokens, i, opts, env, self) => {
  const text = tokens[i + 1].content;
  tokens[i].attrSet('id', slugify(text));
  return defaultHeading ? defaultHeading(tokens, i, opts, env, self) : self.renderToken(tokens, i, opts);
};

export function parseFile(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { data: {}, body: raw };
  return { data: parse(m[1]) ?? {}, body: raw.slice(m[0].length) };
}

export const stripTitle = (body) => body.replace(/^\s*# .*\n?/, '');

export const plain = (s) => String(s ?? '').replace(/\\\$/g, '$');

// Read pixel dimensions from a PNG or JPEG header so figures reserve their space.
function dimensions(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.readUInt16BE(0) === 0xffd8) {
    for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) {
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      }
    }
  }
  throw new Error(`Cannot read image size of ${file}`);
}

// Convert the MyST directives used in book/ into HTML.
function convertDirectives(src, dir) {
  const lines = src.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const open = lines[i].match(/^(:{3,})\{([a-z-]+)\}\s*(.*)$/);
    if (!open) {
      out.push(lines[i]);
      continue;
    }
    const [, fence, name, arg] = open;
    let depth = 0;
    let j = i + 1;
    for (; j < lines.length; j++) {
      const nested = lines[j].match(/^(:{3,})\{/);
      if (nested && nested[1].length === fence.length) depth++;
      else if (lines[j].trim() === fence) {
        if (depth === 0) break;
        depth--;
      }
    }
    if (j >= lines.length) throw new Error(`Unclosed {${name}} directive in ${dir}`);
    const inner = lines.slice(i + 1, j);
    i = j;
    const opts = {};
    while (inner.length && /^:[a-z-]+:/.test(inner[0])) {
      const [, k, v] = inner.shift().match(/^:([a-z-]+):\s*(.*)$/);
      opts[k] = v;
    }
    const body = convertDirectives(inner.join('\n'), dir).trim();
    const id = opts.label ? ` id="${escapeHtml(opts.label)}"` : '';
    switch (name) {
      case 'show-read':
        out.push('', body, '');
        break;
      case 'figure': {
        const file = path.posix.normalize(path.posix.join(dir, arg));
        const [w, h] = dimensions(file);
        const caption = body ? `<figcaption>${md.renderInline(body)}</figcaption>` : '';
        out.push('', `<figure${id}><img src="/${file}" alt="${escapeHtml(opts.alt ?? '')}" width="${w}" height="${h}" loading="lazy" decoding="async">${caption}</figure>`, '');
        break;
      }
      case 'table':
        out.push('', `<figure class="table-figure"${id}>`, '', body, '', `<figcaption>${escapeHtml(arg)}</figcaption></figure>`, '');
        break;
      case 'grid':
        out.push('', '<div class="figure-grid">', '', body, '', '</div>', '');
        break;
      case 'grid-item':
        out.push('', body, '');
        break;
      case 'iframe': {
        const cls = opts.class === 'reading-player' ? 'reading-player' : 'video-embed';
        out.push('', `<iframe class="${cls}" src="${escapeHtml(arg)}" title="${escapeHtml(opts.title ?? 'Embedded content')}" loading="lazy"${cls === 'video-embed' ? ' allowfullscreen' : ''}></iframe>`, '');
        break;
      }
      default:
        throw new Error(`Unsupported directive {${name}} in ${dir}`);
    }
  }
  return out.join('\n');
}

export function render(src, dir = '') {
  return md.render(convertDirectives(src, dir));
}

export const inline = (src) => md.renderInline(src);
