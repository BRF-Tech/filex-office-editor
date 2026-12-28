// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).
//
// What the person types while the editor is still opening its document.
//
// The editor takes the keyboard as soon as it is there, seconds before its
// document is. The keys of that time were partly lost, and the rest was
// written at the start of the document: half a line in somebody's title. It
// happens when a document that is being edited has to be opened again (after a
// long time without a connection), under the hands of somebody typing. So
// nothing is taken until the document is open, and then not the rest of a line
// begun before: the first key after a short pause is the first one taken.

const WRITES = ['keydown', 'keypress', 'keyup', 'beforeinput', 'input', 'compositionstart', 'compositionupdate', 'compositionend', 'paste', 'cut', 'drop'];
/** How often the app page hears that the person is typing. */
export const TYPING_TELL_MS = 500;
/** Keys closer together than this belong to what was begun before the document was open. */
export const TYPING_GAP_MS = 600;

export class TypingGate {
  private ready = false;
  private isOpen = false;
  private refused = -Infinity;
  private told = -Infinity;

  constructor(
    private readonly typing: () => void,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** On the page's window, before the editor's own scripts: they hear a key after this did. */
  install(target: EventTarget): void {
    for (const type of WRITES) target.addEventListener(type, (e) => this.hear(e), true);
  }

  /** The document is open: what is typed is the editor's. */
  open(): void {
    this.ready = true;
  }

  private hear(e: Event): void {
    if (!this.isOpen && this.ready && this.now() - this.refused >= TYPING_GAP_MS) this.isOpen = true;
    if (!this.isOpen) {
      this.refused = this.now();
      e.stopImmediatePropagation();
      // The browser's own chords (reload, close the tab) stay the browser's.
      const k = e as KeyboardEvent;
      const chord = e.type.startsWith('key') && (k.ctrlKey || k.metaKey || k.altKey || /^F\d+$/.test(k.key ?? ''));
      if (!chord && e.cancelable) e.preventDefault();
      return;
    }
    if (e.type !== 'keydown' && e.type !== 'compositionupdate') return;
    const t = this.now();
    if (t - this.told < TYPING_TELL_MS) return;
    this.told = t;
    this.typing();
  }
}
