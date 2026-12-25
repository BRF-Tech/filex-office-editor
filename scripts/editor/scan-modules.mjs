#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor (see README.md and NOTICE).
//
// Which of the editors' modules use another module while they load without
// declaring it (their define() list): those load in the order they arrive,
// and stop the editor when it is the wrong one (rules.mjs UNDECLARED,
// e2e/late-modules.mjs). Run it on a new ONLYOFFICE release's bundle:
//
//   node scripts/editor/scan-modules.mjs [dist/editor]
//
// Every script of the three editors is parsed, from app.js on. A name of
// Common, DE, SSE or PE that a module reads outside any function that runs
// later must be defined by the module, by one it declares (or they declare),
// or by what app.js had loaded before. Exit 1 when one is not. A use
// behind a function called while loading is not seen; the shuffled orders of
// late-modules.mjs are for that.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';

const APPS = path.join(process.argv[2] ?? 'dist/editor', 'web-apps', 'apps');
const NAMES = /^(Common|DE|SSE|PE)$/;
const EDITORS = { documenteditor: 'DE', spreadsheeteditor: 'SSE', presentationeditor: 'PE' };
const isFunction = (n) => /^(FunctionExpression|ArrowFunctionExpression|FunctionDeclaration)$/.test(n?.type);
const children = (n) => Object.entries(n).flatMap(([k, v]) => (k === 'type' ? [] : Array.isArray(v) ? v.filter((x) => x?.type) : v?.type ? [v] : []));

/** a.b.c as ['a', 'b', 'c'], without a leading window; null for anything else. */
function nameOf(n) {
  const parts = [];
  while (n.type === 'MemberExpression' && !n.computed) {
    parts.unshift(n.property.name);
    n = n.object;
  }
  if (n.type !== 'Identifier') return null;
  return n.name === 'window' && parts.length ? parts : [n.name, ...parts];
}

/** What code reads while it loads (uses: [name, line]) and what it defines. */
function facts(root) {
  const uses = [];
  const defs = [];
  const vars = new Map();
  const collect = (n) => {
    if (n.type === 'VariableDeclarator' && n.init && n.id.name) vars.set(n.id.name, n.init);
    children(n).forEach(collect);
  };
  collect(root);
  const use = (parts, n) => NAMES.test(parts[0]) && uses.push([parts.join('.'), n.loc.start.line]);
  // The keys of an object given to a name are names of their own.
  const keys = (o, under) => {
    if (o?.type !== 'ObjectExpression') return;
    for (const p of o.properties) {
      if (!p.key?.name) continue;
      defs.push(`${under}.${p.key.name}`);
      keys(p.value, `${under}.${p.key.name}`);
    }
  };
  // A test for a name ("X && ...", "X || {}") needs only what it is in.
  const tested = (n) => {
    while (n.type === 'UnaryExpression' && n.operator === '!') n = n.argument;
    const parts = nameOf(n);
    if (!parts) visit(n);
    else if (parts.length > 1) use(parts.slice(0, -1), n);
  };
  const visit = (n) => {
    if (isFunction(n)) return;
    if (n.type === 'LogicalExpression' && n.left.type !== 'LogicalExpression') {
      tested(n.left);
      visit(n.right);
    } else if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && nameOf(n.left)) {
      const parts = nameOf(n.left);
      const name = parts.join('.');
      if (NAMES.test(parts[0])) {
        defs.push(name);
        if (parts.length > 1) use(parts.slice(0, -1), n);
        for (const o of [n.right, ...(n.right.type === 'CallExpression' ? n.right.arguments : [])]) keys(o.type === 'Identifier' ? vars.get(o.name) : o, name);
      }
      visit(n.right);
    } else if (n.type === 'CallExpression' && isFunction(n.callee)) {
      n.arguments.forEach(visit);
      visit(n.callee.body);
    } else if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && isFunction(n.callee.object)) {
      n.arguments.forEach(visit);
      visit(n.callee.object.body);
    } else if (n.type === 'UnaryExpression' && n.operator === 'typeof') {
      // asks nothing of the name
    } else if (n.type === 'MemberExpression' && nameOf(n)) use(nameOf(n), n);
    else if (n.type === 'Identifier') use([n.name], n);
    else if (n.type === 'Property') visit(n.value);
    else if (n.type === 'VariableDeclarator') {
      if (n.id.type === 'Identifier' && NAMES.test(n.id.name)) defs.push(n.id.name);
      if (n.init) visit(n.init);
    } else if (n.type === 'IfStatement') {
      visit(n.consequent);
      if (n.alternate) visit(n.alternate);
    } else children(n).forEach(visit);
  };
  visit(root);
  return { uses, defs };
}

