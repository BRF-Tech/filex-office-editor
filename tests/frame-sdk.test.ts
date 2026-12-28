// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests for filex-office-editor (see README.md and NOTICE).
//
// The editor page against ONLYOFFICE Docs 10.0's sdkjs, whose build renames
// what it does not export by a quoted name (src/frame/sdk.ts): the server
// step of Download as found by what downloadAs does, the register of the
// document's files and the TXT/CSV encodings by what they hold, the fonts a
// PDF needs from the font files the editor fetched, the blob register a
// PDF's pictures are named through (GitHub #13), and an inserted image
// answered at its upload request (src/frame/requests.ts, images.ts). The
// shapes below are 10.0.0.169's, minified as it ships them (read
// 2026-11-08); the browsers run the whole of it (e2e/run.mjs).
import { describe, expect, it, vi } from 'vitest';

import { PDF, TXT } from '../src/formats';
import { keepPicturesLocal, loadedFonts, takeOverDownloads, trimDownloadFormats, type ExportJob } from '../src/frame/export';
import { uploadAnswer } from '../src/frame/images';
import { LoadedFonts, plainFont, watchRequests } from '../src/frame/requests';
import { followOnPhone, keepLiveViewing, webAppsChoseFast } from '../src/frame/live-viewer';
import { SaveRetry } from '../src/frame/save-retry';
import { findBlobPictures, findDocumentUrls, findDownloadStep, findEncodings, findEndAction, keysOf } from '../src/frame/sdk';

/** downloadAs's body, minified as each 10.0 bundle ships it (cell, slide: the method; word: inside `if(!this.dze(q,v)){...}`). */
const DOWNLOAD_AS =
  'var x={data:null,Bca:null,index:0,count:0};var y={c:"save"};y.id=this.K2;y.outputformat=v.bca;y.nobase64=!0;3===q&&(y.withoutPassword=!0,y.inline=1);var u="";this.v7f(q,v,y,x,u)||this.w7f(q,v,y,x,u)';

/**
 * sdkjs 10.0's base API, minified as it ships: downloadAs builds the server
 * command and ends with `this.v7f(...)||this.w7f(...)` (_downloadAs,
 * _downloadAsUsingServer). The word build keeps sync_EndAction by its name;
 * cell and slide do not (`named: false`): only its source says what it is.
 */
function minifiedApi({ word = true, named = true } = {}) {
  // A function's source is what the search reads, so downloadAs is written
  // the way the minified file has it (new Function adds the closing brace).
  const base: Record<string, unknown> = {};
  base.X3a = new Function('q', 'v', 'return q+v');
  base.Q9 = new Function('q', 'v', word ? `if(!this.dze(q,v)){${DOWNLOAD_AS}}` : DOWNLOAD_AS);
  base.dze = () => false;
  base.v7f = () => false;
  base.w7f = () => {
    throw new Error('the server step must not run');
  };
  base.Mq = new Function('a', 'b', 'this.Ox("asc_onEndAction",a,b);this.Pz(a)');
  base.Ox = () => {};
  base.Pz = () => {};
  const proto: Record<string, unknown> = Object.create(base);
  const ended: [number, number][] = [];
  // The editor's own sync_EndAction (a derived one, under the same renamed key).
  proto.Mq = (t: number, id: number) => ended.push([t, id]);
  if (named) proto.sync_EndAction = proto.Mq;
  const api = Object.create(proto) as Record<string, unknown>;
  api.Lna = 'Rapor.docx';
  return { base, proto, api, ended };
}

