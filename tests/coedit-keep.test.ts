// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests for filex-office-editor (see README.md and NOTICE).
//
// A lost connection while people edit together: nothing written is lost and
// nothing is there twice. The parts are the real ones - the app page's half
// (together.ts), the editor page's half (relay-session.ts) and the bridge -
// between a stand-in editor that asks and repeats as ONLYOFFICE's docscoapi
// does (the lease asked again while it is refused, a batch sent again after a
// minute without an answer, a lock given up after ten seconds) and a
// stand-in filex with the relay's rules, whose network can be cut.
import { describe, expect, it } from 'vitest';

import type { CoEditApi } from '../src/app/coedit-client';
import { Together, lostBy, type Lost } from '../src/app/together';
import { OfficeBridge, type BridgeEntry } from '../src/bridge';
import type { CoEditDropped, CoEditHello, CoEditJoinExtra, CoEditMember } from '../src/coedit';
import type { ToFrame } from '../src/frame-protocol';
import { EDITOR_TYPE, LOCK_ELEM, type EditorType, type ServerMessage } from '../src/protocol';
import { RelaySession } from '../src/relay-session';

type Msg = ServerMessage & Record<string, any>;

class Refusal extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

/** The time everything here runs on. */
class Clock {
  now = 1_700_000_000_000;
  private n = 0;
  private list: { at: number; n: number; run: () => void }[] = [];
  later = (run: () => void, ms: number): (() => void) => {
    const t = { at: this.now + ms, n: this.n++, run };
    this.list.push(t);
    return () => {
      this.list = this.list.filter((x) => x !== t);
    };
  };
  sleep = (ms: number): Promise<void> => new Promise((r) => void this.later(r, ms));
  async run(ms: number): Promise<void> {
    const end = this.now + ms;
    for (;;) {
      await turns();
      const next = this.list.filter((t) => t.at <= end).sort((a, b) => a.at - b.at || a.n - b.n)[0];
      if (!next) break;
      this.list = this.list.filter((t) => t !== next);
      this.now = next.at;
      next.run();
    }
    this.now = end;
    await turns();
  }
}

async function turns(): Promise<void> {
  for (let i = 0; i < 40; i++) await Promise.resolve();
}

/** The relay: one order, the lease (60 s) only for a member that read every change, a member dropped after 45 s without its page. */
class Relay {
  log: BridgeEntry[] = [];
  lease: { client: string; until: number } | null = null;
  members = new Map<string, { page: Page; seen: number }>();
  sid = 'a'.repeat(32);
  private n = 0;
  constructor(readonly clock: Clock) {}
  get head(): number {
    return this.log.length;
  }
  get changesHead(): number {
    return this.log.reduce((x, e) => (e.kind === 'changes' ? e.seq : x), 0);
  }
  push(e: Omit<BridgeEntry, 'seq' | 'at'>): number {
    this.log.push({ ...e, seq: this.log.length + 1, at: this.clock.now } as BridgeEntry);
    for (const m of [...this.members.values()]) m.page.pump();
    return this.log.length;
  }
  join(page: Page, canEdit: boolean): CoEditMember {
    const n = ++this.n;
    const me = { client: `c${n}`, user: `person${page.name}`, name: page.name, indexUser: n, canEdit };
    this.members.set(me.client, { page, seen: this.clock.now });
    this.push({ client: me.client, kind: 'join', member: { ...me } } as never);
    return me;
  }
  drop(client: string): void {
    if (!this.members.delete(client)) return;
    if (this.lease?.client === client) this.lease = null;
    this.push({ client, kind: 'leave' } as never);
  }
  tick(): void {
    for (const [c, m] of [...this.members]) {
      if (m.page.up) m.seen = this.clock.now;
      else if (this.clock.now - m.seen > 45_000) this.drop(c);
    }
  }
}

/** filex's page for one person: the api the app page is given, over a network that can be cut. */
class Page implements CoEditApi {
  up = true;
  /** The next append is placed, but its answer is lost with the connection. */
  loseAnswer = false;
  canEdit = true;
  joinRefusal: Refusal | null = null;
  joins: (CoEditJoinExtra | undefined)[] = [];
  unsentOps: string[] = [];
  waiting: { kind: string; body: unknown }[] = [];
  private client = '';
  private from = 0;
  private handed = 0;
  private subscribed = false;
  private chain: Promise<unknown> = Promise.resolve();
  private entry: (e: unknown) => void = () => {};
  private dropped: (d: CoEditDropped) => void = () => {};
  constructor(readonly name: string, readonly relay: Relay) {}

