// Maths in node metadata (titles, summaries, component props) outside the MDX body.
//
// - renderInlineTex(s): HTML for a short string with `$...$` maths, rendered by KaTeX at build
//   time; the text between the maths is HTML-escaped. Use with set:html.
// - texToPlain(s): readable Unicode plain text, for places that cannot hold HTML: <title>,
//   meta descriptions, title/aria-label attributes and the Cytoscape labels on the map.
//
// Only relative imports with full file extensions, so `node` can run its unit test directly (tex.test.ts).
import katex from 'katex';
import { glueInlineHtml } from './rehype-math-nowrap.mjs';

type Piece = { math: false; text: string } | { math: true; tex: string; display: boolean };

/** Split a string into text and maths pieces. `\$` is a literal dollar; an unclosed `$` is text. */
export function splitTex(s: string): Piece[] {
  const out: Piece[] = [];
  let text = '';
  let i = 0;
  const flush = () => {
    if (text) out.push({ math: false, text });
    text = '';
  };
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && s[i + 1] === '$') {
      text += '$';
      i += 2;
      continue;
    }
    if (c === '$') {
      const display = s[i + 1] === '$';
      const delim = display ? '$$' : '$';
      let j = i + delim.length;
      let close = -1;
      while (j < s.length) {
        if (s[j] === '\\') {
          j += 2;
          continue;
        }
        if (s.startsWith(delim, j)) {
          close = j;
          break;
        }
        j++;
      }
      const tex = close >= 0 ? s.slice(i + delim.length, close) : '';
      if (close >= 0 && tex.trim()) {
        flush();
        out.push({ math: true, tex, display });
        i = close + delim.length;
        continue;
      }
    }
    text += c;
    i++;
  }
  flush();
  return out;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const cache = new Map<string, string>();

/** Render `$...$` maths in a short string to KaTeX HTML; everything else is escaped. */
export function renderInlineTex(s: string | undefined | null): string {
  if (!s) return '';
  const hit = cache.get(s);
  if (hit !== undefined) return hit;
  // Short formulas and the punctuation stuck to them do not wrap (see rehype-math-nowrap.mjs).
  const html = glueInlineHtml(
    splitTex(s).map((p) =>
      p.math
        ? { math: true, tex: p.tex, html: katex.renderToString(p.tex, { throwOnError: false, strict: 'ignore', output: 'htmlAndMathml', displayMode: false }) }
        : { math: false, text: p.text, html: '' },
    ),
    escapeHtml,
  );
  cache.set(s, html);
  return html;
}

/** True if the string contains maths delimiters. */
export function hasTex(s: string | undefined | null): boolean {
  return !!s && splitTex(s).some((p) => p.math);
}

// ---------------------------------------------------------------------------------------------
// TeX to Unicode plain text.

