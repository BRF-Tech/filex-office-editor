// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).
//
// The editor's lock requests while the log cannot be reached.
//
// sdkjs (docscoapi.js askLock) puts a lock request aside while it waits for
// the answer to a batch of changes or to the question before one, and asks
// once that answer came. With a Document Server that is a round trip. Without
// a connection it is as long as the connection is away - and an editor that
// waits for a lock drops every key typed into it, without a word (measured
// 2026-12-27: a line typed during a cut never appeared).
//
// So while the bridge has no connection, a request goes to it at once, and
// the ones put aside before go too: the bridge answers from its table. The
// batch itself keeps waiting, so what is typed stays unsent in the editor,
// which moves it past everybody else's changes when its turn comes.
//
// sdkjs is renamed (sdk.ts): the methods and fields are found in the source
// of the method that sends "getLock".

import { type AnyObject, chainOf, ownValue } from './sdk';

const SENDS_LOCK = /type:\s*["']getLock["']/;
/** `if(E.SaveChanges===this.state||E.AskSaveChanges===this.state)this.aside.push(` */
const PUTS_ASIDE = /===\s*this\.([\w$]+)\s*\)\s*\{?\s*this\.([\w$]+)\.push\(/;
/** sdkjs ConnectionState: Authorized, and the first of the two that wait for a batch (SaveChanges 10, AskSaveChanges 11). */
const AUTHORIZED = 2;
const SAVING = 10;

export interface LockAsker {
  owner: AnyObject;
  ask: string;
  state: string;
  aside: string;
  flush: string;
}

const source = (f: unknown): string => (typeof f === 'function' ? Function.prototype.toString.call(f) : '');

/** Whether one of an object's own methods sends "getLock"; `known` holds the answers (thousands of objects, few prototypes). */
function sender(p: AnyObject, known: Map<object, string | null>): string | null {
  let k = known.get(p);
  if (k === undefined) {
    k = Object.getOwnPropertyNames(p).find((n) => SENDS_LOCK.test(source(ownValue(p, n)))) ?? null;
    known.set(p, k);
  }
  return k;
}

function askerIn(o: AnyObject, known: Map<object, string | null>): LockAsker | null {
  const chain = chainOf(o);
  for (const p of chain) {
    const ask = sender(p, known);
    if (ask) {
      const m = PUTS_ASIDE.exec(source(ownValue(p, ask)));
      if (!m || typeof o[m[1]] !== 'number' || !Array.isArray(o[m[2]])) continue;
      const again = `this.${ask}(`;
      const empties = new RegExp(`this\\.${m[2].replace(/\$/g, '\\$')}\\s*=\\s*\\[\\s*\\]`);
      for (const q of chain) {
        for (const flush of Object.getOwnPropertyNames(q)) {
          const f = source(ownValue(q, flush));
          if (flush !== 'constructor' && f.includes(again) && empties.test(f)) return { owner: o, ask, state: m[1], aside: m[2], flush };
        }
      }
    }
  }
  return null;
}

/** The editor's connection object, at most two steps from its API; null: not there. */
export function findLockAsker(api: unknown): LockAsker | null {
  const seen = new Set<unknown>();
  const known = new Map<object, string | null>();
  let level: unknown[] = [api];
  for (let depth = 0; depth < 3; depth++) {
    const next: unknown[] = [];
    for (const o of level) {
      if (!o || typeof o !== 'object' || Array.isArray(o) || seen.has(o)) continue;
      seen.add(o);
      const found = askerIn(o as AnyObject, known);
      if (found) return found;
      for (const k of Object.getOwnPropertyNames(o)) {
        const v = ownValue(o, k);
        // Only sdkjs's own: the page's nodes and windows lead everywhere.
        if (v && typeof v === 'object' && !('nodeType' in v) && !('window' in v)) next.push(v);
      }
    }
    level = next;
  }
  return null;
}

/** Lock requests go through while `waiting()` says the log cannot be reached. */
export class LockRequests {
  private asker: LockAsker | null = null;

  constructor(private readonly waiting: () => boolean) {}

  /** False: not found, the editor keeps its own way. */
  attach(api: unknown): boolean {
    if (this.asker) return true;
    const found = findLockAsker(api);
    if (!found) return false;
    this.asker = found;
    const { owner, ask } = found;
    const original = owner[ask] as (...a: unknown[]) => unknown;
    owner[ask] = (...a: unknown[]) => (this.waiting() ? this.through(() => original.apply(owner, a)) : original.apply(owner, a));
    return true;
  }

  /** The connection is gone: the requests put aside until now go too. */
  release(): void {
    const a = this.asker;
    if (!a || (a.owner[a.aside] as unknown[]).length === 0) return;
    this.through(() => (a.owner[a.flush] as () => void).call(a.owner));
  }

  /** ⚠ Synchronous only: sdkjs must not see the state it is not in. */
  private through(run: () => unknown): unknown {
    const { owner, state } = this.asker!;
    const was = owner[state];
    if ((was as number) >= SAVING) owner[state] = AUTHORIZED;
    try {
      return run();
    } finally {
      if (owner[state] === AUTHORIZED) owner[state] = was;
    }
  }
}
