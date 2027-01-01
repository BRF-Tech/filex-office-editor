// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).
//
// The bridge: a Document Server for one editor, in the editor's frame.
//
// The ONLYOFFICE editor talks to its Document Server over socket.io. Here the
// socket is the shim (shim.ts) and the server is this class: it answers the
// editor's messages the way DocsCoServer.js (Docs 9.4 and 10.0) does, but everything
// that has to reach the other editors goes into the session's log instead of
// a database - sealed by the filex page, ordered by the relay - and comes back
// as entries, in the same order for everybody. Every bridge applies the same
// entries with the same rules, so they all reach the same document, the same
// lock table and the same participant list without a server that can read
// any of it.
//
// What goes into the log: change batches (saveChanges), lock requests
// (getLock), lock releases (unLockDocument). What does not: cursors (passed
// on, not kept), the save lock (the relay's lease: only a member that has
// seen every change gets it, as isSaveLock), the license and the auth answer
// (made here).
//
// A pseudo participant, the keeper, is always in the list: an editor that
// sees itself alone stops sending its changes as it makes them, and somebody
// may join at any moment. CryptPad's bridge does the same ("History"). The
// person does not see it: its name carries a group of its own (the editor's
// "group<NBSP>name" form), and the app configures the editor to show only
// people without a group (permissions.userInfoGroups [""], app/config.ts) -
// alone, the editor counts one person, not two.

import { LockTable, lockKey, samePlaceExcel } from './locks';
import {
  COMMAND_NO_ERROR,
  COMMAND_NOT_MODIFIED,
  COMMAND_UNKNOWN_ERROR,
  EDITOR_TYPE,
  FORCE_SAVE_BUTTON,
  LICENSE_SUCCESS,
  RIGHTS_EDIT,
  editorUserId,
  type EditorMessage,
  type EditorType,
  type Lock,
  type LockBlock,
  type Participant,
  type ReleasedLock,
  type ServerMessage,
  type StoredChange,
} from './protocol';

/** A member of the session, as the relay's join entry gives it. */
export interface BridgeMember {
  /** The relay's id for the connection. */
  client: string;
  /**
   * The editor's configured user id (the Document Server's idOriginal). The
   * editor appends its indexUser to it, so it should end in a separator:
   * "u5-" + 12 and "u51-" + 2 stay apart.
   */
  user: string;
  name: string;
  /** Given by the relay, never twice in a session. */
  indexUser: number;
  canEdit: boolean;
}

/** One chunk of an editor's changes. */
export interface ChangesBody {
  /** The changes, as the editor serialised each one. */
  changes: unknown[];
  start: boolean;
  end: boolean;
  /** Where to cut the document's changes before these (the editor's undo of unsent work). */
  deleteIndex: number | null;
  releaseLocks: boolean;
  excel: boolean;
  coAuthoring: boolean;
  /** A spreadsheet's inserted/deleted rows and columns (last chunk). */
  excelInfo: string | null;
}

/** A lock request. */
export interface LockBody {
  blocks: LockBlock[];
}

/** A release of the writer's locks, and/or a cut of the document's changes. */
export interface ReleaseBody {
  deleteIndex: number | null;
  locks: boolean;
}

/** What a bridge asks to have appended to the log. */
export type BridgeAppend =
  | { kind: 'changes'; body: ChangesBody }
  | { kind: 'lock'; body: LockBody }
  | { kind: 'release'; body: ReleaseBody };

interface EntryBase {
  seq: number;
  /** The relay's time, Unix ms. */
  at: number;
  client: string;
}

/** One entry of the session's log, opened and checked by the filex page. */
export type BridgeEntry =
  | (EntryBase & BridgeAppend)
  | (EntryBase & { kind: 'join'; member: BridgeMember })
  | (EntryBase & { kind: 'leave' })
  | (EntryBase & { kind: 'saved'; through: number });

/** What the bridge needs from the frame around it. */
export interface BridgeHost {
  /** Hand a message to the editor (through the shim's socket). */
  toEditor(msg: ServerMessage): void;
  /**
   * Seal this and put it in the log. It comes back through onEntry once the
   * relay placed it; a conflict is the host's to retry, never the bridge's.
   */
  append(entry: BridgeAppend): void;
  /** Ask for (or give back) the changes lease. The answer comes to onLease. */
  lease(op: 'acquire' | 'release', changesSeen: number): void;
  /** Pass a cursor to the others (not kept). */
  cursor(body: { cursor: unknown }): void;
  /** The person pressed Save: write the file now. The result comes to saved(). */
  save(): void;
  /**
   * A change of this editor's landed after changes it was not made on (its
   * lease ran out while it could not be sent): nothing is lost, but the
   * editor's document may order them differently from everybody else's. Open
   * it again from the log at the next quiet moment.
   */
  rebuild?(): void;
  /** Something the bridge does not do (yet), for the frame's diagnostics. */
  notice?(what: string, detail?: unknown): void;
}

/** A picture kept in the page: `path` is its name in the document ("media/<name>"). */
export interface PlacedImage {
  url: string;
  path: string;
}

