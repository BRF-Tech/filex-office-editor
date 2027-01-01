// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).
//
// What the editor bundle keeps of ONLYOFFICE's Document Server image, and
// the limits filex holds an app's interface bundle to. One place for both:
// scripts/editor/in-image.sh takes FONT_EXCLUDE from here, bundle.mjs
// classifies every file with classify(), and the tests read the same rules.

/**
 * ONLYOFFICE's core-fonts the bundle leaves out (104 MB of 158 MB):
 *   - the large CJK families - DroidSansFallbackFull, which stays, covers
 *     Chinese and Japanese as a fallback. It does not cover Korean (3 of the
 *     11,172 Hangul syllables; until 0.5.4 this said it did, and Korean text
 *     was blank): two of the Nanum families stay for that (KOREAN_FONTS),
 *     the other two (NanumBarunGothic, NanumSquare) and Noto Sans KR do not;
 *   - GNU FreeFont and Tibetan Machine Uni, which ship without a license
 *     file and whose scripts other families cover (FreeFont's Latin, Greek
 *     and Cyrillic are in DejaVu, Liberation and Noto).
 * Every other family stays: Latin with Turkish, Cyrillic, Greek, Arabic,
 * Hebrew, Indic, Khmer, Ethiopic, Myanmar, historic scripts, math and
 * symbols, and the Microsoft-metric stand-ins (Liberation for Arial, Times
 * New Roman and Courier New; Carlito for Calibri; Caladea for Cambria).
 */
export const FONT_EXCLUDE = [
  'arphic-ukai',
  'wqy-zenhei',
  'takao-gothic',
  'nanum/NanumBarunGothic.ttf',
  'nanum/NanumBarunGothicBold.ttf',
  'nanum/NanumMyeongjoBold.ttf',
  'nanum/NanumSquareB.ttf',
  'nanum/NanumSquareR.ttf',
  'noto/Noto_Sans_KR',
  'freefont',
  'tibetan-machine',
];

/**
 * The Korean fonts (Nanum, NAVER, SIL OFL 1.1), from the image's core-fonts,
 * by their SHA-256: a build with other bytes stops. NanumMyeongjoBold says
 * "regular" inside (OS/2 fsSelection 0x40), so allfontsgen takes it for a
 * second regular and drops one of the two; it is left out, and bold Batang is
 * NanumMyeongjo with sdkjs's own emboldening.
 */
export const KOREAN_FILES = {
  'nanum/NanumGothic.ttf': '48a28e97b34fc8e5b157657633670cd1b7de126cfc414da65ce9c3d5bc8be733',
  'nanum/NanumGothicBold.ttf': '454eb3f503f377782a99eb84fc4bb7dde22a0f075d41b47427737f2985053bc9',
  'nanum/NanumMyeongjo.ttf': 'a21faae83d2d16d11c639f04f25fbe410eda905969ad75eff50d63ca31569f25',
};

/**
 * What they are used for (fontlist.mjs): `hangul` draws the Hangul of any
 * text whose own font has none (`blocks`), and nothing else. `names` are the
 * Korean fonts documents name - Windows' and Office's, Hancom's and a few
 * common ones, by their English and Korean names - under the bundled font
 * that takes their place:
 *   - the sans-serif ones go to Open Sans, not to NanumGothic: NanumGothic
 *     has no g-breve, s-cedilla or dotted capital I, nor many Central
 *     European letters, so a Turkish word in Malgun Gothic would be drawn in
 *     two fonts. Open Sans, which drew that text before too, has them; the
 *     Hangul comes from NanumGothic. (Without a name here they would go to
 *     Droid Sans Fallback, whose three syllables would stand out.)
 *   - the serif ones go to NanumMyeongjo, the only serif Hangul here. Its
 *     Latin is ASCII: accented letters come from Open Sans.
 * sdkjs also takes a name that CONTAINS the one asked for (map.js
 * GetFaceNamePenalty_private): "Noto Sans KR" here would catch every "Noto
 * Sans". And it takes a name the one asked for begins with, spaces and case
 * aside: "Ami R" (Human Ami's English name) would catch "Amiri". No name may
 * do either to a font that is not Korean (tests/fontlist.test.ts).
 */
