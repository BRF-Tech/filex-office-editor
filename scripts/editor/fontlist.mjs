// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).
//
// The Korean fonts in the editor's font list (sdkjs/common/AllFonts.js, which
// ONLYOFFICE's allfontsgen writes and the browser editor and the server's
// layout both read). The generated list alone would change more than Korean:
//
//   - __fonts_ranges says which font draws a character the text's own font
//     does not have. allfontsgen puts "NanumGothic" before "Droid Sans
//     Fallback", so Chinese and Japanese text would take NanumGothic's 4,620
//     ideographs and its kana, in the middle of lines the other font draws.
//     Here only the Hangul blocks go to NanumGothic; every other character
//     keeps the font of a list generated without the Korean fonts.
//   - g_fonts_selection_bin is where sdkjs looks up the font a document
//     names. A name nobody has goes to the nearest font by PANOSE and
//     coverage, and a Korean font is near many Chinese and Japanese ones. The
//     Korean fonts get a PANOSE family no request is near and no average
//     width, so only their names find them; and the Korean fonts documents
//     name (rules.mjs KOREAN_FONTS) are added to the names of the bundled
//     font that takes their place: an exact name wins at once.

const ASSIGN = {
  infos: /window\["__fonts_infos"\]\s*=\s*(\[[\s\S]*?\]);/,
  ranges: /window\["__fonts_ranges"\]\s*=\s*(\[[\s\S]*?\]);/,
  selection: /window\["g_fonts_selection_bin"\]\s*=\s*"([A-Za-z0-9+/=]*)";/,
};

function assigned(text, what) {
  const all = text.match(new RegExp(ASSIGN[what].source, 'g')) ?? [];
  if (all.length !== 1) throw new Error(`AllFonts.js: ${what} is there ${all.length} times, not once`);
  return ASSIGN[what].exec(text)[1];
}

/** The font names of a list, in the order __fonts_ranges counts them. */
export function fontNames(text) {
  return JSON.parse(assigned(text, 'infos')).map((f) => f[0]);
}

/** __fonts_ranges as [start, end, font name], in order. */
export function fontRanges(text) {
  const flat = JSON.parse(assigned(text, 'ranges'));
  const names = fontNames(text);
  if (flat.length % 3) throw new Error('AllFonts.js: __fonts_ranges is not in threes');
  const out = [];
  for (let i = 0; i < flat.length; i += 3) {
    const [start, end, font] = [flat[i], flat[i + 1], names[flat[i + 2]]];
    if (font === undefined || end < start || (out.length && start <= out[out.length - 1][1])) throw new Error(`AllFonts.js: a bad range at ${i}`);
    out.push([start, end, font]);
  }
  return out;
}

const PANOSE = 10;
/** What follows a record's PANOSE: six 32-bit fields (ranges, code pages), eleven 16-bit ones. */
const TAIL = 6 * 4 + 11 * 2;
/** bFamilyType of PANOSE ends at 5: each step away costs 1000 (sdkjs map.js GetPanosePenalty). */
const NEAR_NOTHING = 127;
/** xAvgCharWidth, after the PANOSE, the ranges and four 16-bit fields. 0 costs 4000 for a request without a PANOSE (Monotype Koufi's): GetAvgWidthPenalty. */
const AVG_WIDTH_AT = 5 * 4 + PANOSE + 6 * 4 + 4 * 2;

/** The records of g_fonts_selection_bin (version 2), each with its names; `body` is what follows them. */
export function fontRecords(text) {
  const b = Buffer.from(assigned(text, 'selection'), 'base64');
  let at = 0;
  const int = () => {
    const v = b.readInt32LE(at);
    at += 4;
    return v;
  };
  const str = () => {
    const n = int();
    const s = b.toString('utf8', at, at + n);
    at += n;
    return s;
  };
  const out = [];
  const count = int();
  for (let i = 0; i < count; i++) {
    const start = at;
    const length = int();
    const name = str();
    const names = Array.from({ length: int() }, str);
    const path = str();
    const body = at;
    at += 4 * 4;
    if (int() !== PANOSE) throw new Error('AllFonts.js: a font record without its PANOSE');
    at += PANOSE + TAIL;
    if (at !== start + length) throw new Error(`AllFonts.js: the record of ${name} has a form this build does not know`);
    out.push({ name, names, path, body: Buffer.from(b.subarray(body, at)) });
  }
  if (at !== b.length) throw new Error('AllFonts.js: bytes after the last font record');
  return out;
}