  private get in(): boolean {
    return this.client !== '' && this.relay.members.has(this.client);
  }
  async join(_index?: number, extra?: CoEditJoinExtra): Promise<CoEditHello> {
    this.joins.push(extra);
    if (!this.up) throw new Refusal('failed', 'failed');
    if (this.joinRefusal) throw this.joinRefusal;
    this.subscribed = false;
    const me = this.relay.join(this, this.canEdit);
    this.client = me.client;
    return { session: this.relay.sid, me, head: this.relay.head, changesHead: this.relay.changesHead, savedThrough: 0, created: false };
  }
  async subscribe(from: number): Promise<void> {
    this.from = from;
    this.handed = from;
    this.subscribed = true;
    this.pump();
  }
  pump(): void {
    if (!this.up || !this.subscribed || !this.in) return;
    while (this.handed < this.relay.head) this.entry(JSON.parse(JSON.stringify(this.relay.log[this.handed++])));
  }
  /** As lib/coeditSession: in order, tried again while there is no answer, `gone` once the member was dropped. */
  append(kind: 'changes' | 'lock' | 'release', body: unknown): Promise<{ seq: number }> {
    const client = this.client;
    const rec = { kind, body };
    if (kind === 'changes') this.waiting.push(rec);
    const run = this.chain.then(async () => {
      for (;;) {
        if (client !== this.client || this.client === '') throw new Refusal('unavailable', 'gone');
        if (this.up) {
          if (!this.in) {
            this.gone();
            throw new Refusal('unavailable', 'gone');
          }
          if (kind === 'changes' && this.relay.lease?.client !== client) throw new Refusal('failed', 'no_lease');
          const seq = this.relay.push({ client, kind, body: JSON.parse(JSON.stringify(body)) } as never);
          this.waiting = this.waiting.filter((r) => r !== rec);
          if (!this.loseAnswer) return { seq };
          this.loseAnswer = false;
          this.cut();
        }
        await this.relay.clock.sleep(500);
        // (coeditSession finds a placed change whose answer was lost once it reads again.)
        const own = this.relay.log.find((e) => e.client === client && e.kind === kind && JSON.stringify((e as { body?: unknown }).body) === JSON.stringify(body));
        if (own && this.up && this.in) return { seq: own.seq };
      }
    });
    this.chain = run.catch(() => undefined);
    return run;
  }
  async lease(op: 'acquire' | 'release', seen: number): Promise<boolean> {
    if (!this.up) return false;
    if (!this.in) {
      this.gone();
      throw new Refusal('unavailable', 'gone');
    }
    const r = this.relay;
    if (op === 'release') {
      if (r.lease?.client === this.client) r.lease = null;
      return false;
    }
    if (r.lease && r.lease.client !== this.client && r.lease.until > r.clock.now) return false;
    if (seen !== r.changesHead) return false;
    r.lease = { client: this.client, until: r.clock.now + 60_000 };
    return true;
  }
  cut(): void {
    this.up = false;
  }
  mend(): void {
    this.up = true;
    if (!this.in) this.gone();
    else this.pump();
  }
  gone(why = 'timeout'): void {
    if (this.client === '') return;
    this.client = '';
    this.subscribed = false;
    this.dropped({ from: this.handed, reason: 'gone', why });
  }
  cursor(): void {}
  async putBlob(): Promise<void> {}
  async getBlob(): Promise<ArrayBuffer> {
    return new ArrayBuffer(0);
  }
  async leave(): Promise<void> {
    this.relay.drop(this.client);
    this.client = '';
  }
  async save(): Promise<unknown> {
    return {};
  }
  async unsent(op: 'flush' | 'drop'): Promise<void> {
    this.unsentOps.push(op);
  }
  onEntry(h: (e: unknown) => void) {
    this.entry = h;
    return () => {};
  }
  onCursor() {
    return () => {};
  }
  onDropped(h: (d: CoEditDropped) => void) {
    this.dropped = h;
    return () => {};
  }
  onLine() {
    return () => {};
  }
  onRekey() {
    return () => {};
  }
}