export const KOREAN_FONTS = {
  hangul: 'NanumGothic',
  names: {
    'Open Sans': [
      'Malgun Gothic', '맑은 고딕', 'Malgun Gothic Semilight', '맑은 고딕 Semilight',
      'Gulim', '굴림', 'GulimChe', '굴림체', 'New Gulim', '새굴림',
      'Dotum', '돋움', 'DotumChe', '돋움체',
      'HYGothic-Medium', 'HY중고딕', 'HYGothic-Extra', 'HY견고딕',
      'HYGraphic-Medium', 'HY그래픽M', 'HYHeadLine-Medium', 'HY헤드라인M',
      'HYPMokGak-Bold', 'HY목각파임B', 'HYPost-Light', 'HY엽서L', 'HYPost-Medium', 'HY엽서M',
      'HYShortSamul-Medium', 'HY얕은샘물M',
      '휴먼모음T', '휴먼둥근헤드라인', '휴먼매직체', '휴먼엑스포', '휴먼아미체', '휴먼편지체', '휴먼옛체',
      'HCR Dotum', '함초롬돋움', 'NanumBarunGothic', '나눔바른고딕', 'Apple SD Gothic Neo',
    ],
    NanumMyeongjo: [
      'Batang', '바탕', 'BatangChe', '바탕체',
      'Gungsuh', '궁서', 'GungsuhChe', '궁서체', 'HYGungSo-Bold', 'HY궁서B',
      'HYSinMyeongJo-Medium', 'HY신명조', 'HYMyeongJo-Extra', 'HY견명조',
      'HCR Batang', '함초롬바탕',
    ],
  },
  blocks: [
    [0x1100, 0x11ff], // Jamo
    [0x3131, 0x318e], // compatibility Jamo
    [0x3200, 0x321e], // parenthesised Hangul
    [0x3260, 0x327e], // circled Hangul
    [0xa960, 0xa97f], // Jamo extended A
    [0xac00, 0xd7a3], // syllables
    [0xd7b0, 0xd7ff], // Jamo extended B
    [0xffa0, 0xffdc], // halfwidth Jamo
  ],
};

/** The editors the app opens; the others (PDF, Visio) are left out. */
export const EDITORS = ['documenteditor', 'spreadsheeteditor', 'presentationeditor'];

/**
 * The apps of each editor the bundle carries: "main", the editor a computer
 * gets, and "mobile", ONLYOFFICE's phone app (Framework7, its own pages
 * under web-apps/apps/<editor>/mobile/, the same sdkjs and the same
 * socket.io address as "main"). The embedded viewer and the forms app are
 * left out (the app never opens them).
 *
 * ⚠ The phone app in ONLYOFFICE's Document Server image is the open-source
 * build: it opens documents to READ only. Its editing controller is a stub
 * (`isSupportEditFeature()` returns false in all three bundles of 9.4.0.129,
 * read 2026-10-08, and of 10.0.0.169, read 2026-11-08), and in edit mode it says so ("Using the free Community
 * version, you can open documents for viewing only. To access mobile web
 * editors, a commercial license is required."). The app opens it in view
 * mode, and a phone edits with "main", folded (src/app/config.ts).
 */
export const APPS = ['main', 'mobile'];

/**
 * The date of the changes this project makes to ONLYOFFICE's files (the
 * HTML pages, see html.mjs), for the notice ONLYOFFICE's terms ask for. It
 * is part of the build's input, not the clock, so two builds agree: change
 * it together with html.mjs, storage.js or the rules below.
 */
export const CHANGES_DATED = '2026-12-31';

/**
 * Rules, first match wins. `drop` leaves a file out (`why` is counted in the
 * lock file), `rename` serves it under another name (the content is
 * unchanged). Everything not matched is kept as it is.
 */
