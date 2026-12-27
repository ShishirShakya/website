# Shishir Shakya's website

Source for [shishirshakya.github.io](https://shishirshakya.github.io/), built with Astro. Pushes to `main` deploy the live site.

## Where content lives

- `data/publications.yml`: publications and working papers. The home page, Research page, and Paper note citations are generated from this file.
- `data/topics.yml`: research topic pages and the publications on each.
- `book/paper-notes/`: Paper notes. Link each one from its publication with `note`.
- `book/grain-of-salt/`: essays. Audio Readings are in `audio/`.
- `book/cv/`: CV sections and `cv.pdf`, served at `/cv.pdf`.
- `src/pages/`: page layouts and copy.
- `files/` and `fonts/`: static downloads and fonts.

`book/cv/current-projects.md` and the files in `book/projects/` are kept but not published.

## Run and check

Requires Node 22.23.4 or later.

```bash
npm ci
npm run dev
npm run build
npm run check:site
npm run check:crossref
npm run check:discoverability
```

Run `npm run check:browser` while `npm run preview` is serving the build.