/** ONLYOFFICE's editor, as far as docscoapi.js talks to a Document Server. */
class Editor {
  bridge!: OfficeBridge;
  /** What the person wrote and the editor has not handed over. */
  unsent: string[] = [];
  /** The document on this screen. */
  screen: string[] = [];
  inbox: Msg[] = [];
  locks: Record<string, any> = {};
  private known = 0;
  private batch: string[] = [];
  private state: 'idle' | 'asking' | 'saving' = 'idle';
  private stopAsk: (() => void) | null = null;
  private stopResend: (() => void) | null = null;
  lockAnswers = 0;
  timedOutLocks = 0;
  constructor(readonly clock: Clock) {}
  write(text: string): void {
    this.unsent.push(text);
    this.screen.push(text);
    this.ask();
  }
  lock(block: string | object): Promise<void> {
    const before = this.lockAnswers;
    this.bridge.fromEditor({ type: 'getLock', block: [block] } as never);
    this.clock.later(() => {
      if (this.lockAnswers === before) this.timedOutLocks++;
    }, 10_000);
    return Promise.resolve();
  }
  get saving(): boolean {
    return this.state === 'saving';
  }
  ask(): void {
    if (this.state !== 'idle' || this.unsent.length === 0) return;
    this.state = 'asking';
    this.stopAsk = this.clock.later(() => {
      this.state = 'idle';
      this.clock.later(() => this.ask(), 1000);
    }, 10_000);
    this.bridge.fromEditor({ type: 'isSaveLock', syncChangesIndex: this.known } as never);
  }
  private send(reSave: boolean): void {
    this.stopResend = this.clock.later(() => this.send(true), 60_000);
    this.bridge.fromEditor({
      type: 'saveChanges', changes: JSON.stringify(this.batch), startSaveChanges: true, endSaveChanges: true,
      isCoAuthoring: true, isExcel: false, deleteIndex: null, releaseLocks: true, ...(reSave ? { reSave: 1 } : {}),
    } as never);
  }
  take(m: Msg): void {
    this.inbox.push(m);
    switch (m.type) {
      case 'authChanges':
        for (const c of m.changes) this.screen.push(JSON.parse(c.change));
        this.known += m.changes.length;
        return;
      case 'saveLock':
        if (this.state !== 'asking') return;
        this.stopAsk?.();
        if (m.saveLock) {
          this.state = 'idle';
          this.clock.later(() => this.ask(), 1000);
          return;
        }
        this.state = 'saving';
        this.batch = this.unsent;
        this.unsent = [];
        this.send(false);
        return;
      case 'unSaveLock':
        if (this.state !== 'saving') return;
        this.stopResend?.();
        this.state = 'idle';
        this.batch = [];
        this.known = m.syncChangesIndex as number;
        this.clock.later(() => this.ask(), 100);
        return;
      case 'saveChanges':
        for (const c of m.changes) this.screen.push(JSON.parse(c.change));
        this.known = m.syncChangesIndex as number;
        return;
      case 'getLock':
        this.lockAnswers++;
        this.locks = m.locks;
        return;
    }
  }
}

interface Person {
  page: Page;
  ed: Editor;
  t: Together;
  said: string[];
  lost: Lost[];
  rebuilds: number;
}

