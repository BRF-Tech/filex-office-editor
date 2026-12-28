// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor.
import { describe, expect, it } from 'vitest';
import { TypingGate } from '../src/frame/typing';
import { REOPEN_PAUSE_MS, REOPEN_WAIT_MS, mayReopen } from '../src/app/reopen-pause';

const key = (type: string, k: Record<string, unknown> = {}) => Object.assign(new Event(type, { cancelable: true }), { key: 'a', ...k });

describe('typing while the document opens', () => {
  it('the editor hears nothing until its document is open, then everything', () => {
    const page = new EventTarget();
    const told: number[] = [];
    let now = 0;
    const gate = new TypingGate(() => told.push(now), () => now);
    gate.install(page);
    const heard: string[] = [];
    for (const t of ['keydown', 'beforeinput', 'paste']) page.addEventListener(t, () => heard.push(t));
    const early = key('keydown');
    page.dispatchEvent(early);
    page.dispatchEvent(key('beforeinput'));
    page.dispatchEvent(key('paste'));
    expect(heard).toEqual([]);
    expect(early.defaultPrevented).toBe(true);
    const reload = key('keydown', { key: 'r', ctrlKey: true });
    page.dispatchEvent(reload);
    expect(reload.defaultPrevented).toBe(false);
    expect(told).toEqual([]);

    // The rest of a line begun before is not written at the start of the document.
    gate.open();
    for (now of [100, 300, 800]) page.dispatchEvent(key('keydown'));
    expect(heard).toEqual([]);

    for (now of [1400, 1500, 1899, 1900]) page.dispatchEvent(key('keydown'));
    expect(heard).toHaveLength(4);
    expect(told).toEqual([1400, 1900]);
  });

  it('a document is not opened again under the hands of somebody typing, but not put off for ever', () => {
    expect(mayReopen(10_000, 9_000, 9_500)).toBe(false);
    expect(mayReopen(9_500 + REOPEN_PAUSE_MS, 9_000, 9_500)).toBe(true);
    expect(mayReopen(9_000 + REOPEN_WAIT_MS, 9_000, 9_000 + REOPEN_WAIT_MS - 1)).toBe(true);
    expect(mayReopen(5_000, 5_000, -Infinity)).toBe(true);
  });
});
