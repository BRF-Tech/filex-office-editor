// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).

/** A document that has to be opened again waits for a pause in the typing this long... */
export const REOPEN_PAUSE_MS = 3000;
/** ...but no longer than this: until then its screen may differ from the others'. */
export const REOPEN_WAIT_MS = 60_000;

/** May it be opened again now: asked for at `since`, the last key heard at `typed`. */
export function mayReopen(now: number, since: number, typed: number): boolean {
  return now - typed >= REOPEN_PAUSE_MS || now - since >= REOPEN_WAIT_MS;
}