async function open(relay: Relay, name: string, editorType: EditorType = EDITOR_TYPE.document, watch = false): Promise<Person> {
  const { clock } = relay;
  const page = new Page(name, relay);
  const ed = new Editor(clock);
  const p = { page, ed, said: [], lost: [], rebuilds: 0 } as unknown as Person;
  const extra: CoEditJoinExtra = watch ? { watch: true } : { lock: true };
  page.canEdit = !watch;
  const hello = await page.join(0, extra);
  p.t = new Together({
    api: page, hello, now: () => clock.now, sleep: clock.sleep,
    onRefused: (kind, code) => p.said.push(`${kind} ${code}`),
    onAway: (why) => p.said.push(`away ${why}`),
    onBack: () => p.said.push('back'),
    onLost: (l) => p.lost.push(l),
    onRebuild: () => p.rebuilds++,
    onWaiting: (w) => p.said.push(`waiting ${w}`),
    joinExtra: extra,
  });
  const session = new RelaySession({ me: p.t.me, head: hello.head, out: (m) => queueMicrotask(() => p.t.fromFrame(m)) });
  ed.bridge = new OfficeBridge({
    me: p.t.me, editorType, build: { version: '10.0.0', number: 169 }, documentUrls: {},
    now: () => clock.now, later: clock.later, together: true,
    host: session.host({ toEditor: (m) => queueMicrotask(() => ed.take(m as Msg)), save: () => {} }),
  });
  session.start(ed.bridge);
  await p.t.attach((m: ToFrame) => {
    const x = structuredClone(m);
    queueMicrotask(() => {
      if (x.t === 'co-entry') session.entry(x.entry);
      else if (x.t === 'co-lease-answer') session.leaseAnswer(x.id, x.granted);
      else if (x.t === 'co-refused') session.refused(x.kind, x.code);
      else if (x.t === 'co-away') session.away();
      else if (x.t === 'co-line') session.line(x.up);
      else if (x.t === 'co-back') session.back(x.client);
      else if (x.t === 'co-keep') session.keep();
      else if (x.t === 'co-media-stored') session.mediaStored(x.name, x.ok);
    });
  });
  ed.bridge.connect();
  ed.bridge.fromEditor({ type: 'auth' } as never);
  await turns();
  return p;
}

/** Every change in the log, in order. */
const written = (r: Relay): string[] => r.log.flatMap((e) => (e.kind === 'changes' ? (e.body.changes as string[]) : []));
const sorted = (x: string[]): string[] => [...x].sort();

async function pass(relay: Relay, seconds: number, each?: (s: number) => void): Promise<void> {
  for (let s = 0; s < seconds; s++) {
    each?.(s);
    relay.tick();
    await relay.clock.run(1000);
  }
}

