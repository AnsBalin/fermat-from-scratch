// Lean names: where each declaration named in a page's `lean` field is declared. The table is
// content/lean-names.yaml, written by `npm run lean` (tools/lean-names.mjs) from the pinned Lean
// sources; the checker and the site read it through this module.

import { readFileSync, existsSync } from 'node:fs';
import { parse } from 'yaml';

/** Load the table. Returns { sources: Map, names: Map(name -> { source, path, line }), problems }. */
export function loadLeanNames(path) {
  const none = (code, message) => ({ sources: new Map(), names: new Map(), problems: [{ code, message }] });
  if (!existsSync(path)) return none('lean-names-missing', `${path} not found`);
  let raw;
  try {
    raw = parse(readFileSync(path, 'utf8'));
  } catch (e) {
    return none('lean-names-parse', String(e.message || e));
  }
  const sources = new Map(Object.entries(raw?.sources ?? {}));
  const names = new Map();
  const problems = [];
  for (const [name, value] of Object.entries(raw?.names ?? {})) {
    const [source, file, line] = Array.isArray(value) ? value : [];
    if (!sources.has(source) || typeof file !== 'string' || !Number.isInteger(line)) {
      problems.push({ code: 'lean-names-parse', message: `"${name}" must be [source, path, line] with a source listed at the top of the file` });
    } else names.set(name, { source, path: file, line });
  }
  return { sources, names, problems };
}

/** The declaration on GitHub, at the pinned commit, so that the line stays right. */
export function leanUrl({ repo, commit }, { path, line }) {
  return `https://github.com/${repo}/blob/${commit}/${path.split('/').map(encodeURIComponent).join('/')}#L${line}`;
}

/** Lean source with comments and strings blanked, line breaks kept. */
export function stripLean(text) {
  let depth = 0;
  return text.replace(/\/-|-\/|--[^\n]*|\n|"(?:\\[\s\S]|[^"\\])*"|[^\n/"-]+|[\s\S]/g, (s) => {
    const lines = '\n'.repeat(s.split('\n').length - 1);
    if (s === '/-') depth++;
    else if (s === '-/' && depth) depth--;
    else if (!depth) return s.startsWith('--') ? '' : s.startsWith('"') ? `""${lines}` : s;
    else if (/^--.*-\/$/.test(s)) depth--;
    return lines;
  });
}

const ATTR = String.raw`@\[(?:[^\[\]]|\[[^\]]*\])*\]`;
const MODIFIERS = String.raw`(?:(?:private|protected|noncomputable|nonrec|unsafe|partial|public|meta|scoped|local|${ATTR})\s+)*`;
const DECL = new RegExp(String.raw`^\s*${MODIFIERS}(theorem|lemma|def|abbrev|structure|class inductive|class abbrev|class|inductive|instance|opaque|axiom|alias|irreducible_def)\b(?:\s+\(priority[^)]*\))?\s*(⟨[^⟩]*⟩|[^\s:({\[⦃⟨]+)?(.*)$`);
const SCOPE = /^\s*(?:(?:public|noncomputable|meta|@\[expose\])\s+)*(namespace|section|end|mutual)\b\s*([^\s-]*)/;
const ADDITIVE = /\bto_additive\b(?:\s+existing)?(?:\s+\([^)]*\))*(?:\s+self)?\s+([A-Za-z_][^\s\]",]*)/g;

/**
 * The declarations of one Lean file: [{ name, line }]. A reading of the text, not an elaboration:
 * it follows namespaces, structure fields, constructors, `alias`, names given to `to_additive`, and
 * calls an unnamed `instance : Foo X` in namespace `X` by Lean's name for it, `X.instFoo`.
 */
export function leanDeclarations(text) {
  const lines = stripLean(text).split('\n');
  const scopes = [];
  const out = [];
  let owner = null; // the structure or inductive type whose fields we are in
  let attr = '';
  const add = (name, line) => out.push({ name, line });
  lines.forEach((l, i) => {
    const line = i + 1;
    const scope = SCOPE.exec(l);
    if (scope) {
      const [, word, name] = scope;
      const parts = name ? name.split('.') : [''];
      if (word === 'end') scopes.splice(Math.max(0, scopes.length - parts.length));
      else for (const p of word === 'mutual' ? [''] : parts) scopes.push(word === 'namespace' ? p : '');
      owner = null;
      attr = '';
      return;
    }
    if (attr || /^\s*@\[/.test(l)) attr += ` ${l}`;
    let m = DECL.exec(l);
    if (!m && attr) {
      const whole = new RegExp(`^\\s*${ATTR}\\s*(\\S.*)$`).exec(attr);
      if (whole) m = DECL.exec(whole[1]);
    }
    if (m) {
      const [, word, given, rest] = m;
      const space = scopes.filter(Boolean).join('.');
      const inSpace = (n) => (n.startsWith('_root_.') ? n.slice(7) : space ? `${space}.${n}` : n);
      let names = [];
      if (given?.startsWith('⟨')) names = given.slice(1, -1).split(',').map((s) => s.trim());
      else if (given) names = [given];
      else if (word === 'instance') {
        const type = /^\s*:\s*(?:[\w']+\.)*([A-Z][\w']*)/.exec(rest);
        if (type) names = [`inst${type[1]}`];
      } else names = [/^\s*([^\s:({\[]+)/.exec(lines[i + 1] ?? '')?.[1] ?? ''];
      const full = names.map((n) => n.replace(/\.\{.*$/, '').replace(/\.$/, '')).filter((n) => n && n !== '_').map(inSpace);
      for (const n of full) add(n, line);
      if (full.length) {
        for (const [, target] of (attr || l).matchAll(ADDITIVE)) {
          const own = full[0].split('.');
          const t = target.replace(/^_root_\./, '');
          add([...own.slice(0, Math.max(0, own.length - t.split('.').length)), t].join('.'), line);
        }
      }
      attr = '';
      owner = full.length && /^(structure|class|inductive|class inductive)$/.test(word) ? full[0] : null;
      if (owner) for (const [, c] of l.matchAll(/\|\s*([^\s:|({\[]+)/g)) add(`${owner}.${c}`, line);
      return;
    }
    if (!owner || !l.trim()) return;
    if (/^[^\s|]/.test(l)) owner = null;
    else if (/^\s*\|/.test(l)) for (const [, c] of l.matchAll(/\|\s*([^\s:|({\[]+)/g)) add(`${owner}.${c}`, line);
    else {
      const field = /^\s+(?:(?:protected|private)\s+)?[({]?((?:[^\s:(){}\[\]]+\s+)*?[^\s:(){}\[\]]+)\s*(?:[({\[].*)?:/.exec(l);
      if (field) for (const f of field[1].split(/\s+/)) add(`${owner}.${f}`, line);
    }
  });
  return out;
}
