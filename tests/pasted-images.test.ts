// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests for filex-office-editor (see README.md and NOTICE).
//
// The pictures of pasted HTML: the editor asks for them by address and takes
// no key until it is answered (PR #24 measured the freeze before it).
import { describe, expect, it } from 'vitest';

import { OfficeBridge, type PlacedImage } from '../src/bridge';
import { imageFromData, pastedImages, type PastedPicture } from '../src/frame/images';
import { EDITOR_TYPE, type ServerMessage } from '../src/protocol';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const held = (f: Blob | null) => ({ get: () => f }) as unknown as PastedPicture;

describe('a picture written into the HTML', () => {
  it('is read, in base64 or not', async () => {
    const f = imageFromData(PNG)!;
    expect([f.type, f.size]).toEqual(['image/png', 8]);
    expect(new Uint8Array(await f.arrayBuffer())[1]).toBe(0x50);
    expect(imageFromData('data:image/gif,%47%49F')!.size).toBe(3);
  });
  it('is none when it is another type, broken, empty, or an address', () => {
    for (const a of ['data:image/svg+xml,<svg/>', 'data:text/html,x', 'data:image/png;base64,@@', 'data:image/png;base64,', 'https://x.example/a.png', 'file:///C:/a.png', '']) expect(imageFromData(a)).toBeNull();
  });
});

describe('the pictures of a paste', () => {
  it('are kept in the page under new names, and told to the session', async () => {
    const told: string[] = [];
    const [a, b] = await pastedImages((n) => told.push(n))([PNG, 'https://x.example/a.png']);
    expect(a!.path).toMatch(/^media\/image_fx[0-9a-f]{16}\.png$/);
    expect(a!.url).toMatch(/^blob:/);
    expect(told).toEqual([a!.path.slice(6)]);
    expect(b).toBeNull();
  });
  it("take the clipboard's own copy for the one address out of reach", async () => {
    const file = new Blob(['x'], { type: 'image/png' });
    expect((await pastedImages(undefined, held(file))(['https://x.example/a.png']))[0]!.path).toMatch(/\.png$/);
    expect(await pastedImages(undefined, held(file))(['https://x/a.png', 'https://x/b.png'])).toEqual([null, null]);
  });
});

describe("the editor's question", () => {
  const ask = async (images: ((a: string[]) => Promise<(PlacedImage | null)[]>) | undefined, message: unknown) => {
    const sent: (ServerMessage & Record<string, any>)[] = [];
    const notices: unknown[] = [];
    const host = { toEditor: (m: ServerMessage) => sent.push(m), notice: (w: string) => notices.push(w) };
    const me = { client: 'c1', user: 'u1-', name: 'A', indexUser: 1, canEdit: true };
    const b = new OfficeBridge({ me, editorType: EDITOR_TYPE.document, build: { version: '10.0.0', number: 169 }, documentUrls: {}, images, host: host as never });
    b.fromEditor({ type: 'openDocument', message });
    await new Promise((r) => setTimeout(r, 0));
    return { sent, notices };
  };
  const placed = { url: 'blob:1', path: 'media/a.png' };
  const none = { url: 'error', path: 'error' };

  it('is answered with one entry for each address', async () => {
    const all = await ask(async () => [placed], { c: 'imgurls', data: ['1'] });
    expect(all.sent).toEqual([{ type: 'documentOpen', data: { type: 'imgurls', status: 'ok', data: { error: 0, urls: [placed] } } }]);
    const some = await ask(async () => [null, placed], { c: 'imgurls', data: ['1', '2'] });
    expect(some.sent[0].data.data).toEqual({ error: -104, urls: [none, placed] });
  });
  it('is answered when reading them fails', async () => {
    const r = await ask(() => Promise.reject(new Error('x')), { c: 'imgurls', data: ['1'] });
    expect(r.sent[0].data.data).toEqual({ error: -104, urls: [none] });
  });
  it('about anything else is not', async () => {
    const r = await ask(async () => [], { c: 'reopen' });
    expect([r.sent, r.notices]).toEqual([[], ['unsupported']]);
  });
});