const SYMBOLS: Record<string, string> = {
  // Greek
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π',
  varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'ϕ',
  varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ',
  Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  // letters and constants
  ell: 'ℓ', wp: '℘', infty: '∞', emptyset: '∅', varnothing: '∅', partial: '∂', nabla: '∇', hbar: 'ℏ',
  aleph: 'ℵ', imath: 'ı', jmath: 'ȷ', Re: 'ℜ', Im: 'ℑ',
  // relations
  ge: '≥', geq: '≥', le: '≤', leq: '≤', ne: '≠', neq: '≠', cong: '≅', equiv: '≡', sim: '∼', simeq: '≃',
  approx: '≈', in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
  subsetneq: '⊊', mid: '∣', nmid: '∤', divides: '∣', lt: '<', gt: '>', parallel: '∥', perp: '⊥',
  to: '→', rightarrow: '→', longrightarrow: '⟶', leftarrow: '←', gets: '←', mapsto: '↦',
  longmapsto: '⟼', Rightarrow: '⇒', Leftarrow: '⇐', iff: '⟺', implies: '⟹', Leftrightarrow: '⇔',
  hookrightarrow: '↪', twoheadrightarrow: '↠', leftrightarrow: '↔', xrightarrow: '→',
  triangleleft: '◁', trianglelefteq: '⊴', lhd: '◁', unlhd: '⊴', prec: '≺', succ: '≻', ll: '≪', gg: '≫',
  // operators
  times: '×', cdot: '·', cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱', pm: '±', mp: '∓',
  div: '÷', ast: '∗', star: '⋆', circ: '∘', bullet: '•', otimes: '⊗', oplus: '⊕', cap: '∩', cup: '∪',
  bigcap: '⋂', bigcup: '⋃', bigoplus: '⨁', bigotimes: '⨂', setminus: '∖', smallsetminus: '∖',
  backslash: '\\', wedge: '∧', land: '∧', vee: '∨', lor: '∨', neg: '¬', lnot: '¬', forall: '∀',
  exists: '∃', nexists: '∄', sum: '∑', prod: '∏', coprod: '∐', int: '∫', oint: '∮', sqcup: '⊔',
  prime: '′', dagger: '†', ltimes: '⋉', rtimes: '⋊', amalg: '⨿',
  // delimiters
  langle: '⟨', rangle: '⟩', lvert: '|', rvert: '|', vert: '|', lVert: '‖', rVert: '‖', Vert: '‖',
  lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', '{': '{', '}': '}', lbrace: '{', rbrace: '}', '|': '‖', '#': '#',
  '%': '%', '&': '&', _: '_', $: '$',
  // spacing
  ',': ' ', ';': ' ', ':': ' ', '!': '', ' ': ' ', quad: ' ', qquad: ' ', enspace: ' ', thinspace: ' ',
  // named operators
  colon: ':', bmod: ' mod ', mod: ' mod ',
};
const RELATIONS = new Set([
  'ge', 'geq', 'le', 'leq', 'ne', 'neq', 'cong', 'equiv', 'sim', 'simeq', 'approx', 'in', 'notin', 'ni',
  'subset', 'subseteq', 'supset', 'supseteq', 'subsetneq', 'mid', 'nmid', 'to', 'rightarrow',
  'longrightarrow', 'leftarrow', 'gets', 'mapsto', 'longmapsto', 'Rightarrow', 'Leftarrow', 'iff',
  'implies', 'Leftrightarrow', 'hookrightarrow', 'twoheadrightarrow', 'leftrightarrow', 'times',
  'otimes', 'oplus', 'cup', 'cap', 'setminus', 'triangleleft', 'trianglelefteq', 'lhd', 'unlhd', 'pm',
  'mp', 'circ', 'll', 'gg', 'parallel', 'perp', 'prec', 'succ',
]);
const NAMED_OPS = new Set([
  'sin', 'cos', 'tan', 'log', 'ln', 'exp', 'det', 'dim', 'deg', 'ker', 'gcd', 'lcm', 'max', 'min',
  'sup', 'inf', 'lim', 'liminf', 'limsup', 'Hom', 'arg', 'Pr', 'hom',
]);
const IGNORED = new Set([
  'left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'displaystyle',
  'textstyle', 'scriptstyle', 'limits', 'nolimits', 'middle', 'mathstrut', 'strut',
]);

const ALPHA_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ALPHA_LOWER = 'abcdefghijklmnopqrstuvwxyz';
const fromCodes = (s: string) => [...s];
// Letter-like alphabets. Holes in the Unicode mathematical blocks use the older letterlike symbols.
const BB_UPPER = fromCodes('𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ');
const BB_LOWER = fromCodes('𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫');
const BB_DIGIT = fromCodes('𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡');
const FRAK_UPPER = fromCodes('𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ');
const FRAK_LOWER = fromCodes('𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷');
const CAL_UPPER = fromCodes('𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵');

function mapAlphabet(s: string, upper: string[], lower?: string[], digits?: string[]): string {
  return [...s]
    .map((ch) => {
      let k = ALPHA_UPPER.indexOf(ch);
      if (k >= 0) return upper[k];
      k = ALPHA_LOWER.indexOf(ch);
      if (k >= 0 && lower) return lower[k];
      k = '0123456789'.indexOf(ch);
      if (k >= 0 && digits) return digits[k];
      return ch;
    })
    .join('');
}

