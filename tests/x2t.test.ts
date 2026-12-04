// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests for filex-office-editor (see README.md and NOTICE).
//
// Driving x2t (ONLYOFFICE's converter, built to WebAssembly) in the browser
// (task #189). The module here is a stand-in with the emscripten file system
// calls x2t's build exports; the real conversion is measured against the
// wasm build when it exists. What is under test is the driver's side: the
// order it writes, the format flags the editor needs, the images it carries
// both ways, and that it leaves nothing of one document behind for the next.
import { describe, expect, it } from 'vitest';

import { X2T_DIR, X2tError, readableSymbol, stopsX2t, x2tConvert, x2tParams, x2tStopReason, type X2tModule } from '../src/x2t';

type Behaviour = (params: string, files: Map<string, Uint8Array | string>) => unknown;

function fakeX2t(behaviour: Behaviour) {
  const files = new Map<string, Uint8Array | string>();
  const dirs = new Set<string>();
  const calls: unknown[][] = [];
  const m: X2tModule = {
    FS: {
      mkdir(p) {
        if (dirs.has(p)) throw new Error('EEXIST');
        dirs.add(p);
      },
      writeFile(p, d) {
        files.set(p, d);
      },
      readFile(p) {
        const v = files.get(p);
        if (v === undefined) throw new Error('ENOENT');
        return typeof v === 'string' ? new TextEncoder().encode(v) : v;
      },
      readdir(p) {
        const names = [...files.keys()]
          .filter((k) => k.startsWith(`${p}/`) && !k.slice(p.length + 1).includes('/'))
          .map((k) => k.slice(p.length + 1));
        return ['.', '..', ...names];
      },
      unlink(p) {
        if (!files.delete(p)) throw new Error('ENOENT');
      },
    },
    ccall(name, ret, types, args) {
      calls.push([name, ret, types, args]);
      return behaviour(String(files.get(args[0] as string)), files);
    },
  };
  return { m, files, calls };
}

const tag = (xml: string, name: string) => new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1];

describe('x2tParams', () => {
  it('names the files, the theme folder and the base64 flag', () => {
    const xml = x2tParams('/working/input.docx', '/working/output.bin', true);
    expect(xml.startsWith('<?xml version="1.0" encoding="utf-8"?><TaskQueueDataConvert')).toBe(true);
    expect(tag(xml, 'm_sFileFrom')).toBe('/working/input.docx');
    expect(tag(xml, 'm_sFileTo')).toBe('/working/output.bin');
    expect(tag(xml, 'm_sThemeDir')).toBe('/working/themes');
    expect(tag(xml, 'm_bIsNoBase64')).toBe('true');
    expect(tag(x2tParams('a', 'b', false), 'm_bIsNoBase64')).toBe('false');
    expect(x2tParams('a', 'b', false)).not.toContain('m_nFormatTo');
  });

  // 0.4.0 (docs/PARITY.md A3, A5, A10): the target's type (the editor's
  // format by editor: by the extension alone x2t refuses doc, xls, ppt and
  // csv), a csv's options and a password, by a Document Server's names.
  it("names the target's type, a csv's options and the passwords, escaped", () => {
    const xml = x2tParams('/working/input.csv', '/working/output.bin', true, {
      formatTo: 0x2002,
      text: { codepage: 46, delimiterChar: '<' },
      password: 'a&b',
      savePassword: '"q"',
    });
    expect(tag(xml, 'm_nFormatTo')).toBe('8194');
    expect(tag(xml, 'm_nCsvTxtEncoding')).toBe('46');
    expect(tag(xml, 'm_nCsvDelimiterChar')).toBe('&lt;');
    expect(tag(xml, 'm_sPassword')).toBe('a&amp;b');
    expect(tag(xml, 'm_sSavePassword')).toBe('&quot;q&quot;');
    expect(tag(x2tParams('a', 'b', false, { text: { codepage: 46, delimiter: 2 } }), 'm_nCsvDelimiter')).toBe('2');
  });

  // GitHub #14: the editor's region or language, as a Document Server
  // sends them (src/lcid.ts): x2t reads a csv's dates in the one's order and
  // writes them in the other's form. Without it x2t wrote every date
  // mm-dd-yy.
  it("names the locale of a csv or txt (m_nLcid), and nothing that is not one", () => {
    expect(tag(x2tParams('a', 'b', false, { text: { codepage: 46, delimiter: 2, lcid: 1046 } }), 'm_nLcid')).toBe('1046');
    for (const lcid of [undefined, 0, -1, 1.5, Number.NaN]) {
      expect(x2tParams('a', 'b', false, { text: { codepage: 46, lcid } }), String(lcid)).not.toContain('m_nLcid');
    }
    expect(x2tParams('a', 'b', false, { formatTo: 0x0041 })).not.toContain('m_nLcid');
  });
});