/** A script: the modules it defines and the code around them. */
function readScript(file) {
  const ast = parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', locations: true });
  const modules = [];
  const rest = [];
  for (const s of ast.body) {
    const c = s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression' && s.expression.callee.name === 'define' ? s.expression : null;
    if (!c) {
      rest.push(s);
      continue;
    }
    const list = c.arguments.find((a) => a.type === 'ArrayExpression');
    const f = c.arguments.find(isFunction);
    modules.push({ deps: (list?.elements ?? []).map((e) => e.value), ...(f ? facts(f.body) : { uses: [], defs: [] }) });
  }
  return { modules, top: facts({ type: 'Program', body: rest }) };
}

let bad = 0;
let total = 0;
for (const [editor, space] of Object.entries(EDITORS)) {
  // app.js itself says what is required, in which steps, under which names.
  let config = {};
  const steps = [];
  const Common = { Locale: { apply: (f) => f() } };
  const require = (deps, then) => {
    steps.push(deps);
    then?.({}, { history: { start() {} }, Application: class { start() {} } }, {}, {});
  };
  require.config = (c) => (config = c);
  new Function('require', 'window', 'Common', readFileSync(path.join(APPS, editor, 'main', 'app.js'), 'utf8'))(require, {}, Common);
  if (steps.length !== 2) throw new Error(`${editor}/main/app.js requires in ${steps.length} steps, not two: this scan does not know it`);

  // Backbone.Application makes the editor's own namespaces before the second step.
  const app = ['Models', 'Collections', 'Views', 'Controllers'].map((k) => `${space}.${k}`);
  const made = Object.keys(Common).filter((k) => k !== 'Locale').map((k) => `Common.${k}`);
  const mods = new Map([['(app.js)', { deps: [], uses: [], top: [], defs: [space, ...app, ...made] }]]);
  const load = (id) => {
    if (mods.has(id)) return;
    const m = { deps: [...(config.shim?.[id]?.deps ?? [])], uses: [], top: [], defs: [] };
    mods.set(id, m);
    const file = path.join(APPS, `${config.paths?.[id] ?? id}.js`);
    if (!id.startsWith('text!') && !/^(sdk|allfonts|socketio)$/.test(id)) {
      if (!existsSync(file)) throw new Error(`${editor}: no file for the module ${id}`);
      const s = readScript(file);
      m.top = s.top.uses;
      m.defs.push(...s.top.defs, ...s.modules.flatMap((x) => x.defs));
      m.uses = s.modules.flatMap((x) => x.uses);
      m.deps.push(...s.modules.flatMap((x) => x.deps));
    }
    m.deps.forEach(load);
  };
  const reach = (ids, seen = new Set()) => {
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      reach(mods.get(id).deps, seen);
    }
    return seen;
  };
  let before = new Set();
  const found = new Map();
  const say = (what, where) => found.has(what) || found.set(what, where);
  steps.forEach((ids, step) => {
    if (step === 1) before.add('(app.js)');
    ids.forEach(load);
    const makers = new Map();
    for (const [id, m] of mods) for (const d of m.defs) makers.set(d, (makers.get(d) ?? new Set()).add(id));
    const now = reach(ids);
    for (const id of now) {
      if (before.has(id)) continue;
      const m = mods.get(id);
      const check = (list, have) => {
        for (const [name, line] of list) {
          const parts = name.split('.');
          for (let i = 1; i <= parts.length; i++) {
            const part = parts.slice(0, i).join('.');
            const from = makers.get(part);
            if (from && ![...from].some((x) => have.has(x))) say(`${id} uses ${part}`, ` (line ${line}), of ${[...from].slice(0, 2).join(' or ')}`);
          }
        }
      };
      check(m.uses, new Set([...before, ...reach([id])]));
      check(m.top, new Set([...before, id]));
      for (const d of m.deps) if (d !== id && reach([d]).has(id)) say(`${id} and ${d} declare each other`, '');
    }
    before = new Set([...before, ...now]);
  });
  for (const [what, where] of found) console.log(`${editor}: ${what}${where}`);
  bad += found.size;
  total += mods.size - 1;
  console.log(`${editor}: ${mods.size - 1} modules, ${found.size} undeclared`);
}
console.log(`${total} modules read, ${bad} uses of a module that is not declared`);
process.exit(bad ? 1 : 0);