describe('a connection cut for two minutes', () => {
  /** Ayse is cut off and goes on writing; so does Bora, or not; the cut starts at any moment of a hand-over. */
  for (const boraWrites of [false, true]) {
    for (const at of [0, 1, 50, 100, 101, 700]) {
      it(`loses nothing and repeats nothing (the other writes: ${boraWrites}, cut ${at} ms after a letter)`, async () => {
        const relay = new Relay(new Clock());
        const a = await open(relay, 'Ayse');
        const b = await open(relay, 'Bora');
        const all: string[] = [];
        const put = (p: Person, x: string) => {
          all.push(x);
          p.ed.write(x);
        };
        await pass(relay, 3, (s) => put(a, `a-before-${s}`));
        put(a, 'a-at-the-cut');
        await relay.clock.run(at);
        a.page.cut();
        await pass(relay, 120, (s) => {
          put(a, `a-cut-${s}`);
          if (boraWrites && s % 3 === 0) put(b, `b-cut-${s}`);
        });
        a.page.mend();
        await pass(relay, 30, (s) => put(a, `a-after-${s}`));
        await pass(relay, 5);
        expect(sorted(written(relay))).toEqual(sorted(all));
        expect(sorted(b.ed.screen)).toEqual(sorted(all));
        expect(sorted(a.ed.screen)).toEqual(sorted(all));
        expect(a.lost).toEqual([]);
        expect(a.said).toEqual(['away timeout', 'back']);
        expect(a.page.joins).toEqual([{ lock: true }, { lock: true, resume: true }]);
        // The same people on both screens, each once.
        expect(a.ed.bridge.participants().map((x) => x.username).slice(1)).toEqual(['Bora', 'Ayse']);
        expect(b.ed.bridge.participants().map((x) => x.username).slice(1)).toEqual(['Bora', 'Ayse']);
      });
    }
  }

  it('a change that was placed although its answer was lost is there once', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const b = await open(relay, 'Bora');
    a.page.loseAnswer = true;
    a.ed.write('once');
    await pass(relay, 120);
    b.ed.write('from Bora');
    await pass(relay, 5);
    a.page.mend();
    a.ed.write('later');
    await pass(relay, 20);
    expect(written(relay)).toEqual(['once', 'from Bora', 'later']);
    expect(a.rebuilds).toBe(0);
  });

  it('a change sent under a lease that ran out goes in once, and the document is asked to be opened again', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const b = await open(relay, 'Bora');
    // Granted, then cut before the change is out.
    const append = a.page.append.bind(a.page);
    a.page.append = (k, body) => {
      if (k === 'changes') a.page.cut();
      a.page.append = append;
      return append(k, body);
    };
    a.ed.write('mine');
    await pass(relay, 100);
    b.ed.write('theirs');
    await pass(relay, 20);
    expect(written(relay)).toEqual(['theirs']);
    a.page.mend();
    await pass(relay, 20);
    expect(written(relay)).toEqual(['theirs', 'mine']);
    expect(a.rebuilds).toBe(1);
    expect(b.rebuilds).toBe(0);
  });

  it('the editor is not kept waiting for a lock, and holds its locks as the new member', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const b = await open(relay, 'Bora');
    await a.ed.lock('p1');
    await pass(relay, 1);
    a.page.cut();
    await a.ed.lock('p2');
    await pass(relay, 20);
    expect(a.ed.timedOutLocks).toBe(0);
    expect(Object.keys(a.ed.locks).sort()).toEqual(['p1', 'p2']);
    // The table itself is the log's: p2 is nobody's there yet.
    expect(Object.keys(a.ed.bridge.lockSnapshot())).toEqual(['p1']);
    await pass(relay, 100);
    expect(Object.keys(b.ed.bridge.lockSnapshot())).toEqual([]);
    a.page.mend();
    await pass(relay, 10);
    expect(Object.keys(a.ed.bridge.lockSnapshot()).sort()).toEqual(['p1', 'p2']);
    expect(Object.keys(b.ed.bridge.lockSnapshot()).sort()).toEqual(['p1', 'p2']);
    // Handed over, they go everywhere.
    a.ed.write('x');
    await pass(relay, 5);
    expect(a.ed.bridge.lockSnapshot()).toEqual({});
    expect(b.ed.bridge.lockSnapshot()).toEqual({});
  });

  it('a lock asked for once the connection is known to be lost is answered at once', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    a.page.cut();
    const early = a.ed.lockAnswers;
    void a.ed.lock('p1');
    await turns();
    expect(a.ed.lockAnswers, 'the log may still answer').toBe(early);
    a.t.line(false);
    await turns();
    expect(a.ed.lockAnswers).toBe(early + 1);
    void a.ed.lock('p2');
    await turns();
    expect(a.ed.lockAnswers).toBe(early + 2);
    a.page.mend();
    a.t.line(true);
    await pass(relay, 10);
    expect(Object.keys(a.ed.bridge.lockSnapshot()).sort()).toEqual(['p1', 'p2']);
    // With the connection the log answers again, not the table here.
    a.page.cut();
    const later = a.ed.lockAnswers;
    void a.ed.lock('p3');
    await turns();
    expect(a.ed.lockAnswers).toBe(later);
  });

  it('a lock is answered before the next key, however slow the log is', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const b = await open(relay, 'Bora');
    // Requests on their way: nobody knows of a lost connection.
    a.page.cut();
    b.page.cut();
    void a.ed.lock('p1');
    void b.ed.lock('p1');
    await relay.clock.run(60);
    expect(Object.keys(a.ed.locks)).toEqual(['p1']);
    expect(Object.keys(b.ed.locks)).toEqual(['p1']);
    a.page.mend();
    b.page.mend();
    await pass(relay, 10);
    // The log's order decides whose it is, the same for both.
    expect(Object.keys(a.ed.bridge.lockSnapshot())).toEqual(['p1']);
    expect(a.ed.bridge.lockSnapshot().p1.user).toBe(b.ed.bridge.lockSnapshot().p1.user);
    a.ed.write('ayse');
    b.ed.write('bora');
    await pass(relay, 10);
    expect(sorted(written(relay))).toEqual(['ayse', 'bora']);
    expect(sorted(a.ed.screen)).toEqual(['ayse', 'bora']);
    expect(sorted(b.ed.screen)).toEqual(['ayse', 'bora']);
  });

  it('two values in one cell: the workbook whose value landed last is opened again, and nobody else’s', async () => {
    const cell = (guid: string, c: number) => ({ guid, sheetId: 's1', type: LOCK_ELEM.Range, subType: null, rangeOrObjectId: { c1: c, r1: 5, c2: c, r2: 5 } });
    for (const same of [true, false]) {
      const relay = new Relay(new Clock());
      const a = await open(relay, 'Ayse', EDITOR_TYPE.spreadsheet);
      const b = await open(relay, 'Bora', EDITOR_TYPE.spreadsheet);
      const c = await open(relay, 'Can', EDITOR_TYPE.spreadsheet);
      void a.ed.lock(cell('a1', 2));
      void b.ed.lock(cell('b1', same ? 2 : 3));
      void c.ed.lock(cell('c1', 7));
      a.ed.write('ayse');
      b.ed.write('bora');
      c.ed.write('can');
      await pass(relay, 20);
      expect(written(relay)).toHaveLength(3);
      expect(a.rebuilds + b.rebuilds, same ? 'one cell' : 'two cells').toBe(same ? 1 : 0);
      expect(c.rebuilds).toBe(0);
      if (same) expect((written(relay).indexOf('ayse') > written(relay).indexOf('bora') ? a : b).rebuilds).toBe(1);
      // The next batch, somewhere else, is an ordinary one.
      const before = [a.rebuilds, b.rebuilds];
      void a.ed.lock(cell('a2', 9));
      void b.ed.lock(cell('b2', 10));
      a.ed.write('x');
      b.ed.write('y');
      await pass(relay, 20);
      expect([a.rebuilds, b.rebuilds]).toEqual(before);
    }
  });

  it('a lock asked for behind a batch that waits is held after the batch, which hands over the ones before it', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const b = await open(relay, 'Bora');
    await a.ed.lock('p1');
    await pass(relay, 1);
    // The batch is on its way when the line goes.
    a.ed.write('x');
    for (let i = 0; i < 40 && a.ed.saving === false; i++) await Promise.resolve();
    expect(a.ed.saving).toBe(true);
    a.page.cut();
    a.t.line(false);
    await pass(relay, 5);
    void a.ed.lock('p2');
    await pass(relay, 115);
    expect(Object.keys(a.ed.locks)).toContain('p2');
    const before = a.ed.inbox.length;
    a.page.mend();
    a.t.line(true);
    await pass(relay, 10);
    expect(written(relay)).toEqual(['x']);
    // It was told already; again, after it handed the lock over, it would undo what is typed next.
    expect(a.ed.inbox.slice(before).filter((m) => m.type === 'getLock')).toEqual([]);
    expect(Object.keys(b.ed.bridge.lockSnapshot())).toEqual(['p2']);
    a.ed.write('y');
    await pass(relay, 5);
    expect(written(relay)).toEqual(['x', 'y']);
    expect(b.ed.bridge.lockSnapshot()).toEqual({});
  });

  it('twice in a row', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const b = await open(relay, 'Bora');
    const all: string[] = [];
    for (const round of [1, 2]) {
      a.page.cut();
      await pass(relay, 70, (s) => {
        all.push(`${round}-${s}`);
        a.ed.write(`${round}-${s}`);
      });
      a.page.mend();
      await pass(relay, 10);
    }
    expect(sorted(b.ed.screen)).toEqual(sorted(all));
    expect(sorted(a.ed.screen)).toEqual(sorted(all));
  });
});