describe('x2tConvert', () => {
  it('docx to the editor format: no base64 (the only form sdkjs 9.4 opens), images out, nothing left behind', () => {
    const { m, files, calls } = fakeX2t((params, fs) => {
      fs.set(tag(params, 'm_sFileTo')!, 'DOCY;v10;0;BIN');
      fs.set(`${X2T_DIR}/media/image1.png`, new Uint8Array([137, 80, 78, 71]));
      return 0;
    });
    const docx = new Uint8Array([80, 75, 3, 4]);
    const out = x2tConvert(m, { bytes: docx, format: 'docx' }, 'bin');
    expect(new TextDecoder().decode(out.bytes)).toBe('DOCY;v10;0;BIN');
    expect(Object.keys(out.media)).toEqual(['image1.png']);
    expect(calls).toEqual([['main1', 'number', ['string'], [`${X2T_DIR}/params.xml`]]]);
    expect(files.size).toBe(0);
  });

  it('back to docx: the images go in beside the document, base64 is off, the input was the editor\'s text form', () => {
    let params = '';
    let input: Uint8Array | string | undefined;
    const { m, files } = fakeX2t((p, fs) => {
      params = p;
      input = fs.get(tag(p, 'm_sFileFrom')!);
      expect(fs.get(`${X2T_DIR}/media/image1.png`)).toEqual(new Uint8Array([1, 2, 3]));
      fs.set(tag(p, 'm_sFileTo')!, new Uint8Array([80, 75, 3, 4]));
      return 0;
    });
    const out = x2tConvert(m, { bytes: 'DOCY;v5;12;QUJD', format: 'bin', media: { 'image1.png': new Uint8Array([1, 2, 3]) } }, 'docx');
    expect(out.bytes).toEqual(new Uint8Array([80, 75, 3, 4]));
    expect(out.media).toEqual({});
    expect(tag(params, 'm_bIsNoBase64')).toBe('false');
    expect(tag(params, 'm_sFileTo')).toBe(`${X2T_DIR}/output.docx`);
    expect(input).toBe('DOCY;v5;12;QUJD');
    expect(files.size).toBe(0);
  });

  it('a failed conversion is an X2tError with its code, and still leaves nothing behind', () => {
    const { m, files } = fakeX2t(() => 89);
    expect(() => x2tConvert(m, { bytes: new Uint8Array([1]), format: 'xlsx' }, 'bin')).toThrow(X2tError);
    try {
      x2tConvert(m, { bytes: new Uint8Array([1]), format: 'xlsx' }, 'bin');
    } catch (e) {
      expect((e as X2tError).code).toBe(89);
    }
    expect(files.size).toBe(0);
  });

  it('no output file is an error too', () => {
    const { m } = fakeX2t(() => 0);
    expect(() => x2tConvert(m, { bytes: new Uint8Array([1]), format: 'pptx' }, 'bin')).toThrow(/no output/);
  });

  it('refuses an image name that would leave the media folder, and a conversion to the same format', () => {
    const { m, files } = fakeX2t(() => 0);
    expect(() => x2tConvert(m, { bytes: 'x', format: 'bin', media: { '../params.xml': new Uint8Array([1]) } }, 'docx')).toThrow(
      /bad media name/,
    );
    expect(files.size).toBe(0);
    expect(() => x2tConvert(m, { bytes: 'x', format: 'docx' }, 'docx')).toThrow(X2tError);
  });

  it('an image left from an earlier document does not come out with the next one', () => {
    const { m, files } = fakeX2t((p, fs) => {
      fs.set(tag(p, 'm_sFileTo')!, 'DOCY;v10;0;');
      return 0;
    });
    files.set(`${X2T_DIR}/media/old.png`, new Uint8Array([9]));
    const out = x2tConvert(m, { bytes: new Uint8Array([1]), format: 'docx' }, 'bin');
    expect(out.media).toEqual({});
  });

  it('runs twice on one module (the folders already exist the second time)', () => {
    const { m } = fakeX2t((p, fs) => {
      fs.set(tag(p, 'm_sFileTo')!, 'DOCY;v10;0;');
      return 0;
    });
    x2tConvert(m, { bytes: new Uint8Array([1]), format: 'docx' }, 'bin');
    expect(() => x2tConvert(m, { bytes: new Uint8Array([1]), format: 'docx' }, 'bin')).not.toThrow();
  });
});

