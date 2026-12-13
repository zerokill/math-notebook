/* Math Notebook: a small, safe math-expression parser for checking typed answers.
 *
 *   MN.expr.parse("n(n+1)/2")      -> AST (throws Error with a readable message)
 *   MN.expr.evaluate(ast, {n: 3})  -> 6
 *   MN.expr.toTeX(ast)             -> "\frac{n\left(n+1\right)}{2}"
 *
 * Supports + - * / ^ (and **), unary minus, factorial !, |x|, implicit multiplication
 * (2n, n(n+1), 2pi), constants pi, e, phi, and the usual functions.
 * Unicode input such as π, −, ×, ·, √, ², ³ is normalised first.
 */
(function () {
  'use strict';

  const CONSTS = { pi: Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2, inf: Infinity };
  const FUNCS = {
    sqrt: Math.sqrt, cbrt: Math.cbrt, exp: Math.exp, ln: Math.log, log: Math.log,
    log10: Math.log10, log2: Math.log2, sin: Math.sin, cos: Math.cos, tan: Math.tan,
    asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh,
    tanh: Math.tanh, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round,
    sign: Math.sign, gamma: gamma, binom: binom, C: binom, min: Math.min, max: Math.max,
  };

  function gamma(x) { // Lanczos approximation, about 15 significant digits
    if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    x -= 1;
    let a = c[0];
    const t = x + g + 0.5;
    for (let i = 1; i < 9; i++) a += c[i] / (x + i);
    return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a;
  }
  function factorial(n) {
    if (Number.isInteger(n) && n >= 0 && n <= 170) { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
    return gamma(n + 1);
  }
  function binom(n, k) {
    if (Number.isInteger(n) && Number.isInteger(k)) {
      if (k < 0 || k > n) return 0;
      let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r);
    }
    return factorial(n) / (factorial(k) * factorial(n - k));
  }

  function normalise(s) {
    return s
      .replace(/[−–—]/g, '-').replace(/[×·⋅∙]/g, '*').replace(/÷/g, '/')
      .replace(/π/g, 'pi').replace(/φ/g, 'phi').replace(/∞/g, 'inf').replace(/√/g, 'sqrt')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^')
      .replace(/(\d),(\d{3})(?!\d)/g, '$1$2'); // 1,000 -> 1000 (but keep binom(n,k))
  }

  function tokenize(src, knownVars) {
    const s = normalise(src);
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(s.slice(i));
      if (num) { toks.push({ t: 'num', v: parseFloat(num[0]), s: num[0] }); i += num[0].length; continue; }
      const id = /^[A-Za-z_][A-Za-z_0-9]*/.exec(s.slice(i));
      if (id) {
        const w = id[0];
        if (w in FUNCS || w in CONSTS || knownVars.has(w)) toks.push({ t: 'id', v: w });
        else if (/^[A-Za-z]+$/.test(w) && [...w].every(c => knownVars.has(c) || c in CONSTS)) {
          for (const c of w) toks.push({ t: 'id', v: c }); // "nk" -> n k (implicit product)
        } else throw new Error(`unknown name “${w}”` + (knownVars.size ? ` (you can use ${[...knownVars].join(', ')})` : ''));
        i += w.length; continue;
      }
      if ('+-*/^(),!|'.includes(ch)) { toks.push({ t: ch }); i++; continue; }
      throw new Error(`unexpected character “${ch}”`);
    }
    return toks;
  }

  function parse(src, vars) {
    const knownVars = new Set(vars || []);
    const toks = tokenize(String(src), knownVars);
    if (!toks.length) throw new Error('empty answer');
    let p = 0;
    const peek = () => toks[p];
    const eat = t => { if (peek() && peek().t === t) return toks[p++]; return null; };
    const want = t => { const k = eat(t); if (!k) throw new Error(`expected “${t}”`); return k; };
    let absDepth = 0;

    function expr() {
      let a = term();
      for (;;) {
        if (eat('+')) a = { t: 'bin', op: '+', a, b: term() };
        else if (eat('-')) a = { t: 'bin', op: '-', a, b: term() };
        else return a;
      }
    }
    function startsAtom(k) {
      if (!k) return false;
      if (k.t === 'num' || k.t === 'id' || k.t === '(') return true;
      return k.t === '|' && absDepth === 0; // a "|" inside |...| closes it
    }
    function term() {
      let a = unary();
      for (;;) {
        if (eat('*')) a = { t: 'bin', op: '*', a, b: unary() };
        else if (eat('/')) a = { t: 'bin', op: '/', a, b: unary() };
        else if (startsAtom(peek())) a = { t: 'bin', op: '*', a, b: power(), implicit: true };
        else return a;
      }
    }
    function unary() {
      if (eat('-')) return { t: 'neg', a: unary() };
      if (eat('+')) return unary();
      return power();
    }
    function power() {
      const base = postfix();
      if (eat('^')) return { t: 'bin', op: '^', a: base, b: unary() };
      return base;
    }
    function postfix() {
      let a = primary();
      while (eat('!')) a = { t: 'fact', a };
      return a;
    }
    function primary() {
      const k = peek();
      if (!k) throw new Error('the expression ends too early');
      if (eat('num')) return { t: 'num', v: k.v, s: k.s };
      if (eat('(')) { const e = expr(); want(')'); return { t: 'paren', a: e }; }
      if (k.t === '|') {
        p++; absDepth++; const e = expr(); absDepth--; want('|');
        return { t: 'call', f: 'abs', args: [e] };
      }
      if (eat('id')) {
        if (k.v in FUNCS) {
          if (!eat('(')) throw new Error(`write ${k.v}(…) with brackets`);
          const args = [expr()];
          while (eat(',')) args.push(expr());
          want(')');
          return { t: 'call', f: k.v, args };
        }
        if (k.v in CONSTS) return { t: 'const', n: k.v };
        return { t: 'var', n: k.v };
      }
      throw new Error(`unexpected “${k.t === 'num' ? k.s : k.t}”`);
    }
    const ast = expr();
    if (p < toks.length) throw new Error(`unexpected “${toks[p].t === 'num' ? toks[p].s : toks[p].v || toks[p].t}”`);
    return ast;
  }

  function evaluate(n, env) {
    switch (n.t) {
      case 'num': return n.v;
      case 'const': return CONSTS[n.n];
      case 'var': if (!(n.n in env)) throw new Error(`no value for ${n.n}`); return env[n.n];
      case 'paren': return evaluate(n.a, env);
      case 'neg': return -evaluate(n.a, env);
      case 'fact': return factorial(evaluate(n.a, env));
      case 'call': return FUNCS[n.f](...n.args.map(a => evaluate(a, env)));
      case 'bin': {
        const a = evaluate(n.a, env), b = evaluate(n.b, env);
        switch (n.op) {
          case '+': return a + b; case '-': return a - b; case '*': return a * b;
          case '/': return a / b; case '^': return Math.pow(a, b);
        }
      }
    }
    throw new Error('bad expression');
  }

  // ----- TeX rendering, for the live preview under answer boxes -----
  const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, neg: 2, '^': 4 };
  const GREEK = { pi: '\\pi', phi: '\\varphi', inf: '\\infty', alpha: '\\alpha', beta: '\\beta', theta: '\\theta', lambda: '\\lambda', mu: '\\mu', sigma: '\\sigma' };
  const lr = s => `\\left(${s}\\right)`;
  function prec(n) {
    if (n.t === 'bin') return PREC[n.op];
    if (n.t === 'neg') return PREC.neg;
    if (n.t === 'fact') return 5;
    return 9;
  }
  function toTeX(n) {
    switch (n.t) {
      case 'num': return n.s || String(n.v);
      case 'const': return GREEK[n.n] || n.n;
      case 'var': return GREEK[n.n] || n.n;
      case 'paren': return lr(toTeX(n.a));
      case 'neg': return '-' + (prec(n.a) <= 2 ? lr(toTeX(n.a)) : toTeX(n.a));
      case 'fact': return (prec(n.a) < 9 ? lr(toTeX(n.a)) : toTeX(n.a)) + '!';
      case 'call': {
        const args = n.args.map(toTeX);
        if (n.f === 'sqrt') return `\\sqrt{${args[0]}}`;
        if (n.f === 'abs') return `\\left|${args[0]}\\right|`;
        if (n.f === 'binom' || n.f === 'C') return `\\binom{${args[0]}}{${args[1]}}`;
        if (n.f === 'floor') return `\\lfloor ${args[0]} \\rfloor`;
        if (n.f === 'ceil') return `\\lceil ${args[0]} \\rceil`;
        if (n.f === 'gamma') return `\\Gamma${lr(args.join(', '))}`;
        const name = ['sin', 'cos', 'tan', 'exp', 'ln', 'log', 'sinh', 'cosh', 'tanh'].includes(n.f) ? `\\${n.f}` : `\\operatorname{${n.f}}`;
        return name + lr(args.join(', '));
      }
      case 'bin': {
        const strip = x => (x.t === 'paren' ? x.a : x);
        if (n.op === '/') return `\\frac{${toTeX(strip(n.a))}}{${toTeX(strip(n.b))}}`;
        if (n.op === '^') {
          const base = n.a.t === 'paren' || prec(n.a) >= 9 ? toTeX(n.a) : lr(toTeX(n.a));
          return `{${base}}^{${toTeX(strip(n.b))}}`;
        }
        const p = PREC[n.op];
        let a = toTeX(n.a), b = toTeX(n.b);
        if (prec(n.a) < p) a = lr(a);
        if (prec(n.b) < p || (n.op === '-' && prec(n.b) === p && n.b.t === 'bin')) b = lr(b);
        if (n.op === '*') {
          const juxt = n.b.t === 'var' || n.b.t === 'const' || n.b.t === 'paren' || n.b.t === 'call' ||
            (n.b.t === 'bin' && n.b.op === '^' && n.b.a.t !== 'num');
          return a + (juxt && n.a.t !== 'neg' ? ' ' : ' \\cdot ') + b;
        }
        return `${a} ${n.op} ${b}`;
      }
    }
    return '?';
  }

  // Do two expressions agree? Numbers: relative tolerance. Formulas: compare at test points.
  function close(a, b, tol) {
    if (!isFinite(a) || !isFinite(b)) return a === b;
    return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
  }

  (window.MN = window.MN || {}).expr = { parse, evaluate, toTeX, close, factorial, gamma, binom };
})();
