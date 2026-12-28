// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).
//
// A reading view follows the session of its document. Nobody may be editing
// yet when it opens: filex answers "nothing to watch", the document opens as
// it was last saved, and the page looks again from time to time.

import type { CoEditHello } from '../coedit';
import type { JoinOutcome } from './together';

/** How long apart it looks. */
export const LOOK_EVERY_MS = 15_000;

/** Refusals that stay: this filex, or this file, has no session to follow. */
const NEVER = new Set(['unknown_method', 'not_granted', 'invalid', 'coedit_off', 'coedit_no_secret_key', 'encrypted', 'not_encrypted', 'not_found', 'forbidden']);

export interface LookInOptions {
  /** Ask filex for the session, to follow it. */
  join: () => Promise<JoinOutcome>;
  /** Leave the membership just given: it is no longer wanted, or it is a writer's. */
  leave: () => Promise<void>;
  /** The page reads the document outside any session, with the person looking at it. */
  wanted: () => boolean;
  /** Somebody edits it: show the session. */
  found: (hello: CoEditHello) => void;
}

/**
 * Whether a membership is one that only follows. A filex that does not know
 * `watch` makes a writer of somebody who may change the file: the others
 * would then leave the saving to a page that never saves.
 */
export function follows(hello: CoEditHello): boolean {
  return hello.me?.canEdit !== true;
}

export class LookIn {
  private over = false;
  private asking: Promise<void> | null = null;
  constructor(private readonly o: LookInOptions) {}

  /** What the page's own join was answered: nothing to follow here, ever? */
  heard(r: JoinOutcome): void {
    if (r.ok ? !follows(r.hello) : NEVER.has(r.code) || NEVER.has(r.message)) this.over = true;
  }

  /** Look once, unless a look is under way. */
  look(): Promise<void> {
    if (this.over || !this.o.wanted()) return Promise.resolve();
    return (this.asking ??= this.ask().finally(() => {
      this.asking = null;
    }));
  }

  /** Until the look under way is answered: a page has one membership, and a later answer would end the new one. */
  settled(): Promise<void> {
    return this.asking ?? Promise.resolve();
  }

  private async ask(): Promise<void> {
    const r = await this.o.join();
    this.heard(r);
    if (!r.ok) return;
    if (!this.over && this.o.wanted()) this.o.found(r.hello);
    else await this.o.leave().catch(() => {});
  }
}