// x2t stopping (#220): what emscripten's abort() says, made readable for the
// person, and which errors mean the module cannot be used again.
describe('x2t stopping', () => {
  it('reads a C++ name: nested names, a constructor, a destructor; anything else as it is', () => {
    expect(readableSymbol('_ZN8COFDFileC1EPN7NSFonts17IApplicationFontsE')).toBe('COFDFile::COFDFile');
    expect(readableSymbol('_ZN8StarMath18CStarMathConverterC1Ev')).toBe('StarMath::CStarMathConverter::CStarMathConverter');
    expect(readableSymbol('_ZN8NSJSBase10CJSContextD1Ev')).toBe('NSJSBase::CJSContext::~CJSContext');
    expect(readableSymbol('_ZN8NSJSBase10CJSContext9runScriptERKNSt3__212basic_stringIcEE')).toBe('NSJSBase::CJSContext::runScript');
    expect(readableSymbol('_ZN8NSJSBase14CreateDefaultsEv')).toBe('NSJSBase::CreateDefaults');
    expect(readableSymbol('_Z4mainv')).toBe('main');
    expect(readableSymbol('BIO_new')).toBe('BIO_new');
    expect(readableSymbol('_ZNSt3__16vectorIiE')).toBe('_ZNSt3__16vectorIiE');
    expect(readableSymbol('_ZN99short')).toBe('_ZN99short');
  });

  it('says why in one line, from what onAbort gets or from the error thrown', () => {
    const fn = 'missing function: _ZN8COFDFileC1EPN7NSFonts17IApplicationFontsE';
    expect(x2tStopReason(fn)).toBe('missing function: COFDFile::COFDFile');
    expect(x2tStopReason(new Error(`Aborted(${fn}). Build with -sASSERTIONS for more info.`))).toBe('missing function: COFDFile::COFDFile');
    expect(x2tStopReason(`RuntimeError: Aborted(${fn}). Build with -sASSERTIONS for more info.`)).toBe('missing function: COFDFile::COFDFile');
    expect(x2tStopReason('Aborted(OOM)')).toBe('OOM');
    expect(x2tStopReason(new Error('unreachable'))).toBe('unreachable');
    expect(x2tStopReason(undefined)).toBe('aborted');
    expect(x2tStopReason('x'.repeat(500))).toHaveLength(200);
  });

  it('an abort, a trap and the stack or memory running out stop the module; x2t own errors do not', () => {
    const RuntimeError = (WebAssembly as unknown as { RuntimeError: new (m: string) => Error }).RuntimeError;
    expect(stopsX2t(new RuntimeError('Aborted(missing function: x)'))).toBe(true);
    expect(stopsX2t(new RangeError('Maximum call stack size exceeded'))).toBe(true);
    expect(stopsX2t(new X2tError(89, 'x2t: conversion failed (89)'))).toBe(false);
    expect(stopsX2t(new Error('ENOENT'))).toBe(false);
    expect(stopsX2t('Aborted(x)')).toBe(false);
  });
});
