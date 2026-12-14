/* Math Notebook: core runtime.
 *
 * Load in <head> (not deferred) after catalog.js and expr.js. It
 *  - applies the theme immediately (no flash),
 *  - renders KaTeX math ($…$, $$…$$, \(…\), \[…\]),
 *  - builds page chrome (top bar, lesson header, table of contents, footer),
 *  - turns .quiz / .problem / .predict / .lab blocks into interactive exercises,
 *  - stores progress in localStorage,
 *  - renders the home page (body[data-page=home]).
 * See AUTHORING.md for the markup conventions.
 */
(function () {
  'use strict';

  const ROOT = new URL('../../', document.currentScript.src).href;
  const CAT = Object.assign({ site: { title: 'Math Notebook' }, subjects: [], goals: [], questions: [], explorations: [] }, window.CATALOG || {});
  // Flatten subjects -> parts -> lessons. Each lesson gets its home: subject id and part title.
  CAT.lessons = [];
  for (const s of CAT.subjects) {
    (s.parts || []).forEach(p => p.lessons.forEach(l => CAT.lessons.push(Object.assign(l, { kind: 'lesson', subject: s.id, part: p.title }))));
  }
  for (const q of CAT.questions) CAT.lessons.push(Object.assign(q, { kind: 'question' }));
  for (const g of CAT.goals) g.steps = g.steps.map(st => (typeof st === 'string' ? { id: st } : st));
  const MN = (window.MN = window.MN || {});
  Object.assign(MN, { ROOT, CAT });

  // ------------------------------------------------------------------ utils
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) {
      if (k == null || k === false) continue;
      el.append(k.nodeType ? k : document.createTextNode(String(k)));
    }
    return el;
  }
  MN.h = h;
  const emit = (name, detail) => document.dispatchEvent(new CustomEvent('mn:' + name, { detail }));
  MN.on = (name, fn) => document.addEventListener('mn:' + name, e => fn(e.detail));
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
  MN.ls = ls;
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('failed to load ' + src));
      document.head.appendChild(s);
    });
  }
  const slug = s => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

  // ------------------------------------------------------------------ theme
  const THEME_KEY = 'mn.theme';
  function applyTheme(t) {
    const r = document.documentElement;
    if (t === 'light' || t === 'dark') r.dataset.theme = t; else delete r.dataset.theme;
  }
  applyTheme(ls.get(THEME_KEY));
  const mq = matchMedia('(prefers-color-scheme: dark)');
  MN.isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : mq.matches; };
  mq.addEventListener('change', () => emit('theme'));
  function themeButton() {
    const order = ['auto', 'light', 'dark'], icon = { auto: '◐', light: '☀', dark: '☾' };
    const b = h('button', { class: 'theme-btn' });
    const paint = () => { const t = ls.get(THEME_KEY) || 'auto'; b.textContent = icon[t]; b.title = `Theme: ${t} (click to change)`; };
    b.onclick = () => {
      const t = order[(order.indexOf(ls.get(THEME_KEY) || 'auto') + 1) % 3];
      if (t === 'auto') ls.del(THEME_KEY); else ls.set(THEME_KEY, t);
      applyTheme(t); paint(); emit('theme');
    };
    paint();
    return b;
  }

  // ------------------------------------------------------------------ KaTeX
  const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
  const MACROS = { '\\R': '\\mathbb{R}', '\\N': '\\mathbb{N}', '\\Z': '\\mathbb{Z}', '\\Q': '\\mathbb{Q}', '\\C': '\\mathbb{C}', '\\eps': '\\varepsilon' };
  let katexP = null;
  function loadKatex() {
    if (!katexP) {
      document.head.append(h('link', { rel: 'stylesheet', href: KATEX + 'katex.min.css' }));
      katexP = loadScript(KATEX + 'katex.min.js').then(() => loadScript(KATEX + 'contrib/auto-render.min.js'));
    }
    return katexP;
  }
  MN.renderMath = el => loadKatex().then(() => window.renderMathInElement(el, {
    delimiters: [
      { left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true },
      { left: '$', right: '$', display: false }, { left: '\\(', right: '\\)', display: false },
    ],
    ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option'],
    ignoredClasses: ['nomath'], throwOnError: false, macros: MACROS,
  })).catch(e => console.warn('KaTeX:', e));
  MN.tex = (el, tex, display) => loadKatex().then(() =>
    window.katex.render(tex, el, { throwOnError: false, displayMode: !!display, macros: MACROS }));

  // ------------------------------------------------------------------ progress store
  const STORE_KEY = 'mn.progress.v1';
  const MIGRATIONS = [
    { name: '2026-12-14 2-adic split', from: 'sums-and-induction', to: 'two-adic-numbers',
      ids: ['q-2adic-abs', 'q-2adic-third', 'q-byte-inverse', 'q-newton-steps', 'pr-2adic-naturals', 'lab-2adic-inverse', 'p-2adic-seven'] },
  ];
  const RANK = { attempted: 1, revealed: 2, review: 3, solved: 4 };
  const Store = {
    d: null,
    load() {
      if (!this.d) {
        try { this.d = JSON.parse(ls.get(STORE_KEY)) || {}; } catch { this.d = {}; }
        this.d.ex = this.d.ex || {}; this.d.lessons = this.d.lessons || {};
        this.migrate();
      }
      return this.d;
    },
    save() { ls.set(STORE_KEY, JSON.stringify(this.d)); emit('progress'); },
    /* Exercises that moved to another lesson keep their progress and saved code (ids never change). */
    migrate() {
      const done = this.d.migrated = this.d.migrated || [];
      let changed = false;
      for (const m of MIGRATIONS) {
        if (done.includes(m.name)) continue;
        for (const id of m.ids) {
          const a = m.from + '#' + id, b = m.to + '#' + id;
          if (this.d.ex[a] && !this.d.ex[b]) this.d.ex[b] = this.d.ex[a];
          delete this.d.ex[a];
          const code = ls.get('mn.code.' + a);
          if (code != null && ls.get('mn.code.' + b) == null) ls.set('mn.code.' + b, code);
          if (code != null) try { localStorage.removeItem('mn.code.' + a); } catch {}
        }
        done.push(m.name); changed = true;
      }
      if (changed) ls.set(STORE_KEY, JSON.stringify(this.d));
    },
    ex(lesson, id) { return this.load().ex[lesson + '#' + id] || {}; },
    /* status changes: automatic ones never downgrade; explicit ones (self-assessment) always apply */
    setEx(lesson, id, patch, explicit) {
      const d = this.load(), k = lesson + '#' + id, cur = d.ex[k] || {};
      if (patch.status && !explicit && (RANK[cur.status] || 0) > (RANK[patch.status] || 0)) patch = Object.assign({}, patch, { status: cur.status });
      d.ex[k] = Object.assign({}, cur, patch, { t: Date.now() });
      this.save();
    },
    lesson(id) { const d = this.load(); return (d.lessons[id] = d.lessons[id] || {}); },
    setLesson(id, patch) { Object.assign(this.lesson(id), patch); this.save(); },
  };
  MN.Store = Store;

  // ------------------------------------------------------------------ catalog helpers
  const lessonById = id => CAT.lessons.find(l => l.id === id);
  const subjectById = id => CAT.subjects.find(s => s.id === id);
  const lessonUrl = l => ROOT + l.path;
  function lessonStats(id) {
    const d = Store.load(), L = d.lessons[id] || {};
    let solved = 0, review = 0;
    for (const [k, v] of Object.entries(d.ex)) {
      if (!k.startsWith(id + '#')) continue;
      if (v.status === 'solved') solved++;
      else if (v.status === 'review' || v.status === 'revealed') review++;
    }
    return { total: L.total || 0, solved, review, done: !!L.done, visited: !!L.visited };
  }
  function lessonState(l) {
    if (l.status !== 'ready') return 'planned';
    const s = lessonStats(l.id);
    if (s.done || (s.total && s.solved >= s.total)) return 'done';
    if (s.visited || s.solved) return 'started';
    return 'new';
  }
  MN.lessonStats = lessonStats;

  // ------------------------------------------------------------------ chrome
  function topbar(crumb) {
    const nav = h('nav', { class: 'topbar' },
      h('a', { class: 'brand', href: ROOT + 'index.html' }, '∑ ', CAT.site.title),
      crumb ? h('span', { class: 'crumbs' }, crumb) : null,
      h('span', { class: 'spacer' }),
      h('a', { href: ROOT + 'index.html#subjects' }, 'Subjects'),
      h('a', { href: ROOT + 'index.html#goals' }, 'Goals'),
      h('a', { href: ROOT + 'index.html#review' }, 'Review'),
      h('a', { href: ROOT + 'library.html' }, 'Library'),
      themeButton());
    document.body.prepend(nav);
  }

  function buildToc(art, toc) {
    const hs = [...art.querySelectorAll(':scope > h2, :scope > section > h2')];
    if (hs.length < 2) { toc.remove(); return; }
    toc.append(h('div', { class: 'eyebrow' }, 'On this page'));
    const links = hs.map(hd => {
      if (!hd.id) hd.id = slug(hd.textContent);
      const a = h('a', { href: '#' + hd.id }, hd.textContent);
      toc.append(a);
      return a;
    });
    const io = new IntersectionObserver(() => {
      let cur = 0;
      hs.forEach((hd, i) => { if (hd.getBoundingClientRect().top < 140) cur = i; });
      links.forEach((a, i) => a.classList.toggle('active', i === cur));
    }, { rootMargin: '0px 0px -60% 0px', threshold: [0, 1] });
    hs.forEach(hd => io.observe(hd));
    links[0].classList.add('active');
  }

  // ------------------------------------------------------------------ exercises: shared shell
  const KIND_LABEL = { quiz: 'Quick check', problem: 'Problem', predict: 'Predict', lab: 'Lab' };
  function exShell(el, lesson, kind, n) {
    el.classList.add('ex');
    const label = el.querySelector(':scope > p')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 110) || KIND_LABEL[kind];
    const badge = h('span', { class: 'badge' });
    const level = +el.dataset.level || 0;
    const head = h('div', { class: 'ex-head' },
      h('span', { class: 'kind' }, KIND_LABEL[kind] + (kind === 'problem' || kind === 'lab' ? ' ' + n : '')),
      level ? h('span', { class: 'stars', title: ['', 'routine', 'needs thought', 'challenging'][level] || '' }, '★'.repeat(level)) : null,
      el.dataset.title ? h('span', {}, '· ' + el.dataset.title) : null,
      badge);
    el.prepend(head);
    const api = {
      lesson, id: el.id, el,
      get: () => Store.ex(lesson, el.id),
      set(patch, explicit) { Store.setEx(lesson, el.id, Object.assign({ label, kind }, patch), explicit); paint(); },
    };
    function paint() {
      const s = api.get().status;
      const txt = { solved: '✓ solved', review: '↻ marked for review', revealed: 'answer shown' }[s] || '';
      badge.textContent = txt;
      badge.className = 'badge ' + (s || '');
      el.classList.toggle('solved', s === 'solved');
    }
    paint();
    return api;
  }
  function takeHidden(el, sel) { const x = el.querySelector(':scope > ' + sel); if (x) x.hidden = true; return x; }

  // ------------------------------------------------------------------ quiz (auto-checked)
  function initQuiz(el, lesson, n) {
    const api = exShell(el, lesson, 'quiz', n);
    const explain = takeHidden(el, '.explain');
    const st = api.get();
    const list = el.querySelector(':scope > .choices');
    const fb = h('div', { class: 'feedback' });
    const showExplain = () => { if (explain) explain.hidden = false; };

    if (list) { // multiple choice
      const lis = [...list.children];
      lis.forEach(li => {
        li.tabIndex = 0; li.setAttribute('role', 'button');
        const why = li.dataset.why;
        const pick = () => {
          if (list.classList.contains('locked')) return;
          if (li.hasAttribute('data-correct')) {
            li.classList.add('right'); list.classList.add('locked');
            fb.className = 'feedback ok'; fb.textContent = 'Correct.';
            api.set({ status: 'solved', answer: lis.indexOf(li) }); showExplain();
          } else {
            li.classList.add('wrong');
            if (why && !li.querySelector('.why')) { const w = h('span', { class: 'why', html: why }); li.append(w); MN.renderMath(w); }
            fb.className = 'feedback bad'; fb.textContent = 'Not this one. Try again.';
            api.set({ status: 'attempted' });
          }
        };
        li.addEventListener('click', pick);
        li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      });
      if (st.status === 'solved') {
        const right = lis.find(li => li.hasAttribute('data-correct'));
        if (right) right.classList.add('right');
        list.classList.add('locked'); showExplain();
      }
      list.after(fb);
      if (explain) el.append(explain);
      return;
    }

    // typed answer: number, formula (data-vars) or text (data-type="text")
    const vars = (el.dataset.vars || '').split(',').map(s => s.trim()).filter(Boolean);
    const type = el.dataset.type || (vars.length ? 'formula' : 'number');
    const tol = parseFloat(el.dataset.tol || '1e-9');
    const input = h('input', {
      type: 'text', autocomplete: 'off', spellcheck: 'false',
      placeholder: el.dataset.placeholder || (type === 'formula' ? `formula in ${vars.join(', ')}, e.g. ${vars[0]}^2/2` : type === 'text' ? 'your answer' : 'a number or expression, e.g. 3/4 or pi^2/6'),
    });
    const check = h('button', { class: 'primary' }, 'Check');
    const reveal = h('button', { hidden: true }, 'Show answer');
    const preview = h('div', { class: 'preview' });
    const hints = [...el.querySelectorAll(':scope > .hint')];
    let hintN = Math.min(st.hints || 0, hints.length);
    const hintB = hints.length ? h('button', {}, '') : null;
    const paintHints = () => {
      hints.forEach((x, i) => { x.hidden = i >= hintN; });
      if (hintB) { hintB.textContent = hintN < hints.length ? `Hint ${hintN + 1} of ${hints.length}` : 'All hints shown'; hintB.disabled = hintN >= hints.length; }
    };
    hints.forEach((x, i) => x.prepend(h('span', { class: 'label' }, `Hint ${i + 1}`)));
    if (hintB) hintB.onclick = () => { hintN++; api.set({ hints: hintN }); paintHints(); };
    paintHints();
    el.append(...[...hints, h('div', { class: 'answer-row' }, input, check, hintB, reveal), type === 'text' ? null : preview, fb].filter(Boolean));
    if (explain) el.append(explain);
    if (st.answer) input.value = st.answer;

    let expected = null;
    function exp() {
      if (expected) return expected;
      if (type === 'text') return (expected = el.dataset.answer.split('|').map(s => s.trim().toLowerCase()));
      return (expected = MN.expr.parse(el.dataset.answer, vars));
    }
    let tPrev = 0;
    function doPreview() {
      if (type === 'text') return;
      clearTimeout(tPrev);
      tPrev = setTimeout(() => {
        const v = input.value.trim();
        if (!v) { preview.textContent = ''; return; }
        try { const ast = MN.expr.parse(v, vars); preview.textContent = ''; MN.tex(preview, '\\text{you typed: }' + MN.expr.toTeX(ast)); }
        catch (e) { preview.textContent = '… ' + e.message; }
      }, 150);
    }
    function testPoints() {
      if (el.dataset.domain === 'real') return Array.from({ length: 8 }, (_, i) => 0.37 + i * 0.83);
      return [1, 2, 3, 4, 5, 7, 10, 13];
    }
    function verdict(v) {
      if (type === 'text') return exp().includes(v.trim().toLowerCase().replace(/\s+/g, ' ')) ? 'ok' : 'Not quite.';
      const ast = MN.expr.parse(v, vars), want = exp();
      if (type === 'number') {
        const got = MN.expr.evaluate(ast, {}), w = MN.expr.evaluate(want, {});
        return MN.expr.close(got, w, tol) ? 'ok' : `Not quite (your answer ≈ ${fmt(got)}).`;
      }
      // formula: compare at several points, with all variables moving together and separately
      const pts = testPoints();
      let compared = 0;
      for (let i = 0; i < pts.length; i++) {
        const env = {};
        vars.forEach((x, j) => { env[x] = pts[(i + 3 * j) % pts.length] + (j && el.dataset.domain !== 'real' ? j : 0); });
        const w = MN.expr.evaluate(want, env);
        if (!isFinite(w)) continue;
        const g = MN.expr.evaluate(ast, env);
        compared++;
        if (!MN.expr.close(g, w, tol)) {
          const at = vars.map(x => `${x} = ${env[x]}`).join(', ');
          return `Not quite: at ${at} your formula gives ${fmt(g)}, but it should be ${fmt(w)}.`;
        }
      }
      return compared ? 'ok' : 'Could not test this formula.';
    }
    function submit() {
      const v = input.value.trim();
      if (!v) return;
      let res;
      try { res = verdict(v); } catch (e) { fb.className = 'feedback info'; fb.textContent = 'I could not read that: ' + e.message; return; }
      if (res === 'ok') {
        fb.className = 'feedback ok'; fb.textContent = 'Correct.';
        api.set({ status: 'solved', answer: v }); showExplain(); reveal.hidden = true;
      } else {
        fb.className = 'feedback bad'; fb.textContent = res;
        api.set({ status: 'attempted', answer: v }); reveal.hidden = false;
      }
    }
    check.onclick = submit;
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    input.addEventListener('input', doPreview);
    reveal.onclick = () => {
      fb.className = 'feedback info'; fb.textContent = 'Answer: ';
      const m = h('span');
      fb.append(m);
      if (type === 'text') m.textContent = el.dataset.answer.split('|')[0];
      else MN.tex(m, el.dataset.show || MN.expr.toTeX(exp()));
      api.set({ status: 'revealed' }); showExplain(); reveal.hidden = true;
    };
    if (st.status === 'solved') { fb.className = 'feedback ok'; fb.textContent = 'Correct.'; showExplain(); }
    else if (st.status === 'revealed') { showExplain(); }
    if (input.value) doPreview();
  }
  function fmt(x) {
    if (!isFinite(x)) return String(x);
    if (Number.isInteger(x) && Math.abs(x) < 1e15) return String(x);
    return String(+x.toPrecision(8));
  }

  // ------------------------------------------------------------------ problem (pen and paper)
  function initProblem(el, lesson, n) {
    const api = exShell(el, lesson, 'problem', n);
    const hints = [...el.querySelectorAll(':scope > .hint')];
    const sol = el.querySelector(':scope > .solution');
    hints.forEach((x, i) => { x.hidden = true; x.prepend(h('span', { class: 'label' }, `Hint ${i + 1}`)); });
    if (sol) { sol.hidden = true; sol.prepend(h('span', { class: 'label' }, 'Solution')); }
    const st = api.get();
    let shown = Math.min(st.hints || 0, hints.length);
    const hintBtn = h('button', {}, '');
    const solBtn = h('button', {}, 'Show solution');
    const ok = h('button', {}, '✓ I solved it');
    const rev = h('button', {}, '↻ Review later');
    const actions = h('div', { class: 'ex-actions' }, hints.length ? hintBtn : null, sol ? solBtn : null, h('span', { class: 'grow' }), ok, rev);
    // order: question … hints, solution, buttons
    el.append(...hints, sol || '', actions);
    function paint() {
      hints.forEach((x, i) => { x.hidden = i >= shown; });
      hintBtn.textContent = shown < hints.length ? `Hint ${shown + 1} of ${hints.length}` : 'All hints shown';
      hintBtn.disabled = shown >= hints.length;
      if (sol) { solBtn.textContent = sol.hidden ? 'Show solution' : 'Hide solution'; }
    }
    hintBtn.onclick = () => { shown++; api.set({ status: 'attempted', hints: shown }); paint(); };
    solBtn.onclick = () => {
      sol.hidden = !sol.hidden;
      if (!sol.hidden) api.set({ status: 'revealed', sawSolution: true });
      paint();
    };
    ok.onclick = () => api.set({ status: 'solved' }, true);
    rev.onclick = () => api.set({ status: 'review' }, true);
    paint();
  }

  // ------------------------------------------------------------------ predict (guess, then reveal)
  function initPredict(el, lesson, n) {
    const api = exShell(el, lesson, 'predict', n);
    const reveal = el.querySelector(':scope > .reveal');
    if (reveal) reveal.hidden = true;
    const list = el.querySelector(':scope > .choices');
    const st = api.get();
    function open() {
      if (!reveal || !reveal.hidden) return;
      reveal.hidden = false;
      reveal.dispatchEvent(new CustomEvent('reveal', { bubbles: true }));
      window.dispatchEvent(new Event('resize'));
    }
    if (list) {
      const lis = [...list.children];
      const mark = i => {
        lis.forEach((li, j) => {
          if (li.hasAttribute('data-correct')) li.classList.add('right');
          else if (j === i) li.classList.add('wrong');
        });
        list.classList.add('locked');
      };
      lis.forEach((li, i) => {
        li.tabIndex = 0; li.setAttribute('role', 'button');
        const pick = () => {
          if (list.classList.contains('locked')) return;
          mark(i);
          api.set({ status: 'solved', guess: i, right: li.hasAttribute('data-correct') });
          open();
        };
        li.addEventListener('click', pick);
        li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      });
      if (st.status === 'solved') { mark(st.guess); open(); }
    } else {
      const ta = h('textarea', { placeholder: 'Write down your guess first, then reveal.' });
      const btn = h('button', { class: 'primary' }, 'Reveal');
      const box = h('div', { class: 'guess' }, ta, h('div', { class: 'ex-actions' }, btn));
      (reveal ? reveal.before(box) : el.append(box));
      if (st.guess) ta.value = st.guess;
      btn.onclick = () => { api.set({ status: 'solved', guess: ta.value }); btn.hidden = true; open(); };
      if (st.status === 'solved') { btn.hidden = true; open(); }
    }
  }

  // ------------------------------------------------------------------ lab (Python via Pyodide in a worker)
  const Py = {
    w: null, ready: false, seq: 0, jobs: new Map(),
    ensure() {
      if (this.w) return this.w;
      this.ready = false;
      this.w = new Worker(ROOT + 'assets/js/pyworker.js');
      this.w.onmessage = e => this.msg(e.data);
      this.w.onerror = e => {
        e.preventDefault();
        this.fail('Could not start Python: ' + (e.message || 'network error') + '. Python labs need an internet connection the first time.');
      };
      return this.w;
    },
    fail(msg) {
      for (const job of this.jobs.values()) { clearTimeout(job.timer); job.resolve({ ok: false, error: msg, phase: 'system' }); }
      this.jobs.clear();
      if (this.w) this.w.terminate();
      this.w = null; this.ready = false;
    },
    msg(m) {
      if (m.type === 'ready') { this.ready = true; emit('py-ready'); return; }
      const job = this.jobs.get(m.id);
      if (!job) return;
      if (m.type === 'started') job.timer = setTimeout(() => this.fail(`Stopped after ${job.timeout / 1000} s. Is there an infinite loop?`), job.timeout);
      else if (m.type === 'status') job.onout('sys', m.text + '\n');
      else if (m.type === 'out' || m.type === 'err') job.onout(m.type, m.text + '\n');
      else if (m.type === 'done') { clearTimeout(job.timer); this.jobs.delete(m.id); job.resolve(m); }
    },
    run(code, tests, onout, timeout) {
      const w = this.ensure(), id = ++this.seq;
      return new Promise(resolve => {
        this.jobs.set(id, { resolve, onout, timeout: timeout || 15000 });
        w.postMessage({ id, code, tests });
      });
    },
  };
  MN.Py = Py;

  function initLab(el, lesson, n) {
    const api = exShell(el, lesson, 'lab', n);
    const grab = cls => { const s = el.querySelector(`:scope > script.${cls}`); if (s) s.remove(); return s ? dedent(s.textContent) : null; };
    const starter = grab('starter') || '';
    const tests = grab('tests');
    const solution = grab('solution');
    const CODE_KEY = `mn.code.${lesson}#${el.id}`;
    const ta = h('textarea', { class: 'code', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
    ta.value = ls.get(CODE_KEY) ?? starter;
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(640, ta.scrollHeight + 4) + 'px'; };
    const runB = h('button', {}, '▶ Run');
    const checkB = tests ? h('button', { class: 'primary' }, '✓ Check') : null;
    const resetB = h('button', { title: 'Restore the starter code' }, 'Reset');
    const solB = solution ? h('button', {}, 'Show solution') : null;
    const status = h('span', { class: 'status' }, 'Ctrl+Enter runs');
    const out = h('pre', { class: 'out' });
    const solBox = solution ? h('div', { class: 'solution', hidden: true },
      h('span', { class: 'label' }, 'Solution'), h('pre', {}, solution),
      h('button', { onclick: () => { ta.value = solution; save(); fit(); } }, 'Copy into editor')) : null;
    el.append(...[ta, h('div', { class: 'ex-actions' }, runB, checkB, resetB, solB, h('span', { class: 'grow' }), status), out, solBox].filter(Boolean));
    requestAnimationFrame(fit);
    let tSave = 0;
    const save = () => { clearTimeout(tSave); tSave = setTimeout(() => ls.set(CODE_KEY, ta.value), 300); };
    ta.addEventListener('input', () => { save(); fit(); });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        const s = ta.selectionStart, end = ta.selectionEnd;
        ta.setRangeText('    ', s, end, 'end'); save();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(e.shiftKey && tests ? true : false); }
    });
    resetB.onclick = () => { if (ta.value === starter || confirm('Replace your code with the starter code?')) { ta.value = starter; ls.del(CODE_KEY); fit(); } };
    if (solB) solB.onclick = () => {
      solBox.hidden = !solBox.hidden;
      solB.textContent = solBox.hidden ? 'Show solution' : 'Hide solution';
      if (!solBox.hidden) api.set({ status: 'revealed' });
    };
    const line = (cls, text) => { out.append(h('span', { class: cls }, text)); out.scrollTop = out.scrollHeight; };
    let busy = false;
    async function go(withTests) {
      if (busy) return;
      busy = true; runB.disabled = true; if (checkB) checkB.disabled = true;
      out.textContent = '';
      status.textContent = Py.ready ? 'running…' : 'starting Python (first time: ~10 MB download)…';
      const res = await Py.run(ta.value, withTests ? tests : null, (cls, text) => line(cls === 'sys' ? 'sys' : cls === 'err' ? 'err' : '', text));
      busy = false; runB.disabled = false; if (checkB) checkB.disabled = false;
      status.textContent = 'Ctrl+Enter runs' + (tests ? ' · Ctrl+Shift+Enter checks' : '');
      if (res.ok) {
        if (withTests) { line('pass', '✓ All tests passed.\n'); api.set({ status: 'solved' }); }
        else if (!out.textContent) line('sys', '(no output: use print() to show values)\n');
      } else {
        const prefix = res.phase === 'tests' ? 'A test failed:\n' : res.phase === 'code' ? '' : '';
        line('err', prefix + res.error + '\n');
        if (withTests) api.set({ status: 'attempted' });
      }
    }
    runB.onclick = () => go(false);
    if (checkB) checkB.onclick = () => go(true);
  }
  function dedent(s) {
    const lines = s.replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
    const ind = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
    return lines.map(l => l.slice(ind)).join('\n') + '\n';
  }

  // ------------------------------------------------------------------ lesson pages
  function initLesson(id) {
    const L = lessonById(id) || { id, title: document.title, subject: null };
    if (!lessonById(id)) console.warn(`[MN] lesson "${id}" is not in catalog.js`);
    const art = document.querySelector('article.lesson');
    const subj = subjectById(L.subject);
    // arrived through a goal? (?goal=<id>) then the goal decides previous/next
    const goalId = new URLSearchParams(location.search).get('goal');
    const goal = CAT.goals.find(g => g.id === goalId && g.steps.some(st => st.id === id)) || null;
    document.title = `${L.title} · ${CAT.site.title}`;
    topbar(subj ? h('a', { href: ROOT + 'index.html#subject-' + subj.id }, subj.title) : null);

    const layout = h('div', { class: 'lesson-layout' });
    art.replaceWith(layout);
    const toc = h('aside', { class: 'toc' });
    layout.append(art, toc);

    const kinds = { quiz: initQuiz, problem: initProblem, predict: initPredict, lab: initLab };
    const exEls = [...art.querySelectorAll('.quiz, .problem, .predict, .lab')];
    Store.setLesson(id, { total: exEls.length, visited: Date.now(), title: L.title });
    Store.load().last = id; Store.save();

    // header
    const bar = h('i', { style: 'width:0' });
    const ptxt = h('span');
    const prereqs = (L.prereqs || []).map(lessonById).filter(Boolean);
    const head = h('header', { class: 'lesson-head' },
      goal ? goalBanner(goal, id) : null,
      h('div', { class: 'eyebrow' }, [subj ? subj.title : null, L.kind === 'question' ? 'Question' : L.part].filter(Boolean).join(' · ')),
      h('h1', {}, L.title),
      L.summary ? h('p', { class: 'summary' }, L.summary) : null,
      h('div', { class: 'meta' },
        L.minutes ? h('span', {}, `≈ ${L.minutes} min`) : null,
        prereqs.length ? h('span', {}, 'Builds on: ', ...prereqs.flatMap((p, i) => [i ? ', ' : '', p.status === 'ready' ? h('a', { href: lessonUrl(p) }, p.title) : p.title])) : null,
        exEls.length ? h('span', {}, h('span', { class: 'progress' }, bar), ' ', ptxt) : null));
    art.prepend(head);
    const paintProgress = () => {
      const s = lessonStats(id);
      bar.style.width = (s.total ? 100 * s.solved / s.total : 0) + '%';
      ptxt.textContent = `${s.solved} / ${s.total} exercises`;
    };
    paintProgress();
    MN.on('progress', paintProgress);

    const counters = { quiz: 0, problem: 0, predict: 0, lab: 0 };
    exEls.forEach(el => {
      const kind = Object.keys(kinds).find(k => el.classList.contains(k));
      counters[kind]++;
      if (!el.id) { el.id = `${kind}-${counters[kind]}`; console.warn('[MN] exercise without id; progress may get lost if the page changes', el); }
      try { kinds[kind](el, id, counters[kind]); } catch (e) { console.error('[MN] exercise failed to initialise', el, e); }
    });

    if (!art.querySelector('section.reading')) console.warn('[MN] lesson has no <section class="reading"> (Further reading)');
    buildToc(art, toc);
    lessonFooter(art, L, goal);
    MN.renderMath(document.body).then(() => {
      if (location.hash) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) t.scrollIntoView(); }
    });
  }

  function goalBanner(goal, id) {
    const k = goal.steps.findIndex(st => st.id === id), st = goal.steps[k];
    return h('div', { class: 'goal-banner' }, 'Goal: ', h('a', { href: ROOT + 'index.html#goal-' + goal.id }, goal.title),
      ` · step ${k + 1} of ${goal.steps.length}`, st.detour ? h('span', { class: 'tag detour' }, 'detour') : null);
  }
  const goalHref = (l, goal) => lessonUrl(l) + (goal ? '?goal=' + encodeURIComponent(goal.id) : '');

  function lessonFooter(art, L, goal) {
    const done = h('button', {});
    const paint = () => {
      const d = Store.lesson(L.id).done;
      done.textContent = d ? '✓ Finished (click to undo)' : 'Mark this lesson as finished';
      done.className = d ? '' : 'primary';
    };
    done.onclick = () => { Store.setLesson(L.id, { done: !Store.lesson(L.id).done }); paint(); };
    paint();
    const subj = subjectById(L.subject);
    const seq = goal ? goal.steps.map(st => st.id)
      : L.kind === 'lesson' ? CAT.lessons.filter(x => x.subject === L.subject && x.kind === 'lesson').map(x => x.id) : [];
    const i = seq.indexOf(L.id);
    const link = (lid, cls, word) => {
      const l = lessonById(lid);
      if (!l) return null;
      const inner = [h('span', { class: 'eyebrow' }, word + (goal ? ` · goal` : subj ? ` · ${subj.title}` : '')), l.title];
      return l.status === 'ready' ? h('a', { class: cls, href: goalHref(l, goal) }, ...inner)
        : h('span', { class: cls + ' planned', title: 'Not written yet: ask for it' }, ...inner, h('small', {}, ' (planned)'));
    };
    art.append(h('footer', { class: 'lesson-foot' },
      h('div', { class: 'finish' }, done, h('span', { class: 'muted' }, 'Progress is saved in this browser. Export it from the home page.')),
      i >= 0 ? h('nav', { class: 'pn' }, i > 0 ? link(seq[i - 1], 'prev', '← Previous') : h('span'), i < seq.length - 1 ? link(seq[i + 1], 'next', 'Next →') : null) : null));
  }

  // ------------------------------------------------------------------ home page
  function stateDot(state) { return h('span', { class: 'st-dot ' + state, title: { done: 'finished', started: 'in progress', new: 'not started', planned: 'planned: not written yet' }[state] }); }
  function lessonItem(l, num, opt = {}) {
    const state = lessonState(l), s = lessonStats(l.id);
    const right = state === 'planned' ? 'planned' : s.total ? `${s.solved}/${s.total}` : state === 'done' ? 'done' : '';
    const subj = opt.showSubject ? subjectById(l.subject) : null;
    return h('li', { class: state + (opt.detour ? ' detour' : '') },
      num != null ? h('span', { class: 'n' }, num) : null,
      stateDot(state),
      h('span', { class: 't' }, state === 'planned' ? l.title : h('a', { href: goalHref(l, opt.goal) }, l.title),
        opt.detour ? h('span', { class: 'tag detour' }, 'detour') : null,
        subj ? h('span', { class: 'tag' }, subj.title) : null,
        l.summary ? h('small', {}, l.summary) : null),
      h('span', { class: 's' }, right));
  }

  function renderHome() {
    topbar(null);
    const main = document.getElementById('home');
    const ready = CAT.lessons.filter(l => l.status === 'ready');
    const d = Store.load();
    const solved = Object.values(d.ex).filter(x => x.status === 'solved').length;
    const reviewItems = Object.entries(d.ex).filter(([, v]) => v.status === 'review' || v.status === 'revealed');
    const doneCount = ready.filter(l => lessonState(l) === 'done').length;

    const last = d.last && lessonById(d.last);
    main.append(
      h('section', { class: 'hero' },
        h('div', {},
          h('div', { class: 'eyebrow' }, 'A personal course'),
          h('h1', {}, CAT.site.title),
          h('p', { class: 'summary' }, CAT.site.tagline || '')),
        h('div', { class: 'stats' },
          h('div', { class: 'stat' }, h('div', { class: 'v' }, `${doneCount}/${ready.length}`), h('div', { class: 'k' }, 'lessons finished')),
          h('div', { class: 'stat' }, h('div', { class: 'v' }, solved), h('div', { class: 'k' }, 'exercises solved')),
          h('div', { class: 'stat' }, h('div', { class: 'v' }, reviewItems.length), h('div', { class: 'k' }, 'to review')))),
      last && last.status === 'ready' ? h('div', { class: 'continue' }, 'Continue where you left off: ', h('a', { href: lessonUrl(last) }, last.title)) : '');

    // subjects: the courses
    const ssec = h('section', { class: 'home-section', id: 'subjects' }, h('h2', {}, 'Subjects'),
      h('p', { class: 'sub' }, 'The courses. Each subject is a syllabus in parts; work through it in order, or jump in where you need it. Greyed-out lessons are planned: ask for one and it gets written.'));
    const sc = h('div', { class: 'cards subjects' });
    for (const s of CAT.subjects) {
      const ls_ = CAT.lessons.filter(l => l.subject === s.id && l.kind === 'lesson');
      const written = ls_.filter(l => l.status === 'ready').length, finished = ls_.filter(l => lessonState(l) === 'done').length;
      const bar = h('i', { style: `width:${ls_.length ? 100 * finished / ls_.length : 0}%` });
      sc.append(h('div', { class: 'card', id: 'subject-' + s.id },
        h('h3', {}, s.title), s.blurb ? h('p', {}, s.blurb) : null,
        h('div', { class: 'subject-meta' }, h('span', { class: 'progress' }, bar), ` ${finished} finished · ${written} of ${ls_.length} written`),
        (s.parts || []).flatMap(p => [h('div', { class: 'part-title' }, p.title), h('ul', { class: 'items' }, p.lessons.map(l => lessonItem(lessonById(l.id))))])));
    }
    ssec.append(sc);

    // goals: routes across subjects
    const gsec = h('section', { class: 'home-section', id: 'goals' }, h('h2', {}, 'Goals'),
      h('p', { class: 'sub' }, 'Routes towards one big question, borrowing lessons from several subjects. Follow a goal and the lessons’ previous/next buttons follow it too.'));
    const gc = h('div', { class: 'cards' });
    for (const g of CAT.goals) {
      gc.append(h('div', { class: 'card wide', id: 'goal-' + g.id }, h('h3', {}, g.title), g.blurb ? h('p', {}, g.blurb) : null,
        h('ol', { class: 'items' }, g.steps.map((st, i) => {
          const l = lessonById(st.id);
          return l ? lessonItem(l, i + 1, { goal: g, detour: st.detour, showSubject: true }) : null;
        }))));
    }
    if (!CAT.goals.length) gc.append(h('p', { class: 'empty' }, 'No goals yet.'));
    gsec.append(gc);

    // questions
    const qs = CAT.lessons.filter(l => l.kind === 'question');
    const qsec = h('section', { class: 'home-section', id: 'questions' }, h('h2', {}, 'Questions'),
      h('p', { class: 'sub' }, 'Short pages that each answer one specific question.'),
      qs.length ? h('div', { class: 'card' }, h('ul', { class: 'items' }, qs.map(l => lessonItem(l, null, { showSubject: true })))) : h('p', { class: 'empty' }, 'No questions yet. Ask one and the answer will appear here.'));

    // explorations
    const esec = CAT.explorations.length ? h('section', { class: 'home-section', id: 'explorations' }, h('h2', {}, 'Explorations'),
      h('p', { class: 'sub' }, 'Stand-alone interactive tools.'),
      h('div', { class: 'cards' }, CAT.explorations.map(x => h('div', { class: 'card' }, h('h3', {}, h('a', { href: ROOT + x.path }, x.title)), h('p', {}, x.summary))))) : null;

    // review queue
    const rsec = h('section', { class: 'home-section', id: 'review' }, h('h2', {}, 'Review'),
      h('p', { class: 'sub' }, 'Exercises you marked “review later” or where you looked at the answer. Try them again a few days later: that is when it sticks.'));
    if (reviewItems.length) {
      reviewItems.sort((a, b) => a[1].t - b[1].t);
      rsec.append(h('div', { class: 'card' }, h('ul', { class: 'items' }, reviewItems.map(([k, v]) => {
        const [lid, exid] = k.split('#');
        const l = lessonById(lid);
        if (!l || l.status !== 'ready') return null;
        return h('li', {}, stateDot('started'),
          h('span', { class: 't' }, h('a', { href: lessonUrl(l) + '#' + exid }, v.label || exid), h('small', {}, l.title)),
          h('span', { class: 's' }, v.status === 'review' ? 'marked' : 'answer seen', ' · ', ago(v.t)));
      }))));
    } else rsec.append(h('p', { class: 'empty' }, 'Nothing to review yet.'));

    // data
    const file = h('input', { type: 'file', accept: 'application/json', hidden: true });
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!data.progress) throw new Error('not a Math Notebook export');
        ls.set(STORE_KEY, JSON.stringify(data.progress));
        for (const [k, v] of Object.entries(data.code || {})) ls.set(k, v);
        location.reload();
      } catch (e) { alert('Import failed: ' + e.message); }
    };
    const dsec = h('section', { class: 'home-section', id: 'data' }, h('h2', {}, 'Your progress data'),
      h('p', { class: 'sub' }, 'Progress and your lab code are stored only in this browser. Export them to keep a backup or move to another device.'),
      h('div', { class: 'data-actions' },
        h('button', { onclick: exportData }, 'Export progress'),
        h('button', { onclick: () => file.click() }, 'Import progress'),
        h('button', { onclick: () => { if (confirm('Erase all progress and saved lab code in this browser?')) { Object.keys(localStorage).filter(k => k.startsWith('mn.') && k !== THEME_KEY).forEach(k => ls.del(k)); location.reload(); } } }, 'Reset'),
        file));

    main.append(...[ssec, gsec, qsec, esec, rsec, dsec].filter(Boolean));
    MN.renderMath(main);
  }
  function exportData() {
    const code = {};
    Object.keys(localStorage).filter(k => k.startsWith('mn.code.')).forEach(k => { code[k] = ls.get(k); });
    const blob = new Blob([JSON.stringify({ app: 'math-notebook', exported: new Date().toISOString(), progress: Store.load(), code }, null, 1)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `math-notebook-progress-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove();
  }
  function ago(t) {
    const d = (Date.now() - t) / 86400000;
    return d < 1 ? 'today' : d < 2 ? 'yesterday' : `${Math.floor(d)} days ago`;
  }

  // ------------------------------------------------------------------ book links
  /* <span data-book="Concrete Mathematics Graham Knuth" data-free="https://…">…</span>
     gets an "Amazon ↗" search link (store from CATALOG.site.bookstore) and optionally "free online ↗". */
  function bookLinks(root) {
    const store = (CAT.site.bookstore || 'https://www.amazon.com').replace(/\/$/, '');
    for (const el of root.querySelectorAll('[data-book]')) {
      if (el.querySelector(':scope > .booklinks')) continue;
      const box = h('span', { class: 'booklinks' });
      if (el.dataset.free) box.append(h('a', { href: el.dataset.free, target: '_blank', rel: 'noopener' }, 'free online ↗'));
      box.append(h('a', { href: `${store}/s?k=${encodeURIComponent(el.dataset.book)}&i=stripbooks`, target: '_blank', rel: 'noopener', title: 'Search this book on Amazon' }, 'Amazon ↗'));
      el.append(box);
    }
  }
  MN.bookLinks = bookLinks;

  // ------------------------------------------------------------------ boot
  document.addEventListener('DOMContentLoaded', () => {
    bookLinks(document.body);
    const b = document.body;
    if (b.dataset.lesson) initLesson(b.dataset.lesson);
    else if (b.dataset.page === 'home') renderHome();
    else { topbar(b.dataset.crumb || null); MN.renderMath(document.body); }
  });
})();
