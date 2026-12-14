/* Math Notebook: the table of contents of the whole site.
 * Every page and every planned page is listed here; the home page, lesson headers,
 * prev/next links and progress all come from this file. See AUTHORING.md.
 *
 * Organisation
 *   subjects   the courses. Each has ordered parts, each part ordered lessons. Every lesson lives in
 *              exactly one place here: this is its home and defines its "previous / next".
 *   goals      routes towards one question, borrowing lessons from any subject, in reading order.
 *              A step is a lesson id, or { id, detour: true } for a step the goal does not depend on.
 *              Goals never own lessons.
 *   questions  short pages answering one specific question (optionally tagged with a subject).
 *
 * lesson fields
 *   id        unique, kebab-case; also the page's <body data-lesson="…">; never rename once ready
 *   title, summary (one line)
 *   status    'ready' (page exists) or 'planned' (shown greyed out, no page yet)
 *   path      page location relative to the site root (ready lessons only)
 *   prereqs   ids of lessons this one builds on (any subject)
 *   minutes   rough study time
 *   added     date written (YYYY-MM-DD)
 */
window.CATALOG = {
  site: {
    title: 'Math Notebook',
    bookstore: 'https://www.amazon.com',   // Amazon store used for book search links, e.g. https://www.amazon.nl
    tagline: 'Number theory, analysis, discrete and numerical mathematics: relearned one subject at a time, with intuition first, proofs where they matter, and plenty of practice.',
  },

  subjects: [
    {
      id: 'foundations', title: 'Foundations & proof',
      blurb: 'The language everything else is written in: logic, sets, functions, proof, and the sizes of infinity.',
      parts: [
        { title: 'Proof and structure', lessons: [
          { id: 'logic-and-proof', status: 'planned', title: 'Logic and proof techniques',
            summary: 'Statements, quantifiers, direct proof, contradiction, contrapositive, and how to read a proof.' },
          { id: 'sets-and-functions', status: 'planned', title: 'Sets, functions and relations',
            summary: 'The vocabulary: sets, maps, injective and surjective, equivalence relations, and why ℚ is built from pairs.', prereqs: ['logic-and-proof'] },
          { id: 'countability', status: 'planned', title: 'Infinity: countable and uncountable',
            summary: 'Hilbert’s hotel, why ℚ is countable, Cantor’s diagonal argument, and why almost every number is transcendental.', prereqs: ['sets-and-functions'] },
        ] },
      ],
    },
    {
      id: 'discrete', title: 'Discrete mathematics',
      blurb: 'Sums, counting, recurrences and graphs: mathematics of finite and integer things.',
      parts: [
        { title: 'Sums and counting', lessons: [
          { id: 'sums-and-induction', status: 'ready', title: 'Sums and induction',
            summary: 'Gauss’s trick, sigma notation, the geometric sum, proof by induction, telescoping, and how to discover a formula with finite differences.',
            path: 'lessons/discrete/sums-and-induction.html', prereqs: [], minutes: 100, added: '2026-12-13' },
          { id: 'counting', status: 'planned', title: 'Counting and binomial coefficients',
            summary: 'Permutations, combinations, Pascal’s triangle, the binomial theorem, and counting by bijection.', prereqs: ['sums-and-induction'] },
          { id: 'inclusion-exclusion', status: 'planned', title: 'Pigeonhole and inclusion–exclusion',
            summary: 'Two simple principles with surprising power, including counting the numbers coprime to n.', prereqs: ['counting'] },
        ] },
        { title: 'Recurrences and structure', lessons: [
          { id: 'recurrences', status: 'planned', title: 'Recurrences and generating functions',
            summary: 'Fibonacci, linear recurrences, and power series used as bookkeeping devices (the z-transform in disguise).', prereqs: ['sums-and-induction'] },
          { id: 'graphs', status: 'planned', title: 'Graphs',
            summary: 'Vertices and edges, trees, Euler and Hamilton paths, colouring, and graphs as matrices.', prereqs: ['counting'] },
        ] },
      ],
    },
    {
      id: 'number-theory', title: 'Number theory',
      blurb: 'What numbers are, how the integers divide, where the primes are, and other ways to measure size.',
      parts: [
        { title: 'What are numbers?', lessons: [
          { id: 'naturals-and-integers', status: 'planned', title: 'Natural numbers and integers',
            summary: 'From counting to ℕ (Peano, induction, well-ordering) to ℤ: why negative numbers, and division with remainder.', prereqs: ['sums-and-induction'] },
          { id: 'rational-numbers', status: 'planned', title: 'Rational numbers and their expansions',
            summary: 'ℚ as fractions, why decimal expansions of fractions repeat, 0.999… = 1, and density: a rational between any two.', prereqs: ['naturals-and-integers'] },
          { id: 'irrational-numbers', status: 'planned', title: 'Irrational numbers: √2, e and π',
            summary: 'The proof that √2 is irrational, why e is, continued fractions, and how well irrationals can be approximated.', prereqs: ['rational-numbers'] },
          { id: 'real-numbers', status: 'ready', title: 'The real numbers: filling the gaps',
            summary: 'Completeness: what ℚ is missing, ℝ built from Cauchy sequences or Dedekind cuts, and the least-upper-bound property.', prereqs: ['irrational-numbers'],
            path: 'lessons/number-theory/real-numbers.html', minutes: 90, added: '2026-12-13' },
          { id: 'algebraic-transcendental', status: 'planned', title: 'Algebraic and transcendental numbers',
            summary: 'Roots of polynomials versus the rest: Liouville’s number, why π and e are transcendental, and why most reals are.', prereqs: ['real-numbers', 'countability'] },
        ] },
        { title: 'Divisibility and primes', lessons: [
          { id: 'modular-arithmetic', status: 'ready', title: 'Divisibility and modular arithmetic',
            summary: 'Congruences, gcd and Euclid’s algorithm, unique factorisation, prime fields 𝔽ₚ, Fermat’s little theorem, RSA and the Chinese remainder theorem.', prereqs: ['naturals-and-integers'],
            path: 'lessons/number-theory/modular-arithmetic.html', minutes: 120, added: '2026-12-13' },
          { id: 'distribution-of-primes', status: 'planned', title: 'How the primes are distributed',
            summary: 'Infinitely many primes, sieves, π(x) ≈ x/ln x, and why Σ 1/p diverges.', prereqs: ['modular-arithmetic', 'convergence'] },
          { id: 'arithmetic-functions', status: 'planned', title: 'Arithmetic functions',
            summary: 'φ(n), the divisor functions, Möbius inversion and Dirichlet convolution: the algebra behind ζ.', prereqs: ['modular-arithmetic'] },
          { id: 'quadratic-residues', status: 'planned', title: 'Squares modulo p',
            summary: 'Which numbers are squares mod p, the Legendre symbol, and quadratic reciprocity.', prereqs: ['modular-arithmetic'] },
        ] },
        { title: 'p-adic numbers', lessons: [
          { id: 'two-adic-numbers', status: 'ready', title: 'Two’s complement and the 2-adic numbers',
            summary: 'Why 1 + 2 + 4 + 8 + ⋯ = −1 in every register: the 2-adic distance, fractions as infinite bit strings, and division by multiplication.', prereqs: ['sums-and-induction'],
            path: 'lessons/number-theory/two-adic-numbers.html', minutes: 70, added: '2026-12-14' },
          { id: 'p-adic-numbers', status: 'ready', title: 'p-adic numbers: the other way to measure size',
            summary: 'The p-adic absolute value, ℚₚ as the other completion of ℚ, why bases 2, 8, 16 and −2 are all ℤ₂ while base 10 is ℤ₂ × ℤ₅, prime fields, Ostrowski.', prereqs: ['two-adic-numbers', 'real-numbers', 'modular-arithmetic'],
            path: 'lessons/number-theory/p-adic-numbers.html', minutes: 100, added: '2026-12-13' },
          { id: 'hensel-lemma', status: 'planned', title: 'Hensel’s lemma: solving equations digit by digit',
            summary: 'Newton’s method in ℤₚ: lifting solutions mod p to p-adic ones, √−7 in the 2-adics, and fast modular arithmetic.', prereqs: ['p-adic-numbers', 'quadratic-residues'] },
        ] },
        { title: 'Analytic number theory', lessons: [
          { id: 'euler-product', status: 'planned', title: 'The Euler product and ζ(2) = π²/6',
            summary: 'Σ 1/nˢ = ∏ 1/(1 − p⁻ˢ): the bridge between sums and primes. The Basel problem.', prereqs: ['distribution-of-primes', 'arithmetic-functions'] },
          { id: 'zeta-function', status: 'planned', title: 'The Riemann zeta function',
            summary: 'Functional equation, the zeros, the Riemann hypothesis, and rebuilding the primes from the zeros.', prereqs: ['euler-product', 'analytic-continuation'] },
        ] },
      ],
    },
    {
      id: 'analysis', title: 'Analysis & series',
      blurb: 'Calculus made precise: limits, derivatives, integrals, power series, and what a divergent sum can mean.',
      parts: [
        { title: 'Limits, derivatives and integrals', lessons: [
          { id: 'convergence', status: 'planned', title: 'Limits and convergence',
            summary: 'ε–N limits, convergence tests, the harmonic series, and Riemann’s rearrangement shock.', prereqs: ['sums-and-induction'] },
          { id: 'continuity-derivatives', status: 'planned', title: 'Continuity and derivatives, rigorously',
            summary: 'ε–δ, the intermediate and mean value theorems, and what completeness of ℝ buys you.', prereqs: ['convergence', 'real-numbers'] },
          { id: 'integration', status: 'planned', title: 'The integral and the fundamental theorem of calculus',
            summary: 'Riemann sums, why integration undoes differentiation, and the first look at sums versus integrals.', prereqs: ['continuity-derivatives'] },
          { id: 'taylor-series', status: 'planned', title: 'Taylor’s theorem',
            summary: 'Polynomial approximation with an error bound: the most used theorem in engineering.', prereqs: ['integration'] },
        ] },
        { title: 'Series', lessons: [
          { id: 'power-series', status: 'planned', title: 'Power series',
            summary: 'Radius of convergence, term-by-term calculus, and what happens at the edge.', prereqs: ['taylor-series'] },
          { id: 'divergent-series', status: 'planned', title: 'Summing divergent series',
            summary: 'Cesàro and Abel summation, 1 − 1 + 1 − ⋯ = ½, and why no “nice” method can sum 1 + 2 + 3 + ⋯.', prereqs: ['power-series'] },
          { id: 'smoothed-sums', status: 'planned', title: 'Smoothed sums: the honest −1/12',
            summary: 'Σ n·η(n/N) = C·N² − 1/12 + o(1): the part that does not depend on the cutoff. And the Casimir effect.', prereqs: ['euler-maclaurin', 'divergent-series'] },
        ] },
      ],
    },
    {
      id: 'complex', title: 'Complex analysis',
      blurb: 'Calculus with complex numbers: rigid, beautiful, and the home of analytic continuation.',
      parts: [
        { title: 'Complex functions', lessons: [
          { id: 'complex-functions', status: 'planned', title: 'Complex functions for engineers',
            summary: 'From phasors to complex functions: e^(iθ), complex powers nˢ, and functions as maps of the plane.', prereqs: ['power-series'] },
          { id: 'holomorphic-functions', status: 'planned', title: 'Holomorphic functions',
            summary: 'Complex differentiability, the Cauchy–Riemann equations, and why it is so much stronger than the real kind.', prereqs: ['complex-functions'] },
          { id: 'cauchy-theorem', status: 'planned', title: 'Contour integrals and Cauchy’s theorem',
            summary: 'Integrating along paths, Cauchy’s theorem and integral formula: a function is determined by its boundary.', prereqs: ['holomorphic-functions', 'integration'] },
          { id: 'residues', status: 'planned', title: 'Residues',
            summary: 'Poles, residues, and computing real integrals (and inverse Laplace transforms) by going complex.', prereqs: ['cauchy-theorem'] },
        ] },
        { title: 'Continuation', lessons: [
          { id: 'analytic-continuation', status: 'planned', title: 'Analytic continuation',
            summary: 'Uniqueness of continuation, the eta trick, and the proof that ζ(−1) = −1/12.', prereqs: ['holomorphic-functions', 'euler-product'] },
          { id: 'gamma-function', status: 'planned', title: 'The Gamma function',
            summary: 'n! for all complex numbers, its reflection formula, and its role in the functional equation of ζ.', prereqs: ['analytic-continuation'] },
        ] },
      ],
    },
    {
      id: 'numerical', title: 'Numerical methods',
      blurb: 'Getting real numbers out of a computer: floating point, error, iteration and approximation.',
      parts: [
        { title: 'Computing with real numbers', lessons: [
          { id: 'numerical-summation', status: 'planned', title: 'Summing on a computer',
            summary: 'Floating point, rounding error, Kahan summation, and accelerating slowly converging series.', prereqs: ['convergence'] },
          { id: 'root-finding', status: 'planned', title: 'Root finding and Newton’s method',
            summary: 'Bisection, fixed-point iteration, Newton’s quadratic convergence, and when it fails.', prereqs: ['taylor-series'] },
          { id: 'interpolation', status: 'planned', title: 'Interpolation and approximation',
            summary: 'Polynomial interpolation, Runge’s phenomenon, Chebyshev points.', prereqs: ['taylor-series'] },
          { id: 'euler-maclaurin', status: 'planned', title: 'Numerical integration, Euler–Maclaurin and Bernoulli numbers',
            summary: 'Trapezoid rule and its error, sum = integral + corrections, and where −1/12 first shows its face.', prereqs: ['integration', 'power-series', 'numerical-summation'] },
        ] },
      ],
    },
    {
      id: 'linear-algebra', title: 'Linear algebra',
      blurb: 'Vectors, matrices and linear maps: the workhorse of applied mathematics.',
      parts: [
        { title: 'Core', lessons: [
          { id: 'vectors-and-matrices', status: 'planned', title: 'Vectors, matrices and linear maps',
            summary: 'Matrices as transformations, solving systems, rank, determinants.' },
          { id: 'eigenvalues', status: 'planned', title: 'Eigenvalues and eigenvectors',
            summary: 'Directions a map only stretches; diagonalisation and powers of matrices.', prereqs: ['vectors-and-matrices'] },
          { id: 'svd', status: 'planned', title: 'The singular value decomposition',
            summary: 'Every matrix is rotate–stretch–rotate; low-rank approximation and least squares.', prereqs: ['eigenvalues'] },
        ] },
      ],
    },
    {
      id: 'fourier', title: 'Fourier analysis',
      blurb: 'Signals as sums of waves, from Fourier series to the FFT and Poisson summation.',
      parts: [
        { title: 'Series and transforms', lessons: [
          { id: 'fourier-series', status: 'planned', title: 'Fourier series',
            summary: 'Periodic functions as sums of sines and cosines, convergence, and the Gibbs phenomenon.', prereqs: ['convergence', 'integration'] },
          { id: 'fourier-transform', status: 'planned', title: 'The Fourier transform',
            summary: 'From series to integrals, convolution, uncertainty, and the spectra you know from signals.', prereqs: ['fourier-series'] },
          { id: 'dft-fft', status: 'planned', title: 'The DFT and the FFT',
            summary: 'Sampling, the discrete Fourier transform, and the divide-and-conquer trick behind the FFT.', prereqs: ['fourier-transform', 'vectors-and-matrices'] },
          { id: 'poisson-summation', status: 'planned', title: 'Poisson summation',
            summary: 'Σ f(n) = Σ f̂(k): sampling theory, theta functions, and a route to the functional equation of ζ.', prereqs: ['fourier-transform'] },
        ] },
      ],
    },
    {
      id: 'probability', title: 'Probability',
      blurb: 'Reasoning about chance, from coin flips to the central limit theorem and random matrices.',
      parts: [
        { title: 'Foundations of chance', lessons: [
          { id: 'probability-basics', status: 'planned', title: 'Probability and random variables',
            summary: 'Events, conditional probability, Bayes, expectation and variance.', prereqs: ['counting'] },
          { id: 'distributions', status: 'planned', title: 'Distributions: binomial, Poisson, normal',
            summary: 'The distributions that keep turning up, and how they arise as limits of each other.', prereqs: ['probability-basics', 'integration'] },
        ] },
        { title: 'Limit theorems', lessons: [
          { id: 'law-of-large-numbers', status: 'planned', title: 'The law of large numbers',
            summary: 'Why averages settle: Chebyshev’s inequality and the weak and strong laws.', prereqs: ['distributions', 'convergence'] },
          { id: 'central-limit-theorem', status: 'planned', title: 'The central limit theorem',
            summary: 'Why the bell curve is everywhere: sums of independent errors, a proof via characteristic functions, and the Erdős–Kac theorem for prime factors.', prereqs: ['law-of-large-numbers', 'fourier-transform'] },
        ] },
        { title: 'Randomness in the wild', lessons: [
          { id: 'random-walks', status: 'planned', title: 'Random walks',
            summary: 'Gambler’s ruin, recurrence in 1 and 2 dimensions, and Brownian motion.', prereqs: ['central-limit-theorem'] },
          { id: 'primes-and-randomness', status: 'planned', title: 'Primes, randomness and random matrices',
            summary: 'Cramér’s random model of the primes, and why the zeros of ζ space out like eigenvalues of random matrices.', prereqs: ['central-limit-theorem', 'eigenvalues', 'zeta-function'] },
        ] },
      ],
    },
  ],

  goals: [
    {
      id: 'minus-one-twelfth',
      title: 'Why 1 + 2 + 3 + 4 + ⋯ = −1/12',
      blurb: 'From finite sums to the Riemann zeta function: what it really means to say that this divergent sum “equals” −1/12, and why the number keeps turning up. Detours are worth it, but the main argument does not depend on them.',
      steps: [
        'sums-and-induction',
        { id: 'two-adic-numbers', detour: true },
        { id: 'real-numbers', detour: true },
        'convergence',
        { id: 'numerical-summation', detour: true },
        { id: 'integration', detour: true },
        'taylor-series',
        'power-series',
        'divergent-series',
        'euler-maclaurin',
        { id: 'modular-arithmetic', detour: true },
        { id: 'distribution-of-primes', detour: true },
        'euler-product',
        'complex-functions',
        'holomorphic-functions',
        'analytic-continuation',
        'smoothed-sums',
        'zeta-function',
      ],
    },
  ],

  questions: [],

  explorations: [
    { title: 'Zeta Term Explorer', path: 'explorations/zeta-explorer.html',
      summary: 'Watch ζ(s) being summed term by term, rebuild the primes from the zeros, and see three roads to −1/12.' },
  ],
};