describe('the server step of Download as, renamed (10.0)', () => {
  it('is the last call of the method that builds the "save" command', () => {
    const { api, base } = minifiedApi();
    const step = findDownloadStep(api);
    expect(step?.name).toBe('w7f');
    expect(step?.owner).toBe(base);
  });

  it('is found the same way at the end of the block word runs it in, or of the method (cell, slide)', () => {
    expect(findDownloadStep(minifiedApi({ word: false }).api)?.name).toBe('w7f');
    expect(findDownloadStep(minifiedApi({ word: true }).api)?.name).toBe('w7f');
  });

  it("9.4's name wins where it is", () => {
    const proto = { _downloadAsUsingServer() {}, w7f() {} };
    expect(findDownloadStep(Object.create(proto))?.name).toBe('_downloadAsUsingServer');
    expect(findDownloadStep({ a: 1 })).toBeNull();
  });

  it('is taken over on the editor (Asc.editor), and the editor waits until it is over', () => {
    const { api, ended } = minifiedApi();
    const jobs: { job: ExportJob; done: () => void }[] = [];
    const refused: string[] = [];
    const win: Record<string, unknown> = { Asc: { editor: api, c_oAscAsyncActionType: { BlockInteraction: 1 }, c_oAscAsyncAction: { Print: 7 } } };
    expect(takeOverDownloads(win, 'word', (job, done) => jobs.push({ job, done }), (w) => refused.push(w))).toBe(true);
    const call = (...a: unknown[]) => (api.w7f as (...a: unknown[]) => void).apply(api, a);
    // options' fields are renamed (bca = fileType); the command's are not.
    call(6, { bca: 0x0043 }, { c: 'save', outputformat: 0x0043, title: 'Rapor.odt' }, { data: null, Bca: null }, 'asc_onDownloadUrl');
    call(7, { bca: PDF }, { c: 'save', outputformat: PDF, title: 'Rapor.pdf' }, { data: new Uint8Array([3, 2, 1]) }, 'asc_onPrintUrl');
    call(6, { bca: 0x0041 }, { c: 'save', outputformat: 0x0041 }, { data: null }, 'asc_onSaveMailMerge');
    expect(jobs.map((j) => [j.job.format.ext, j.job.purpose, j.job.title])).toEqual([
      ['odt', 'download', 'Rapor.odt'],
      ['pdf', 'print', 'Rapor.pdf'],
    ]);
    expect(Array.from(jobs[1].job.pdf!)).toEqual([3, 2, 1]);
    expect(refused).toEqual(['save']);
    jobs[0].done();
    expect(ended).toEqual([
      [1, 6],
      [1, 6],
    ]);
    expect(takeOverDownloads(win, 'word', () => {}, () => {})).toBe(true);
  });

  it("ends the editor's wait through its renamed sync_EndAction where the build does not export it (cell, slide)", () => {
    const { api, ended } = minifiedApi({ word: false, named: false });
    expect(findEndAction(api)).toBe('Mq');
    expect(findEndAction(minifiedApi().api)).toBe('sync_EndAction');
    expect(findEndAction({ a() {} })).toBeNull();
    const jobs: { job: ExportJob; done: () => void }[] = [];
    const win: Record<string, unknown> = { Asc: { editor: api, c_oAscAsyncActionType: { BlockInteraction: 1 } } };
    expect(takeOverDownloads(win, 'cell', (job, done) => jobs.push({ job, done }), () => {})).toBe(true);
    (api.w7f as (...a: unknown[]) => void).call(api, 6, { bca: 0x0103 }, { c: 'save', outputformat: 0x0103, title: 'Tablo.ods' }, { data: null }, 'asc_onDownloadUrl');
    expect(jobs.map((j) => j.job.format.ext)).toEqual(['ods']);
    expect(ended).toEqual([]);
    jobs[0].done();
    // The derived method under the renamed key ran, not the base one.
    expect(ended).toEqual([[1, 6]]);
  });
});