/** The Document Server's code for a picture it could not fetch (c_oAscServerError.UploadURL). */
const ERR_UPLOAD_URL = -104;

export interface BridgeOptions {
  me: BridgeMember;
  editorType: EditorType;
  /** The editor's own build, which a Document Server would announce (auth, license). */
  build: { version: string; number: number };
  /** documentOpen's map: 'Editor.bin' and every 'media/<name>', as addresses the editor can load. */
  documentUrls: Record<string, string>;
  host: BridgeHost;
  /** The editor cuts its change batches at this many bytes (sdkjs default 1.5 MB). */
  maxPayload?: number;
  /**
   * The pictures of what the person pasted, asked for by address (openDocument
   * "imgurls"): each one's name in the document and an address in this page,
   * or null for one that cannot be had here.
   */
  images?: (addresses: string[]) => Promise<(PlacedImage | null)[]>;
  /** The name the keeper shows in the editor's list of people. */
  keeperName?: string;
  /** The document id the editor was configured with. */
  docId?: string;
  /**
   * Editing together (filex 0.56): a member that may not write still sees
   * every change as it lands - ONLYOFFICE's live viewer, which a Document
   * Server's license turns on (liveViewerSupport). Alone, a reader has
   * nothing to follow.
   */
  together?: boolean;
  now?: () => number;
  /** A timer; what it returns stops it (tests). */
  later?: (run: () => void, ms: number) => () => void;
}

/**
 * How long a lock request waits for the log's answer before it is answered
 * from the table here. The editors of documents and presentations drop every
 * key typed while they wait, so this has to stay under the time between two
 * keys: a round trip to the server is 30 to 140 ms, and far more on a slow
 * line.
 *
 * Two people who start in the same place within that time both write there:
 * both texts are in the document, the same for both.
 */
export const LOCK_WAIT_MS = 40;
/**
 * A workbook drops no key while it waits, and two values in one cell do not
 * merge: it waits for the log, except on a line that does not answer (the
 * editor gives up after 10 s).
 */
export const SHEET_LOCK_WAIT_MS = 3000;
/** The editor gives the question of the lease up after 10 s: before that it is told "not now". */
export const LEASE_WAIT_MS = 8000;
/** How long apart a change that was not placed asks for the lease again. */
export const RESEND_MS = 1000;
/** Refusals no retry changes: the person is told, the editor's own repeat may try again. */
const FINAL_REFUSALS: readonly string[] = ['log_full', 'read_only', 'too_large', 'invalid', 'not_granted'];

/** Whether a refused change is tried again by the bridge (nobody has to be told). */
export function retriedRefusal(code: string): boolean {
  return !FINAL_REFUSALS.includes(code);
}

/** A batch of the editor's that the log does not hold yet. */
interface Outstanding {
  body: ChangesBody;
  /** `sent`: on its way; `lost`: to be sent again under a new lease; `refused`: the editor's repeat may try. */
  state: 'sent' | 'lost' | 'refused';
  /** Somebody else's changes landed since the editor made it. */
  behind: boolean;
}

/** A lock request the log does not hold yet. */
interface AskedLock {
  blocks: LockBlock[];
  key: string;
  at: number;
  /** Asked for while a batch was on its way. */
  after?: boolean;
  /** The editor has its answer (from the table here), so the log's is not news to it. */
  told?: boolean;
}

/** The keeper's ids. Its index is 0: the relay starts members at 1. */
export const KEEPER_USER = 'filex-keeper-';
export const KEEPER_INDEX = 0;

/**
 * The editor's separator between a user's groups and their name
 * (AscCommon.UserInfoParser: a no-break space).
 */
export const GROUP_SEPARATOR = String.fromCharCode(160);

/** The keeper's group: the editor shows nobody of it (see the top of the file). */
export const KEEPER_GROUP = 'filex-keeper';

/**
 * A person's name as the editor may show it: a no-break space in it would
 * make the editor read what comes before as groups, and hide the person.
 */
export function personName(name: string): string {
  return String(name ?? '').split(GROUP_SEPARATOR).join(' ');
}

const DEFAULT_MAX_PAYLOAD = 1572864;
/** The Document Server's image limits (limits_image_size; no SVG, which can carry script). */
const IMAGE_MAX_BYTES = 26214400;
const IMAGE_TYPES = 'jpg;jpeg;jpe;png;gif;bmp;tiff;tif';

function releasedShape(l: Lock, time: number): ReleasedLock {
  return { block: l.block, user: l.user, time, changes: null };
}

/** The Document Server's change time: its clock, to the second. */
function changeTime(at: number): number {
  return Math.floor(at / 1000) * 1000;
}

