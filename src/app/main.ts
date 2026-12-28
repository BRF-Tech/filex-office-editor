// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).
//
// The app page (index.html): what filex opens.
//
//   1. connect to filex (@brftech/filex-app-ui) and read the file;
//   2. convert it to the editor's format with x2t, in a worker;
//   3. start ONLYOFFICE's editor (api.js, DocsAPI.DocEditor) from the
//      package - its page runs in a frame of its own, where frame.ts answers
//      it in place of a Document Server - and hand that frame the document;
//   4. save: the editor's Save, filex's Save, Ctrl+S, and every ten minutes
//      while there are changes - the document as the editor holds it, back
//      through x2t to the file's own format, as a new version of the file.
//
//   5. "Download as" and Print: the editor page hands over what the editor
//      asked for (frame/export.ts), x2t writes it, filex hands it to the
//      person (ui.download) or prints it;
//   6. the editor's settings: kept in filex's store for this app
//      (state.get/set, settings.ts) and given back at the next opening;
//   7. on a phone: ONLYOFFICE's phone app to read (it only reads, see
//      config.ts phoneLayout), and "Edit" / "Reading view" to switch to the
//      editor (folded) and back, with the document as it is;
//   8. editing together (filex 0.56, `coedit.*`, together.ts): the editor
//      joins the document's session before it is configured; the session's
//      base is what it opens, and the session's log - everybody's changes,
//      locks, who is in - flows to the editor page and back. Where filex
//      offers none (an older filex, no `files:co-edit` grant, a vault, the
//      server turned it off) the editor runs alone, as before.
//
// Nothing leaves the browser but the saves, the files the person asks for,
// the settings and - editing together - the session's entries, which filex
// seals before they leave the page; all of it goes to filex through the
// SDK.
//
// A document of an encrypted folder (filex 0.56, the manifest's
// `encrypted_folders`): filex says `encrypted: "folder"` and `plaintext:
// true`, decrypts it in the person's browser for `file.read` and encrypts
// what `file.save` hands back - the app reads and saves it like any other,
// and the server sees only ciphertext. In a vault (`encrypted: "vault"`,
// filex 0.56) the same: filex reads it from the vault and writes the save as
// the vault's next generation, one writer at a time - a save it refuses
// (somebody else writing the vault, the write lock lost, the file saved
// meanwhile) is said in the app's words (config.ts saveRefusal), the
// changes kept. An encrypted file filex does not hand over (`plaintext`
// absent: an older filex, a `.fxe`, an administrator who turned it off) is
// said, not asked for.

import { connect, FilexError, type FilexApp } from '@brftech/filex-app-ui';

import type { CoEditDropped, CoEditHello, CoEditJoinExtra } from '../coedit';

import { exportFormat, exportName } from '../formats';
import {
  EDITOR_USER_ID,
  FRAME_PORT,
  FRAME_VERSION,
  isFrameHello,
  type ExportRequest,
  type FromFrame,
  type OpenMessage,
  type SnapshotResult,
  type ToFrame,
} from '../frame-protocol';
import { adaptOpaqueOrigin } from '../origin';
import { SETTINGS_KEY, readSettings, sameSettings, type Settings } from '../settings';
import { NARROW_PX, editorConfig, editorLocale, encryptedNotHanded, isPhone, kindOf, saveRefusal, uiLang, type EncryptionInfo, type Kind, type View } from './config';
import { legalParts } from './about';
import { coeditApi } from './coedit-client';
import { openOptions, saveExtra, saveOptions, saveTarget, wantsPassword, withLcid, type OpenedDocument } from './document';
import { STRINGS, type LegalFacts, type Strings } from './strings';
import { LOOK_EVERY_MS, LookIn, follows } from './look-in';
import { mayReopen } from './reopen-pause';
import { saveUntil } from './save-until';
import { Together, joinSession, type Lost } from './together';
import { X2tClient, X2tFailure, X2tRefusal, type Converted } from './x2t-client';
import { CANVAS } from '../kinds';
import { csvToUtf8, dialectOf, sniffCsv } from '../csv';
import { lcidOf } from '../lcid';

declare const __OO_BUILD__: { version: string; number: number };
declare const __OO_SOURCE_TAG__: string;
declare const __APP_VERSION__: string;

/** A save every ten minutes while there are changes (the policy of #189). */
const AUTOSAVE_MS = 10 * 60 * 1000;
/** How long a save waits for the editor to hand its last changes to the bridge. */
const SETTLE_MS = 3000;
/** The editor's settings are kept this long after its last write (a burst of writes is one write to filex). */
const KEEP_SETTINGS_MS = 2000;
/** How long a save waits for a lost session to come back before it says so. */
const AWAY_SAVE_MS = 15_000;
/** The person is told of a lost connection once it has lasted this long. */
const OFFLINE_SAY_MS = 5000;
/** filex's answer when it has no such method (an older filex) or no handler for it here. */
const NOT_OFFERED = new Set(['unknown_method', 'unavailable', 'not_granted']);

const BASE = new URL('.', document.baseURI).href;

/** What api.js's DocsAPI.DocEditor gives back: the app uses only its end. */
interface DocEditor {
  destroyEditor?: () => void;
  /** Editing ends, the document stays on screen, with this message. */
  denyEditingRights?: (message: string) => void;
}

/** The save has to wait for the connection. */
class NoConnection extends Error {}

