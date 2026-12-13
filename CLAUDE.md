# Math Notebook

A personal math course (static site, GitHub Pages: repo zerokill/math-notebook, served at
http://www.zerokill.nl/math-notebook/). The owner asks about subjects or specific questions;
each answer becomes a lesson or question page in this site.

Organisation (see AUTHORING.md): the site is organised around **learning subjects** (number theory, analysis,
complex analysis, …), each a syllabus of parts and lessons; that is the primary goal. **Goals** such as
"why 1 + 2 + 3 + ⋯ = −1/12" are secondary routes that borrow lessons from subjects (steps or detours) and never
own them. A new topic goes where it belongs mathematically, then gets linked into goals.

- Follow **AUTHORING.md** for every page: reader profile, page structure, components, and the required
  *Further reading* section (cite chapters from `library.html`; add new books there; mark books with
  `data-book` / `data-free` for automatic Amazon and free-online links).
- Workflow: copy `templates/lesson.html` → write → register in `catalog.js` (flip a `planned` entry to
  `ready` if one matches) → `uv run --with playwright scripts/check.py --labs` → commit → push.
- No build step and no npm: plain HTML/CSS/JS; KaTeX and Pyodide come from jsDelivr.
- Never rename existing exercise ids (they key the reader's saved progress).
- Local preview: `python3 -m http.server` in the repo root.