export class OfficeBridge {
  private readonly locks: LockTable;
  private readonly members = new Map<string, BridgeMember>();
  /** Every change since the base, in the shape authChanges carries. */
  private readonly changes: StoredChange[] = [];
  private lastSeq = 0;
  /** The seq of the last changes entry: what the lease is asked with. */
  private changesSeq = 0;
  private savedThrough = 0;
  private open = false;
  private authPending = false;
  private authed = false;
  private awaitingLease = false;
  private saveTime: number | null = null;
  private readonly now: () => number;
  private readonly later: (run: () => void, ms: number) => () => void;
  /**
   * The memberships this editor has had. A page the relay lost for a while
   * joins again as a new member; the editor keeps the identity it started
   * with, and every one of these is it.
   */
  private readonly mine = new Set<string>();
  private client: string;
  /** Between two memberships: nothing can be sent. */
  private away = false;
  /** Came back, and its new join has not been read yet. */
  private returning = false;
  private leaseInFlight = false;
  private stopLeaseTimer: (() => void) | null = null;
  /** In the order the editor made them. */
  private outstanding: Outstanding[] = [];
  private asked: AskedLock[] = [];
  /** Some of `asked` wait for the batch before them (askCarried). */
  private locksLater = false;
  /** Locks of the last membership, to ask for again as the new one. */
  private carried: LockBlock[] = [];
  private stopLockTimer: (() => void) | null = null;
  /** A workbook's places this editor asked for since its last batch, and the others since theirs. */
  private claimed: LockBlock[] = [];
  private readonly theirLocks = new Map<string, LockBlock[]>();
  private overlapped = false;
  /** The log does not answer: lock requests are answered from the table at once. */
  private stalled = false;
  /** The host lost its connection (onLine). */
  private offline = false;
  /** The page is closing and cannot reach the log (keep()). */
  private keeping = false;
  /** The parts of the batch before this one landed behind somebody else's changes. */
  private partBehind = false;
  /** Batches answered before the log had them (keep()): how many changes each holds. */
  private readonly ahead: number[] = [];

  constructor(private readonly o: BridgeOptions) {
    this.locks = new LockTable(o.editorType);
    this.now = o.now ?? (() => Date.now());
    this.later =
      o.later ??
      ((run, ms) => {
        const h = setTimeout(run, ms);
        return () => clearTimeout(h);
      });
    this.client = o.me.client;
    this.mine.add(o.me.client);
  }

  private get me(): BridgeMember {
    return this.o.me;
  }

  private get myId(): string {
    return editorUserId(this.me.user, this.me.indexUser);
  }

  private send(msg: ServerMessage): void {
    this.o.host.toEditor(msg);
  }

  /** Live messages wait until the editor is authorised; the auth answer carries the state up to then. */
  private live(msg: ServerMessage): void {
    if (this.authed) this.send(msg);
  }

  private notice(what: string, detail?: unknown): void {
    this.o.host.notice?.(what, detail);
  }

  // -------------------------------------------------------------------------
  // The frame
  // -------------------------------------------------------------------------

  /** The editor's socket connected: a Document Server's first word is the license. */
  connect(): void {
    this.send({
      type: 'license',
      license: {
        type: LICENSE_SUCCESS,
        light: false,
        mode: 0,
        rights: RIGHTS_EDIT,
        buildVersion: this.o.build.version,
        buildNumber: this.o.build.number,
        protectionSupport: false,
        isAnonymousSupport: true,
        liveViewerSupport: this.o.together === true && !this.me.canEdit,
        branding: false,
        customization: false,
      },
    });
  }

  /**
   * The log up to now has been read (onEntry for every entry before this
   * member joined and its own join): an editor waiting for its auth answer
   * gets it now, with all of it.
   */
  start(): void {
    this.open = true;
    this.answerAuth();
  }

  /** The relay's answer to lease(). */
  onLease(granted: boolean): void {
    this.leaseInFlight = false;
    if (this.awaitingLease) {
      this.answerLease(granted);
      return;
    }
    const lost = this.outstanding.filter((w) => w.state === 'lost');
    if (lost.length > 0 && !this.away) {
      if (granted) {
        for (const w of lost) {
          w.state = 'sent';
          this.o.host.append({ kind: 'changes', body: w.body });
        }
      } else {
        this.later(() => this.resend(), RESEND_MS);
      }
      return;
    }
    // Nobody asked any more: do not sit on it.
    if (granted) this.o.host.lease('release', this.changesSeq);
  }

  private answerLease(granted: boolean): void {
    this.awaitingLease = false;
    this.stopLeaseTimer?.();
    this.stopLeaseTimer = null;
    this.send({ type: 'saveLock', saveLock: !granted });
  }

  /** One question at a time: a second one on its way could take or give back the lease of the first. */
  private askLease(): void {
    if (this.leaseInFlight) return;
    this.leaseInFlight = true;
    this.o.host.lease('acquire', this.changesSeq);
  }

  /**
   * The lease first: it is given only to a page that has read every change,
   * so a batch that was placed although its answer never came is read (and
   * answered) before it could be sent twice.
   */
  private resend(): void {
    if (!this.away && !this.returning && this.outstanding.some((w) => w.state === 'lost')) this.askLease();
  }

  /** filex refused something this editor appended. */
  onRefused(kind: string, code: string): void {
    if (kind === 'changes') {
      const w = this.outstanding.find((x) => x.state === 'sent');
      if (!w) return;
      w.state = retriedRefusal(code) ? 'lost' : 'refused';
      this.resend();
    } else if (kind === 'lock' && !this.away && !this.returning && this.asked.length > 0 && retriedRefusal(code)) {
      this.later(() => this.askCarried(), RESEND_MS);
    }
  }

