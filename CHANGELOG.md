# Changelog

All notable changes to filex-office-editor are recorded here. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions
follow [Semantic Versioning](https://semver.org/). The version in
`filex-app.json` is the one a tag must match, and a version's section is its
release's notes - what filex shows an administrator when it offers the
update.

## [Unreleased]

## [0.5.7] - 2027-01-01

For filex 0.57.0 or later, as 0.5.6, asking for the same permissions:
ONLYOFFICE Docs 10.0.0 and x2t `v10.0.0.169+1` as in 0.5.6. It only repairs
pasting; update if people copy from other pages or programs.

### Fixed

- **Pasting from another page or program no longer freezes the editor**, in
  documents, workbooks and presentations ([#24](https://github.com/BRF-Tech/filex-office-editor/pull/24),
  found and first fixed by @cduggan1). ONLYOFFICE reads the clipboard's HTML
  through a hidden frame, which filex's sandbox does not let it open. The
  HTML is now read in the page, with its formatting: bold, colours and cell
  fills come along, also where Excel and Word keep them in classes. Nothing
  in the clipboard can run or restyle the editor.
- **Pasted pictures arrive**: one inside the copied text, a screenshot, and
  "Copy image" in a browser. Before, the editor stayed at "Loading Image". A
  picture that is only an address on a web server is left out, because the
  app has no way out to the network; the text beside it comes.

## [0.5.6] - 2026-12-30

For filex 0.57.0 or later, as 0.5.5, asking for the same permissions:
ONLYOFFICE Docs 10.0.0 and x2t `v10.0.0.169+1` as in 0.5.5. This version is
made for **filex 0.76**: what needs it says so below, and "On filex 0.57 to
0.75" says what happens there.

### Added

- **On a phone, the reading view follows the others.** What somebody else
  writes shows as it lands, in documents, workbooks and presentations, an
  encrypted folder included; before, the phone showed the last save until
  the document was opened again. With nobody editing it opens the last save
  and looks every 15 seconds whether somebody has started. For a person who
  may change the file this needs filex 0.76, where the phone joins only to
  follow and never counts as a writer.
- **A new folder password while a document is open** (filex 0.76). Before
  the key of an encrypted folder changes, the app saves what is typed until
  the last moment; filex then asks for the new password and the editing
  goes on.
- **The app says what is wrong** (in full with filex 0.76): that the connection is lost
  and is back, that a save waits for it, that you were signed out, that your
  permission to change the document was taken back, and that another program
  has the file open. In that last case the document opens for reading only.

### Fixed

- **A lost connection no longer closes the editor.** A page that filex could
  not reach for 45 seconds had its document opened again, and what had not
  been sent yet was gone from the screen. The editor now stays open, you go
  on writing, and your changes go to the others once the connection is back.
- **The same text no longer lands twice after a slow connection.**
  ONLYOFFICE sends a change again after a minute without an answer, and both
  copies went into the document. The second one is now held back.
- **No key is dropped on a slow line.** In documents and presentations,
  everything typed while the editor waited for the server's answer about a
  paragraph was lost. It now waits 40 milliseconds at most. Two people who
  start in the same place within that time both keep their text.
- **Two people writing into one cell at the same moment see the same
  value.** Their screens could keep different ones. The workbook whose value
  landed last is now opened again by itself.
- **What is typed while a document opens again no longer lands at its
  start.** Nothing is taken until the document is there, and the reopening
  waits for a pause in the typing (a minute at most).
- **Closing a document without a connection keeps the last changes** (filex
  0.76): they stay in this browser, encrypted if the folder is, and are
  offered at the next opening there. What a crashed browser had typed
  without a connection is still lost.
- **A picture inserted while the connection is away is sent again** when it
  is back, and the change that shows it waits for it.

### Changed

- The message of a save refused because the file has changed also names a new
  folder password as a possible reason.
- acorn 8.19.2 (was 8.15.0).

### On filex 0.57 to 0.75

The app installs and edits as before, and what is not marked "filex 0.76"
above holds, with these limits:

- The app does not hear at once that the connection is lost: it says so only
  when filex has dropped the page. What is typed while a change is on its
  way without a connection can still be lost.
- After a long cut filex may ask whether to send unsent changes. The editor
  sends them itself, also when the answer is to throw them away.
- On a phone, a person who may change the file sees the last save, as in
  0.5.5. A person who may only read it follows the others.

## [0.5.5] - 2026-12-25

For filex 0.57.0 or later, as 0.5.4, asking for the same permissions:
ONLYOFFICE Docs 10.0.0 and x2t `v10.0.0.169+1` as in 0.5.4.

### Fixed

- **A presentation that never opened.** Now and then a presentation stayed
  at "Opening ..." for good - about one opening in twenty where it was
  measured, in 0.5.4 too - and closing it and trying again was the only way.
  A part of ONLYOFFICE's editor used another without saying that it needs
  it, so the editor stopped whenever the other arrived later. All 566
  modules of the three editors, for documents and workbooks too, were read
  for the same mistake: 22 had it, and each now gets what it needs first,
  whatever the order.
- **Korean text is drawn.** Korean documents, workbooks and presentations
  opened blank in the editor, and their PDFs, prints and thumbnails were
  blank too: the app had no font with the Korean syllables. It now carries
  NanumGothic (regular and bold) and NanumMyeongjo (SIL Open Font License),
  and draws Korean with them wherever a document's own font cannot. Documents
  that ask for Malgun Gothic, Gulim, Dotum, Batang, Gungsuh and other common
  Korean fonts, by their English or Korean names, get the nearest the app
  has. Text that names no Korean font, in any other language, keeps the font
  it had, Chinese and Japanese included. Turkish and other accented letters
  in Batang, Gungsuh and the like do not match the rest of their word: the
  serif Korean font has none.

### Changed

- playwright-core 1.66.1 (was 1.65.2).
- typescript 7.1.2 (was 7.0.2).
- `layout-host.wasm`, the JavaScript engine of the page layout on the server,
  is quickjs-ng **0.19.0** (0.18.0), with its security fixes
  (use-after-frees among them).

## [0.5.4] - 2026-12-04

For filex 0.57.0 or later, as 0.5.3, asking for the same permissions:
ONLYOFFICE Docs 10.0.0 and x2t `v10.0.0.169+1` as in 0.5.3.

### Changed

- playwright-core 1.65.1 (was 1.65.0).
- vitest 5.1.1 (was 5.1.0).
- vitest 5.1.2 (was 5.1.1).
- playwright-core 1.65.2 (was 1.65.1).

### Fixed

- **Pictures in Print and Download as PDF.** Every picture of a document -
  a workbook's, a document's or a presentation's; PNG, JPEG or with
  transparency - came out of Print and Download as PDF as a black box, and
  the PDF held no image at all (reported on 0.4.0 and 0.5.3; the editor of
  every release draws pictures this way). The editor's drawing of the
  pages names a picture by the address it holds it at; this app hands it
  each picture at a `blob:` address of the page, and x2t cannot read one.
  The drawing now names a picture of the document by its name in the
  document (`media/image1.png`), the file x2t is given with it, as a
  Document Server's editor does - a picture inserted while editing too.
  The browser run prints a document, a workbook and a presentation with a
  picture in each browser and checks the PDF holds it as an image
  (`picturesRun`). Reported, with files that show it, by @martin-mirantes
  ([#13](https://github.com/BRF-Tech/filex-office-editor/issues/13)).
- **A csv's dates as the editor's language writes them.** Saving a csv
  wrote every date `mm-dd-yy`, whatever the language: `01/11/2026` opened
  and saved in Brazil came back `11-01-26`, and the same in English and
  Turkish. A Document Server tells x2t the editor's region when the editor
  opens a csv and in Download as, and the editor's language when it writes
  the document back; this app now does the same, from sdkjs's own table
  (`src/lcid.ts`). x2t reads a csv's dates in the region's order and
  writes them in the language's short form: `01/11/2026` in Brazilian
  Portuguese, `1/11/2026` in English (en-US reads the month first, as a
  Document Server's editor does), `1.11.2026` in Turkish, `01.11.2026` in
  German. The browser run saves a csv of dates in Brazilian Portuguese,
  English, Turkish and German in each browser (`csvDatesRun`). Reported by
  @martin-mirantes
  ([#14](https://github.com/BRF-Tech/filex-office-editor/issues/14)).

## [0.5.3] - 2026-11-11

For filex 0.57.0 or later, as 0.5.2, asking for the same permissions:
ONLYOFFICE Docs 10.0.0 and x2t `v10.0.0.169+1` as in 0.5.2.

### Changed

- **The source address in "About this editor" is plain text.** The
  address of this version's source in the notice is no longer a link and
  a click on it does nothing: filex's sandbox lets the app's page open no
  tab, and 0.5.2's way round that (a click put the link on the clipboard
  through filex and the panel said so) is gone. The address is set apart
  in a monospace face, to select, copy and open where you like. The
  notice's words are unchanged.
- The README's picture of the panel shows the address as it is now.
- Building: the browser run checks, once per browser on a computer and a
  phone, in light and dark, that the panel holds no link, that the address
  is set apart and selectable, that a click on it opens no page and asks
  filex for nothing, and that a drag across it selects it whole
  (`aboutRun`); the test harness no longer answers `clipboard.write`.

## [0.5.2] - 2026-11-11

For filex 0.57.0 or later, as 0.5.1, asking for the same permissions:
ONLYOFFICE Docs 10.0.0 and x2t `v10.0.0.169+1` as in 0.5.1.

### Changed

- **"About this editor" in place of the line under the editor.** The
  notice ONLYOFFICE's terms ask for (based on ONLYOFFICE Docs by Ascensio
  System SIA, this version may have been modified, the Docs version and
  source tag, the AGPL and the source at this version's tag, the trademark
  line) no longer runs along the bottom of every opening: it is behind a
  small round ⓘ button in the corner of the editor - bottom left, over the
  empty foot of ONLYOFFICE's left menu, in all three editors, folded or
  not; on a phone at the right end of the footer, beside "Edit". The button
  is there at every opening, in both themes, and is the first thing Tab
  reaches; a click, Enter or Space opens the notice whole, Escape or the
  close button closes it. filex's sandbox lets the app's page open no tab,
  so a click on the source link puts it on the clipboard through filex and
  the panel says so. The notice's words are 0.5.1's, in English and
  Turkish; the editor's own About is not touched.
- The pictures in the README and the app store show the button in place of
  the line.
- Building: the browser run checks the button at every opening (shown,
  named, its colours apart enough, over no control of the editor's; on a
  phone in the footer) and, once per browser on a computer and a phone, in
  light and dark, its panel: the first Tab, Enter, the whole notice, the
  link and its copy, Escape, Space and the close button (`aboutRun`); the
  harness answers `clipboard.write`.

## [0.5.1] - 2026-11-08

For filex 0.57.0 or later, as 0.5.0, asking for the same permissions:
ONLYOFFICE Docs 10.0.0 and x2t `v10.0.0.169+1` as in 0.5.0, with one line
fewer in the editor bundle.

### Changed

- **No Content Security Policy violation when the editor opens.** The
  editor bundle leaves out the one line of ONLYOFFICE's `api.js` that gives
  the editor's iframe an empty inline `onmousewheel` handler ("for Safari
  on Mac"): filex serves an app's pages without `'unsafe-inline'`, so the
  handler never ran, and Chromium reported a violation on every opening
  (0.1.0 to 0.5.0). Nothing else changes; wheel scrolling measured the same
  in WebKit and Chromium. The browser run now fails on any violation in
  the app's pages.
- The app store's pictures are ONLYOFFICE Docs 10.0's, in filex 0.59
  (`docs/screenshots/`, shown in the README): 0.5.0's listing still showed
  9.4's editor.
- The live viewer's workaround (`src/frame/live-viewer.ts`) names its
  upstream report, ONLYOFFICE/DocumentServer#3900, to go when a release
  fixes it there.
- Building: the browser run waits for the editor to end its last Download
  as before it prints - the editor refuses a Print while one is still
  ending (Firefox waited 60 s for a print that never came, once in a run).

## [0.5.0] - 2026-11-08

For filex 0.57.0 or later, as 0.4.0, asking for the same permissions:
installing it over 0.4.0 is an update. The editor, the converter and the
office engine move to **ONLYOFFICE Docs 10.0.0** (build 10.0.0.169): the
editor files from the official image `10.0.0.1`, x2t built again from
ONLYOFFICE core at the same tag (`v10.0.0.169+1`), and the server's page
layout running 10.0's sdkjs.

### Changed

- **ONLYOFFICE Docs 10.0.0** (build 10.0.0.169; 0.4.0 carried 9.4.0, build
  9.4.0.129): the editor files from `onlyoffice/documentserver:10.0.0.1`,
  pinned by digest, 2,794 files, 102.5 MiB zipped (`editor.zip`, the same
  bytes on two machines): `ui.zip` is 114.9 MiB (120,439,888 bytes; 0.4.0's
  119.9 MiB), 10.0's sdkjs being minified much further.
- **x2t `v10.0.0.169+1`**, in the page and on the server: ONLYOFFICE core
  and build_tools at `v10.0.0.169`. CryptPad's changes (patch 01) are
  carried over to 10.0; patches 02 to 06, 08 and 09 apply unchanged; patch
  07, two of core's own later fixes to its Word 97-2003 reader, is in core
  from 10.0 and is gone; three patches are new for 10.0 (10: the local IPC
  10.0 adds to kernel_network is left out of WebAssembly; 11: `<cfloat>` in
  the spreadsheet reader; 12: doctrenderer does not set the PDF editor's
  CMap folder, whose code is not built here). libxml2, which 10.0 takes
  out of core's tree, is fetched by core's own script at the commit it
  names. binaryen's one-caller inlining is capped in the two links (it ran
  for hours on 10.0's module). `x2t.zip` is 12.3 MiB (12,919,278
  bytes; 0.4.0's 10,977,184), `x2t.wasm` 58.5 MB and `x2t-server.wasm`
  62.3 MB, the same three files from two machines, one of them from an
  empty tree.
- **The editor page and 10.0's sdkjs.** ONLYOFFICE 10.0 builds sdkjs with
  property renaming: only what it exports by a quoted name keeps its name.
  What the editor page took part in under 9.4's names - the last step of
  Download as and Print, the register of the document's pictures (saving a
  document with pictures, editing together), inserting a picture, the
  encodings of the TXT and CSV dialogs, the fonts of a PDF - is found by
  what it is (`src/frame/sdk.ts`) or done at the request the editor makes,
  as a Document Server answers it (`src/frame/requests.ts`): the font files
  it loads, the picture it uploads. A Save pressed while the editor is busy
  is kept under each key the editor has its Save by (Ctrl+S calls the
  renamed one), and the end of a Download as is found in the spreadsheet
  and presentation builds, which rename `sync_EndAction`.
- **The live viewer**, editing together: 10.0's text editor puts a document
  in view mode into the review display "Original", which turns fast
  co-editing off, and the live viewer applies the others' changes only in
  fast co-editing - a member who may only read saw none of them. After
  view mode is set, the editor page makes web-apps' choice of fast
  co-editing again (`src/frame/live-viewer.ts`).
- **The page layout on the server** loads the two scripts 10.0's
  doctrenderer loads after `sdk-all.js` (`ChartStyles.js`,
  `path-boolean-min.js`), and takes a PDF's fonts from the font files sdkjs
  asks it for, and a worker's next sheet finds the sheet's renamed
  collaborative-editing key by what it holds. `layout-host.wasm` is
  quickjs-ng **0.18.0** (0.17.0), built with wasi-sdk 34's image (25).
  `engine.zip` is 14.7 MiB (15,441,434 bytes; 0.4.0's
  13.0 MiB).
- **A release in one command**, `scripts/release.sh`: `prepare` builds every
  release file and pins it; `publish` builds them again from the signed tag
  in a fresh clone, stops at the first file that is not at its pin, and
  only then makes the GitHub Release, uploads the assets and checks each one
  on GitHub against the file built (`scripts/release-pins.mjs`). This
  release is the first it published.
- Building: the pinned Node image is 22.23.4 (22.23.3; the same zlib, the
  same bytes); the development tools are esbuild 0.28.2, TypeScript 7.0.2,
  vitest 5.1.0 and playwright-core 1.65.0, and filex's SDK
  `@brftech/filex-app-ui` 0.59.0 (the same bridge as 0.53.0).

### Fixed

- **A PDF's links keep their address.** x2t runs a link's address through
  ICU's SASLprep before it writes it into a PDF, and the ICU data x2t
  carried held only the conversion tables: every link of a PDF x2t wrote -
  Download as and Print in the browser, conversions on the server - had an
  empty address (`/URI ()`; 0.4.0 too, measured with its release files).
  The data now holds SASLprep's profile and the NFKC table it runs on
  (`scripts/x2t/icu-converters.txt`, 66 KiB more).

## [0.4.0] - 2026-10-28

For filex 0.57.0 or later, where an administrator can delete the Document
Server container: the app does on the server what a Document Server did
for filex - the conversions apps ask for and office thumbnails - without a
browser, all of it WebAssembly, in the `engine.zip` the release attaches
(filex 0.57's `engines.office`); and in the browser it opens every kind a
Document Server edits for filex, saves a format x2t cannot write beside
the file, keeps a csv's own delimiter and encoding, opens
password-protected documents, checks spelling and runs macros after the
editor's question. It asks for one permission more than 0.3.1,
`office-engine`, which filex derives from the manifest's `engines.office`
block (the review says what it means: filex runs ONLYOFFICE's converter and
page layout in a process of its own, with the documents it hands them and
nothing else), and names a catalog of the dictionaries of 43 more languages
for filex to add with one click (`ui.extras`); installing it over 0.3.1 is
an update. filex 0.56 refuses this manifest (its blocks and its range):
there, keep 0.3.1.

### Added

- **`engine.zip`, the office engine for filex 0.57** (the manifest's
  `engines.office`, granted as `office-engine`): `x2t-server.wasm`,
  `layout-host.wasm` and the layout's scripts, each pinned in
  `upstream/onlyoffice.json`, which filex runs on the server for the
  conversions apps ask for (`engines:office`: the Convert app, MCP's
  `file_convert`) and for office thumbnails, in a process of its own; the
  editor's scripts and fonts are read from the installed bundle
  (`scripts/pack-engine.mjs`, `scripts/engine-ds-files.sh`).
- **x2t for a server** (`bash scripts/x2t/build.sh --server`,
  `x2t-server.wasm`): the page's 28 libraries linked a second time as a
  WASI command, run with wazero from Go (`server/x2t`), a new instance per
  conversion. emscripten's standalone libc opens no file but the standard
  streams; `scripts/x2t/server/wasi-fs.c` gives x2t the file calls the
  page's build imports, over WASI. setjmp/longjmp still goes through
  `invoke_*`, which the Go side answers as emscripten's JavaScript does,
  with the indirect call made inside the module (`dyncalls.py`) so the
  function-pointer-cast emulation keeps working; linking it changes
  nothing in the page's x2t.
- **Page layout without a browser** (`server/layout`): sdkjs, the editor's
  own layout, in QuickJS (quickjs-ng 0.17.0) compiled to WebAssembly, with
  `worker.js` in doctrenderer's part - the Document Server's scripts in its
  order, its native objects answered in JavaScript, FreeType and HarfBuzz
  as asm.js. Editor.bin -> pages as drawing commands -> x2t -> PDF or a
  thumbnail; letter.docx came out with the Document Server's pages, pixel
  for pixel, its thumbnail at the Document Server's size. `layout-host.wasm`
  (`server/layout/host`) keeps sdkjs as QuickJS bytecode: a worker starts in
  about 3 s instead of 9-13.
- `server/cmd`: `x2t-run`, `office-convert` (a document to PDF or a
  thumbnail, the whole pipeline) and `wasi-run`, the measurement commands.
- `docs/PARITY.md`: what a Document Server gives a filex installation, row
  by row, against this app in the browser and without one; the rows that
  need a decision first. `docs/SERVER.md`: the server build, the layout,
  the measurements and how filex would run them.
- **Every kind a Document Server edits for filex opens here** - the 44 of
  filex's list (doc, xls, ppt, rtf, the templates, the macro-enabled and
  flat ODF kinds, xlsb, wps, et, dps...) and csv (`src/kinds.ts`, the
  manifest's viewer rows). x2t is told the editor's type
  (`m_nFormatTo`): by the extension alone it refuses a doc, xls, ppt or csv.
- **A format x2t cannot write is saved beside the file**, as the OOXML of
  its editor (`rapor.doc` stays, the save is `rapor.docx`; filex chooses the
  name, as for a Document Server's save, and the app says where it went):
  file.save's `beside` (filex 0.57).
- **csv**: opened in its own delimiter and encoding - filex's
  `text_dialect`, or the same sniff here (`src/csv.ts`) - as UTF-8 for x2t
  (whose ICU cannot read windows-1254), and saved in its delimiter with the
  dialect declared to filex (file.save's `csv`), which puts the file's own
  back and keeps the cells nobody changed (#255).
- **A password-protected document** opens with its password, asked in the
  app's page before the editor starts (again while it is wrong), and stays
  protected when it is saved (`m_sPassword`, `m_sSavePassword`).
- **Spell checking and hyphenation**: the dictionaries of filex's interface
  languages (en_US, tr_TR, de_DE, es_ES, fr_FR, ar; about 19 MB zipped)
  travel in the bundle, the spell checker runs in a worker of its own
  again, and a language an administrator adds is read from the package's
  `extra/dictionaries/` (filex 0.57).
- **New document** offers an OpenDocument text, spreadsheet and
  presentation too; an empty file opens as the blank document of its
  editor and is written in its own format at the first save.
- `server/layout`: an `html` job - the document as doctrenderer's HTML
  (`asc_nativeGetHtml`); tr.docx came out the same bytes as the Document
  Server's.
- `bash scripts/x2t/build.sh --diag`: a page build of x2t with function
  names, emscripten's assertions and checked memory access, to find where
  x2t stops (never pinned or shipped).
- **Dictionaries with one click** (filex 0.57's `ui.extras`): the release
  publishes the 43 languages of the Document Server's dictionaries the
  bundle does not carry - Hunspell files and hyphenation patterns unchanged,
  their licences beside them - and a catalog of them (`dictionaries.json`,
  `filex-extras/1`), which the manifest pins; filex's Dictionaries section
  installs one (`scripts/ds-dictionaries.sh`, `scripts/pack-dictionaries.mjs`).
- **Download as csv in every code page** of the editor's list, as a
  Document Server's dialog offers them: Arabic, Baltic, Cyrillic, Central
  European, Chinese, Greek, Hebrew, Japanese, Korean, Thai, Turkish,
  Vietnamese, Western European... - each measured byte for byte (x2t
  `v9.4.0.129+3` carries ICU's tables).
- **The language fixed for editors** (filex 0.57's `session.editor_lang`,
  *Editor language* in filex's ONLYOFFICE settings) draws the editor, as a
  Document Server's is; the app's own words stay in the person's language.
- **Conflict copies**: every save asks filex for one (`conflict: 'copy'`), so
  a file somebody changed after it was opened keeps their version and gets
  this one beside it (`<name>.filex-conflict-<time>.<ext>`), as a Document
  Server's save does; the app says where it went.

### Changed

- **Macros run**, as a Document Server runs them: in the editor, after the
  person answers its "run the macros?" question (`macrosMode: "warn"`).
- The manifest asks for filex 0.57.0 or later (file.save's `beside`, `csv`
  and `conflict`, FileInfo's `text_dialect`, `session.editor_lang`,
  `engines.office`, `ui.extras`).
- **x2t is `v9.4.0.129+4`**, in the page and on the server (patches 06 to
  09 and ICU's conversion tables, below; `+3` had all but patch 09); the
  release's `x2t.zip` carries it.
- **The app's bundle is larger**: 119.9 MiB zipped (2,796 files, 391.9 MiB
  unpacked), from 0.3.1's 98.3 MiB - the dictionaries of filex's interface
  languages (en_US, tr_TR, de_DE, es_ES, fr_FR, ar) and the macro editor
  travel in it; filex's limit is 128 MiB. The editor part's lock is written
  again from the pinned image (2,786 files, 109.4 MiB zipped).

### Fixed

- **Documents with EMF, WMF or SVG pictures** (x2t `v9.4.0.129+3`, both
  builds; `docs/PARITY.md` A14). x2t's picture code wrote past its memory
  in WebAssembly: the graphics library's SVG engine and HtmlFile2 build
  ONLYOFFICE's CSS calculator with two layouts of the same classes, and in
  one module each ran the other's code. A .doc or docx with an EMF or WMF
  picture did not open (three of four such .doc files measured; 0.3.1's
  x2t too), a PDF of a document with SVG pictures - Download as, Print - and
  of the Document Server's sample.xlsx stopped, and HTML to md stopped or
  looped. `scripts/x2t/patches/06-svg-css-namespace.patch` gives the SVG
  engine's copy a namespace of its own; all of them come out now, the PDFs
  with the Document Server's page counts and md the same bytes.
- **Legacy code pages** (x2t `v9.4.0.129+3`, both builds): ICU's
  conversion tables are linked in (`scripts/x2t/icu-data.py`, 1.2 MiB) - a
  Word 95 document's text, a csv in windows-1254, windows-1251, Shift_JIS,
  GBK, Big5 or a Korean code page come in, and x2t writes windows-1254
  whole where it wrote `^ehir`.
- **Word 95 documents keep their paragraphs**: two of ONLYOFFICE core's
  own later fixes to its Word 97-2003 reader, carried back
  (`scripts/x2t/patches/07-doc-word95-upstream.patch`). A 96-page Word 95
  document came in as one paragraph with a third of its text; now as the
  Document Server reads it.
- **Documents with many pictures convert about twice as fast on a server**
  (and a fifth faster in the page): CxImage's PNG writer and reader fill a
  picture's rows outside the functions that call setjmp
  (`scripts/x2t/patches/08-cximage-png-rows.patch`) - every call from those
  went out of the module and back. A .doc with 509 pictures: 145 million
  such calls before, 375,000 now; 37 s to 19 s under wazero (the page in
  Node 12.5 s to 10 s; the Document Server 10.4 s).
- **A document that names something on another server converts** (x2t
  `v9.4.0.129+4`, both builds): a .docx with a linked picture, an HTML page
  with a picture or a style sheet elsewhere. x2t's downloader waited for a
  thread WebAssembly cannot start, in a loop of sleeps, so such a document
  never finished - on a server its conversion and its thumbnail ran to
  filex's deadline (measured: not done in 200 s, the same .docx without
  the link 13 ms), and the page's x2t, which opens a document for the
  editor, did not finish it either (in Node: not done in 40 s).
  `scripts/x2t/patches/09-wasm-no-network.patch` ends a download at once,
  as one the converter may not make: nothing is fetched, a linked picture
  is left out of the pages and the thumbnail, and an HTML page's picture
  stays a link to its address with its alternative text, as a Document
  Server without a network leaves them (an HTML page to docx: the same
  document.xml as its own x2t's); 13 ms on the server, 49 ms in Node.

### Security

- `server/`: every WebAssembly module now gets the operating system's
  random numbers (`internal/wasmsys`, `crypto/rand`): wazero's default
  source is deterministic, and x2t-server encrypted every document saved
  with a password with the same salt and IV (measured: the same
  `saltValue` in two protected docx, the same IV in two odt). The page's
  x2t was not affected: emscripten fills its `/dev/urandom` from
  `crypto.getRandomValues`.

## [0.3.1] - 2026-10-10

A patch release, from 0.3.0's measurement in filex 0.56 itself: a save that
hung after typing - in an encrypted folder about every other time - now
goes through. The same app for the same filex (0.56.0 or later), asking for
the same permissions; installing it over 0.3.0 is an update.

### Fixed

- **A save no longer hangs on "saving" after typing, above all in an
  encrypted folder.** The editor gives the changes lease back as each of
  its batches comes back from filex's relay and asks for it again for the
  next batch at once; the two calls went to filex side by side, and when
  the release reached the relay after the new acquire it took away the
  lease just granted. The next batch was then refused (`no_lease`), the
  editor waited for it for good and its status stayed "saving", and filex
  never received the save. Measured in a filex built from main (0.56): in
  an encrypted folder about every other opening (the race can come in any
  folder; sealing there makes it likelier). The lease calls now go to filex
  one after another, each once the one before it is answered.

## [0.3.0] - 2026-10-10

Editing together, for filex 0.56.0 or later: several people in one
document through filex's relay, with the Document Server's lock rules, and
a person who may only read following it live. It asks for one permission
more than 0.2.0 (`files:co-edit`, from the manifest's `co_edit` block);
installing it over 0.2.0 is an update.

**No ONLYOFFICE Document Server is needed** - not to edit office documents,
and not to edit them together: this app with filex 0.56 is all it takes.
filex keeps its Document Server support, and it is optional (an instance
that has one may stay connected). What still needs one is what filex itself
does with an office file on the server through it (a conversion run there,
an office thumbnail made there); this app does neither - its Download as,
PDF and Print run x2t in the browser.

### Added

- **Editing together** (filex 0.56, `files:co-edit`): everyone who has a
  document open in the editor edits the same document, sees the others in
  the editor's list of people, their cursors, their locks and their changes
  as they make them, through filex's relay - filex seals what they share and
  puts it in one order; the app holds no key and talks to no server. The
  editor joins the document's session before it is configured (each member
  is its own user in the editor); the one who starts the session puts the
  document it opened as the session's base, and everyone after opens that
  base and the session's log, never the file. Every bridge applies the same
  entries in the same order with the Document Server's lock rules; changes
  go in only under filex's changes lease.
- **Images inserted while editing together** reach the others: the image is
  kept with the session before the change that shows it, and fetched by the
  others before they apply that change (also by someone who joins later).
- **Saving together**: a version every ten minutes while there are unsaved
  changes, written by one member (the writer who joined first and is still
  in); Save saves at once, by whoever pressed it; the last writer to leave
  saves what is not saved. Every save says how far into the session it
  reaches, and filex records it for everyone. filex asks about unsaved
  changes only the last writer, so closing while others edit asks nothing.
- When filex drops a member whose page was unreachable, the editor opens
  again in the session with everybody's changes, and the person is told;
  when a change from the session does not check out, editing together stops
  for that person and the document opens again alone, as last saved.
- **Following along, read-only**: a person who may only read the document
  joins its session as a watcher - the editor opens it to read (no
  "Edit"), and shows the others' changes as they land (ONLYOFFICE's live
  viewer); filex refuses whatever a watcher would write. With nobody
  editing it, there is nothing to follow and it opens as it is.
- **Changes kept through a lost connection**: filex 0.56 keeps every change
  in the browser until its relay placed it, sends it again when the
  connection is back, and sends what a closed tab left when the document
  is opened again (after asking, in filex's words, when somebody else
  changed the document since). The editor opens with them in it: its own
  member's changes before its start are part of the document it is given,
  not an answer to a save of its own.
- Editing together in an **end-to-end encrypted folder** (filex 0.56, with
  the app's `encrypted_folders` grant): the session's key is sealed with the
  folder key in the members' browsers; the app does nothing differently.
- The e2e harness has a stand-in for filex 0.56's relay, and the browser run
  opens one document in two browser contexts, then a third that may only
  read, and a reader alone - measured in Chromium, Firefox and WebKit: the
  watcher's editor, ONLYOFFICE's live viewer, shows what another person
  types before anybody saves (read from the editor's own document). The
  stand-in drops a member whose page went away, as filex does after 45 s
  (a closing tab does not always let its leave out).
- An opening that fails while editing together (the converter stops on the
  document, or does not finish in time, or the editor's script does not
  load) stays failed and ends the editor, as alone, and leaves the session
  it joined - nobody waits on a member whose editor never started.

### Changed

- The manifest says `"co_edit": {"open": true}` (granted as
  `files:co-edit`, which filex derives from the block - it is not listed in
  `permissions`) and asks for filex `>=0.56.0` (filex 0.55 refuses a
  manifest with a block it does not know; servers on 0.55 keep 0.1.1).
  Where filex offers no editing together - an older filex, no grant, a
  vault, the phone's reading view, a person who may only read a document
  nobody is editing - the editor runs alone, exactly as in 0.2.0.

## [0.2.0] - 2026-10-10

Documents in encrypted folders and vaults: filex 0.56 decrypts the document
for the editor in the person's browser and encrypts the save, and no server
reads it. For filex 0.56.0 or later, asking for one permission more than
0.1.1 (`files:e2e-plaintext`, from the manifest's `encrypted_folders`
block); installing it over 0.1.1 is an update. A document the converter
stops on now ends its opening in every browser, and a formula stays where
its sentence puts it.

### Added

- **Documents in encrypted folders** (filex 0.56.0 or later). The manifest
  asks for `"encrypted_folders": {"open": true}` - filex derives the
  permission `files:e2e-plaintext`, whose reason the manifest gives in
  English and Turkish - and filex, in the person's browser, decrypts a
  document of an unlocked encrypted folder for the editor (`FileInfo`
  `encrypted: "folder"`, `plaintext: true`) and encrypts what it saves; the
  app reads and saves it through the SDK as any document, and the server
  sees only ciphertext - in a vault too (`encrypted: "vault"`: filex reads
  it from the vault and writes the save as the vault's next generation). A
  document filex does not hand over (filex 0.55, a `.fxe`, switched off by
  an administrator) is said in the app's words instead of asked for
  (`encryptedNotHanded`).
- **A save filex refuses is said in a person's words** (`saveRefusal`):
  somebody saved the document since it was opened (`changed`), somebody
  else is writing the vault (`vault_locked`), the vault's write lock ended
  before the save finished (`vault_lock_lost`) - nothing was written, the
  changes stay in the editor, and the message says what to do, in English
  and Turkish, instead of "could not be saved: changed (failed)".
- The measurement imitates filex 0.56 (`enc=folder`: the harness holds the
  document as filex encrypts it, decrypts it for the app and encrypts the
  save; `enc=055`: filex 0.55) and `npm run e2e` checks it once per engine
  (`encryptedRun`): only ciphertext reaches the server, nothing in the clear
  in any request, what the server holds decrypts to the typed text; on
  0.55 the app says the document is encrypted.

### Changed

- x2t is `v9.4.0.129+2`: the same build with the frame anchor fix, its two
  files' SHA-256 pinned in `upstream/onlyoffice.json` (two builds from empty
  trees give the same bytes). This release attaches it as `x2t.zip`, next
  to `ui.zip`, and the pin names that zip and its SHA-512.
- **filex 0.56.0 or later** (`"filex": ">=0.56.0"`): 0.55 refuses a manifest
  with `encrypted_folders`.
- The description says encrypted folders again, and the `ui:connect-blob`
  reason the document the browser decrypted or converted.

### Fixed

- **A document the converter stops on ends the opening, and says why, in
  every browser.** When x2t stopped on a document (an abort: a function its
  build does not have), the error was on the screen, but the page's state
  went back to "opening" as soon as the editor, loading beside the
  conversion, said it was ready - in Chromium nearly always, as x2t is
  ready first there - so filex and anything watching the opening waited for
  one that had ended, and the editor kept loading behind the message. The
  opening now stays failed, the editor is ended, and the person reads why,
  in their language: "The document could not be opened: the converter
  stopped on this document (missing function: COFDFile::COFDFile)" ("Belge
  açılamadı: dönüştürücü bu belgede durdu (...)"). A conversion that does
  not finish in time (a minute, and five seconds more per MiB) fails the
  same way. After either, the next conversion - a save, a Download as -
  starts a new converter instead of using the one that stopped.
- **A formula is where its sentence puts it.** An odt whose formula frame
  has no style (valid OpenDocument, written by producers other than
  LibreOffice) showed the formula at the top left of the page, in front of
  the sentence it ends: x2t read a frame's anchor only from its style.
  x2t now reads it from the frame (`scripts/x2t/patches/05-frame-anchor.patch`).
  Files LibreOffice writes give every formula a style and kept their place.

## [0.1.1] - 2026-10-10

A patch release: the converter, x2t, is now this project's own build, and
two faults of the converter 0.1.0 carried are gone with it. The same app
for the same filex (0.55.0 or later), asking for the same permissions
(`files:read`, `files:write`).

### Fixed

- **Documents with a formula open.** An odt, ods or odp with a formula as
  LibreOffice writes one stopped the converter, and the document did not
  open: 0.1.0's x2t (CryptPad's build) did not carry ONLYOFFICE's StarMath
  converter, which reads every such formula. The formula now comes into the
  document (and back out of it, in a docx, as OOXML math).
- **txt and csv in Download as, with every Turkish letter.** 0.1.0 left both
  out because its x2t cut every letter outside ASCII to its low byte
  ("Şifreli" became "^ifreli": its UnicodeConverter handed the text to ICU
  with `u_strFromWCS`, which fails on such letters in the WebAssembly
  build). A document now downloads as txt (UTF-8) and a workbook's sheet as
  csv (UTF-8, UTF-16 or UTF-32), through the editor's own dialog and with
  the delimiter chosen there. The dialog lists only the encodings x2t
  writes right here; another one is refused and the person is told.

### Changed

- **x2t is this project's own build, from ONLYOFFICE core at the editor
  files' tag** (`v9.4.0.129`), in place of CryptPad's `v9.3.2+3`: `bash
  scripts/x2t/build.sh` (`npm run x2t:build`) builds it in docker -
  emscripten 4.0.11's own image pinned by digest, the build tools from one
  day's Ubuntu snapshot, every source fetched by its pinned commit - with
  CryptPad's recipe and its changes for WebAssembly ported to 9.4
  (`scripts/x2t/patches/`), and checks it against the SHA-256 sums pinned
  in `upstream/onlyoffice.json` (`x2t` release `v9.4.0.129+1`). Two builds
  from empty trees gave the same bytes. The release attaches it as
  `x2t.zip` next to `ui.zip` (`scripts/fetch-x2t.mjs` downloads and checks
  it, or takes a build made elsewhere with `--dir` or `--from`). The
  documents x2t writes name their application `ONLYOFFICE/9.4.0.129`, as
  the Document Server's do.

## [0.1.0] - 2026-10-09

The first version: ONLYOFFICE's editor in filex, in the browser and without
a Document Server - one person editing a document in a folder that is not
encrypted, and saving it as a new version. A filex app for filex 0.55.0 or
later, in English and Turkish.

### Added

- **The editor in place of filex's preview** for `.docx`, `.xlsx`, `.pptx`,
  `.odt`, `.ods` and `.odp`: the app page reads the file through filex's SDK,
  converts it with x2t in a worker, starts ONLYOFFICE's editor in a frame of
  its own package (`ui.frame_package`) and hands it the document as bytes.
  The editor follows filex's language and region and its light or dark
  theme; a file that cannot be saved opens to read; an empty file opens as
  the blank document of its kind.
- **Saving**: the editor's Save (its button, Ctrl+S), filex's Save, and a
  save every ten minutes while there are changes write a new version of the
  file in its own format. filex is told about unsaved changes and asks
  before the person leaves them.
- **Download as**, without a Document Server: the File menu offers what x2t
  writes here (`src/formats.ts`) - docx, dotx, odt, ott, rtf (docm for a
  docm); xlsx, xltx, ods, ots (xlsm); pptx, ppsx, potx, odp, otp (pptm); PDF
  and PDF/A for all three - and filex hands the file to the person
  (`ui.download`). A PDF is made from the pages as the editor laid them out,
  with the fonts it drew them with. Left out because this x2t build cannot
  write them right: txt and csv (every letter outside ASCII is cut to its
  low byte), html, md, epub, fb2 and images.
- **Print**: the document goes to filex as a PDF (`ui.print`, the `ui:print`
  grant) and filex asks the person before it opens the browser's print
  dialog. Without that grant, or on a filex without `ui.print`, the PDF goes
  to the person as a download, and they are told so - a sandboxed frame may
  not open the print dialog itself.
- **New document**: the Document Server's blank docx, xlsx and pptx are in
  the bundle, and filex's New document dialog gets a document, a spreadsheet
  and a presentation row.
- **The editor's settings are kept between openings** in filex's store for
  the app (`state.set`, one value of at most 8 KiB): units, zoom, the ribbon
  folded or not, the "New" hints the person closed. filex keeps deciding the
  theme. The editor's start waits for the kept settings, at most 5 seconds.
- **On a narrow screen** (a frame under 600 px) the editor starts folded:
  the ribbon's tabs only, no rulers, the side panel closed.
- **On a phone** (a frame under 600 px on a touch screen) the document opens
  in ONLYOFFICE's phone app, to read: touch-sized, with its own search,
  navigation, settings, Download (through x2t, as on a computer) and Print.
  ONLYOFFICE's open-source phone apps do not edit, so **"Edit"** under them
  opens the editor, folded, with the document, and **"Reading view"** goes
  back with what was written, saving it first.
- **One person counts one**: the bridge's own participant (which keeps the
  editor sending its changes as it makes them) is in a group the editor is
  configured not to show. "Suggest a feature", which would open ONLYOFFICE's
  site, is off; plugins, macros, chat, the spell checker and help, which
  would reach a Document Server, are off too.
- **The legal notice** ONLYOFFICE's terms ask for, under the editor, in
  English and Turkish: based on ONLYOFFICE Docs by Ascensio System SIA, this
  version may have been modified, the Docs version and source tag, the AGPL
  and this repository at the app's tag (`/tree/v0.1.0`), the trademark line.
  The editor's own About is not touched.
- **The bridge that stands in for the Document Server** (`src/bridge.ts`,
  answering the editor as `DocsCoServer.js` of Docs 9.4 does), the Document
  Server's lock rules and the spreadsheet's lock recalculation
  (`src/locks.ts`), a socket.io stand-in for the editor's
  `socket.io.min.js`, the session's log for one person (`src/session.ts`)
  and a driver for x2t built to WebAssembly - moved here from filex (its
  commit 45e7bab7) with their history and their unit tests.
- **The editor bundle**, built by `scripts/extract-editor.sh` from
  ONLYOFFICE's official Document Server image, pinned by digest in
  `upstream/onlyoffice.json` (ONLYOFFICE Docs 9.4.0, build 9.4.0.129): the
  fonts generated from ONLYOFFICE's core-fonts, the document, spreadsheet
  and presentation editors with their phone apps, every page's inline
  scripts moved into files, an in-memory storage stand-in loaded first in
  every page. `upstream/editor.lock.json` records every file's SHA-256 and a
  build that differs from it fails.
- **x2t**: CryptPad's WebAssembly build `v9.3.2+3` (AGPL-3.0-or-later),
  pinned in `upstream/onlyoffice.json` by its SHA-512 and its files'
  SHA-256, fetched and checked by `scripts/fetch-x2t.mjs`.
- **The release bundle**, `ui.zip`, built by `npm run build`: 2,633 files,
  323.4 MiB unpacked, 98.2 MiB zipped (102,979,682 bytes), SHA-256
  `61a1a9db840c8ab0adad07760f190796ababecbff0fda0fe8c7c8aa0d6986ef6`, the
  value in `filex-app.json`. It is reproducible: two complete builds, from
  the image to the zip, gave the same bytes.
- **The manifest** (`filex-app.json`, `office-editor`, `filex >=0.55.0`):
  the permissions `files:read` and `files:write`, and the interface's
  `ui.package_fetch`, `ui.frame_package`, `ui.connect_blob`, `ui.download`,
  `ui.print`, `unsafe-eval` and `wasm-unsafe-eval`, each with its reason in
  English and Turkish.
- **A weekly upstream watch** (GitHub Actions, `scripts/upstream-watch.mjs`)
  that compares the pin with ONLYOFFICE's newest release and opens one issue
  per newer version, saying how to rebuild.
- **Tests**: unit tests in Node (vitest) for all of the above, `npm run
  test:x2t` (a docx, an xlsx and a pptx with Turkish text through the real
  x2t and back), and `npm run e2e`, the bundle served the way filex 0.55
  serves an app and measured in Chromium, Firefox and WebKit, on a computer
  and on a phone.
- **NOTICE**: the licensing, what is based on ONLYOFFICE and every change
  made to its files, with the dates, the legal notice, the trademark line.
  The project is licensed **AGPL-3.0-or-later**; `src/locks.ts`, a modified
  version of ONLYOFFICE Docs, is AGPL-3.0-only. "ONLYOFFICE" is Ascensio
  System SIA's trademark and appears only to say what the app is based on,
  never as the name of the repository or of the app.
