// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor (see README.md and NOTICE).
//
// The Korean fonts in the editor's font list (scripts/editor/fontlist.mjs):
// Hangul alone goes to them, and only a Korean font's name finds them.

import { describe, expect, it } from 'vitest';

import { fontNames, fontRanges, fontRecords, koreanFontList } from '../scripts/editor/fontlist.mjs';
import { FONT_EXCLUDE, KOREAN_FILES, KOREAN_FONTS } from '../scripts/editor/rules.mjs';

const int = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeInt32LE(n);
  return b;
};
const str = (s: string) => Buffer.concat([int(Buffer.byteLength(s)), Buffer.from(s)]);
function record(name: string, names: string[]) {
  const body = Buffer.concat([str(name), int(names.length), ...names.map(str), str(`/f/${name}.ttf`), Buffer.alloc(16), int(10), Buffer.from([2, 11, 5, 2, 0, 0, 0, 0, 0, 1]), Buffer.alloc(46, 7)]);
  return Buffer.concat([int(body.length + 4), body]);
}
function list(fonts: [string, string[]][], ranges: [number, number, string][]) {
  const names = fonts.map((f) => f[0]);
  const bin = Buffer.concat([int(fonts.length), ...fonts.map(([n, o]) => record(n, o))]).toString('base64');
  return [
    'window["__all_fonts_js_version__"] = 2;',
    `window["__fonts_infos"] = [\n${names.map((n) => JSON.stringify([n, 0, 0, -1, -1, -1, -1, -1, -1])).join(',\n')}\n];`,
    `window["__fonts_ranges"] = [\n${ranges.flatMap(([s, e, n]) => [s, e, names.indexOf(n)]).join(',')}];`,
    `window["g_fonts_selection_bin"] = "${bin}";\n`,
  ].join('\n\n');
}

const own = list([['Arial', []], ['Droid', []]], [[0x20, 0x7e, 'Arial'], [0x3001, 0x3200, 'Droid'], [0x4e00, 0x9fff, 'Droid'], [0xac00, 0xac00, 'Droid']]);
const all = list(
  [['Arial', []], ['Droid', []], ['Gothic', ['고딕']], ['Myeongjo', []]],
  [[0x20, 0x7e, 'Arial'], [0x3001, 0x3130, 'Droid'], [0x3131, 0x318e, 'Gothic'], [0x3190, 0x3200, 'Droid'], [0x4e00, 0x5000, 'Gothic'], [0x5001, 0x9fff, 'Droid'], [0xac00, 0xd7a3, 'Gothic']],
);
const rules = { hangul: 'Gothic', names: { Arial: ['Malgun', '맑은 고딕'], Myeongjo: ['Batang'] }, blocks: [[0x3131, 0x318e], [0xac00, 0xd7a3]] };

describe('the Korean fonts in the font list', () => {
  it('draw Hangul, and leave every other character to the font that had it', () => {
    expect(fontRanges(koreanFontList(all, own, rules).text)).toEqual([
      [0x20, 0x7e, 'Arial'],
      [0x3001, 0x3130, 'Droid'],
      [0x3131, 0x318e, 'Gothic'],
      [0x318f, 0x3200, 'Droid'],
      [0x4e00, 0x9fff, 'Droid'],
      [0xac00, 0xd7a3, 'Gothic'],
    ]);
  });

  it('are found by their names alone, and the Korean names a document gives are known', () => {
    const before = fontRecords(all);
    const after = fontRecords(koreanFontList(all, own, rules).text);
    expect(after.map((r) => [r.name, r.names])).toEqual([['Arial', ['Malgun', '맑은 고딕']], ['Droid', []], ['Gothic', ['고딕']], ['Myeongjo', ['Batang']]]);
    expect(after.map((r) => r.body[20])).toEqual([2, 2, 127, 127]);
    expect(after.map((r) => r.body.readInt16LE(62))).toEqual([0x0707, 0x0707, 0, 0]);
    expect(after[0].body.equals(before[0].body)).toBe(true);
    expect(fontNames(all)).toEqual(['Arial', 'Droid', 'Gothic', 'Myeongjo']);
  });

  it('stops where the image has other Korean fonts, or the name itself', () => {
    expect(() => koreanFontList(own, own, rules)).toThrow('not one of the Korean fonts');
    expect(() => koreanFontList(all, own, { ...rules, names: { Myeongjo: ['Arial'] } })).toThrow('in the bundle itself');
    expect(() => koreanFontList(all, own, { ...rules, names: { Lost: ['Batang'] } })).toThrow('not in the bundle');
  });

  it('are the ones the rules pin, and no name is given twice', () => {
    for (const f of Object.keys(KOREAN_FILES)) {
      expect(FONT_EXCLUDE).not.toContain(f);
    }
    expect(Object.keys(KOREAN_FILES)).toContain(`nanum/${KOREAN_FONTS.hangul}.ttf`);
    const names = Object.values(KOREAN_FONTS.names).flat();
    expect(new Set(names).size).toBe(names.length);
  });

  // sdkjs map.js GetFaceNamePenalty_private: a font is also found by a name
  // that contains the one asked for, is contained in it, or begins it but for
  // spaces, commas, dashes and case.
  it('share no name with a font that is not Korean, whole or in part', () => {
    const plain = (s: string) => s.replace(/[\s,-]/g, '').toLowerCase();
    const others = [
      'Noto Sans', 'Noto Serif', 'Noto Sans CJK', 'Noto Serif CJK', 'Noto Sans CJK JP', 'Noto Sans CJK SC', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans Mono',
      'Arial', 'Arial Unicode MS', 'Helvetica', 'Helvetica Neue', 'Times', 'Times New Roman', 'Courier New', 'Calibri', 'Cambria', 'Candara', 'Consolas', 'Constantia', 'Corbel',
      'Aptos', 'Segoe UI', 'Tahoma', 'Verdana', 'Georgia', 'Garamond', 'Century Gothic', 'Franklin Gothic', 'Gill Sans', 'Trebuchet MS', 'Open Sans', 'Roboto', 'Lato', 'Amiri', 'Apple Chancery',
      'MS Gothic', 'MS PGothic', 'MS UI Gothic', 'MS Mincho', 'Yu Gothic', 'Yu Mincho', 'Meiryo', 'Hiragino Sans', 'Source Han Sans', 'Source Han Serif',
      'SimSun', 'NSimSun', 'SimHei', 'KaiTi', 'FangSong', 'DengXian', 'Microsoft YaHei', 'Microsoft JhengHei', 'PMingLiU', 'MingLiU', 'DFKai-SB', 'PingFang SC', 'Apple LiGothic',
    ];
    for (const [font, names] of Object.entries(KOREAN_FONTS.names)) {
      for (const n of names) for (const o of others) expect(n.includes(o) || o.includes(n) || plain(o).startsWith(plain(n)), `${font}: "${n}" and "${o}"`).toBe(false);
    }
  });
});