  /**
   * The membership ended (the relay could not reach this page for a while).
   * The editor goes on: what it asks for waits here until back().
   */
  onAway(): void {
    this.away = true;
    this.returning = false;
    for (const w of this.outstanding) if (w.state === 'sent') w.state = 'lost';
    if (this.asked.length > 0) this.answerLocks();
  }

  /**
   * The connection was lost, or is there again. Without it no lock request is
   * answered, and the editor drops what is typed while it waits for one: it
   * is answered from the table here at once.
   */
  onLine(up: boolean): void {
    this.offline = !up;
    if (!up) {
      this.stalled = true;
      if (this.asked.length > 0) this.answerLocks();
    } else {
      if (this.asked.length === 0) this.stalled = false;
      this.askAgain();
    }
  }

  /** The log cannot be reached now: what the editor hands over waits. */
  get waiting(): boolean {
    return this.offline || this.away || this.returning;
  }

  /** In the same session again, as `client`; the entries missed come next. */
  onBack(client: string): void {
    this.mine.add(client);
    this.client = client;
    this.away = false;
    this.returning = true;
  }

  /** The new membership's join has been read: ask again for what the old one held and wanted. */
  private returned(): void {
    this.returning = false;
    this.stalled = false;
    this.askCarried();
    this.askAgain();
    this.resend();
  }

  /** An editor that waited for the lease over a cut asks again: what it knew of the log then may be behind. */
  private askAgain(): void {
    if (this.awaitingLease && !this.waiting) this.answerLease(false);
  }

  /**
   * Ask again, once each. A batch on its way hands over every lock its author
   * holds when it is placed, so the locks asked for after it was made
   * (`after`) are asked for after it too.
   */
  private askCarried(): void {
    if (this.away || this.returning) return;
    const batch = this.outstanding.some((w) => w.state === 'lost');
    const seen = new Set<string>();
    const blocks: LockBlock[] = [];
    const later = batch ? this.asked.filter((a) => a.after) : [];
    const now = this.asked.filter((a) => !later.includes(a));
    for (const b of [...this.carried, ...now.flatMap((a) => a.blocks)]) {
      const k = JSON.stringify(b);
      if (seen.has(k)) continue;
      seen.add(k);
      blocks.push(b);
    }
    this.carried = [];
    this.asked = [];
    if (blocks.length > 0) this.askLocks(blocks, true);
    this.asked.push(...later);
    this.locksLater = later.length > 0;
  }

  /**
   * The page is closing and the log cannot be reached: the editor hands over
   * what it still holds now, whatever the lease says. The host keeps it, and
   * sends it at the next opening. ⚠ Only for closing: an editor that goes on
   * is better kept waiting, because it moves its unsent changes past
   * everybody else's when its turn comes.
   */
  keep(): void {
    if (this.away || !this.me.canEdit) return;
    this.keeping = true;
    for (const w of this.outstanding.splice(0)) {
      if (w.state === 'refused') continue;
      if (w.state === 'lost') this.o.host.append({ kind: 'changes', body: w.body });
      this.answerAhead(w.body);
    }
    if (this.awaitingLease) this.answerLease(true);
  }

  private answerAhead(b: ChangesBody): void {
    const from = this.changes.length + this.ahead.reduce((x, n) => x + n, 0);
    this.ahead.push(b.changes.length);
    const total = from + b.changes.length;
    const index = b.start && (b.deleteIndex === null || b.deleteIndex === -1) ? from : -1;
    if (b.end) this.send({ type: 'unSaveLock', index, time: changeTime(this.now()), syncChangesIndex: total });
    else this.send({ type: 'savePartChanges', changesIndex: index, syncChangesIndex: total });
  }

  /** The save the person asked for is written (or failed). */
  saved(success: boolean): void {
    if (this.saveTime === null) return;
    const time = this.saveTime;
    this.saveTime = null;
    this.send({ type: 'forceSave', messages: { type: FORCE_SAVE_BUTTON, time, success } });
  }

  /** Another member's cursor. */
  onCursor(client: string, body: { cursor?: unknown }): void {
    const m = this.members.get(client);
    if (!m || this.mine.has(client)) return;
    this.live({
      type: 'cursor',
      messages: [{ cursor: body.cursor, time: this.now(), user: editorUserId(m.user, m.indexUser), useridoriginal: m.user }],
    });
  }

  /** True when the log holds changes no save has. */
  get dirty(): boolean {
    return this.changesSeq > this.savedThrough;
  }

