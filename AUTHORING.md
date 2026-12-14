# Authoring guide

How content is written for Math Notebook. Every page follows these conventions so that the
site stays consistent as it grows one question at a time.

## The reader

An engineer (MSc Electrical Engineering) who did analysis, linear algebra and discrete math
around 2010 and is relearning. So:

- **Intuition first**, then the precise statement, then a proof where it matters. Long or
  technical proofs go in an optional `deep` box.
- Use engineering analogies where they are honest (signals, z-transforms, phasors, two's
  complement, circuits), in a `box eng`.
- Compute and visualise: a figure or a lab beats a paragraph.
- Lessons are sized for 2–4 study hours a week: about 60–90 minutes each, with a few exercises of each kind.
  Extra practice can go in a separate practice set when asked for.
- English. Standard terminology, with the symbol and the name both given the first time.
- **Worked steps: never skip the "obvious" step.** In derivations and solutions, write out the step a
  returning learner could trip on: substitute explicitly (the new term in an induction step is the summand
  at k = n+1, so write `2(n+1) − 1 = 2n + 1` before simplifying), write sums out term by term before
  cancelling (show telescoping with `\cancel{…}`), and end with a small numerical check (n = 2 or 3).

## How the site is organised

- **Subjects** are the courses (Number theory, Analysis, …). Each has ordered **parts**, each part ordered
  **lessons**. Every lesson lives in exactly one place: its subject is its home, and previous/next
  on the page follow the subject order.
- **Goals** (like "Why 1 + 2 + 3 + ⋯ = −1/12") are routes towards one question. They *borrow* lessons
  from any subject in reading order and never own them. A step can be marked `detour` (worth it, but
  the goal does not depend on it). Opening a lesson from a goal adds `?goal=<id>` to the URL; the page
  then shows "Goal · step k of n" and previous/next follow the goal.
- **Questions** answer one specific question the reader asked. They live in `questions/` and in the
  `questions` list of the catalog, optionally tagged with a subject.

Where does a new topic go? In the subject (and part) where it belongs mathematically, regardless of which
goal prompted it. Then add it to any goal that needs it, as a step or a detour.

## Adding content

1. **Decide the kind.**
   - *Lesson*: a topic, structured, with exercises. Find its subject and part (add a part or subject if
     none fits); if a `planned` entry already exists, write that one.
   - *Question*: answers one specific question the reader asked ("why is 0.999… = 1?"). Shorter, but still
     with one or more exercises and Further reading.
2. **Copy** `templates/lesson.html` to `lessons/<subject>/<id>.html` (questions: `questions/<id>.html`).
   Set `<body data-lesson="<id>">` and the `<title>`. The header (title, subject and part, summary,
   prerequisites, progress, goal banner) is generated from the catalog: don't write an `<h1>`.
3. **Register** it in `catalog.js`: set `status: 'ready'`, `path`, `prereqs`, `minutes`, `added` on the
   lesson inside its subject's part (questions: add to `questions` with a `subject` tag). Add it to goals
   where it helps.
4. **Check**: `uv run --with playwright scripts/check.py --labs` (first time also
   `uv run --with playwright playwright install chromium-headless-shell`). It verifies the catalog (every
   lesson has one home, goal steps and prerequisites exist), that every quick check accepts its own answer,
   and that every lab solution passes its tests.
5. **Commit and push**; GitHub Pages redeploys in about a minute.

Exercise ids are stored in the reader's progress: **never rename an existing exercise id**.

## Page structure

```
intro paragraph (why this matters, what you will be able to do)
<h2> sections, one main idea each:
    explanation: the concept → how it works → worked examples (prose first, boxes for the precise statements)
    figure: at least one visualisation per main idea, always visible, inside the explanation
    box history (optional): 2–5 sentences on who/when/why it was invented, inline where it fits
    <div class="tryit"> 1–4 exercises for this section </div>
<h2 id="summary">Summary</h2>   bullet list
<section class="reading"> <h2 id="reading">Further reading</h2> … </section>   REQUIRED
```

**Explanation first, then practice.** A lesson should read well even if the reader skips every exercise:
the explanation carries the ideas, the examples and the pictures. Never hide a visualisation or a key fact
inside an exercise's hint, reveal or solution; exercises check and deepen what was explained, they do not
replace the explanation. Figures should be interactive where that gives insight (a slider for n, an input for
your own number) and are referred to in the text ("in the figure, set n = 10 …"). Give each section's exercises
a `<div class="tryit">` at its end; a predict exercise may come just before the explanation it sets up.

**Size limit.** *Modular arithmetic* is the maximum for one page: about 6–7 main ideas, 7–8 figures and at most
~19 exercises (~2 hours). Split a bigger topic into separate lessons. When exercises move to another lesson, keep
their ids and add an entry to `MIGRATIONS` in `site.js`, so saved progress and code move with them.

**Further reading is required on every page.** Point to specific chapters or sections of the books
in `library.html` (add a book there when you cite a new one), plus free online material where it is good.

Mark every book so the site adds its links automatically (here and on `library.html`):

```html
<li><strong data-book="Concrete Mathematics Graham Knuth Patashnik">Graham, Knuth &amp; Patashnik,
  <em>Concrete Mathematics</em></strong>, ch. 2 …</li>
<li><strong data-book="Book of Proof Hammack" data-free="https://richardhammack.github.io/BookOfProof/">…</strong></li>
```