const SUP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ',
  f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ',
  s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ', A: 'ᴬ', B: 'ᴮ', D: 'ᴰ', E: 'ᴱ',
  G: 'ᴳ', H: 'ᴴ', I: 'ᴵ', J: 'ᴶ', K: 'ᴷ', L: 'ᴸ', M: 'ᴹ', N: 'ᴺ', O: 'ᴼ', P: 'ᴾ', R: 'ᴿ', T: 'ᵀ',
  U: 'ᵁ', V: 'ⱽ', W: 'ᵂ', '×': 'ˣ', '∗': '*', '*': '*', '′': '′', "'": '′', '∨': '∨', '∧': '∧',
  'ℓ': 'ˡ', '⊥': '⊥', 'θ': 'ᶿ', 'ϕ': 'ᵠ', 'φ': 'ᵠ', 'χ': 'ᵡ', 'β': 'ᵝ', 'γ': 'ᵞ', 'δ': 'ᵟ', ' ': '',
};
const SUB: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ',
  k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
  'β': 'ᵦ', 'γ': 'ᵧ', 'ρ': 'ᵨ', 'ϕ': 'ᵩ', 'φ': 'ᵩ', 'χ': 'ᵪ', ' ': '',
};

function script(s: string, table: Record<string, string>, mark: '^' | '_'): string {
  const t = s.trim();
  if (!t) return '';
  const chars = [...t];
  if (chars.every((ch) => ch in table)) return chars.map((ch) => table[ch]).join('');
  // Primes are written as superscripts in TeX: x^{\prime} is just x′.
  if (mark === '^' && /^′+$/.test(t)) return t;
  return chars.length === 1 ? `${mark}${t}` : `${mark}(${t})`;
}

/** Combine a diacritic with the last character of `s` (bar, hat, tilde, ...). */
function accent(s: string, mark: string): string {
  const chars = [...s];
  if (chars.length === 0) return mark;
  if (chars.length === 1) return s + mark;
  return `(${s})${mark}`;
}
const ACCENTS: Record<string, string> = {
  bar: '\u0304', overline: '\u0305', hat: '\u0302', widehat: '\u0302', tilde: '\u0303',
  widetilde: '\u0303', dot: '\u0307', ddot: '\u0308', vec: '\u20d7', check: '\u030c', breve: '\u0306',
  acute: '\u0301', grave: '\u0300', underline: '\u0332',
};
const FONTS: Record<string, (s: string) => string> = {
  mathbb: (s) => mapAlphabet(s, BB_UPPER, BB_LOWER, BB_DIGIT),
  Bbb: (s) => mapAlphabet(s, BB_UPPER, BB_LOWER, BB_DIGIT),
  mathfrak: (s) => mapAlphabet(s, FRAK_UPPER, FRAK_LOWER),
  mathcal: (s) => mapAlphabet(s, CAL_UPPER),
  mathscr: (s) => mapAlphabet(s, CAL_UPPER),
};
const PLAIN_ARG = new Set([
  'mathrm', 'mathit', 'mathbf', 'mathsf', 'mathtt', 'boldsymbol', 'bm', 'text', 'textrm', 'textit',
  'textbf', 'textsf', 'texttt', 'emph', 'mbox', 'operatorname', 'mathop', 'mathbin', 'mathrel',
  'mathord', 'hbox', 'textup', 'textnormal', 'mathnormal', 'pmb',
]);