  /** The participants as the editor lists them, the keeper first. */
  participants(): Participant[] {
    const keeper: Participant = {
      id: editorUserId(KEEPER_USER, KEEPER_INDEX),
      idOriginal: KEEPER_USER,
      username: `${KEEPER_GROUP}${GROUP_SEPARATOR}${this.o.keeperName ?? 'filex'}`,
      indexUser: KEEPER_INDEX,
      view: false,
      connectionId: 'filex-keeper',
      isCloseCoAuthoring: false,
    };
    const people = [...this.members.values()].filter((m) => !this.mine.has(m.client) || m.client === this.client || !this.members.has(this.client)).map((m) => ({
      id: editorUserId(m.user, m.indexUser),
      idOriginal: m.user,
      username: personName(m.name),
      indexUser: m.indexUser,
      view: !m.canEdit,
      connectionId: m.client,
      isCloseCoAuthoring: false,
    }));
    return [keeper, ...people];
  }

  /** How many changes the document has had since the base. */
  get changeCount(): number {
    return this.changes.length;
  }

  /** The lock table as this bridge holds it (diagnostics: every bridge's must be the same). */
  lockSnapshot(): Record<string, Lock> {
    return this.locks.snapshot();
  }

  // -------------------------------------------------------------------------
  // The editor
  // -------------------------------------------------------------------------

  /** A message from the editor (through the shim). */
  fromEditor(msg: EditorMessage): void {
    switch (msg.type) {
      case 'auth':
        this.authPending = true;
        this.answerAuth();
        return;
      case 'getLock':
        this.onGetLock(msg);
        return;
      case 'isSaveLock':
        this.onIsSaveLock(msg);
        return;
      case 'saveChanges':
        this.onSaveChanges(msg);
        return;
      case 'unSaveLock':
        // An emergency release without saving.
        this.o.host.lease('release', this.changesSeq);
        this.send({ type: 'unSaveLock', index: -1, time: -1, syncChangesIndex: -1 });
        return;
      case 'unLockDocument':
        this.onUnlockDocument(msg);
        return;
      case 'cursor':
        if (this.me.canEdit) this.o.host.cursor({ cursor: msg.cursor });
        return;
      case 'forceSaveStart':
        this.onForceSaveStart();
        return;
      case 'authChangesAck':
      case 'clientLog':
      case 'extendSession':
      case 'close':
      case 'getMessages':
      case 'message':
        // Acknowledged, logged or idle-tracked by a Document Server; chat is off.
        return;
      case 'openDocument':
        this.onOpenDocument(msg);
        return;
      default:
        // rpc: not in the prototype.
        this.notice('unsupported', msg.type);
    }
  }

  /**
   * Pasted HTML names its pictures by address, and the editor asks the server
   * to fetch them; it shows "Loading Image" and takes no key until it is
   * answered, so every question gets an answer. As the Document Server's:
   * one entry for each address, "error" for one that could not be had.
   */
  private onOpenDocument(msg: EditorMessage): void {
    const m = (msg.message ?? {}) as { c?: unknown; data?: unknown };
    if (m.c !== 'imgurls' || !Array.isArray(m.data) || !this.o.images) {
      this.notice('unsupported', msg.type);
      return;
    }
    const asked = m.data.map(String);
    const answer = (got: (PlacedImage | null)[]) => {
      const urls = asked.map((_, i) => got[i] ?? { url: 'error', path: 'error' });
      const error = asked.some((_, i) => !got[i]) ? ERR_UPLOAD_URL : 0;
      this.send({ type: 'documentOpen', data: { type: 'imgurls', status: 'ok', data: { error, urls } } });
    };
    this.o.images(asked).then(answer, () => answer([]));
  }

  private answerAuth(): void {
    if (!this.authPending || !this.open) return;
    this.authPending = false;
    this.authed = true;
    const max = this.o.maxPayload ?? DEFAULT_MAX_PAYLOAD;
    // authChanges in chunks the way the server cuts them.
    let from = 0;
    while (from < this.changes.length) {
      let to = from;
      let bytes = 0;
      while (to < this.changes.length && bytes < max) {
        bytes += JSON.stringify(this.changes[to]).length + 24;
        to++;
      }
      this.send({ type: 'authChanges', changes: this.changes.slice(from, to) });
      from = to;
    }
    this.send({
      type: 'auth',
      result: 1,
      sessionId: this.me.client,
      sessionTimeConnect: this.now(),
      participants: this.participants(),
      locks: this.locks.forAuth(),
      indexUser: this.me.indexUser,
      buildVersion: this.o.build.version,
      buildNumber: this.o.build.number,
      licenseType: LICENSE_SUCCESS,
      settings: {
        websocketMaxPayloadSize: max,
        limits_image_size: IMAGE_MAX_BYTES,
        limits_image_types_upload: IMAGE_TYPES,
      },
    });
    this.send({ type: 'documentOpen', data: { type: 'open', status: 'ok', data: { ...this.o.documentUrls } } });
  }

  /** A member that may not write sends nothing that writes (the server would drop it). */
  private refuse(what: string): boolean {
    if (this.me.canEdit) return false;
    this.notice('read-only', `${what} from a member that may not write`);
    return true;
  }

  private onGetLock(msg: EditorMessage): void {
    if (this.refuse('getLock')) return;
    this.askLocks(Array.isArray(msg.block) ? (msg.block as LockBlock[]) : []);
  }

