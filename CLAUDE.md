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
- Saved progress doesn't need preserving: exercises may be renamed, moved or rewritten freely when a lesson improves.
- Local preview: `python3 -m http.server` in the repo root.

## Working with the owner

- **Questions arrive mid-flow**, often as short messages while you are working ("where would the CLT go?",
  "shouldn't it be 2n−1?"). Answer each one directly, then continue the task.
- **Decisions: ask in interview form**: use the question tool with 2–4 concrete options, the recommended one
  first and marked "(Recommended)". Don't bury questions in long prose.
- **Math in chat is Unicode, never LaTeX**: the owner reads Claude Code in a Rex terminal, which shows `$…$`
  raw. Write `1/(k(k+1)) = 1/k − 1/(k+1)`, `Σₖ₌₁ⁿ (2k−1) = n²`, `|x|₂ = 2⁻ᵛ`. LaTeX belongs only in the pages.
- **Show rendered pages with `rex open URL`** (the live page, or `python3 -m http.server` +
  `rex open http://localhost:PORT` before pushing). It needs Remote Control enabled in the Rex app; if it is
  refused, give the link instead.
- **Publish what you change**: run the checks, commit, push, wait for the Pages build, and confirm the live
  site has it. Tell the owner to hard-refresh (Ctrl+Shift+R) if an update doesn't show: GitHub Pages caches
  assets for 10 minutes.
- **When a question reveals a gap, fix the page too**: answer in chat, then improve the lesson so the next
  reader doesn't get stuck at the same place (see "Worked steps" in AUTHORING.md).
- **Surprising connections are valued** (e.g. two's complement as 2-adic arithmetic). When a question opens
  a topic, offer to expand it into a section or lesson, and file it in the subject where it belongs.
- **Books**: recommendations are welcome, with Amazon search links and free-online links where legal.
  Verify every URL (YouTube titles via the oEmbed endpoint) before publishing.
- **Another session may also commit here.** Run `git fetch && git status` before editing, and never
  overwrite work you didn't write without reading and merging it first.
