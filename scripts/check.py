#!/usr/bin/env python3
"""Check the Math Notebook site.

Static checks (stdlib only):
  - every 'ready' catalog entry has a page whose <body data-lesson> matches its id
  - exercise ids exist and are unique per page; every lesson has a Further reading section
  - local links and script/style references resolve

Browser checks (needs Playwright; skipped if it is not installed):
  - pages load without JS errors or KaTeX errors
  - every quick check accepts its own answer; every multiple choice has a correct option
  - with --labs: every lab with a solution passes its tests (downloads Pyodide, needs network)

Usage:
  uv run --with playwright scripts/check.py [--labs] [page.html ...]
  (first time: uv run --with playwright playwright install chromium-headless-shell)
"""
import functools
import http.server
import json
import re
import socketserver
import sys
import threading
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
errors: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)
    print("  ✗", msg)


def load_catalog() -> dict:
    """Best-effort static parse of catalog.js: every innermost {...} with an id and a status is a lesson.
    (The browser check below validates the catalog properly.)"""
    src = (ROOT / "catalog.js").read_text()
    lessons = []
    for m in re.finditer(r"\{[^{}]*?\bid:\s*'([^']+)'[^{}]*?\}", src, re.S):
        body = m.group(0)
        get = lambda k: (re.search(rf"\b{k}:\s*'([^']*)'", body) or [None, None])[1]
        if get("status") is None:
            continue
        lessons.append({"id": m.group(1), "status": get("status"), "path": get("path")})
    return {"lessons": lessons}


class PageScan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.body_lesson = None
        self.ex_ids: list[tuple[str, str]] = []
        self.refs: list[str] = []
        self.has_reading = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get("class") or "").split()
        if tag == "body":
            self.body_lesson = a.get("data-lesson")
        if tag in ("div",) and set(cls) & {"quiz", "problem", "predict", "lab"}:
            self.ex_ids.append((next(c for c in cls if c in ("quiz", "problem", "predict", "lab")), a.get("id") or ""))
        if tag == "section" and "reading" in cls:
            self.has_reading = True
        for k in ("href", "src"):
            v = a.get(k)
            if v and not re.match(r"^(https?:|data:|mailto:|#|javascript:)", v):
                self.refs.append(v)


def static_checks(pages: list[Path]) -> None:
    print("Static checks")
    cat = load_catalog()
    ids = [l["id"] for l in cat["lessons"]]
    for dup in {i for i in ids if ids.count(i) > 1}:
        err(f"catalog: duplicate id {dup}")
    for l in cat["lessons"]:
        if l["status"] != "ready":
            continue
        if not l["path"] or not (ROOT / l["path"]).exists():
            err(f"catalog: ready lesson {l['id']} has no page at {l['path']}")
            continue
        scan = PageScan()
        scan.feed((ROOT / l["path"]).read_text())
        if scan.body_lesson != l["id"]:
            err(f"{l['path']}: <body data-lesson> is {scan.body_lesson!r}, catalog id is {l['id']!r}")
        if not scan.has_reading:
            err(f"{l['path']}: missing <section class=\"reading\"> (Further reading)")
    for page in pages:
        scan = PageScan()
        scan.feed(page.read_text())
        rel = page.relative_to(ROOT)
        seen = set()
        for kind, i in scan.ex_ids:
            if not i:
                err(f"{rel}: a .{kind} has no id")
            elif i in seen:
                err(f"{rel}: duplicate exercise id {i}")
            seen.add(i)
        for ref in scan.refs:
            target = (page.parent / ref.split("#")[0].split("?")[0]).resolve()
            if ref.split("#")[0] and not target.exists():
                err(f"{rel}: broken reference {ref}")
        print(f"  ✓ {rel}: {len(scan.ex_ids)} exercises")


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    handler = functools.partial(Quiet, directory=str(ROOT))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/"


CATALOG_JS = """
() => {
  const C = window.CATALOG, out = [], home = {};
  for (const s of C.subjects) for (const p of s.parts || []) for (const l of p.lessons) {
    if (home[l.id]) out.push(`lesson ${l.id} appears twice (${home[l.id]} and ${s.id})`);
    home[l.id] = s.id;
  }
  for (const q of C.questions || []) { if (home[q.id]) out.push(`question ${q.id} reuses a lesson id`); home[q.id] = 'question'; }
  for (const g of C.goals || []) for (const st of g.steps) {
    const id = typeof st === 'string' ? st : st.id;
    if (!home[id]) out.push(`goal ${g.id}: unknown step ${id}`);
  }
  for (const l of MN.CAT.lessons) for (const p of l.prereqs || []) if (!home[p]) out.push(`${l.id}: unknown prerequisite ${p}`);
  return out;
}
"""