  private get sheet(): boolean {
    return this.o.editorType === EDITOR_TYPE.spreadsheet;
  }

  /**
   * In a workbook somebody else's changes landed where this editor holds
   * changes the log does not have (both were answered from their own table):
   * its cells show theirs, the log will say this one's. Once those are placed
   * the workbook is opened again.
   */
  private crossed(author: BridgeMember): void {
    const theirs = this.theirLocks.get(author.client);
    if (theirs && samePlaceExcel(this.claimed, theirs)) this.overlapped = true;
  }

  private askLocks(blocks: LockBlock[], told = false): void {
    if (this.sheet) this.claimed.push(...blocks);
    this.asked.push({ blocks, key: JSON.stringify(blocks), at: this.now(), after: this.outstanding.length > 0, told });
    const waits = this.away || this.returning;
    if (!waits) this.o.host.append({ kind: 'lock', body: { blocks } });
    if (waits || this.stalled) this.answerLocks();
    else this.stopLockTimer ??= this.later(() => this.lockWaited(), this.sheet ? SHEET_LOCK_WAIT_MS : LOCK_WAIT_MS);
  }

  private lockWaited(): void {
    this.stopLockTimer = null;
    if (this.asked.length === 0) return;
    this.stalled = true;
    this.answerLocks();
  }

  /**
   * The log has not answered a lock request yet: the editor is answered from
   * the table as it is here, so that the person can go on writing. The log's own answer follows when it comes.
   */
  private answerLocks(): void {
    if (this.asked.every((a) => a.told)) return;
    for (const a of this.asked) a.told = true;
    this.live({ type: 'getLock', locks: this.locks.preview(this.myId, this.asked) });
  }

  private onIsSaveLock(msg: EditorMessage): void {
    if (!this.me.canEdit) {
      this.send({ type: 'saveLock', saveLock: true });
      return;
    }
    // An editor that has not received every change is not synced: it waits
    // (the server's "unsynced" answer, saveLock true, after which the editor
    // asks again), it does not get to write.
    //
    // ⚠ Unlike DocsCoServer.js, 0 is checked too. The server skips the check
    // at 0 "for compatibility or the first save" - it cannot tell an old
    // editor that sends no index from a new one that knows no change - and
    // the relay's lease would not catch it either: the lease asks whether
    // this BRIDGE has seen every change, and a change the bridge has passed
    // on may still be on its way to the editor (the shim delivers a turn
    // later). The editor here is the pinned one, which always sends the
    // count it holds (docscoapi.js askSaveChanges), so 0 against a document
    // that has changes is an editor behind, never an old client. Nor is
    // there the server's way out after expire.saveLock: the shim loses no
    // message, so an editor behind is behind for a turn, not for good.
    const sync = typeof msg.syncChangesIndex === 'number' ? msg.syncChangesIndex : 0;
    if (sync !== this.changes.length + this.ahead.reduce((x, n) => x + n, 0)) {
      this.send({ type: 'saveLock', saveLock: true });
      return;
    }
    if (this.keeping) {
      this.send({ type: 'saveLock', saveLock: false });
      return;
    }
    this.awaitingLease = true;
    this.stopLeaseTimer?.();
    this.stopLeaseTimer = this.later(() => {
      this.stopLeaseTimer = null;
      if (this.awaitingLease) this.answerLease(false);
    }, LEASE_WAIT_MS);
    // Without a connection the answer is no, and an editor told so asks again
    // at once, for as long as it takes: it is left waiting instead.
    if (!this.waiting) this.askLease();
  }

  private onSaveChanges(msg: EditorMessage): void {
    if (this.refuse('saveChanges')) return;
    // The editor sends a batch again when it was not answered for a minute
    // (docscoapi.js errorTimeOutSave, `reSave`). The first one is still on its
    // way: put in the log twice, every letter of it would be there twice.
    if (msg.reSave) {
      if (this.outstanding.some((w) => w.state !== 'refused')) return;
      this.outstanding = [];
    }
    if (typeof msg.changes !== 'string') {
      this.notice('unsupported', 'binary changes');
      return;
    }
    let changes: unknown;
    try {
      changes = JSON.parse(msg.changes);
    } catch {
      this.notice('malformed', 'saveChanges');
      return;
    }
    if (!Array.isArray(changes)) {
      this.notice('malformed', 'saveChanges');
      return;
    }
    const body: ChangesBody = {
      changes,
      start: msg.startSaveChanges === true,
      end: msg.endSaveChanges === true,
      deleteIndex: typeof msg.deleteIndex === 'number' ? msg.deleteIndex : null,
      releaseLocks: msg.releaseLocks === true,
      excel: msg.isExcel === true,
      coAuthoring: msg.isCoAuthoring !== false,
      excelInfo: typeof msg.excelAdditionalInfo === 'string' ? msg.excelAdditionalInfo : null,
    };
    if (this.keeping) {
      this.o.host.append({ kind: 'changes', body });
      this.answerAhead(body);
      return;
    }
    const waits = this.away || this.returning;
    this.outstanding.push({ body, state: waits ? 'lost' : 'sent', behind: this.partBehind });
    if (!waits) this.o.host.append({ kind: 'changes', body });
  }