`data-book` becomes an "Amazon ↗" search link (title + author; the store is `site.bookstore` in
`catalog.js`), so no product ids are guessed. `data-free` adds a "free online ↗" link and is only for legal
free copies. Free videos and articles get ordinary `<a href>` links. Check that every URL resolves before committing.

## Math

KaTeX: `$inline$` and `$$display$$`. Macros: `\R \N \Z \Q \C \eps`. Inside HTML write `&lt;` and `&gt;`
for `<` and `>` (also inside math). Use `\displaystyle` for big sums inside inline math.

## Boxes

```html
<div class="box def" data-title="(name)">…</div>     Definition
<div class="box thm" data-title="(name)">…</div>     Theorem
<div class="box proof">…</div>                       Proof (∎ added automatically)
<div class="box intuition">…</div>
<div class="box example">…</div>
<div class="box warn">…</div>                        Watch out
<div class="box eng">…</div>                         Engineering connection
<div class="box history">…</div>
<div class="box note">…</div>
<details class="box deep"><summary>Deep dive: …</summary> … </details>   optional material
```

## Exercises

All four kinds need a unique, stable `id`. The first `<p>` is the question; it is also used as the
label in the Review list.

### Quick check (auto-checked)

```html
<!-- number: the answer may be an expression; the reader may type one too (pi^2/6, 3/4, 2^10-1) -->
<div class="quiz" id="q-…" data-answer="pi^2/6" data-tol="1e-9">
  <p>Question</p>
  <div class="hint"><p>optional, revealed one by one</p></div>
  <div class="explain"><p>optional, shown after a correct answer or after "Show answer"</p></div>
</div>

<!-- formula: compared at test points (integers 1..13 by default; data-domain="real" for reals) -->
<div class="quiz" id="q-…" data-answer="n(n+1)/2" data-vars="n">…</div>

<!-- text: alternatives separated by | -->
<div class="quiz" id="q-…" data-type="text" data-answer="yes|true">…</div>

<!-- multiple choice: data-why explains a wrong option -->
<div class="quiz" id="q-…">
  <p>Question</p>
  <ol class="choices">
    <li data-correct>…</li>
    <li data-why="Why this is wrong">…</li>
  </ol>
  <div class="explain">…</div>
</div>
```

Answer syntax: `+ - * / ^`, implicit multiplication (`2n`, `n(n+1)`), `!`, `|x|`, `pi e phi`,
`sqrt ln log exp sin cos tan abs floor ceil binom(n,k) gamma`. Optional `data-show="TeX"` overrides how
the answer is displayed.

### Problem (pen and paper, self-assessed)

```html
<div class="problem" id="p-…" data-level="2">        <!-- level 1–3 = ★ to ★★★ -->
  <p>Prove that …</p>
  <div class="hint">…</div>  <div class="hint">…</div>
  <div class="solution">…</div>
</div>
```

### Predict (guess first, then reveal)

```html
<div class="predict" id="pr-…">
  <p>What happens when …?</p>
  <ol class="choices"><li>…</li><li data-correct>…</li></ol>   <!-- omit for a free-text guess -->
  <div class="reveal"> explanation + usually a figure </div>
</div>
```

A figure inside `.reveal` is hidden at first; `MN.Plot` redraws automatically once it becomes visible.

### Lab (Python in the browser, Pyodide)

```html
<div class="lab" id="lab-…">
  <p>Task</p>
  <script type="text/x-python" class="starter"> … </script>
  <script type="text/x-python" class="tests"> assert f(1) == 1, "message" </script>   <!-- optional -->
  <script type="text/x-python" class="solution"> … </script>                         <!-- optional -->
</div>
```

Indentation is removed automatically. The tests run in the same namespace after the learner's code;
use `assert …, "helpful message"`. Without tests the lab is a free exploration (Run only). Imports of
numpy, sympy, etc. are loaded automatically (larger download); prefer the standard library
(`fractions`, `math`, `itertools`) when that is enough. Runs are stopped after 15 s.

## Figures

```html
<figure class="fig">
  <div class="fig-controls">
    <label>n <input type="range" id="my-n" min="1" max="20" value="6"></label><output for="my-n"></output>
  </div>
  <canvas id="my-canvas" style="height:300px"></canvas>
  <figcaption>What to look at.</figcaption>
</figure>
```

Page scripts go in one `<script>` at the end of `<body>` (include `plot.js` in the head):

```js
(function () {
  let n = 6;
  const p = new MN.Plot(document.getElementById('my-canvas'), {
    x: [0, 21], y: [0, 10], xlabel: 'n', ylabel: 'y', pan: false, zoom: false,
    draw(g) { g.fn(x => Math.sqrt(x), { color: 'blue' }); g.points([[n, Math.sqrt(n)]], { color: 'accent' }); },
  });
  MN.slider('#my-n', v => { n = v; p.render(); });
})();
```

See the comment at the top of `assets/js/plot.js` for all drawing helpers. Colours: `ink muted accent blue
green pink violet axis grid panel`; they follow the light/dark theme.

## Explorations

Large stand-alone interactive tools live in `explorations/` and are listed under `explorations` in
the catalog. They don't use the lesson framework; link to them from lessons where relevant.