QUIZ_JS = """
async () => {
  const out = [];
  for (const q of document.querySelectorAll('.quiz')) {
    if (q.querySelector('.choices')) {
      if (!q.querySelector('.choices > li[data-correct]')) out.push(q.id + ': no option marked data-correct');
      continue;
    }
    const inp = q.querySelector('.answer-row input');
    if (!inp) { out.push(q.id + ': not initialised'); continue; }
    inp.value = (q.dataset.answer || '').split('|')[0];
    q.querySelector('.answer-row button.primary').click();
    const fb = q.querySelector('.feedback');
    if (!fb.classList.contains('ok')) out.push(q.id + ': own answer rejected: ' + fb.textContent);
  }
  for (const p of document.querySelectorAll('.predict')) {
    if (p.querySelector('.choices') && !p.querySelector('.choices > li[data-correct]')) out.push(p.id + ': no option marked data-correct');
  }
  return out;
}
"""


def browser_checks(pages: list[Path], labs: bool) -> None:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("Browser checks skipped (run with: uv run --with playwright scripts/check.py)")
        return
    print("Browser checks")
    httpd, base = serve()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for page_path in pages:
            rel = page_path.relative_to(ROOT).as_posix()
            ctx = browser.new_context()
            page = ctx.new_page()
            problems: list[str] = []
            page.on("pageerror", lambda e: problems.append(f"JS error: {e}"))
            page.on("console", lambda m: problems.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
            page.goto(base + rel, wait_until="networkidle")
            page.wait_for_timeout(300)
            stray = page.evaluate("""() => { const w = document.createTreeWalker(document.querySelector('article') || document.body, NodeFilter.SHOW_TEXT);
                const bad = []; while (w.nextNode()) { const t = w.currentNode.nodeValue.trim(); if (t === 'null' || t === 'undefined' || t === '[object Object]' || t === '[object HTMLDivElement]') bad.push(t); } return bad; }""")
            if stray:
                problems.append(f"stray text node(s) rendered: {stray[:3]} (a null/undefined appended to the DOM?)")
            if page.locator(".katex-error").count():
                for t in page.locator(".katex-error").all_inner_texts()[:5]:
                    problems.append(f"KaTeX error near: {t[:80]}")
            if page.evaluate("document.body.dataset.page === 'home'"):
                problems += page.evaluate(CATALOG_JS)
            if page.evaluate("!!document.body.dataset.lesson"):
                if page.locator(".katex").count() == 0 and "$" in page_path.read_text():
                    problems.append("no math rendered (KaTeX did not load?)")
                problems += page.evaluate(QUIZ_JS)
                if labs:
                    for lab in page.locator(".lab").all():
                        lid = lab.get_attribute("id")
                        sol = lab.locator(".ex-actions button", has_text="Show solution")
                        if not lab.locator("button.primary").count():
                            lab.locator("button", has_text="Run").click()
                            lab.locator(".status", has_text="Ctrl+Enter").wait_for(timeout=120_000)
                            if lab.locator(".out .err").count():
                                problems.append(f"{lid}: starter code raised: {lab.locator('.out').inner_text()[:200]}")
                            continue
                        if not sol.count():
                            continue
                        sol.click()
                        lab.locator(".solution button", has_text="Copy into editor").click()
                        lab.locator("button.primary").click()
                        lab.locator(".status", has_text="Ctrl+Enter").wait_for(timeout=120_000)
                        if not lab.locator(".out .pass").count():
                            problems.append(f"{lid}: solution does not pass: {lab.locator('.out').inner_text()[:300]}")
            for p in problems:
                err(f"{rel}: {p}")
            if not problems:
                print(f"  ✓ {rel}")
            ctx.close()
        browser.close()
    httpd.shutdown()


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    labs = "--labs" in sys.argv
    if args:
        pages = [Path(a).resolve() for a in args]
    else:
        pages = [ROOT / "index.html", ROOT / "library.html"] + sorted((ROOT / "lessons").rglob("*.html"))
    static_checks(pages)
    browser_checks(pages, labs)
    print()
    print("All checks passed." if not errors else f"{len(errors)} problem(s).")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