  private onUnlockDocument(msg: EditorMessage): void {
    const deleteIndex = typeof msg.deleteIndex === 'number' ? msg.deleteIndex : null;
    const releaseLocks = msg.releaseLocks === true;
    if (this.away || this.returning) {
      // The old membership's locks go with it; none is asked for again.
      if (releaseLocks) {
        this.locks.releaseUser(this.myId);
        this.asked = [];
        this.carried = [];
      }
    } else if (this.me.canEdit && (releaseLocks || (deleteIndex !== null && deleteIndex !== -1))) {
      this.o.host.append({ kind: 'release', body: { deleteIndex, locks: releaseLocks } });
    }
    if (msg.isSave === true) {
      this.o.host.lease('release', this.changesSeq);
      this.send({ type: 'unSaveLock', index: -1, time: -1, syncChangesIndex: -1 });
    }
  }

  private onForceSaveStart(): void {
    if (!this.me.canEdit) {
      this.send({ type: 'forceSaveStart', messages: { code: COMMAND_UNKNOWN_ERROR, time: null } });
      return;
    }
    if (!this.dirty) {
      this.send({ type: 'forceSaveStart', messages: { code: COMMAND_NOT_MODIFIED, time: null, inProgress: false } });
      return;
    }
    const time = this.now();
    this.saveTime = time;
    this.send({ type: 'forceSaveStart', messages: { code: COMMAND_NO_ERROR, time, inProgress: false } });
    this.o.host.save();
  }

  // -------------------------------------------------------------------------
  // The log
  // -------------------------------------------------------------------------

  /**
   * The next entry of the session's log, opened and checked. Entries come in
   * order, each once; anything else is a bug in the frame, and the bridge
   * says so rather than build a different document from the others.
   */
  onEntry(e: BridgeEntry): void {
    if (e.seq !== this.lastSeq + 1) {
      throw new Error(`office-e2e: entry ${e.seq} after ${this.lastSeq}`);
    }
    this.lastSeq = e.seq;
    switch (e.kind) {
      case 'join':
        this.applyJoin(e.member, e.at);
        return;
      case 'leave':
        this.applyLeave(e.client, e.at);
        return;
      case 'saved':
        this.savedThrough = Math.max(this.savedThrough, e.through);
        return;
    }
    const author = this.members.get(e.client);
    if (!author) {
      // The relay writes a member's join before its first entry; no join, no
      // author to attribute the entry to.
      throw new Error(`office-e2e: entry ${e.seq} from ${e.client}, who never joined`);
    }
    switch (e.kind) {
      case 'changes':
        this.applyChanges(e.seq, e.at, author, e.body);
        return;
      case 'lock':
        this.applyLock(e.at, author, e.body);
        return;
      case 'release':
        this.applyRelease(e.at, author, e.body);
        return;
    }
  }

  private isMine(m: BridgeMember): boolean {
    return this.mine.has(m.client);
  }

  private cut(deleteIndex: number | null): boolean {
    if (deleteIndex === null || deleteIndex === -1) return false;
    if (deleteIndex >= 0 && deleteIndex < this.changes.length) this.changes.length = deleteIndex;
    return true;
  }

  /** saveChanges, as DocsCoServer.js does it, with the relay's order for its database. */
  private applyChanges(seq: number, at: number, author: BridgeMember, b: ChangesBody): void {
    const authorId = editorUserId(author.user, author.indexUser);
    const cut = b.start && this.cut(b.deleteIndex);
    const startIndex = this.changes.length;
    const time = changeTime(at);
    const fresh: StoredChange[] = [];
    for (const c of b.changes) {
      const stored = { docid: this.o.docId ?? '', change: JSON.stringify(c), time, user: authorId, useridoriginal: author.user };
      fresh.push(stored);
      this.changes.push(stored);
    }
    const total = this.changes.length;
    const changesIndex = !cut && b.start ? startIndex : -1;
    this.changesSeq = seq;
    // This editor's own changes come back with their place - after it
    // authorised. Its member's changes before that are the ones filex kept in
    // the browser from an earlier opening and sent when the session was
    // joined (filex 0.56): the editor never made them, so they are not an
    // answer to a save of its own - they reach it with the rest of the log,
    // in its auth answer.
    //
    // After it authorised, too, only a batch the editor is waiting for is
    // its own: one filex sent for an earlier opening of this browser is news
    // to it. One that keep() answered already gets no second answer.
    const ours = this.isMine(author) && this.authed;
    const answered = ours && this.outstanding.length === 0 && this.ahead.length > 0;
    const mine = ours && this.outstanding.length > 0;
    if (answered) this.ahead.shift();
    else if (!mine) for (const w of this.outstanding) w.behind = true;
    if (!mine && !answered) this.crossed(author);
    if (b.end && b.releaseLocks) this.theirLocks.delete(author.client);
    if (mine) {
      const behind = (this.outstanding.shift()?.behind ?? false) || this.partBehind || this.overlapped;
      this.partBehind = behind && !b.end;
      if (behind && b.end) this.o.host.rebuild?.();
      if (b.end && this.outstanding.length === 0) {
        this.overlapped = false;
        if (b.releaseLocks) this.claimed = this.asked.flatMap((a) => a.blocks);
      }
    }
    if (b.end) {
      if (b.excel && b.coAuthoring && b.excelInfo) this.locks.recalcExcel(authorId, b.excelInfo);
      const released = b.releaseLocks ? this.locks.releaseUser(authorId) : [];
      if (answered) return;
      if (mine) {
        this.send({ type: 'unSaveLock', index: changesIndex, time, syncChangesIndex: total });
        this.o.host.lease('release', seq);
        if (this.locksLater && this.outstanding.length === 0) this.askCarried();
        return;
      }
      this.live({
        type: 'saveChanges',
        changes: fresh,
        changesIndex: total,
        syncChangesIndex: total,
        endSaveChanges: true,
        locks: released.map((l) => releasedShape(l, at)),
        excelAdditionalInfo: b.excelInfo ?? undefined,
      });
      return;
    }
    if (answered) return;
    if (mine) {
      this.send({ type: 'savePartChanges', changesIndex, syncChangesIndex: total });
      return;
    }
    this.live({
      type: 'saveChanges',
      changes: fresh,
      changesIndex: total,
      syncChangesIndex: total,
      endSaveChanges: false,
      locks: [],
    });
  }