function selectionOf(records) {
  const int = (n) => {
    const b = Buffer.alloc(4);
    b.writeInt32LE(n);
    return b;
  };
  const str = (s) => {
    const b = Buffer.from(s, 'utf8');
    return Buffer.concat([int(b.length), b]);
  };
  const parts = [int(records.length)];
  for (const r of records) {
    const rec = Buffer.concat([str(r.name), int(r.names.length), ...r.names.map(str), str(r.path), r.body]);
    parts.push(int(rec.length + 4), rec);
  }
  return Buffer.concat(parts).toString('base64');
}

/** `own`'s ranges, but for the characters of `blocks` that `all` gives `font`. */
function mergeRanges(own, all, blocks, font) {
  const cuts = [];
  for (const [start, end, name] of all) {
    if (name !== font) continue;
    for (const [from, to] of blocks) {
      const s = Math.max(start, from);
      const e = Math.min(end, to);
      if (s <= e) cuts.push([s, e, font]);
    }
  }
  cuts.sort((a, b) => a[0] - b[0]);
  const out = [...cuts];
  for (const [start, end, name] of own) {
    let s = start;
    for (const [cs, ce] of cuts) {
      if (ce < s || cs > end) continue;
      if (cs > s) out.push([s, cs - 1, name]);
      s = ce + 1;
    }
    if (s <= end) out.push([s, end, name]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/**
 * koreanFontList(all, own, { hangul, names, blocks }) → { text, changes }:
 * `all`, the list allfontsgen wrote with the Korean fonts, made to use them
 * for Korean alone. `own` is the list it wrote without them. `hangul` is the
 * font that draws `blocks` wherever the text's own font cannot; `names` maps
 * a font of the list to the names it stands in for.
 */
export function koreanFontList(all, own, { hangul, names, blocks }) {
  const fonts = fontNames(all);
  const korean = fonts.filter((n) => !fontNames(own).includes(n));
  if (!korean.includes(hangul)) throw new Error(`AllFonts.js: ${hangul} is not one of the Korean fonts (${korean.join(', ') || 'none'})`);
  for (const n of Object.keys(names)) if (!fonts.includes(n)) throw new Error(`AllFonts.js: ${n}, which stands in for Korean fonts, is not in the bundle`);

  const ranges = mergeRanges(fontRanges(own), fontRanges(all), blocks, hangul);
  if (!ranges.some((r) => r[2] === hangul)) throw new Error(`AllFonts.js: ${hangul} draws no Hangul`);
  const flat = ranges.flatMap(([s, e, n]) => [s, e, fonts.indexOf(n)]);

  const records = fontRecords(all);
  const known = new Set(records.flatMap((r) => [r.name, ...r.names]));
  for (const r of records) {
    const stands = names[r.name] ?? [];
    for (const n of stands) if (known.has(n)) throw new Error(`AllFonts.js: ${n} is in the bundle itself, ${r.name} cannot stand in for it`);
    r.names = [...r.names, ...stands];
    if (!korean.includes(r.name)) continue;
    r.body.writeUInt8(NEAR_NOTHING, 5 * 4);
    r.body.writeInt16LE(0, AVG_WIDTH_AT);
  }

  let text = all;
  text = text.replace(ASSIGN.ranges, () => `window["__fonts_ranges"] = [\n${flat.join(',')}];`);
  text = text.replace(ASSIGN.selection, () => `window["g_fonts_selection_bin"] = "${selectionOf(records)}";`);
  return { text, changes: [`${korean.join(' and ')} used for Korean alone, and the Korean fonts a document names found (scripts/editor/fontlist.mjs)`] };
}
