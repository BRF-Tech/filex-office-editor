// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests for filex-office-editor (see README.md and NOTICE).
//
// The editor's locale as x2t takes it (src/lcid.ts, GitHub #14): sdkjs's own
// table, as a Document Server sends it - the editor's region for the way in
// and Download as, its language for the save - for every locale the app
// gives the editor (src/app/config.ts editorLocale).
import { describe, expect, it } from 'vitest';

import { editorLocale } from '../src/app/config';
import { lcidOf } from '../src/lcid';

const region = (fixed: string | null, locale: string) => lcidOf(editorLocale(fixed, locale).region);
const language = (fixed: string | null, locale: string) => lcidOf(editorLocale(fixed, locale).lang);

describe("the editor's locale as x2t takes it", () => {
  it("is sdkjs's LCID for the region the editor is given", () => {
    expect(region(null, 'pt-BR')).toBe(1046);
    expect(region(null, 'en')).toBe(1033);
    expect(region(null, 'tr')).toBe(1055);
    expect(region(null, 'de')).toBe(1031);
    expect(region(null, 'ru-RU')).toBe(1049);
    expect(region('pt-PT', 'tr')).toBe(2070);
    expect(region('en-GB', 'tr')).toBe(2057);
  });

  it("is sdkjs's LCID for the language the editor is given, as a Document Server's save takes it", () => {
    expect(language(null, 'pt-BR')).toBe(0x0016);
    expect(language(null, 'en')).toBe(0x0009);
    expect(language(null, 'tr')).toBe(0x001f);
    expect(language(null, 'de-AT')).toBe(0x0007);
    expect(language('pt-PT', 'tr')).toBe(2070);
    expect(language('sr-Latn-RS', 'tr')).toBe(0x241a);
  });

  it("is its language's where sdkjs names no such region, and none for no language it knows", () => {
    // editorRegion("ja") is "ja-JA", which sdkjs does not name.
    expect(region(null, 'ja')).toBe(0x0011);
    expect(region(null, 'zh')).toBe(0x7804);
    expect(lcidOf('xx-YY')).toBeUndefined();
    expect(lcidOf('')).toBeUndefined();
    expect(lcidOf(null)).toBeUndefined();
    expect(lcidOf('toString')).toBeUndefined();
    expect(lcidOf('constructor-X')).toBeUndefined();
  });
});