describe('Save, kept while the editor is busy, under each key 10.0 has it', () => {
  it('wraps the renamed key the editor calls itself as well as asc_Save', () => {
    vi.useFakeTimers();
    try {
      const calls: (boolean | undefined)[] = [];
      const proto: Record<string, unknown> = {};
      proto.g7 = function (isAutoSave?: boolean) {
        calls.push(isAutoSave);
      };
      proto.asc_Save = proto.g7;
      const api = Object.create(proto) as Record<string, unknown> & { asc_Save: (a?: boolean) => void; g7: (a?: boolean) => void };
      expect(keysOf(api, proto.g7).sort()).toEqual(['asc_Save', 'g7']);
      const r = new SaveRetry();
      r.attach(api);
      // Ctrl+S inside sdkjs: the renamed key; dropped by a busy editor, made again.
      api.g7();
      vi.advanceTimersByTime(800);
      expect(calls).toEqual([undefined, undefined]);
      r.sent('forceSaveStart');
      vi.advanceTimersByTime(5000);
      expect(calls.length).toBe(2);
      // An autosave through either key keeps nothing.
      api.g7(true);
      api.asc_Save(true);
      vi.advanceTimersByTime(5000);
      expect(calls).toEqual([undefined, undefined, true, true]);
      expect(proto.g7).not.toBe(api.g7);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the live viewer and 10.0's view mode (live-viewer.ts)", () => {
  it("makes web-apps' fast co-editing again after the editor's own asc_setViewMode(true), under its renamed key", () => {
    const fast: boolean[] = [];
    const modes: boolean[] = [];
    const proto: Record<string, unknown> = {};
    // 10.0's asc_setViewMode: view mode, and (in the text editor) fast co-editing off.
    proto.NLb = function (v: boolean) {
      modes.push(v);
      if (v) fast.push(false);
    };
    proto.asc_setViewMode = proto.NLb;
    proto.asc_SetFastCollaborative = (on: boolean) => fast.push(on);
    const api = Object.create(proto) as Record<string, unknown> & { NLb: (v: boolean) => void; asc_setViewMode: (v: boolean) => void };
    let chosen = true;
    keepLiveViewing(api, () => chosen);
    api.NLb(true);
    expect(modes).toEqual([true]);
    expect(fast).toEqual([false, true]);
    // A reader web-apps did not make a live viewer, and the editors: left as they are.
    chosen = false;
    api.asc_setViewMode(true);
    api.NLb(false);
    expect(fast).toEqual([false, true, false]);
    keepLiveViewing(api, () => true);
    api.NLb(false);
    expect(fast).toEqual([false, true, false]);
  });

  it("a phone app that follows a session keeps fast co-editing on and its timer running, whatever web-apps' open-source build turns off", () => {
    const fast: boolean[] = [];
    const gaps: number[] = [];
    const proto: Record<string, unknown> = {};
    proto.GpS = (seconds: number) => gaps.push(seconds);
    proto.asc_setAutoSaveGap = proto.GpS;
    proto.QqF = (on: boolean) => fast.push(on);
    proto.asc_SetFastCollaborative = proto.QqF;
    const api = Object.create(proto) as Record<'QqF' | 'asc_SetFastCollaborative', (on: boolean) => void> & Record<'GpS' | 'asc_setAutoSaveGap', (n: number) => void>;
    let following = true;
    followOnPhone(api, () => following);
    followOnPhone(api, () => following);
    api.asc_SetFastCollaborative(false);
    api.QqF(false);
    expect(fast).toEqual([true, true]);
    // The viewer applies what it is sent on that timer: 0 is never.
    expect(gaps).toEqual([1, 1]);
    api.asc_setAutoSaveGap(0);
    api.GpS(0);
    expect(gaps).toEqual([1, 1, 1, 1]);
    // Alone: as it chose.
    following = false;
    api.asc_SetFastCollaborative(false);
    api.asc_SetFastCollaborative(true);
    expect(fast).toEqual([true, true, false, true]);
    api.asc_setAutoSaveGap(0);
    expect(gaps).toEqual([1, 1, 1, 1, 0]);
  });

  it("reads web-apps' choice per editor, and none where web-apps keeps no such setting", () => {
    const settings: Record<string, unknown> = { 'de-settings-coauthmode': true, 'sse-settings-coauthmode': false };
    const win = { Common: { Utils: { InternalSettings: { get: (k: string) => settings[k] } } } };
    expect(webAppsChoseFast(win, 'word')).toBe(true);
    expect(webAppsChoseFast(win, 'cell')).toBe(false);
    expect(webAppsChoseFast(win, 'slide')).toBe(false);
    expect(webAppsChoseFast({}, 'word')).toBe(false);
  });
});

describe("the register of the document's files, renamed (10.0)", () => {
  const known = { 'Editor.bin': 'blob:x/1', 'media/image1.png': 'blob:x/2' };

  it('is the object of AscCommon holding a file the page handed the editor, at its address', () => {
    const reg = { a: { 'Editor.bin': 'blob:x/1', 'media/image1.png': 'blob:x/2' }, b: { 'blob:x/1': 'Editor.bin', 'blob:x/2': 'media/image1.png' }, c: '', d: 2 };
    const common = { Q1: { x: { 'Editor.bin': 'other' } }, Z9: reg, k: [1, 2] };
    const r = findDocumentUrls(common, known)!;
    expect(r.getUrls()).toEqual(known);
    r.addUrls({ 'media/image_fx0011223344556677.png': 'blob:x/3' });
    expect(reg.a['media/image_fx0011223344556677.png' as keyof typeof reg.a]).toBe('blob:x/3');
    expect(reg.b['blob:x/3' as keyof typeof reg.b]).toBe('media/image_fx0011223344556677.png');
  });

  it("9.4's g_oDocumentUrls by its name; nothing before the editor has the files", () => {
    const added: Record<string, string>[] = [];
    const common = { g_oDocumentUrls: { getUrls: () => ({ 'media/a.png': 'blob:y' }), addUrls: (u: Record<string, string>) => added.push(u) } };
    const r = findDocumentUrls(common, known)!;
    expect(r.getUrls()).toEqual({ 'media/a.png': 'blob:y' });
    r.addUrls({ 'media/b.png': 'blob:z' });
    expect(added).toEqual([{ 'media/b.png': 'blob:z' }]);
    expect(findDocumentUrls({ Z9: { a: {}, b: {} } }, known)).toBeNull();
    expect(findDocumentUrls(undefined, known)).toBeNull();
  });
});

describe("a PDF's pictures: the editor's blob register, renamed (10.0), answers with the document's own names (GitHub #13)", () => {
  /**
   * sdkjs 10.0's ZlibImageBlobs (cell's bundle, minified as it ships:
   * AscCommon.F_e, its getImageBase64 v_d): a picture it unzipped itself
   * comes back as a data: address, any other address as it is.
   */
  function blobRegister() {
    const n = function (this: Record<string, unknown>) {
      this.bke = {};
      this.ZFg = {};
    } as unknown as { new (): Record<string, unknown>; prototype: Record<string, unknown> };
    n.prototype.BFf = new Function('ea', 'ra', 'return this.ZFg[ea]=ra');
    n.prototype.v_d = new Function(
      'ea',
      'if(this.bke[ea])return this.bke[ea];var ra=this.ZFg[ea];if(!ra)return ea;switch(ra.type){case 3:var Ba="data:image/jpeg;base64,";break;case 24:Ba="data:image/svg+xml;base64,";break;default:Ba="data:image/png;base64,"}this.bke[ea]=Ba+btoa(ra.data);return this.bke[ea]',
    );
    return new n();
  }
  /** What the editor's drawing does with a picture at a blob: address (sdkjs Metafile.js drawImage, put_brushTexture). */
  const drawn = (common: Record<string, unknown>, url: string) => ((common.F_e as Record<string, unknown>).v_d as (u: string) => string)(url);

  it('is the one-argument method of an object of AscCommon that writes the three picture headers', () => {
    const reg = blobRegister();
    // A method with one header only, and a function of AscCommon, are not it.
    const common = { Kx: { Q: new Function('a', 'return "data:image/png;base64,"+a') }, Y1: function () {}, F_e: reg, n: 3 };
    expect(findBlobPictures(common)).toEqual({ owner: reg, name: 'v_d' });
    expect(findBlobPictures({ Kx: common.Kx })).toBeNull();
    expect(findBlobPictures(undefined)).toBeNull();
    const named = { getImageBase64: (u: string) => u };
    expect(findBlobPictures({ g_oDocumentBlobUrls: named, F_e: reg })).toEqual({ owner: named, name: 'getImageBase64' });
  });

  it("names a picture of the document by its media/ name; any other address is the register's as before", () => {
    const reg = blobRegister();
    (reg.ZFg as Record<string, unknown>)['blob:x/own'] = { type: 4, data: 'png' };
    const common: Record<string, unknown> = { F_e: reg };
    const keys: Record<string, string> = { 'blob:x/2': 'media/image1.png', 'blob:x/3': 'media/image_fx0011223344556677.jpg' };
    const asked: string[] = [];
    const mediaKey = (url: string) => {
      asked.push(url);
      return keys[url] ?? null;
    };
    // Before: the address itself goes into the drawing, which x2t cannot read.
    expect(drawn(common, 'blob:x/2')).toBe('blob:x/2');
    expect(keepPicturesLocal({ AscCommon: common }, mediaKey)).toBe(true);
    expect(drawn(common, 'blob:x/2')).toBe('media/image1.png');
    expect(drawn(common, 'blob:x/3')).toBe('media/image_fx0011223344556677.jpg');
    // A picture the editor unzipped itself, and an address of nothing.
    expect(drawn(common, 'blob:x/own')).toBe('data:image/png;base64,cG5n');
    expect(drawn(common, 'blob:x/9')).toBe('blob:x/9');
    // Only blob: addresses are looked up.
    expect(drawn(common, 'media/image1.png')).toBe('media/image1.png');
    expect(asked).toEqual(['blob:x/2', 'blob:x/3', 'blob:x/own', 'blob:x/9']);
    // Once: a second try leaves the first in place.
    const wrapped = reg.v_d;
    expect(keepPicturesLocal({ AscCommon: common }, () => 'media/other.png')).toBe(true);
    expect(reg.v_d).toBe(wrapped);
    expect(keepPicturesLocal({}, mediaKey)).toBe(false);
  });
});

describe('the encodings of the TXT and CSV dialogs, renamed (10.0)', () => {
  const list = () => [
    [0, 28596, 'ISO-8859-6', 'Arabic (ISO 8859-6)'],
    [1, 720, 'DOS-720', 'Arabic (OEM 720)'],
    [2, 1256, 'windows-1256', 'Arabic (Windows)'],
    [3, 28594, 'ISO-8859-4', 'Baltic (ISO 8859-4)'],
    [4, 28604, 'ISO-8859-13', 'Baltic (ISO 8859-13)'],
    [5, 775, 'IBM775', 'Baltic (OEM 775)'],
    [6, 1257, 'windows-1257', 'Baltic (Windows)'],
    [36, 1254, 'windows-1254', 'Turkish (Windows)'],
    [46, 65001, 'UTF-8', 'Unicode (UTF-8)'],
    [48, 1200, 'UTF-16LE', 'Unicode (UTF-16)'],
  ];

  it('are the array of AscCommon shaped like them, and are trimmed in place', () => {
    const enc = list();
    const common = { a: [1, 2, 3], b: [[1, 'x']], Rq: enc };
    expect(findEncodings(common)).toBe(enc);
    const win: Record<string, unknown> = { AscCommon: common, DE: { Views: { FileMenuPanels: { ViewSaveAs: { prototype: { formats: [[{ type: TXT }]] } } } } } };
    expect(trimDownloadFormats(win, 'word')).toBe(true);
    expect(common.Rq).toBe(enc);
    expect(enc.map((e) => e[0])).toEqual([46]);
    expect(findEncodings({ a: [[1, 'x']] })).toBeNull();
  });
});

describe('the fonts a PDF needs, from the font files the editor fetched (10.0)', () => {
  it('reads each one again from the package and decodes it as the editor does', async () => {
    const font = new Uint8Array(40);
    font.set([0x00, 0x01, 0x00, 0x00, 0x00, 0x0f]);
    const guid = [0xa0, 0x66, 0xd6, 0x20, 0x14, 0x96, 0x47, 0xfa, 0x95, 0x69, 0xb8, 0x50, 0xb0, 0x41, 0x49, 0x48];
    const packed = font.map((b, i) => (i < 32 ? b ^ guid[i % 16] : b));
    expect(Array.from(new Uint8Array(plainFont(packed.buffer)))).toEqual(Array.from(font));
    expect(Array.from(new Uint8Array(plainFont(font.buffer)))).toEqual(Array.from(font));
    const rec = new LoadedFonts();
    rec.add('074', 'https://pkg/editor/fonts/074');
    rec.add('074', 'https://pkg/editor/fonts/074');
    rec.add('../x', 'https://pkg/editor/fonts/x');
    rec.add('075', 'https://pkg/editor/fonts/075');
    const read = async (url: string) => (url.endsWith('074') ? packed.buffer.slice(0) : null);
    const got = await loadedFonts({ AscFonts: { getFontStream: () => undefined } }, rec, read);
    expect(got.map((f) => f.name)).toEqual(['074.ttf']);
    expect(Array.from(new Uint8Array(got[0].bytes))).toEqual(Array.from(font));
  });
});

/** A stand-in for the browser's XMLHttpRequest: records what reaches the network. */
function fakeXhr() {
  const sent: { method: string; url: string; body?: unknown }[] = [];
  class X {
    status = 0;
    readyState = 0;
    responseText = '';
    onreadystatechange: ((this: X) => void) | null = null;
    onload: ((this: X) => void) | null = null;
    private listeners: Record<string, (() => void)[]> = {};
    private m = '';
    private u = '';
    open(method: string, url: string) {
      this.m = method;
      this.u = url;
    }
    setRequestHeader() {}
    addEventListener(t: string, h: () => void) {
      (this.listeners[t] ??= []).push(h);
    }
    send(body?: unknown) {
      sent.push({ method: this.m, url: this.u, body });
      this.status = 200;
      for (const h of this.listeners.load ?? []) h();
    }
  }
  return { X, sent };
}

describe('the requests the frame takes part in (requests.ts)', () => {
  const base = 'https://pkg.example/apps/x/editor/web-apps/apps/documenteditor/main/index.html';

  it('records the font files the editor loads, by their id, and lets them through', () => {
    const { X, sent } = fakeXhr();
    const fonts = new LoadedFonts();
    watchRequests({ XMLHttpRequest: X }, base, fonts, null);
    const a = new X();
    a.open('GET', '../../../../fonts/074');
    a.send();
    const b = new X();
    b.open('GET', '../../../../sdkjs/common/AllFonts.js');
    b.send();
    expect(sent.map((s) => s.url)).toEqual(['../../../../fonts/074', '../../../../sdkjs/common/AllFonts.js']);
    expect(fonts.entries()).toEqual([['074', 'https://pkg.example/apps/x/editor/fonts/074']]);
  });

  it("answers an image upload as the Document Server does, and nothing of it reaches the network", async () => {
    const { X, sent } = fakeXhr();
    const inserted: string[] = [];
    watchRequests({ XMLHttpRequest: X }, base, new LoadedFonts(), uploadAnswer((name) => inserted.push(name)));
    const answers: { status: number; text: string }[] = [];
    const up = (file: Blob) =>
      new Promise<void>((resolve) => {
        const x = new X();
        x.open('POST', '../../../../upload/doc-1');
        x.setRequestHeader();
        x.onreadystatechange = function () {
          if (this.readyState === 4) {
            answers.push({ status: this.status, text: this.responseText });
            resolve();
          }
        };
        x.send(file);
      });
    await up(new Blob([new Uint8Array([1, 2])], { type: 'image/png' }));
    await up(new Blob(['x'], { type: 'text/plain' }));
    expect(sent).toEqual([]);
    expect(answers[0].status).toBe(200);
    const urls = JSON.parse(answers[0].text) as Record<string, string>;
    const [name] = Object.keys(urls);
    expect(name).toMatch(/^media\/image_fx[0-9a-f]{16}\.png$/);
    expect(urls[name]).toMatch(/^blob:/);
    expect(inserted).toEqual([name.slice('media/'.length)]);
    expect(answers[1].status).toBe(415);
  });
});