interface DocsApiWindow {
  DocsAPI?: { DocEditor: new (placeholder: string, config: Record<string, unknown>) => DocEditor };
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

/**
 * Where the opening is: on <html data-fx-phase>, and with its time in
 * window.__fxPhases, for the measurements (e2e/run.mjs) and anyone looking
 * at a page that does not open.
 *
 * "failed" stays until the editor is started again ("switching"): the
 * editor, loading beside the conversion, can say it is ready after the
 * conversion failed (x2t is often ready first), and that took the page out
 * of "failed" - the error stayed on screen, but the phase said the opening
 * went on (measured in Chromium and Firefox, #220). The late phase is still
 * written down in __fxPhases.
 */
function phase(name: string): void {
  const root = document.documentElement;
  if (root.dataset.fxPhase !== 'failed' || name === 'switching') root.dataset.fxPhase = name;
  const w = window as unknown as { __fxPhases?: [string, number][] };
  (w.__fxPhases ??= []).push([name, Math.round(performance.now())]);
}

function el(id: string): HTMLElement {
  const e = document.getElementById(id);
  if (!e) throw new Error(`index.html has no #${id}`);
  return e;
}

function setStatus(text: string | null, error = false): void {
  const box = el('fx-status');
  if (text === null) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.classList.toggle('fx-error', error);
  el('fx-status-text').textContent = text;
}

/**
 * The opened bytes into the editor's format (document.ts openOptions): a csv
 * as UTF-8 in its dialect (filex's text_dialect, or sniffed here: csv.ts),
 * and a protected document with the password the person gives - asked again
 * while it is wrong, until they give up.
 */
async function convertOpened(x2t: X2tClient, app: OfficeApp, read: { bytes: ArrayBuffer; ext: string }, info: object, t: Strings): Promise<Converted> {
  let bytes = read.bytes;
  if (app.doc.kind.ext === 'csv') {
    const raw = new Uint8Array(bytes);
    const csv = dialectOf(info) ?? sniffCsv(raw);
    app.doc = { ...app.doc, csv };
    if (read.ext === 'csv') bytes = csvToUtf8(raw, csv).slice().buffer;
  }
  for (;;) {
    try {
      // A copy each time: the conversion transfers the buffer it is given.
      return await x2t.convert(read.ext, 'bin', bytes.slice(0), [], openOptions(read.ext === 'csv' ? app.doc : { ...app.doc, csv: null }));
    } catch (e) {
      if (!(e instanceof X2tRefusal) || !wantsPassword(e.code)) throw e;
      const password = await askPassword(t, app.doc.password !== undefined);
      if (password === null) throw new Error(t.passwordNeeded);
      app.doc = { ...app.doc, password };
    }
  }
}

/**
 * The password of a protected document, asked in the app's own status box
 * (the editor is not up yet: x2t needs it to open the file, as a Document
 * Server's does); null when the person gives up.
 */
function askPassword(t: Strings, wrong: boolean): Promise<string | null> {
  const box = el('fx-password');
  const input = el('fx-password-input') as HTMLInputElement;
  el('fx-password-label').textContent = wrong ? t.passwordWrong : t.passwordPrompt;
  el('fx-password-open').textContent = t.passwordOpen;
  el('fx-password-cancel').textContent = t.passwordCancel;
  input.value = '';
  box.hidden = false;
  input.focus();
  return new Promise((resolve) => {
    const done = (v: string | null) => {
      box.hidden = true;
      form.onsubmit = null;
      cancel.onclick = null;
      resolve(v);
    };
    const form = box as HTMLFormElement;
    const cancel = el('fx-password-cancel');
    form.onsubmit = (ev) => {
      ev.preventDefault();
      if (input.value) done(input.value);
    };
    cancel.onclick = () => done(null);
  });
}

// ---------------------------------------------------------------------------
// "About this editor": the notice ONLYOFFICE's terms ask for (about.ts)
// ---------------------------------------------------------------------------

const LEGAL_FACTS: LegalFacts = { version: __OO_BUILD__.version, build: __OO_BUILD__.number, tag: __OO_SOURCE_TAG__, app: __APP_VERSION__ };

/** The panel's button and keys are wired once, whatever language it speaks. */
let aboutWired = false;

/**
 * The button in the corner of the editor (index.html #fx-about) and its
 * panel, in the person's language: the notice whole, the source address in
 * it as plain text. The button is there at every opening and is never
 * hidden; a click, Enter or Space opens the panel, Escape or its close
 * button closes it.
 *
 * The address is not a link and a click on it does nothing: in filex the
 * app's page is a sandbox that may open no tab (`sandbox allow-scripts`, no
 * allow-popups). It is set apart (.fx-about-source) so that the person can
 * select it and copy it, as any text, and open it where they like.
 */
function setLegal(t: Strings): void {
  const button = el('fx-about');
  button.setAttribute('aria-label', t.legalLabel);
  button.title = t.legalLabel;
  el('fx-about-title').textContent = t.legalLabel;
  const close = el('fx-about-close');
  close.setAttribute('aria-label', t.close);
  close.title = t.close;
  el('fx-about-text').replaceChildren(
    ...legalParts(t, LEGAL_FACTS).map((p) => {
      if (!p.source) return document.createTextNode(p.text);
      const s = document.createElement('span');
      s.className = 'fx-about-source';
      s.translate = false;
      s.textContent = p.text;
      return s;
    }),
  );
  if (!aboutWired) wireAbout();
  aboutWired = true;
}

function wireAbout(): void {
  const button = el('fx-about');
  const panel = el('fx-about-panel');
  const show = (open: boolean): void => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) panel.focus();
    else button.focus();
  };
  button.addEventListener('click', () => show(panel.hidden !== false));
  el('fx-about-close').addEventListener('click', () => show(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || panel.hidden) return;
    e.preventDefault();
    show(false);
  });
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`${src} did not load`));
    document.head.appendChild(s);
  });
}