  /** getLock: the same rules on the same table everywhere; the answer goes to everybody who may write. */
  private applyLock(at: number, author: BridgeMember, b: LockBody): void {
    const table = this.locks.request(editorUserId(author.user, author.indexUser), b.blocks, at);
    let told = false;
    if (this.sheet && !this.isMine(author)) this.theirLocks.set(author.client, [...(this.theirLocks.get(author.client) ?? []), ...b.blocks]);
    if (this.isMine(author)) {
      const key = JSON.stringify(b.blocks);
      const i = this.asked.findIndex((a) => a.key === key);
      if (i >= 0) told = this.asked.splice(i, 1)[0].told === true;
      // Refused, and the editor heard it before it wrote anything there.
      if (this.sheet && !told && !b.blocks.every((x) => table[lockKey(x) ?? '']?.user === this.myId)) {
        const no = new Set(b.blocks.map(lockKey));
        this.claimed = this.claimed.filter((x) => !no.has(lockKey(x)));
      }
      this.stalled = false;
      if (this.asked.length === 0) {
        this.stopLockTimer?.();
        this.stopLockTimer = null;
      }
    }
    if (told) {
      // The editor has used this lock since, and may have handed it over with
      // a batch: told of it once more it would think it still holds it, and
      // undo the next thing typed there. Only what others hold is news.
      const others = Object.fromEntries(Object.entries(table).filter(([, l]) => l.user !== this.myId));
      if (Object.keys(others).length > 0) this.live({ type: 'getLock', locks: others });
      return;
    }
    if (this.isMine(author) || this.me.canEdit) this.live({ type: 'getLock', locks: table });
  }

  /** unLockDocument: cut the changes and/or release the writer's locks. */
  private applyRelease(at: number, author: BridgeMember, b: ReleaseBody): void {
    this.cut(b.deleteIndex);
    if (!b.locks) return;
    const removed = this.locks.releaseUser(editorUserId(author.user, author.indexUser));
    if (removed.length > 0 && (this.isMine(author) || this.me.canEdit)) {
      this.live({ type: 'releaseLock', locks: removed.map((l) => releasedShape(l, at)) });
    }
  }

  private applyJoin(m: BridgeMember, at: number): void {
    if (this.mine.has(m.client) && m.client !== this.me.client) {
      // This editor's new membership: the same person to it, under the
      // identity it was started with.
      this.members.set(m.client, { ...this.me, client: m.client, canEdit: m.canEdit });
      if (m.client === this.client && this.returning) this.returned();
      return;
    }
    this.members.set(m.client, m);
    if (m.client === this.me.client) return;
    this.live({ type: 'connectState', participantsTimestamp: at, participants: this.participants(), waitAuth: false });
  }

  /** closeDocument: the others learn who left, and its locks go. */
  private applyLeave(client: string, at: number): void {
    this.theirLocks.delete(client);
    const m = this.members.get(client);
    if (!m) return;
    if (this.mine.has(client)) {
      // An earlier membership of this editor: its locks go here as they go
      // everywhere, and the new membership asks for them again.
      this.members.delete(client);
      this.carried.push(...this.locks.releaseUser(this.myId).map((l) => l.block));
      if (client !== this.client && !this.away && !this.returning) this.askCarried();
      return;
    }
    this.members.delete(client);
    const removed = this.locks.releaseUser(editorUserId(m.user, m.indexUser));
    this.live({ type: 'connectState', participantsTimestamp: at, participants: this.participants(), waitAuth: false });
    if (removed.length > 0 && this.me.canEdit) {
      this.live({ type: 'releaseLock', locks: removed.map((l) => releasedShape(l, at)) });
    }
  }
}
