# Math Notebook

A personal math course: numerical mathematics, discrete math, primes and analysis, written
topic by topic. Intuition first, proofs where they matter, and practice on every page
(auto-checked quick checks, pen-and-paper problems with hints, predict-then-play figures,
and Python labs that run in the browser).

Plain static site with no build step: open it through any static file server,
e.g. `python3 -m http.server`, and browse to http://localhost:8000.

- `catalog.js`: table of contents (subjects → parts → lessons, goals, questions)
- `lessons/<subject>/<id>.html`: one page per lesson or question
- `assets/`: shared CSS and JS (KaTeX math, exercises, plotting, Pyodide worker)
- `explorations/`: stand-alone interactive tools
- `scripts/check.py`: site checks (`uv run --with playwright scripts/check.py --labs`)