function randomKey(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return `fx${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/** Why something failed, for the person: the converter's failures in their words (strings.ts), anything else as it says. */
function reason(e: unknown, t?: Strings): string {
  if (t && e instanceof X2tFailure) return e.kind === 'timeout' ? t.x2tTimeout(e.seconds) : t.x2tStopped(e.detail);
  const code = (e as { code?: unknown })?.code;
  const msg = String((e as Error)?.message ?? e);
  return typeof code === 'string' && code !== msg ? `${msg} (${code})` : msg;
}

// ---------------------------------------------------------------------------
// The editor's frame
// ---------------------------------------------------------------------------

function editorFrame(): HTMLIFrameElement | null {
  return document.querySelector<HTMLIFrameElement>('#fx-editor-box iframe');
}

/** api.js hears the editor frame's messages (origin.ts says why this is needed under filex). */
function adaptEditorOrigin(): void {
  adaptOpaqueOrigin(
    window,
    () => editorFrame()?.contentWindow,
    () => {
      const f = editorFrame();
      try {
        return f ? new URL(f.src, document.baseURI).origin : null;
      } catch {
        return null;
      }
    },
  );
}

/** The link to the editor's frame: its hello, then a MessagePort only the two hold. */
class FrameLink {
  private port: MessagePort | null = null;
  private readonly outbox: { m: ToFrame; transfer: Transferable[] }[] = [];
  private seq = 0;
  private readonly snapshots = new Map<number, (r: SnapshotResult) => void>();
  onMessage: (m: FromFrame) => void = () => {};

  constructor() {
    window.addEventListener('message', (ev: MessageEvent) => {
      const f = editorFrame();
      if (!f || ev.source !== f.contentWindow || !f.contentWindow || !isFrameHello(ev.data)) return;
      if (this.port) {
        // The editor's page loaded again: the document it had is gone with it.
        this.onMessage({ t: 'state', state: 'closed' });
        return;
      }
      const ch = new MessageChannel();
      this.port = ch.port1;
      ch.port1.onmessage = (e: MessageEvent) => this.receive(e.data as FromFrame);
      f.contentWindow.postMessage({ type: FRAME_PORT, v: FRAME_VERSION }, '*', [ch.port2]);
      for (const o of this.outbox.splice(0)) ch.port1.postMessage(o.m, o.transfer);
    });
  }

  send(m: ToFrame, transfer: Transferable[] = []): void {
    if (this.port) this.port.postMessage(m, transfer);
    else this.outbox.push({ m, transfer });
  }

  /**
   * The editor's frame is being replaced (the person switched between the
   * phone app and the editor): forget its port and what was waiting for it,
   * so the next frame's hello gets a port of its own.
   */
  reset(): void {
    try {
      this.port?.close();
    } catch {
      // Closed already.
    }
    this.port = null;
    this.outbox.splice(0);
    for (const [id, done] of [...this.snapshots]) done({ t: 'snapshot', id, error: 'the editor was closed' });
    this.snapshots.clear();
  }

  snapshot(): Promise<SnapshotResult> {
    const id = ++this.seq;
    return new Promise((resolve) => {
      this.snapshots.set(id, resolve);
      this.send({ t: 'snapshot', id });
    });
  }

  private receive(m: FromFrame): void {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'snapshot') {
      const done = this.snapshots.get(m.id);
      this.snapshots.delete(m.id);
      done?.(m);
      return;
    }
    this.onMessage(m);
  }
}

// ---------------------------------------------------------------------------
// The app
// ---------------------------------------------------------------------------

class OfficeApp {
  readonly link = new FrameLink();
  private frameDirty = false;
  /** The editor has changes it has not handed to the bridge yet (api.js onDocumentStateChange). */
  private editorDirty = false;
  private shownDirty = false;
  private saving: Promise<void> | null = null;
  private lastSave = Date.now();
  private settleWaiters: (() => void)[] = [];
  /** The settings filex holds for the editor, and the ones waiting to go there. */
  private keptSettings: Settings = {};
  private nextSettings: Settings | null = null;
  private settingsTimer: ReturnType<typeof setTimeout> | null = null;
  /** What the app shows (config.ts View): the phone app only reads; the editor edits a file that can be written. */
  view: View = 'editor';
  /** What filex granted for handing files over: ui:download, ui:print (filex 0.55). */
  grants = { download: false, print: false };
  /** The session the editor edits together in (filex 0.56), or null: alone. */
  together: Together | null = null;
  /** filex cannot reach the session now (coedit.line; an older filex does not say). */
  offline = false;
  /** Editing ended although the document stays on screen (accessTaken, lockedElsewhere...). */
  private ended: { words: string; unsaved: boolean } | null = null;
  /** filex asks for the save because the person closes the document. */
  private closing = false;
  /** The document as it was opened: its kind, a csv's dialect, a password (document.ts). */
  doc: OpenedDocument;
  /** filex said where the first save beside the file went (its name), once. */
  private besideName = '';
  /** filex said a save became a conflict copy (its name), once. */
  private conflictName = '';

  constructor(
    private readonly fx: FilexApp,
    private readonly t: Strings,
    private readonly kind: Kind,
    private readonly x2t: X2tClient,
    private readonly canEdit: boolean,
    private readonly title: string,
  ) {
    this.link.onMessage = (m) => this.onFrame(m);
    this.doc = { kind, csv: null };
  }

  /** The settings filex kept, for the editor page (its first word on the port). */
  giveSettings(values: Settings): void {
    this.keptSettings = values;
    this.link.send({ t: 'settings', values });
  }

  /** The kept settings again, as they are now, for the next editor page (after a switch). */
  resendSettings(): void {
    this.keepSettings();
    this.link.send({ t: 'settings', values: this.keptSettings });
  }

  /** A save can be made: the file can be written and the editor (not the phone app, which reads) holds it. */
  private get editing(): boolean {
    return this.canEdit && this.view === 'editor' && !this.ended;
  }

  /** The file is not this page's to write any more, or not now (`words`: why). */
  endEditing(words: string, unsaved = false): void {
    this.ended = { words, unsaved };
    this.updateDirty();
  }

  /** The document is being opened again: whether it can be edited is asked again. */
  mayEdit(): void {
    this.ended = null;
  }

  /** The document is shown for reading only although the person may write the file. */
  get readingOnly(): boolean {
    return this.ended !== null;
  }

  /** The editor holds changes the log does not have, or the log changes no save has. */
  get unsaved(): boolean {
    return this.editorDirty || this.frameDirty;
  }

  /** When the person was last heard typing in the editor. */
  typedAt = -Infinity;

  /** Nothing of the person's is only in the editor, and no save is running. */
  get quiet(): boolean {
    return !this.editorDirty && !this.saving && !this.together?.away;
  }

  /** The person closes the document; filex asks for a save first (AppFrame confirmClose). */
  closingSave(): void {
    this.closing = true;
  }

  /** Wait a little until the editor handed over what it holds; false: it still holds something. */
  async calm(): Promise<boolean> {
    await this.settle();
    return !this.editorDirty;
  }

  /**
   * The folder's key is about to change (filex's `coedit.rekey`): what is
   * unsaved is saved until then, by the member who writes the versions.
   */
  async beforeRekey(untilMs: number): Promise<void> {
    await saveUntil({
      end: Math.min(untilMs || Infinity, Date.now() + 60_000),
      now: Date.now,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      here: () => this.editing && !!this.together?.active && !this.together.away,
      settle: () => this.settle(),
      due: () => !!this.together?.unsaved && this.together.saver,
      save: () => this.save(),
    });
  }

  /** The editor's frame was replaced by one showing `view`: what the old one had in hand is gone with it. */
  frameReplaced(view: View): void {
    this.view = view;
    this.frameDirty = false;
    this.editorDirty = false;
    this.ended = null;
    for (const w of this.settleWaiters.splice(0)) w();
    this.updateDirty();
  }

  /**
   * The document as the editor holds it now, as Editor.bin again - what the
   * phone app opens when the person goes back to reading. Unsaved changes
   * are saved first (the editor that holds them is about to go).
   */
  async current(): Promise<Converted> {
    if (this.shownDirty || this.editorDirty) await this.save();
    await this.settle();
    const snap = await this.link.snapshot();
    if (snap.error || typeof snap.bin !== 'string') throw new Error(snap.error ?? 'no document');
    // Through the OOXML of its kind: the round trip needs no csv dialect,
    // no password, and works for a format x2t cannot write.
    const via = this.kind.blankExt;
    const file = await this.x2t.convert('bin', via, snap.bin, snap.media ?? []);
    return this.x2t.convert(via, 'bin', file.bytes, [], { formatTo: CANVAS[this.kind.documentType] });
  }

  private settingsChanged(values: Settings): void {
    this.nextSettings = values;
    if (this.settingsTimer) clearTimeout(this.settingsTimer);
    this.settingsTimer = setTimeout(() => this.keepSettings(), KEEP_SETTINGS_MS);
  }

  /** Write the editor's settings to filex, if they changed. */
  keepSettings(): void {
    if (this.settingsTimer) clearTimeout(this.settingsTimer);
    this.settingsTimer = null;
    const next = this.nextSettings;
    this.nextSettings = null;
    if (!next || sameSettings(next, this.keptSettings)) return;
    this.keptSettings = next;
    this.fx.state.set(SETTINGS_KEY, next).catch((e) => console.warn('[office-editor] settings not kept:', reason(e)));
  }

  /** The editor now edits in `t` (or alone): what is "unsaved" and who saves follow it. */
  setTogether(t: Together | null): void {
    this.together = t;
    this.updateDirty();
  }

  /** Leave the session (the editor that edited in it is going); the last writer saves first (current() does). */
  async leaveTogether(): Promise<void> {
    const t = this.together;
    this.together = null;
    if (t) await t.leave();
    this.updateDirty();
  }

  private onFrame(m: FromFrame): void {
    // The session's own messages (relay-session.ts) are the session's.
    if (m.t.startsWith('co-')) {
      if (!this.together?.fromFrame(m)) console.warn('[office-editor] a session message without a session:', m.t);
      return;
    }
    switch (m.t) {
      case 'save':
        void this.save().catch(() => {});
        return;
      case 'settings-changed':
        this.settingsChanged(readSettings(m.values));
        return;
      case 'export':
        void this.exportFor(m);
        return;
      case 'dirty':
        this.frameDirty = m.dirty;
        this.updateDirty();
        return;
      case 'state':
        if (m.state === 'closed') setStatus(this.t.openFailed('the editor page reloaded'), true);
        return;
      case 'typing':
        this.typedAt = Date.now();
        return;
      case 'notice':
        console.warn('[office-editor]', m.what, m.detail ?? '');
        // A format x2t does not write here, or a server command: the phone
        // app's Download lists every format a Document Server writes.
        if (m.what === 'export-refused') this.fx.toast(this.t.notAvailable, 'info');
        return;
    }
  }

  /** api.js onDocumentStateChange: true while the editor holds changes not yet sent. */
  onEditorState(dirty: boolean): void {
    this.editorDirty = dirty;
    if (!dirty) for (const w of this.settleWaiters.splice(0)) w();
    this.updateDirty();
  }

  /**
   * What filex is told: "unsaved changes" while the editor holds changes it
   * has not handed over, or the log holds changes no save has - together,
   * the latter only for the last writer in the session: while somebody else
   * who may write is in, closing leaves nothing behind (they save it), and
   * filex should not ask.
   */
  updateDirty(): void {
    const t = this.together;
    const logged = t ? this.frameDirty && t.lastWriter : this.frameDirty;
    const dirty = this.ended ? this.ended.unsaved : this.editing && (this.editorDirty || logged);
    if (dirty === this.shownDirty) return;
    this.shownDirty = dirty;
    this.fx.dirty(dirty);
  }

  /** Wait (a little) for the editor to send what it holds, so the save and "saved" agree. */
  private settle(): Promise<void> {
    if (!this.editorDirty) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, SETTLE_MS);
      this.settleWaiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  /** Write the document as the editor holds it now, as a new version of the file. One at a time. */
  save(): Promise<void> {
    if (this.ended?.unsaved) {
      this.fx.toast(this.ended.words, 'error');
      return Promise.reject(new Error('editing ended'));
    }
    if (!this.editing) return Promise.resolve();
    if (this.saving) return this.saving;
    const run = (async () => {
      let through = 0;
      const closing = this.closing;
      this.closing = false;
      try {
        if (closing && (await this.keptForLater())) return;
        if (this.together?.away && !(await this.together.inSession(AWAY_SAVE_MS))) throw new NoConnection();
        await this.settle();
        const snap = await this.link.snapshot();
        if (snap.error || typeof snap.bin !== 'string') throw new Error(snap.error ?? 'no document');
        through = snap.through ?? 0;
        // The file's own format, or OOXML beside it (a doc, xls, ppt...: x2t
        // cannot write those, nor can a Document Server); a csv in its
        // delimiter; a protected document protected again (document.ts).
        const target = saveTarget(this.doc.kind);
        const out = await this.x2t.convert('bin', target.ext, snap.bin, snap.media ?? [], saveOptions(this.doc));
        const extra = saveExtra(this.doc, new Uint8Array(out.bytes));
        // Together, the save says how far into the log it reaches; filex
        // writes that into the log, and every member's "unsaved" follows it.
        const t = this.together;
        const answer = (t?.active ? await t.saveFile(out.bytes, target.mime, through, extra) : await saveWith(this.fx, out.bytes, target.mime, extra)) as
          | { name?: unknown; conflict?: unknown }
          | null
          | undefined;
        // Where filex put it, said once: beside the file (a format x2t
        // cannot write), or - the file was changed by someone else since it
        // was opened - as a conflict copy beside it, as a Document Server's
        // save is (filex 0.57; docs/PARITY.md A9).
        if (typeof answer?.conflict === 'string' && answer.conflict !== this.conflictName) {
          this.conflictName = answer.conflict;
          this.fx.toast(this.t.savedConflict(answer.conflict), 'warning');
        } else if (target.beside && typeof answer?.name === 'string' && answer.name !== this.besideName) {
          this.besideName = answer.name;
          this.fx.toast(this.t.savedBeside(answer.name), 'info');
        }
        this.lastSave = Date.now();
        this.link.send({ t: 'saved', ok: true, through });
      } catch (e) {
        this.link.send({ t: 'saved', ok: false, through: 0 });
        if (closing && (await this.keptForLater())) return;
        if (e instanceof NoConnection || this.offline) {
          this.fx.toast(this.t.saveWaits, 'warning');
          throw e;
        }
        // A refusal filex said the reason of, in words a person can act on.
        const refused = saveRefusal(e);
        this.fx.toast(refused ? this.t.saveRefused[refused] : this.t.saveFailed(reason(e, this.t)), 'error');
        throw e;
      }
    })();
    this.saving = run.finally(() => {
      this.saving = null;
    });
    return this.saving;
  }

  /**
   * The person closes the document and filex cannot reach the session: the
   * editor hands over what it holds, and filex keeps it in this browser for
   * the next opening. false: it was not needed, or could not be kept.
   */
  private async keptForLater(): Promise<boolean> {
    const t = this.together;
    if (!t?.active || t.away || !this.offline) return false;
    try {
      await t.keepUnsent(() => this.settle());
    } catch {
      return false;
    }
    if (this.editorDirty) return false;
    this.fx.toast(this.t.keptForLater, 'warning');
    return true;
  }

  /**
   * The document as the editor holds it, where nobody's save is lost: over
   * the file as this page last knew it, or - it was changed - as a conflict
   * copy beside it. For a session that ended with changes only this page has.
   */
  async rescue(): Promise<void> {
    await this.settle();
    const snap = await this.link.snapshot();
    if (snap.error || typeof snap.bin !== 'string') throw new Error(snap.error ?? 'no document');
    const target = saveTarget(this.doc.kind);
    const out = await this.x2t.convert('bin', target.ext, snap.bin, snap.media ?? [], saveOptions(this.doc));
    const extra = saveExtra(this.doc, new Uint8Array(out.bytes));
    const answer = (await saveWith(this.fx, out.bytes, target.mime, { ...extra, conflict: 'copy' })) as { conflict?: unknown } | null | undefined;
    if (typeof answer?.conflict === 'string') {
      this.conflictName = answer.conflict;
      this.fx.toast(this.t.savedConflict(answer.conflict), 'warning');
    }
  }

  /** Write what "Download as" or Print asked for, and hand it to filex. */
  private async exportFor(m: ExportRequest): Promise<void> {
    let ok = true;
    try {
      const f = exportFormat(m.format, this.kind.documentType);
      if (!f) throw new Error(`format ${m.format} is not written here`);
      // A txt or csv in the editor's region, as a Document Server's Download as (lcid.ts).
      const text = m.text ? withLcid(m.text, this.doc.lcid?.region) : undefined;
      const out = await this.x2t.export({ bin: m.bin, media: m.media ?? [], formatTo: f.id, ext: f.ext, pdf: m.pdf, fonts: m.fonts, json: m.json, text });
      const name = exportName(m.title || this.title, f);
      if (m.purpose === 'print') await this.print(name, out.bytes);
      else await this.fx.download(name, out.bytes, f.mime);
    } catch (e) {
      // A no to filex's question is the person's answer, not a failure.
      if (!(e instanceof FilexError && e.code === 'cancelled')) {
        ok = false;
        this.fx.toast(this.t.exportFailed(reason(e, this.t)), 'error');
      }
    }
    this.link.send({ t: 'exported', id: m.id, ok });
  }

  /**
   * Print a PDF. With the ui:print grant (filex 0.55, `ui.print` in the
   * manifest), filex prints it from its own print page; without it, or where
   * filex cannot (an older filex: unknown_method; a host with no print page:
   * unavailable), the PDF goes to the person as a download (ui:download), to
   * print from their PDF viewer, and they are told - a sandboxed frame like
   * this one may not open the browser's print dialog (window.print needs
   * allow-modals, which filex does not give).
   */
  private async print(name: string, bytes: ArrayBuffer): Promise<void> {
    if (this.grants.print) {
      try {
        const copy = bytes.slice(0);
        await this.fx.request('ui.print' as never, { name, data: copy, mime: 'application/pdf' }, [copy]);
        return;
      } catch (e) {
        if (!(e instanceof FilexError && NOT_OFFERED.has(e.code)) || !this.grants.download) throw e;
      }
    }
    await this.fx.download(name, bytes, 'application/pdf');
    this.fx.toast(this.t.printAsDownload, 'info');
  }

  /**
   * The ten-minute save, while there are changes. Together, only the saver
   * writes it (the writer in the session who joined first), timed from the
   * first change after the last save, on the relay's clock: every member
   * reaches the same answer from the same log.
   */
  tick(): void {
    if (this.saving || !this.editing) return;
    const t = this.together;
    if (t?.active) {
      if (t.autosaveDue()) void this.save().catch(() => {});
      return;
    }
    if (this.shownDirty && Date.now() - this.lastSave >= AUTOSAVE_MS) void this.save().catch(() => {});
  }

  /** The last writer leaves with changes no save has: they are saved first. */
  async saveIfLast(): Promise<void> {
    const t = this.together;
    if (!t?.active || !this.editing || !t.lastWriter) return;
    if (t.unsaved || this.editorDirty) await this.save().catch(() => {});
  }
}

/**
 * file.save with what the SDK's save does not carry (document.ts saveExtra,
 * filex 0.57), and filex's whole answer (the SDK's keeps only saved and
 * size): `name` of a save beside the file, `conflict` of a conflict copy.
 */
function saveWith(fx: FilexApp, bytes: ArrayBuffer, mime: string, extra: Record<string, unknown>): Promise<unknown> {
  const request = fx.request.bind(fx) as unknown as (method: string, params: unknown, transfer?: Transferable[]) => Promise<unknown>;
  return request('file.save', { index: 0, data: bytes, mime, ...extra }, [bytes]);
}

/**
 * The opened file's bytes and the format they are in. An empty file opens
 * as the blank document of its editor - OOXML, saved later in the file's own
 * format (an empty .odt is the blank docx until its first save writes an
 * odt; filex's New menu makes such files for odt, ods and odp).
 */
async function readDocument(fx: FilexApp, kind: Kind): Promise<{ bytes: ArrayBuffer; ext: string }> {
  const file = await fx.open(0);
  const bytes = await file.bytes();
  if (bytes.byteLength > 0) return { bytes, ext: kind.ext };
  const res = await fetch(new URL(kind.blank, BASE).href);
  if (!res.ok) throw new Error(`the blank ${kind.blankExt} is missing from the package`);
  return { bytes: await res.arrayBuffer(), ext: kind.blankExt };
}

async function main(): Promise<void> {
  let fx: FilexApp;
  try {
    fx = await connect();
  } catch {
    setLegal(STRINGS[uiLang(navigator.language)]);
    setStatus(STRINGS[uiLang(navigator.language)].notInFilex, true);
    return;
  }
  phase('connected');
  const s = fx.session;
  const t = STRINGS[uiLang(s.locale)];
  setLegal(t);
  const info = s.files?.[0];
  const kind = kindOf(info?.ext);
  if (!info || !kind) {
    setStatus(t.unsupported(info?.ext ?? '?'), true);
    return;
  }
  if (encryptedNotHanded(info)) {
    phase('failed');
    setStatus(t.encryptedNotHanded, true);
    return;
  }
  setStatus(t.opening(info.name));
  const canEdit = !info.readOnly;
  const grants = Array.isArray(s.grants) ? s.grants : [];
  const canDownload = grants.includes('ui:download');
  // filex 0.55 prints a PDF the app hands it (ui:print); without that grant
  // Print hands the PDF over as a download (print()).
  const canPrintPdf = grants.includes('ui:print');
  // filex 0.56 lets several people edit the file together (files:co-edit).
  // A person who may only read it joins too, as a watcher: filex answers
  // `canEdit: false`, refuses whatever they would write, and the editor shows
  // the others' changes as they land (bridge.ts liveViewerSupport). With
  // nobody editing it there is nothing to watch, and it opens alone, as it is.
  // A vault is one person's at a time: its document is never edited
  // together (filex refuses the join there too).
  const canTogether = grants.includes('files:co-edit') && (info as EncryptionInfo).encrypted !== 'vault';

  const x2t = new X2tClient(new URL('filex/x2t-worker.js', BASE).href, new URL('x2t/', BASE).href);
  const app = new OfficeApp(fx, t, kind, x2t, canEdit, info.name);
  app.grants = { download: canDownload, print: canPrintPdf };
  const userName = s.user?.name || 'filex';
  // The language the administrator fixed for document editors (filex 0.57); absent while each person's decides.
  const fixed = (s as unknown as { editor_lang?: unknown }).editor_lang;
  const fixedEditorLang = typeof fixed === 'string' ? fixed : null;
  // x2t reads a csv's dates in the editor's region and writes them back in its language's form (lcid.ts).
  const locale = editorLocale(fixedEditorLang, s.locale);
  app.doc = { ...app.doc, lcid: { region: lcidOf(locale.region), language: lcidOf(locale.lang) } };
  let dark = s.theme?.mode === 'dark';
  // A phone opens ONLYOFFICE's phone app, to read (config.ts phoneLayout);
  // "Edit" switches to the editor, folded. Decided once, at the opening.
  const phone = isPhone({
    width: window.innerWidth,
    coarsePointer: typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
    touchPoints: typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0,
  });
  // A phone has the footer ("Edit" / "Reading view"), and "About this editor"
  // at its right end, off the document (app.css).
  if (phone) document.documentElement.dataset.fxPhone = '';

  // The editor's kept settings: the editor page holds the editor's start for them.
  fx.state
    .get(SETTINGS_KEY)
    .then(readSettings, () => ({}))
    .then((values) => app.giveSettings(values));
  fx.on('close.request', () => {
    app.keepSettings();
    // Together, the last writer to leave saves what is not saved yet.
    void app.saveIfLast();
  });
  window.addEventListener('pagehide', () => {
    app.keepSettings();
    void app.leaveTogether();
  });

  void x2t.started().then(() => phase('x2t-ready'), () => {});

  // ---- Editing together (filex 0.56): the session, where filex offers it.
  const api = coeditApi(fx);
  /** filex dropped this member (together.ts onDropped): set below, once the editor can be reopened. */
  let onDropped: (d: CoEditDropped) => void = () => {};
  let onLost: (l: Lost) => void = () => {};
  let onRebuild: () => void = () => {};
  /** The phone's reading view only follows: a writer's place is for a page that saves. */
  const joinExtra = (view: View): CoEditJoinExtra | undefined => (view === 'reader' ? { watch: true } : canEdit ? { lock: true } : undefined);
  /** Whether this page shows the document for reading only, as far as the session goes. */
  const onlyFollows = (view: View): boolean => view === 'reader' || !canEdit;

  // A short cut is nobody's news; a longer one is said once, and its end.
  let offlineTimer: ReturnType<typeof setTimeout> | null = null;
  let saidOffline = false;
  const sayOffline = (): void => {
    if (offlineTimer || saidOffline || !app.together) return;
    offlineTimer = setTimeout(() => {
      offlineTimer = null;
      if (!app.together?.active || app.readingOnly) return;
      saidOffline = true;
      fx.toast(onlyFollows(app.view) ? t.offlineReading : t.offline, 'warning');
    }, OFFLINE_SAY_MS);
  };
  const sayBack = (): void => {
    if (offlineTimer) clearTimeout(offlineTimer);
    offlineTimer = null;
    if (saidOffline && app.together?.active && !onlyFollows(app.view)) fx.toast(t.backOnline, 'info');
    saidOffline = false;
  };
  api.onLine((up) => {
    app.offline = !up;
    app.together?.line(up);
    if (!up) sayOffline();
    else if (!app.together?.away) sayBack();
  });
  api.onRekey((until) => void app.beforeRekey(until));

  /** A reading view that found nobody editing looks again (look-in.ts). */
  const lookIn = new LookIn({
    join: () => joinSession(api, undefined, joinExtra(app.view)),
    leave: () => api.leave(),
    wanted: () => canTogether && editor !== null && !switching && !app.together && onlyFollows(app.view) && document.visibilityState !== 'hidden',
    found: (hello) =>
      void reopen(app.view, false, hello).then((ok) => {
        if (!ok && !app.together) void api.leave().catch(() => {});
      }),
  });

  /** Join the document's session; null: the editor runs alone (filex offers none here, or it failed - then said). */
  const joinTogether = async (view: View, joined?: CoEditHello): Promise<Together | null> => {
    if (!canTogether) return null;
    await lookIn.settled();
    const r = joined ? { ok: true as const, hello: { ...joined, created: joined.created === true } } : await joinSession(api, undefined, joinExtra(view));
    if (onlyFollows(view)) lookIn.heard(r);
    if (r.ok && view === 'reader' && !follows(r.hello)) {
      await api.leave().catch(() => {});
      return null;
    }
    if (!r.ok) {
      if (r.message === 'coedit_locked') {
        fx.toast(t.lockedElsewhere, 'warning');
        app.endEditing(t.lockedElsewhere);
        return null;
      }
      if (!r.expected && !onlyFollows(view)) fx.toast(t.aloneNow(r.message || r.code), 'info');
      return null;
    }
    phase('joined');
    return new Together({
      api,
      hello: r.hello,
      notice: (what, detail) => console.warn('[office-editor] session', what, detail ?? ''),
      onChange: () => app.updateDirty(),
      onDropped: (d) => onDropped(d),
      onAway: () => {
        app.updateDirty();
        sayOffline();
      },
      onWaiting: (word) => {
        if (word === 'coedit_locked') fx.toast(t.lockedWaiting, 'warning');
        else if (word === 'unauthenticated' || word === 'unauthorized') fx.toast(t.signedOut, 'warning');
      },
      onBack: () => {
        app.updateDirty();
        sayBack();
      },
      onLost: (l) => onLost(l),
      onRebuild: () => onRebuild(),
      joinExtra: joinExtra(view),
      onRefused: (_kind, code) => fx.toast(code === 'log_full' ? t.logFull : t.changeRefused(code), code === 'log_full' ? 'warning' : 'error'),
    });
  };

  /**
   * What the editor opens, converted: together, the session's base (the
   * member that started the session puts the bytes it opened); alone, the
   * file. A base that cannot be put or fetched: the session is left, and the
   * file opens alone.
   */
  const openDocument = async (joined: Together | null): Promise<{ doc: Converted; tg: Together | null }> => {
    let tg = joined;
    let read: { bytes: ArrayBuffer; ext: string } | null = null;
    if (tg) {
      try {
        let got: { bytes: ArrayBuffer; ext: string } | null = null;
        const base = await tg.base(async () => (got = await readDocument(fx, kind)).bytes);
        read = got ?? { bytes: base, ext: kind.ext };
      } catch (e) {
        console.warn('[office-editor] the session base:', reason(e));
        await tg.leave();
        tg = null;
        if (!onlyFollows(app.view)) fx.toast(t.aloneNow(reason(e, t)), 'info');
      }
    }
    if (!read) read = await readDocument(fx, kind);
    phase('read');
    const doc = await convertOpened(x2t, app, read, info, t);
    tg?.haveMedia(doc.media.map((m) => m.name));
    return { doc, tg };
  };

  // The session first - the editor's user id is the member's - and the
  // document is read and converted while api.js loads. The phone app follows
  // the session others are in, and opens the file alone when there is none.
  app.frameReplaced(phone ? 'reader' : 'editor');
  const joined = joinTogether(app.view);
  const opened = joined.then((tg) => openDocument(tg));
  // Unhandled until it is awaited below; a failure there is said there.
  opened.catch(() => {});

  let docsApi: NonNullable<DocsApiWindow['DocsAPI']>;
  try {
    adaptEditorOrigin();
    await loadScript(new URL('editor/web-apps/apps/api/documents/api.js', BASE).href);
    const api = (window as unknown as DocsApiWindow).DocsAPI;
    if (!api) throw new Error('api.js did not define DocsAPI');
    docsApi = api;
  } catch (e) {
    phase('failed');
    setStatus(t.openFailed(reason(e, t)), true);
    // Nobody waits on a member whose editor never starts.
    void joined.then((tg) => tg?.leave(), () => {});
    return;
  }

  /** The editor (or the phone app) on screen now. */
  let editor: DocEditor | null = null;
  /** End the editor: an opening that failed leaves nothing loading behind its message. */
  const stopEditor = (): void => {
    try {
      editor?.destroyEditor?.();
    } catch {
      // Already gone.
    }
    editor = null;
  };
  /**
   * An opening that failed: it stays "failed" (phase), the person reads why,
   * the editor is ended - and the session joined for it is left (`tg`, and
   * the one the app holds), so nobody waits on a member whose editor did not
   * start.
   */
  const openingFailed = (e: unknown, tg: Together | null): void => {
    phase('failed');
    setStatus(t.openFailed(reason(e, t)), true);
    stopEditor();
    void app.leaveTogether();
    if (tg) void tg.leave();
  };

  /**
   * Start ONLYOFFICE's editor (`view` "editor") or its phone app ("reader")
   * as `userId` (the member's, together); returns the document key of this
   * frame.
   */
  const start = (view: View, userId: string, editable: boolean): string => {
    const key = randomKey();
    document.documentElement.dataset.fxView = view;
    const config = editorConfig({
      kind,
      title: info.name,
      key,
      locale: s.locale,
      editorLang: fixedEditorLang,
      dark,
      userName,
      userId,
      canEdit: editable,
      canDownload,
      // Print needs filex's print (ui:print) or, where filex has none, a download.
      canPrint: canPrintPdf || canDownload,
      narrow: window.innerWidth > 0 && window.innerWidth < NARROW_PX,
      phone: view === 'reader',
      events: {
        onAppReady: () => phase('editor-app-ready'),
        onDocumentReady: () => {
          phase('ready');
          app.link.send({ t: 'opened' });
          setStatus(null);
        },
        onDocumentStateChange: (e) => app.onEditorState(e.data === true),
        onError: (e) => {
          const d = e.data as { errorCode?: number; errorDescription?: string } | undefined;
          console.warn('[office-editor] editor error', d);
        },
      },
    });
    editor = new docsApi.DocEditor('fx-editor', config);
    return key;
  };

  /**
   * Hand the editor page of this frame a copy of the document (the app keeps
   * its own for a switch) and, together, the session: its log flows once the
   * editor page has the document.
   */
  const handOver = (doc: Converted, key: string, tg: Together | null, userId: string, editable: boolean): void => {
    const media = doc.media.map((m) => ({ name: m.name, bytes: m.bytes.slice(0) }));
    const open: OpenMessage = {
      t: 'open',
      editorType: kind.editorType,
      bin: doc.bytes.slice(0),
      media,
      name: userName,
      // The phone app reads only; the bridge then lets no change in either.
      canEdit: editable && app.view === 'editor',
      key,
      userId,
      ...(tg ? { together: { me: tg.me, head: tg.hello.head } } : {}),
    };
    app.link.send(open, [open.bin, ...media.map((m) => m.bytes)]);
    app.setTogether(tg);
    if (tg) {
      tg.attach((m, transfer) => app.link.send(m, transfer)).catch((e) => {
        // No log, no start: the editor would wait for its own join forever.
        console.warn('[office-editor] the session log:', reason(e));
        if (!onlyFollows(app.view)) fx.toast(t.aloneNow(reason(e, t)), 'info');
        void reopen(app.view, true);
      });
    }
  };

  // ---- The switch between the phone app and the editor (a phone, a file that can be written).
  const button = el('fx-switch') as HTMLButtonElement;
  const showSwitch = (): void => {
    if (!phone || !canEdit) {
      button.hidden = true;
      return;
    }
    const reading = app.view === 'reader';
    button.hidden = false;
    button.dataset.view = app.view;
    button.textContent = reading ? t.edit : t.read;
    button.title = reading ? t.editHint : t.readHint;
  };

  let key = '';
  /** The document as the app last converted it: what the next frame is given. */
  let latest: Converted | null = null;
  let switching = false;

  /**
   * Replace the editor's frame with one showing `view`: the person switched
   * between the phone app and the editor, or the session needs the editor
   * opened again (filex dropped this member: join again; the log broke:
   * `alone`), or the reading view follows a session that began. Back to
   * reading: the document as the editor holds it, saved first; the editor's
   * membership ends and, while others edit, the reading view follows them. To
   * the editor: the session joined again (its base, everybody's changes), or
   * - alone - the file as the phone app had it, or read again.
   */
  const reopen = async (view: View, alone = false, joined?: CoEditHello): Promise<boolean> => {
    if (switching) return false;
    switching = true;
    button.disabled = true;
    try {
      if (view === app.view) {
        // The editor goes while the person may be typing in it: covered and
        // out of focus first, so that nothing is written into it any more.
        setStatus(t.opening(info.name));
        (document.activeElement as HTMLElement | null)?.blur?.();
        window.focus();
      }
      let doc: Converted;
      let tg: Together | null = null;
      try {
        if (view === 'reader') {
          const held = app.view === 'editor' ? await app.current() : null;
          await app.leaveTogether();
          tg = alone ? null : await joinTogether(view, joined);
          if (tg || !held) {
            const o = await openDocument(tg);
            doc = o.doc;
            tg = o.tg;
          } else {
            doc = held;
          }
        } else {
          // The phone app's document is the file as it was opened, unless it followed a session.
          const reread = app.view === 'editor' || app.together !== null;
          await app.leaveTogether();
          app.mayEdit();
          tg = alone ? null : await joinTogether(view, joined);
          if (tg || reread || !latest) {
            const o = await openDocument(tg);
            doc = o.doc;
            tg = o.tg;
          } else {
            // From the phone app, alone: it changed nothing, the last one stands.
            doc = latest;
          }
        }
      } catch (e) {
        void tg?.leave();
        setStatus(null);
        fx.toast(t.switchFailed(reason(e, t)), 'error');
        return false;
      }
      const readingOnly = app.readingOnly;
      phase('switching');
      setStatus(t.opening(info.name));
      const userId = tg ? tg.me.user : EDITOR_USER_ID;
      const editable = canEdit && !readingOnly && (!tg || tg.me.canEdit);
      try {
        app.keepSettings();
        editor?.destroyEditor?.();
        editor = null;
        app.link.reset();
        app.frameReplaced(view);
        if (readingOnly) app.endEditing(t.lockedElsewhere);
        latest = doc;
        key = start(view, userId, editable);
        app.resendSettings();
        handOver(latest, key, tg, userId, editable);
        showSwitch();
        return true;
      } catch (e) {
        openingFailed(e, tg);
        return false;
      }
    } finally {
      switching = false;
      button.disabled = false;
    }
  };

  onDropped = (d) => {
    if (d.reason === 'broken') {
      // The log no longer checks out: this member stops editing together, and
      // the document opens again alone, as it was last saved.
      if (!onlyFollows(app.view)) fx.toast(t.togetherBroken, 'error');
      void reopen(app.view, true);
      return;
    }
  };

  /** The document stays on screen, nothing more is written: the person is told why. */
  const stopHere = (words: string): void => {
    const unsaved = app.unsaved;
    void app.leaveTogether();
    app.endEditing(words, unsaved);
    try {
      editor?.denyEditingRights?.(words);
    } catch (e) {
      console.warn('[office-editor] ending the editing:', reason(e));
    }
    fx.toast(words, 'error');
  };

  // The member did not get back into its session (together.ts comeBack).
  onLost = (l) => {
    if (l.why === 'revoked' || l.why === 'missing') {
      stopHere(l.why === 'revoked' ? t.accessTaken : t.stoppedHere);
      return;
    }
    void (async () => {
      if (app.unsaved) {
        try {
          await app.rescue();
          await api.unsent('drop').catch(() => {});
        } catch (e) {
          console.warn('[office-editor] saving what the session did not get:', reason(e));
          stopHere(t.stoppedHere);
          return;
        }
      }
      if (await reopen(app.view, false, l.hello)) fx.toast(t.rejoined, 'info');
    })();
  };

  let rebuilding: ReturnType<typeof setInterval> | null = null;
  onRebuild = () => {
    const since = Date.now();
    rebuilding ??= setInterval(() => {
      if (!app.together?.active) {
        if (rebuilding) clearInterval(rebuilding);
        rebuilding = null;
        return;
      }
      if (!app.quiet || switching || !mayReopen(Date.now(), since, app.typedAt)) return;
      if (rebuilding) clearInterval(rebuilding);
      rebuilding = null;
      void reopen(app.view).then((ok) => {
        if (ok) fx.toast(t.rejoined, 'info');
      });
    }, 1000);
  };

  try {
    const tg0 = await joined;
    const userId = tg0 ? tg0.me.user : EDITOR_USER_ID;
    const editable = canEdit && !app.readingOnly && (!tg0 || tg0.me.canEdit);
    key = start(app.view, userId, editable);
    fx.on('theme', (th) => {
      dark = (th as { mode?: string })?.mode === 'dark';
      app.link.send({ t: 'theme', dark });
    });
    const o = await opened;
    latest = o.doc;
    phase('converted');
    handOver(latest, key, o.tg, userId, editable);
  } catch (e) {
    openingFailed(e, await joined.catch(() => null));
    return;
  }

  button.addEventListener('click', () => {
    void reopen(app.view === 'reader' ? 'editor' : 'reader');
  });
  showSwitch();
  setInterval(() => void lookIn.look(), LOOK_EVERY_MS);

  if (canEdit) {
    // Before it asks for the save of a document that is being closed.
    fx.on('save.closing' as never, () => app.closingSave());
    fx.onSave(async () => {
      await app.save();
    });
    setInterval(() => app.tick(), 30_000);
  }
}

void main();