/** Convert the maths of one `$...$` (without delimiters) to Unicode text. */
export function mathToPlain(tex: string): string {
  let i = 0;

  const skipSpace = () => {
    while (i < tex.length && /\s/.test(tex[i])) i++;
  };
  const readName = (): string => {
    // after a backslash
    const m = /^[a-zA-Z]+/.exec(tex.slice(i));
    if (m) {
      i += m[0].length;
      return m[0];
    }
    return tex[i++] ?? '';
  };
  /** Raw text of a {group} (no conversion), or of the next single token. */
  const readRawArg = (): string => {
    skipSpace();
    if (tex[i] === '{') {
      let depth = 0;
      const start = i;
      for (; i < tex.length; i++) {
        if (tex[i] === '\\') {
          i++;
          continue;
        }
        if (tex[i] === '{') depth++;
        else if (tex[i] === '}' && --depth === 0) break;
      }
      const inner = tex.slice(start + 1, i);
      i++;
      return inner;
    }
    if (tex[i] === '\\') {
      const start = i;
      i++;
      const name = readName();
      // `_\mathbb{Q}`: a macro used as a bare argument brings its own argument along.
      if (name in FONTS || PLAIN_ARG.has(name) || name in ACCENTS || name === 'sqrt') readRawArg();
      return tex.slice(start, i);
    }
    return tex[i++] ?? '';
  };
  const readArg = (): string => mathToPlain(readRawArg());
  const readOptional = (): string | undefined => {
    skipSpace();
    if (tex[i] !== '[') return undefined;
    const end = tex.indexOf(']', i);
    if (end < 0) return undefined;
    const v = tex.slice(i + 1, end);
    i = end + 1;
    return mathToPlain(v);
  };
  const wrap = (s: string) => ([...s].length > 1 && /[^\p{L}\p{N}\p{M}]/u.test(s) ? `(${s})` : s);

  let out = '';
  while (i < tex.length) {
    const c = tex[i];
    if (c === '\\') {
      i++;
      const name = readName();
      if (name === '\\') {
        out += ' ';
      } else if (IGNORED.has(name)) {
        // \left( -> (
      } else if (name in FONTS) {
        out += FONTS[name](readArg());
      } else if (PLAIN_ARG.has(name)) {
        const raw = readRawArg();
        out += name.startsWith('text') || name === 'mbox' || name === 'emph' || name === 'hbox' ? textToPlain(raw) : mathToPlain(raw);
      } else if (name in ACCENTS) {
        out += accent(readArg(), ACCENTS[name]);
      } else if (name === 'sqrt') {
        const n = readOptional();
        const a = readArg();
        out += (n ? script(n, SUP, '^') : '') + '√' + wrap(a);
      } else if (name === 'frac' || name === 'dfrac' || name === 'tfrac' || name === 'cfrac') {
        const a = readArg();
        const b = readArg();
        out += `${wrap(a)}/${wrap(b)}`;
      } else if (name === 'binom' || name === 'tbinom' || name === 'dbinom') {
        const a = readArg();
        const b = readArg();
        out += `C(${a}, ${b})`;
      } else if (name === 'pmod') {
        out += ` (mod ${readArg()})`;
      } else if (name === 'pod') {
        out += ` (${readArg()})`;
      } else if (name === 'varprojlim') {
        out += 'lim←';
      } else if (name === 'varinjlim') {
        out += 'lim→';
      } else if (name === 'not') {
        const a = readArg();
        out += a + '\u0338';
      } else if (name === 'xrightarrow' || name === 'xleftarrow') {
        readOptional();
        const a = readArg();
        out += ` ${name === 'xrightarrow' ? '→' : '←'}${a ? `(${a})` : ''} `;
      } else if (name === 'overset' || name === 'stackrel') {
        readArg();
        out += readArg();
      } else if (name === 'begin' || name === 'end') {
        readRawArg();
        if (name === 'begin') readOptional();
      } else if (NAMED_OPS.has(name)) {
        out += /[\p{L}\p{N}]$/u.test(out) ? ` ${name}` : name;
        if (/^[\p{L}\p{N}\\]/u.test(tex.slice(i).trimStart())) out += ' ';
      } else if (name in SYMBOLS) {
        out += RELATIONS.has(name) ? ` ${SYMBOLS[name]} ` : SYMBOLS[name];
      } else {
        out += name; // unknown macro: keep its name, readable enough
      }
    } else if (c === '^' || c === '_') {
      i++;
      const a = readArg();
      out += script(a, c === '^' ? SUP : SUB, c);
    } else if (c === '{' || c === '}') {
      i++;
    } else if (c === '~') {
      out += ' ';
      i++;
    } else if (c === '&') {
      out += ' ';
      i++;
    } else if (c === "'") {
      out += '′';
      i++;
    } else if (c === '-') {
      out += '−';
      i++;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

function textToPlain(s: string): string {
  return s.replace(/\\([{}$%&#_ ])/g, '$1').replace(/[{}]/g, '').replace(/~/g, ' ');
}

/** Readable Unicode plain text for a string with `$...$` maths (for titles, labels, attributes). */
export function texToPlain(s: string | undefined | null): string {
  if (!s) return '';
  return splitTex(s)
    .map((p) => (p.math ? mathToPlain(p.tex).replace(/\s+/g, ' ').trim() : p.text))
    .join('')
    .replace(/[ \t]+/g, ' ')
    .replace(/\( /g, '(')
    .replace(/ \)/g, ')')
    .trim();
}
