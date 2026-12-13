/* Math Notebook: the table of contents of the whole site.
 * Every page and every planned page is listed here; the home page, lesson headers,
 * prev/next links and progress all come from this file. See AUTHORING.md.
 *
 * lesson fields:
 *   id        unique, kebab-case; also the page's <body data-lesson="…">
 *   kind      'lesson' (structured, with exercises) or 'question' (answers one specific question)
 *   subject   id from `subjects`
 *   title, summary (one line)
 *   status    'ready' (page exists) or 'planned' (shown greyed out, no page yet)
 *   path      page location relative to the site root (ready lessons only)
 *   prereqs   ids of lessons this one builds on
 *   minutes   rough study time
 *   optional  true for a side step that the rest of a path does not depend on (shown as "optional")
 *   added     date written (YYYY-MM-DD)
 */
window.CATALOG = {
  site: {
    title: 'Math Notebook',
    bookstore: 'https://www.amazon.com',   // Amazon store used for book search links, e.g. https://www.amazon.nl
    tagline: 'Numerical mathematics, discrete math, primes, analysis: relearned one question at a time, with intuition first, proofs where they matter, and plenty of practice.',
  },

  subjects: [
    { id: 'foundations', title: 'Foundations & proof', blurb: 'Logic, sets, functions and the main proof techniques.' },
    { id: 'discrete', title: 'Discrete mathematics', blurb: 'Sums, counting, recurrences, graphs.' },
    { id: 'number-theory', title: 'Number theory', blurb: 'Divisibility, modular arithmetic, primes and the zeta function.' },
    { id: 'analysis', title: 'Analysis & series', blurb: 'Limits, convergence, power series, and what a divergent sum can mean.' },
    { id: 'complex', title: 'Complex analysis', blurb: 'Complex functions, holomorphy and analytic continuation.' },
    { id: 'numerical', title: 'Numerical methods', blurb: 'Floating point, error, acceleration and approximation: getting real numbers out of a computer.' },
    { id: 'linear-algebra', title: 'Linear algebra', blurb: 'Vectors, matrices, eigenvalues and their uses.' },
  ],

  paths: [
    {
      id: 'minus-one-twelfth',
      title: 'Towards 1 + 2 + 3 + 4 + ⋯ = −1/12',
      blurb: 'From finite sums to the Riemann zeta function: what it really means to say that this divergent sum "equals" −1/12, and why the number keeps turning up.',
      lessons: [
        'sums-and-induction', 'convergence', 'numerical-summation', 'modular-arithmetic',
        'distribution-of-primes', 'euler-product', 'power-series', 'divergent-series',
        'p-adic-numbers', 'hensel-lemma', 'euler-maclaurin', 'complex-functions', 'analytic-continuation', 'smoothed-sums', 'zeta-function',
      ],
    },
  ],

  lessons: [
    {
      id: 'sums-and-induction', kind: 'lesson', subject: 'discrete', status: 'ready',
      title: 'Sums and induction',
      summary: 'Gauss’s trick, sigma notation, geometric sums (and why 1 + 2 + 4 + ⋯ = −1 in a register), telescoping, induction, and how to discover a formula.',
      path: 'lessons/discrete/sums-and-induction.html', prereqs: [], minutes: 120, added: '2026-12-13',
    },
    { id: 'convergence', kind: 'lesson', subject: 'analysis', status: 'planned', title: 'Limits and convergence',
      summary: 'ε–N limits, convergence tests, the harmonic series, and Riemann’s rearrangement shock.', prereqs: ['sums-and-induction'] },
    { id: 'numerical-summation', kind: 'lesson', subject: 'numerical', status: 'planned', title: 'Summing on a computer',
      summary: 'Floating point, rounding error, Kahan summation, and accelerating slow series.', prereqs: ['convergence'] },
    { id: 'modular-arithmetic', kind: 'lesson', subject: 'number-theory', status: 'planned', title: 'Divisibility and modular arithmetic',
      summary: 'gcd, Euclid’s algorithm, unique factorisation, congruences, Fermat’s little theorem.', prereqs: ['sums-and-induction'] },
    { id: 'distribution-of-primes', kind: 'lesson', subject: 'number-theory', status: 'planned', title: 'How the primes are distributed',
      summary: 'Infinitely many primes, sieves, π(x) ≈ x/ln x, and why Σ 1/p diverges.', prereqs: ['modular-arithmetic', 'convergence'] },
    { id: 'euler-product', kind: 'lesson', subject: 'number-theory', status: 'planned', title: 'The Euler product and ζ(2) = π²/6',
      summary: 'Σ 1/nˢ = ∏ 1/(1 − p⁻ˢ): the bridge between sums and primes. The Basel problem.', prereqs: ['distribution-of-primes'] },
    { id: 'power-series', kind: 'lesson', subject: 'analysis', status: 'planned', title: 'Power series',
      summary: 'Taylor series, radius of convergence, and what happens at the edge.', prereqs: ['convergence'] },
    { id: 'divergent-series', kind: 'lesson', subject: 'analysis', status: 'planned', title: 'Summing divergent series',
      summary: 'Cesàro and Abel summation, 1 − 1 + 1 − ⋯ = ½, and why no “nice” method can sum 1 + 2 + 3 + ⋯.', prereqs: ['power-series'] },
    { id: 'p-adic-numbers', kind: 'lesson', subject: 'number-theory', status: 'planned', optional: true, title: 'p-adic numbers: the other way to measure size',
      summary: 'The p-adic absolute value, ℚₚ as a completion of ℚ like ℝ, expansions infinite to the left, ultrametric geometry, and Ostrowski’s theorem.', prereqs: ['modular-arithmetic', 'convergence'] },
    { id: 'hensel-lemma', kind: 'lesson', subject: 'number-theory', status: 'planned', optional: true, title: 'Hensel’s lemma: solving equations digit by digit',
      summary: 'Newton’s method in ℤₚ: lifting solutions mod p to p-adic ones, √−7 in the 2-adics, and why it powers fast modular arithmetic.', prereqs: ['p-adic-numbers'] },
    { id: 'euler-maclaurin', kind: 'lesson', subject: 'numerical', status: 'planned', title: 'Euler–Maclaurin and the Bernoulli numbers',
      summary: 'Sum = integral + corrections. Where −1/12 first shows its face, and Ramanujan’s constant.', prereqs: ['power-series', 'numerical-summation'] },
    { id: 'complex-functions', kind: 'lesson', subject: 'complex', status: 'planned', title: 'Complex functions for engineers',
      summary: 'From phasors to holomorphic functions: complex powers, and why complex differentiability is so strong.', prereqs: ['power-series'] },
    { id: 'analytic-continuation', kind: 'lesson', subject: 'complex', status: 'planned', title: 'Analytic continuation',
      summary: 'Uniqueness, the Gamma function, the eta trick, and the proof that ζ(−1) = −1/12.', prereqs: ['complex-functions', 'euler-product'] },
    { id: 'smoothed-sums', kind: 'lesson', subject: 'analysis', status: 'planned', title: 'Smoothed sums: the honest −1/12',
      summary: 'Σ n·η(n/N) = C·N² − 1/12 + o(1): the part that does not depend on the cutoff. And the Casimir effect.', prereqs: ['euler-maclaurin', 'divergent-series'] },
    { id: 'zeta-function', kind: 'lesson', subject: 'number-theory', status: 'planned', title: 'The Riemann zeta function',
      summary: 'Functional equation, the zeros, the Riemann hypothesis, and rebuilding the primes from the zeros.', prereqs: ['analytic-continuation', 'smoothed-sums'] },
  ],

  explorations: [
    { title: 'Zeta Term Explorer', path: 'explorations/zeta-explorer.html',
      summary: 'Watch ζ(s) being summed term by term, rebuild the primes from the zeros, and see three roads to −1/12.' },
  ],
};