describe('a short cut', () => {
  it('is over before the relay gives the page up', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const b = await open(relay, 'Bora');
    a.ed.write('1');
    a.page.cut();
    await pass(relay, 30, (s) => a.ed.write(`c${s}`));
    a.page.mend();
    await pass(relay, 5);
    expect(b.ed.screen.length).toBe(31);
    expect(a.said).toEqual([]);
  });
});

describe('closing without a connection', () => {
  it('the editor hands over everything it holds, and filex is asked to have kept it', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    a.page.cut();
    await pass(relay, 5, (s) => a.ed.write(`k${s}`));
    expect(a.ed.unsent.length + a.page.waiting.length).toBeGreaterThan(0);
    await a.t.keepUnsent(async () => {
      await relay.clock.run(3000);
    });
    expect(a.ed.unsent).toEqual([]);
    expect(sorted(a.page.waiting.flatMap((r) => (r.body as { changes: string[] }).changes))).toEqual(['k0', 'k1', 'k2', 'k3', 'k4']);
    expect(a.page.unsentOps).toEqual(['flush']);
  });
});

describe('a session this page does not get back into', () => {
  const cut = async (relay: Relay, a: Person) => {
    a.page.cut();
    a.ed.write('unsent');
    await pass(relay, 60);
  };

  it('another session took its place: said, with the join it made', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    await cut(relay, a);
    relay.sid = 'b'.repeat(32);
    a.page.mend();
    await pass(relay, 5);
    expect(a.lost).toEqual([{ why: 'ended', hello: expect.objectContaining({ session: 'b'.repeat(32) }) }]);
    expect(a.t.active).toBe(false);
  });

  it('the permission was taken back', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    a.page.joinRefusal = new Refusal('not_found', 'not_found');
    a.page.gone('revoked');
    await pass(relay, 2);
    expect(a.lost).toEqual([{ why: 'revoked' }]);
  });

  it('the person may only read now', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    a.page.canEdit = false;
    a.page.gone('revoked');
    await pass(relay, 2);
    expect(a.lost).toEqual([{ why: 'revoked' }]);
  });

  it('a page that only follows waits, with its document open, until somebody is back under the new folder key', async () => {
    const relay = new Relay(new Clock());
    const z = await open(relay, 'Zeynep', EDITOR_TYPE.document, true);
    z.page.joinRefusal = new Refusal('unavailable', 'nothing_to_watch');
    z.page.gone('rekeyed');
    await pass(relay, 120);
    expect(z.lost).toEqual([]);
    relay.sid = 'c'.repeat(32);
    z.page.joinRefusal = null;
    await pass(relay, 20);
    expect(z.lost).toEqual([{ why: 'ended', hello: expect.objectContaining({ session: 'c'.repeat(32) }) }]);
    expect(z.page.joins.at(-1)).toEqual({ watch: true, resume: true });
  });

  it('leaving waits for a join on its way, so that its answer cannot end the next membership', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const order: string[] = [];
    let answer: () => void = () => {};
    const join = a.page.join.bind(a.page);
    a.page.join = async (i, extra) => {
      await new Promise<void>((r) => (answer = r));
      order.push('join answered');
      return join(i, extra);
    };
    const leave = a.page.leave.bind(a.page);
    a.page.leave = async () => {
      order.push('leave');
      await leave();
    };
    a.page.gone('timeout');
    await turns();
    const left = a.t.leave().then(() => order.push('left'));
    await turns();
    expect(order).toEqual([]);
    answer();
    await left;
    expect(order[0]).toBe('join answered');
    expect(order.at(-1)).toBe('left');
    expect([...relay.members.keys()]).toEqual(['c1']);
  });

  it('another program has the file: it waits, says so once, and goes on', async () => {
    const relay = new Relay(new Clock());
    const a = await open(relay, 'Ayse');
    const b = await open(relay, 'Bora');
    await cut(relay, a);
    a.page.joinRefusal = new Refusal('failed', 'coedit_locked');
    a.page.mend();
    await pass(relay, 60);
    expect(a.said).toEqual(['away timeout', 'waiting coedit_locked']);
    a.page.joinRefusal = null;
    await pass(relay, 30);
    expect(b.ed.screen).toEqual(['unsent']);
  });

  it('what a refused join means', () => {
    expect(lostBy(new Refusal('failed', 'failed'), 'timeout')).toBeNull();
    expect(lostBy(new Refusal('unavailable', 'not_ready'), 'rekeyed')).toBeNull();
    expect(lostBy(new Refusal('unavailable', 'locked'), 'rekeyed')).toBeNull();
    expect(lostBy(new Refusal('unavailable', 'coedit_build'), 'timeout')).toEqual({ why: 'ended' });
    expect(lostBy(new Refusal('failed', 'forged'), 'rekeyed')).toEqual({ why: 'ended' });
    expect(lostBy(new Refusal('not_found', 'file'), 'timeout')).toEqual({ why: 'missing' });
    expect(lostBy(new Refusal('not_granted', 'not_granted'), 'timeout')).toEqual({ why: 'revoked' });
  });
});