const RULES = [
  { re: /\.(gz|br)$/, drop: 'pre-compressed copies (filex compresses what it serves)' },
  { re: /^web-apps\/apps\/(pdfeditor|visioeditor)\//, drop: 'the PDF and Visio editors' },
  // The phone apps ("mobile") stay: see APPS above.
  { re: /^web-apps\/apps\/[^/]+\/(embed|forms)\//, drop: 'the embedded-viewer and forms apps' },
  { re: /\/resources\/help\//, drop: 'the help pages' },
  { re: /^web-apps\/apps\/api\/wopi\//, drop: "the WOPI host's server templates" },
  // The macro editor stays (0.4.0: macros run, and the editor's Macros
  // dialog edits them in it); its build for Internet Explorer and its
  // example page do not.
  { re: /^web-apps\/vendor\/monaco\/(monaco-for-ie\/|example\.html$)/, drop: "the macro editor's Internet Explorer build and its example page" },
  // monaco.d.ts is the macro editor's API for its developers (TypeScript
  // declarations): no page or script asks for it (9.4.0.129, read
  // 2026-10-16: only its README and CHANGELOG name it), and filex does not
  // serve .ts.
  { re: /^web-apps\/vendor\/monaco\/monaco\/monaco\.d\.ts$/, drop: "the macro editor's TypeScript declarations (nothing loads them)" },
  { re: /^sdkjs\/(pdf|visio)\//, drop: 'the PDF and Visio engines' },
  { re: /^sdkjs\/[^/]+\/sdk-all\.bin$/, drop: "the server's script snapshot (doctrenderer)" },
  { re: /^sdkjs\/slide\/themes\/src\//, drop: 'the theme sources (the generated themes stay)' },
  { re: /^sdkjs\/slide\/themes\/[^/]+\/Image__[^/]*$/, drop: "the theme generator's temporary files" },
  {
    // Measured 2026-10-08 (9.4.0.129, Chromium, network log): the editor asks for none of them, opening a
    // presentation or its Design tab; the theme gallery is sdkjs/common/Images/themes_thumbnail*.png.
    re: /^sdkjs\/slide\/themes\/theme\d+\/thumbnail(@[\d.]+x)?\.png$/,
    drop: "the per-theme thumbnails (the editor's theme gallery uses one sprite, sdkjs/common/Images/themes_thumbnail)",
  },
  { re: /\.mem$/, drop: 'asm.js memory images (the WebAssembly builds are used)' },
  {
    re: /^sdkjs\/common\/[^/]+\/[^/]+\/[^/]+_ie\.js$/,
    drop: 'asm.js builds for browsers without WebAssembly (sdkjs loads them only then)',
  },
  {
    re: /^web-apps\/apps\/api\/documents\/api\.js\.tpl$/,
    rename: () => 'web-apps/apps/api/documents/api.js',
    why: "api.js is api.js.tpl, as the Document Server's first start makes it, with the cache tag left as a placeholder (so the editor's paths are not rewritten)",
  },
  {
    // ⚠ Not built into the apps (measured 2026-10-08, 9.4.0.129: the editor
    // pages ask for them with RequireJS's text! plugin while they run, and
    // stop with "HTTP status: 404" without them). filex does not serve
    // .template, so they are served as .template.txt and the editor page's
    // script (src/frame/text.ts) asks for that name.
    re: /^web-apps\/apps\/[^/]+\/main\/(app|lib)\/template\/[^/]+\.template$/,
    rename: (p) => `${p}.txt`,
    why: "an interface template the editor page loads while it runs (RequireJS text!), renamed with .txt so filex serves it (content unchanged; the editor page's script asks for this name)",
  },
  {
    re: /^document-templates\/new\/default\/new\.(docx|xlsx|pptx)$/,
    rename: (p) => `${p}.bin`,
    why: "a blank document filex's New menu copies (filex-app.json new_documents), renamed with .bin so filex serves it (content unchanged)",
  },
  {
    // The spell checker reads a dictionary's .aff and .dic (and the
    // hyphenation its hyph_*.dic); the thesaurus and LibreOffice's extension
    // files are not read by the editor.
    re: /^dictionaries\/[^/]+\/(th_[^/]*|META-INF\/.*|description\.xml|dictionaries\.xcu)$/,
    drop: "a dictionary's thesaurus or LibreOffice extension files (the editor reads only .aff and .dic)",
  },
  {
    re: /^dictionaries\/[^/]+\/[^/]+\.(aff|dic)$/,
    rename: (p) => `${p}.txt`,
    why: "a dictionary the spell checker or the hyphenation reads, renamed with .txt so filex serves it (content unchanged; the editor page's script asks for this name, src/frame/workers.ts)",
  },
  {
    re: /^dictionaries\/.+$/,
    rename: (p) => (servedType(p) ? null : `${p}.txt`),
    why: "a dictionary's license or notice, renamed with .txt so filex serves it (content unchanged)",
  },
  {
    re: /^(license|core-fonts-licenses)\/.+$/,
    rename: (p) => (servedType(p) ? null : `${p}.txt`),
    why: 'a license file, renamed with .txt so filex serves it (content unchanged)',
  },
];

const LIB = 'web-apps/apps/common/main/lib/';

/**
 * Modules that use another one while they load and do not declare it, and
 * what each needs declared (scripts/editor/scan-modules.mjs finds them).
 * The editors load their modules one by one, in the order they arrive: when
 * the other one came later the editor stopped before the document opened.
 */
export const UNDECLARED = {
  [`${LIB}component/ColorPaletteExt.js`]: ['common/main/lib/component/BaseView'],
  [`${LIB}component/HSBColorPicker.js`]: ['common/main/lib/component/BaseView'],
  [`${LIB}component/MaskedField.js`]: ['common/main/lib/component/BaseView'],
  [`${LIB}component/TextareaField.js`]: ['common/main/lib/component/BaseView'],
  [`${LIB}component/DimensionPicker.js`]: ['common/main/lib/util/utils'],
  [`${LIB}component/ComboBoxFonts.js`]: ['common/main/lib/util/utils', 'common/main/lib/controller/Desktop'],
  [`${LIB}view/ExtendedColorDialog.js`]: ['common/main/lib/component/Window'],
  'web-apps/apps/documenteditor/main/app/controller/Main.js': ['common/main/lib/util/utils'],
  'web-apps/apps/presentationeditor/main/app/controller/Main.js': ['common/main/lib/util/utils'],
};

/** The edit that declares `modules` too: at the end of define()'s list, so the function's parameters stay. */
function declares(path, modules) {
  return {
    path,
    re: /^define\(\[([^\]]*?),?\s*\]/gm,
    replace: (_all, list) => `define([${list}${list.trim() ? ', ' : ''}${modules.map((m) => `'${m}'`).join(', ')}]`,
    why: `declares ${modules.map((m) => m.slice(m.lastIndexOf('/') + 1)).join(' and ')}, which it uses while it loads`,
  };
}

/** The edit that creates Common.Views and Common.Controllers before an editor's modules load. */
function namespaces(editor) {
  return {
    path: `web-apps/apps/${editor}/main/app.js`,
    re: /^([ \t]*)Common\.Locale\.apply\(/gm,
    replace: '$1Common.Views = Common.Views || {};\n$1Common.Controllers = Common.Controllers || {};\n$&',
    why: 'creates Common.Views and Common.Controllers before the modules that add to them load',
  };
}

/**
 * Edits of a script's text, made after the rules above (on the served name):
 * each pattern must match exactly once - an upstream release that moves or
 * drops the line stops the build instead of passing unedited - and is
 * replaced by `replace`. Recorded with the other changes (the lock file,
 * filex/CHANGES.txt).
 */
const EDITS = [
  {
    // Clipboard HTML and images went through a hidden iframe. In filex's
    // sandbox, that iframe has an opaque origin, so reading its document
    // throws a SecurityError and leaves the editor stuck in paste handling.
    // Parse into a detached document, then move its body into the editor's
    // document so imported nodes retain a live defaultView for style reads.
    path: 'sdkjs/word/sdk-all.js',
    re: /aYb:function\(p,r,t\)\{[\s\S]*?a\.frames\[this\.Znd\][\s\S]*?\},rkh:function/g,
    replace: `aYb:function(p,r,t){
      var x=new DOMParser().parseFromString(p,"text/html"),v=document.createElement("body");
      if(x&&x.body){
        v.innerHTML=x.body.innerHTML;
        if(t)t(v,r,null),t=null;
        else{
          p=null;
          var u=x.getElementsByTagName("meta");
          for(var z=0;z<u.length;z++)if("ProgId"===u[z].getAttribute("name")){
            var w=u[z].getAttribute("content");
            null!==w&&(w.startsWith("Word")?p=g.Fi:w.startsWith("Excel")?p=g.Opd:w.startsWith("PowerPoint")&&(p=g.COh))
          }
          this.eFc=p;
          this.sb.kLa(AscCommon.Bn.fh,v,null,r)
        }
      }
      t&&t(null);
      n.hoc()
    },rkh:function`,
    why: [
      'clipboard HTML parsed without a sandboxed iframe and copied into the live document so style reads have a window',
      'reading the iframe document violates filex\'s sandbox and freezes paste',
    ].join('; '),
  },
  {
    // The spreadsheet editor has the same clipboard iframe as Word, with its
    // own importer and meta values.
    path: 'sdkjs/cell/sdk-all.js',
    re: /G5b:function\(q,r,t\)\{[\s\S]*?a\.frames\[this\.azd\][\s\S]*?\},NMh:function/g,
    replace: `G5b:function(q,r,t){
      var y=new DOMParser().parseFromString(q,"text/html"),k=document.createElement("body");
      if(y&&y.body){
        k.innerHTML=y.body.innerHTML;
        if(t)t(k,r,null),t=null;
        else{
          q=null;
          var w=y.getElementsByTagName("meta");
          for(var v=0;v<w.length;v++)if("ProgId"===w[v].getAttribute("name")){
            var x=w[v].getAttribute("content");
            null!==x&&(x.startsWith("Word")?q=h.Uj:x.startsWith("Excel")?q=h.Ttc:x.startsWith("PowerPoint")&&(q=h.wfi))
          }
          this.p0b=q;
          this.Rb.aCb(AscCommon.Rr.pp,k,null,r)
        }
      }
      t&&t(null);
      p.Vxc()
    },NMh:function`,
    why: [
      'spreadsheet clipboard HTML parsed without a sandboxed iframe and copied into the live document so style reads have a window',
      'reading the iframe document violates filex\'s sandbox and freezes paste',
    ].join('; '),
  },
  {
    // The presentation editor has the same clipboard iframe and its own
    // presentation importer and meta values.
    path: 'sdkjs/slide/sdk-all.js',
    re: /jbc:function\(p,q,r\)\{[\s\S]*?a\.frames\[this\.qed\][\s\S]*?\},Qgh:function/g,
    replace: `jbc:function(p,q,r){
      var x=new DOMParser().parseFromString(p,"text/html"),t=document.createElement("body");
      if(x&&x.body){
        t.innerHTML=x.body.innerHTML;
        if(r)r(t,q,null),r=null;
        else{
          p=null;
          var v=x.getElementsByTagName("meta");
          for(var y=0;y<v.length;y++)if("ProgId"===v[y].getAttribute("name")){
            var z=v[y].getAttribute("content");
            null!==z&&(z.startsWith("Word")?p=h.ni:z.startsWith("Excel")?p=h.Xfd:z.startsWith("PowerPoint")&&(p=h.EJh))
          }
          this.rxc=p;
          this.tb.Dnb(AscCommon.kq.Jd,t,null,q)
        }
      }
      r&&r(null);
      n.pgc()
    },Qgh:function`,
    why: [
      'presentation clipboard HTML parsed without a sandboxed iframe and copied into the live document so style reads have a window',
      'reading the iframe document violates filex\'s sandbox and freezes paste',
    ].join('; '),
  },
  {
    // createIframe() gives the editor's iframe an empty inline handler, "for
    // Safari on Mac". filex serves an app's pages without 'unsafe-inline', so
    // script-src-attr refuses it in every deployment (Chromium reports the
    // violation on each opening, measured 2026-11-08 in filex 0.59: api.js
    // line 1345, ONLYOFFICE web-apps v10.0.0.169 apps/api/documents/api.js
    // line 1301; 9.4 had it too); an empty handler does nothing even where it
    // runs. Wheel scrolling over the document measured the same without it
    // (WebKit 27.2, Chromium 158).
    path: 'web-apps/apps/api/documents/api.js',
    re: /^[ \t]*iframe\.setAttribute\(\s*["']onmousewheel["']\s*,\s*["']["']\s*\)\s*;[^\n]*\n/gm,
    replace: '',
    why: "the editor iframe's empty inline onmousewheel handler left out (filex's policy refuses inline handlers; it did nothing)",
  },
  ...Object.entries(UNDECLARED).map(([path, modules]) => declares(path, modules)),
  ...['documenteditor', 'spreadsheeteditor', 'presentationeditor'].map(namespaces),
];

/** The edits that apply to a served path. */
export function editsFor(path) {
  return EDITS.filter((e) => e.path === path);
}

/** Every served path an edit names (each must be in the bundle). */
export const EDITED_PATHS = [...new Set(EDITS.map((e) => e.path))];

/**
 * editScript(path, text) → { text, changes }: `text` with this path's edits
 * made, and why for each. Throws when an edit's pattern is not there exactly
 * once.
 */
export function editScript(path, text) {
  let out = text;
  const changes = [];
  for (const e of editsFor(path)) {
    const n = (out.match(e.re) ?? []).length;
    if (n !== 1) throw new Error(`${path}: the edit "${e.why}" matches ${n} times, not once (scripts/editor/rules.mjs EDITS)`);
    out = out.replace(e.re, e.replace);
    changes.push(e.why);
  }
  return { text: out, changes };
}

/**
 * classify(path) → { action: 'keep' } | { action: 'drop', why } |
 * { action: 'rename', to, why }. `path` is relative to the extracted image
 * files (web-apps/..., sdkjs/..., fonts/...).
 */
export function classify(path) {
  for (const r of RULES) {
    if (!r.re.test(path)) continue;
    if (r.drop) return { action: 'drop', why: r.drop };
    const to = r.rename(path);
    if (to === null) continue;
    return { action: 'rename', to, why: r.why };
  }
  return { action: 'keep' };
}

// filex's interface bundle rules (backend/internal/wasmplugin/uibundle.go
// and uimanifest.go, filex 0.54). A bundle that breaks one is refused at
// install, so the build checks them first.
export const LIMITS = {
  zipBytes: 128 * 1024 * 1024,
  unpackedBytes: 512 * 1024 * 1024,
  files: 20000,
  fileBytes: 64 * 1024 * 1024,
  htmlBytes: 8 * 1024 * 1024,
  pathLength: 512,
};

// What this project aims for with the editor part (the x2t build and the
// app's page come on top): the build reports against it, without refusing.
// 0.4.0 raised it from 100 MB and 2000 files: the spelling dictionaries of
// filex's own interface languages travel in the bundle (about 18 MB zipped,
// tr_TR alone 14 MB) and the macro editor is kept, so the editor part is
// 114.7 MB in 2786 files (113.9 MB in 2799 with 10.0 and the Korean fonts).
// Every other language is an extra the administrator adds from the release
// (ui.extras). The whole ui.zip is then about 120 MiB
// of filex's default 128 MiB (LIMITS.zipBytes, apps.max_ui_mb): what grows
// next goes to the extras, not the bundle.
export const BUDGET = { zipBytes: 120 * 1000 * 1000, files: 3000 };

// filex's served list (uibundle.go uiTypes): a file with another extension
// is refused at install; a file without one is served as text.
const SERVED = new Set([
  '.html', '.htm', '.js', '.mjs', '.cjs', '.css', '.json', '.map', '.webmanifest', '.wasm',
  '.txt', '.md', '.csv', '.xml', '.xsl', '.properties',
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg', '.ico', '.bmp', '.cur',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.mp3', '.ogg', '.oga', '.wav', '.flac', '.m4a', '.mp4', '.webm', '.ogv',
  '.glb', '.gltf', '.bin', '.pdf',
]);

// Go's path.Ext: from the last dot of the last element ("" without one).
function extOf(path) {
  const base = path.slice(path.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  return dot < 0 ? '' : base.slice(dot).toLowerCase();
}

/** Whether filex serves a file of this name. */
export function servedType(path) {
  const ext = extOf(path);
  return ext === '' || SERVED.has(ext);
}

/** filex's uiPathOK: a relative path with forward slashes and nothing to normalise. */
export function pathOK(p) {
  if (!p || p.length > LIMITS.pathLength || p.startsWith('/')) return false;
  for (let i = 0; i < p.length; i++) {
    const c = p.charCodeAt(i);
    if (c < 0x20 || c === 0x7f || c === 0x5c || c === 0x3a) return false;
  }
  return p.split('/').every((s) => s !== '' && s !== '.' && s !== '..');
}

export const isHtml = (p) => /\.html?$/i.test(p);

/**
 * Checks a bundle against filex's limits. `entries` is [{ name, size }] and
 * `zipBytes` the zip's size. Returns the problems (empty: filex accepts it).
 */
export function checkBundle(entries, zipBytes) {
  const problems = [];
  if (zipBytes > LIMITS.zipBytes) problems.push(`the zip is ${zipBytes} bytes, over ${LIMITS.zipBytes}`);
  if (entries.length > LIMITS.files) problems.push(`${entries.length} files, over ${LIMITS.files}`);
  let unpacked = 0;
  const folded = new Map();
  for (const e of entries) {
    unpacked += e.size;
    if (!pathOK(e.name)) problems.push(`${e.name}: not a clean relative path`);
    if (!servedType(e.name)) problems.push(`${e.name}: filex does not serve this extension`);
    if (e.size > LIMITS.fileBytes) problems.push(`${e.name}: ${e.size} bytes, over ${LIMITS.fileBytes}`);
    if (isHtml(e.name) && e.size > LIMITS.htmlBytes) problems.push(`${e.name}: an HTML page over ${LIMITS.htmlBytes} bytes`);
    const low = e.name.toLowerCase();
    if (folded.has(low)) problems.push(`${folded.get(low)} and ${e.name} differ only in case`);
    folded.set(low, e.name);
  }
  if (unpacked > LIMITS.unpackedBytes) problems.push(`unpacks to ${unpacked} bytes, over ${LIMITS.unpackedBytes}`);
  return problems;
}
