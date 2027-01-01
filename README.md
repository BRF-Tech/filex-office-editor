# filex-office-editor

The office editor app for [filex](https://github.com/BRF-Tech/filex), based
on ONLYOFFICE Docs: ONLYOFFICE's editor in the browser, **without a Document
Server**. Word, Excel and PowerPoint documents (and their OpenDocument kin)
open in the editor in place of filex's preview, and saving writes a new
version of the file. Nothing of the editor runs on the server: its files come
from the app's package and the document is converted in the browser.

**No Document Server is needed** - not to edit office documents, not to
edit them together and, with filex 0.57, not for what filex itself does
with an office file **on the server**. This app is all it takes: several
people can edit one document at the same time, each in their own browser,
through filex's relay ([Editing together](#editing-together)), and since
0.4.0 the app brings filex an office engine for the server - the
conversions apps ask for and office thumbnails, without a browser: x2t
built for WASI and the editor's own layout (sdkjs) in QuickJS, all of it
WebAssembly, page for page as the Document Server makes them
([The app on a server](#the-app-on-a-server)). filex keeps its Document
Server support, and it is optional: an instance that has one can stay
connected to it.

It goes further with filex 0.56: documents **inside encrypted folders**,
decrypted in the browser, edited there and encrypted again before they are
saved, so no server ever reads them ([In an encrypted folder](#in-an-encrypted-folder),
since 0.2.0) - and edited together there too (since 0.3.0).

![A Word document open in the Office editor inside filex](docs/screenshots/editing.png)

More of it in filex, as the app store shows it:
[a spreadsheet in filex's dark theme](docs/screenshots/spreadsheet-dark.png),
[a presentation](docs/screenshots/presentation.png),
[Print, which filex asks about first](docs/screenshots/print.png),
[New document's six rows](docs/screenshots/new-document.png), and on a phone
[reading](docs/screenshots/phone-reading.png) and
[editing](docs/screenshots/phone-editing.png), and
[the notice behind "About this editor"](docs/screenshots/about.png) -
ONLYOFFICE Docs 10.0 in filex 0.59: this app's 0.5.2, taken 2026-11-11
(the notice: 0.5.3, the same day; Print and New document: 0.5.0,
2026-11-08, the same since).

> **ONLYOFFICE.** This app is based on ONLYOFFICE Docs by Ascensio System
> SIA, the original developer of the editor it runs, and this version may
> have been modified. The ONLYOFFICE code it carries or builds on is
> Copyright © Ascensio System SIA and licensed under the GNU Affero General
> Public License version 3, with the additional terms of its section 7 (see
> [License](#license) and [NOTICE](NOTICE)).
>
> ONLYOFFICE® and ONLYOFFICE Docs™ are registered trademarks or trademarks
> of Ascensio System SIA. This project is not affiliated with, endorsed by
> or sponsored by Ascensio System SIA. The names appear here only to say
> what the app is based on, never as the name of the repository or of the
> app (in filex it is the "Office editor").

> **Status: 0.5.7**, for filex 0.57 or later: ONLYOFFICE Docs **10.0.0**
> (build 10.0.0.169) - the editor files, x2t (`v10.0.0.169+1`) and the
> office engine. On the server, filex runs the app's office engine
> (`engine.zip`) for the conversions apps ask for and for office
> thumbnails, without a browser and without a Document Server ([The app on
> a server](#the-app-on-a-server)). In the browser, every kind a Document
> Server edits for filex opens in the editor - doc, xls, ppt, rtf, csv, the
> templates, the macro-enabled and the flat OpenDocument kinds
> (`src/kinds.ts`) - and a format x2t cannot write is saved beside the file
> as OOXML; a csv keeps its delimiter and encoding, a password-protected
> document opens with its password and stays protected, spelling is
> checked with the dictionaries of filex's languages (43 more an
> administrator adds with one click), macros run after the editor's
> question, and a document somebody changed while it was open gets a
> conflict copy ([docs/PARITY.md](docs/PARITY.md)). Several people edit one
> document together through filex's relay, with the Document Server's lock
> rules, and a person who may only read follows it live
> ([Editing together](#editing-together)); in an encrypted folder or a
> vault filex decrypts the document for the editor in the person's browser
> and encrypts the save, and no server reads it
> ([In an encrypted folder](#in-an-encrypted-folder)). Download as and
> Print go through filex (csv in every code page of the editor's list); the
> editor's settings are kept; New document gets six rows; on a phone the
> document opens in ONLYOFFICE's phone view to read, with "Edit". Its x2t
> is this project's own build ([x2t, the converter](#x2t-the-converter)).
> Measured for 0.5.0 and 0.5.1: the unit tests, x2t's round trips with the
> pinned build, the server's Go tests with the real modules, the run in
> three browsers ([Measured in the browsers](#measured-in-the-browsers)) and
> every release file built twice to the same bytes - by `scripts/release.sh
> prepare`, then by `publish` from the signed tag in a fresh clone - with x2t
> from two machines, one of them from an empty tree
> ([Building a release](#building-a-release)); in a real filex, 0.4.0's
> measurement ([Measured in filex 0.57](#measured-in-filex-057)) and
> 0.3.1's in encrypted folders ([Measured in filex 0.56](#measured-in-filex-056)).
> On filex 0.56, install 0.3.1; on filex 0.55, 0.1.1: each refuses the
> manifests after its own.

| | |
|---|---|
| Based on | ONLYOFFICE Docs 10.0.0 (build 10.0.0.169; releases 0.1.0 to 0.4.0: 9.4.0, build 9.4.0.129) by Ascensio System SIA: the editor's files (web-apps, sdkjs, fonts) from the official Document Server image, pinned by digest in [`upstream/onlyoffice.json`](upstream/onlyoffice.json); the converter, x2t, built by this project from ONLYOFFICE core at the same tag (`scripts/x2t/`, pinned under `x2t` in the same file; 0.1.0 carried CryptPad's build) - see [NOTICE](NOTICE) |
| filex | 0.5.0 to 0.5.7 and 0.4.0: **0.57.0** or later (`"filex": ">=0.57.0"`; the office engine, the manifest's `engines.office` block, granted as `office-engine`; the dictionaries an administrator adds, `ui.extras`; file.save's `beside`, `csv` and `conflict`, FileInfo's `text_dialect`, `session.editor_lang`). What 0.5.6 does over a lost connection, before a new folder key and in the phone's reading view needs filex **0.76.0** in part ([Editing together](#editing-together)); on an earlier one those parts are as in 0.5.5. filex 0.56 refuses it: there, 0.3.1 (and 0.2.0, 0.3.0: **0.56.0** or later; editing together, the `co_edit` block, granted as `files:co-edit`; encrypted folders, the `encrypted_folders` block, granted as `files:e2e-plaintext`). filex 0.55 refuses a manifest with a block it does not know: there, 0.1.1 (**0.55.0** or later) |
| Release | **0.5.7** (tag `v0.5.7`): `ui.zip`, 121.0 MiB, SHA-256 `a52564dddb6d4c00621cd1d04825aec252c09d560baeba0ed82db57261fe2c75`; `engine.zip`, the office engine filex runs on the server, 14.7 MiB, SHA-256 `72a5901d70411bdb974952d11825781a3a9998be9ff9a294b9d2691fbebc9741`; `dictionaries.json` and its 159 `dict-*` files, the dictionaries of 43 languages for an administrator to add; `x2t.zip`, the converter alone ([Installing](#installing), [Building a release](#building-a-release)) |
| License | **AGPL-3.0-or-later** ([LICENSE](LICENSE)); one file, `src/locks.ts`, AGPL-3.0-only ([NOTICE](NOTICE)) |

## Installing

Nothing else to set up: **no ONLYOFFICE Document Server**, for editing alone
or together, nor, with filex 0.57, for conversions and office thumbnails on
the server. In filex 0.57.0 or later, as an administrator: **Admin →
Plugins → Apps → Install an app → GitHub repository**,
`BRF-Tech/filex-office-editor`, tag `v0.5.7` (in filex 0.56, `v0.3.1`; in
filex 0.55, `v0.1.1`). filex reads `filex-app.json` at that tag, downloads
the release's `ui.zip` and `engine.zip` and refuses each unless its SHA-256
is the one the manifest names.
The review lists what the app asks for: `files:read` and `files:write` (the
file it was opened with, and its new versions), `files:e2e-plaintext` (the
documents of encrypted folders the person opens with it, handed over in the
clear by the person's browser), and what its interface is
allowed - its own package, frames of its own package, `blob:` addresses it
made, the script-policy exceptions ONLYOFFICE's editor and x2t need
(`ui:eval`, `ui:wasm-eval`), handing the person a file (`ui:download`) and
a PDF to print (`ui:print`), the 45 kinds it opens and the six rows it
adds to New document - `files:co-edit` (several people editing a
document together through filex's relay; filex seals what they share, the
app holds no key) and `office-engine` (filex runs the app's converter and
page layout on the server, in a process of its own, with the documents it
hands them and nothing else). A store that lists the app installs the same
release through the same review. On a server that downloads nothing, the
install takes the release's files as an upload: `filex-app.json`, `ui.zip`
and `engine.zip` (`POST /api/admin/app-plugins`, the parts `manifest`,
`ui` and `engine`).

Once installed, every kind a Document Server edits for filex opens in the
editor - `.docx`, `.xlsx`, `.pptx`, the OpenDocument kinds, `.doc`, `.xls`,
`.ppt`, `.rtf`, `.csv`, the templates and the macro-enabled kinds...
(`src/kinds.ts`) - and **New → New document** offers a document, a
spreadsheet and a presentation, as OOXML and as OpenDocument, under Apps.
A format x2t cannot write is saved beside the file as OOXML, spelling is
checked with the dictionaries of filex's languages, password-protected
documents open and macros run after the editor's question
([docs/PARITY.md](docs/PARITY.md)). The app's **Dictionaries** section in
filex lists the other 43 languages of the release and installs one with a
click, each file checked against the release's SHA-256. filex compiles the
office engine once after the install, in the background (a few minutes;
**Default apps → Office engine** says "Being prepared"), and then sends it
its conversions and office thumbnails - by default before a Document
Server it is connected to ([The app on a server](#the-app-on-a-server)).

## What it is for

- **filex without a Document Server.** filex edits office documents through
  an ONLYOFFICE Document Server it is connected to. An instance without one
  installs this app and edits them in the browser instead - alone, or, with
  filex 0.56, together with others
  ([Editing together](#editing-together)). With filex 0.57 the app's
  office engine does what filex itself did through a Document Server on
  the server - the conversions apps ask for and office thumbnails
  (0.4.0, [The app on a server](#the-app-on-a-server)) - so an instance
  can delete its Document Server container. A Document Server stays
  optional: an instance can keep one connected, after the app's engine or
  before it (filex's Default apps, Office engine).
- **Encrypted folders** (0.2.0, filex 0.56,
  [In an encrypted folder](#in-an-encrypted-folder)). A Document Server
  reads the document it edits, so filex never offers it in an encrypted
  folder: there a document opens read-only. With this app the document
  stays a docx, xlsx or pptx encrypted in the folder, and only the browsers
  of the people editing it hold it in the clear: filex 0.56 hands an app the
  plaintext of a file in an unlocked encrypted folder
  (`files:e2e-plaintext`); filex 0.55 refuses every app at the door of an
  encrypted file.

## How it works

ONLYOFFICE's editor is a browser program. A Document Server gives it two
things: its files, and a socket.io connection over which the editor sends
its changes, asks for locks and hears about the other people. It also
converts the document (x2t) into the editor's own format before the editor
opens it, and back when it is saved.

This app gives the editor all of that in the browser:

- **The editor's files** come from the app's own package. The build takes
  them from ONLYOFFICE's official Document Server image, at the version and
  digest pinned in `upstream/onlyoffice.json`, and leaves them as ONLYOFFICE
  ships them except where the app has to: the socket.io client is replaced
  by a stand-in (`src/shim.ts`) and inline scripts move into files. NOTICE
  lists every file changed, with the date.
- **The "server"** is a bridge in the editor's frame (`src/bridge.ts`). It
  answers every message the way the Document Server does (Docs 9.4,
  `DocsCoServer.js`); whatever the other people need - a batch of changes, a
  lock request, a released lock - goes into the session's log. With one
  person (`src/session.ts`, what 0.1.0 runs) the log stays in the page.
  Editing together (filex 0.56, `src/relay-session.ts` and
  `src/app/together.ts`), filex seals each entry and sends it through its
  relay, which puts the sealed entries in one order without reading them,
  and every editor's bridge applies the same entries in the same order with
  the Document Server's lock rules (`src/locks.ts`), so the first request
  for a paragraph or a range wins everywhere.
- **The conversion** runs in the browser: x2t, ONLYOFFICE's converter,
  compiled to WebAssembly, in a worker (`src/x2t.ts` drives it). What
  filex itself converts on the server, and its office thumbnails, run in
  the app's office engine with filex 0.57
  ([The app on a server](#the-app-on-a-server)).

```
filex page (keys, network)        the app: two sandboxed pages (this repository)
+---------------------------+port +-------------------------------------------+
| reads and saves the file  |<--->| app page (index.html): x2t in a worker,   |
| (decrypts and encrypts    |     |   api.js, saving, the legal notice        |
|  it in encrypted folders; |     |      | port (bytes, never addresses)      |
|  seals and opens the log  |     |      v                                    |
|  entries, editing         |     | editor page: ONLYOFFICE's editor as it    |
|  together)                |     |   ships; in socket.io's place the bridge  |
+-------------+-------------+     |   and the session                         |
              | sealed only       +-------------------------------------------+
              v
+---------------------------+
| filex relay (editing      |   no Document Server: nothing reads
| together): order, lease,  |   the document, its changes, its
| sealed log, sealed blobs  |   images or its conversion
+---------------------------+
```

The app never holds a key and never touches the network: filex hands it the
document and seals what it sends. filex never runs the editor's code. In
0.1.0 the left column is the plain one - filex reads and saves a file that
is not encrypted, and there is no relay. Editing together (filex 0.56) adds
the relay for a file that is not encrypted: filex seals the entries with a
session key of its own there; in an encrypted folder the key is the
folder's.

This is the model [CryptPad](https://github.com/cryptpad/cryptpad) uses for
its office documents, measured against a Document Server 9.4 before it was
designed: the editor's unchanged files, with only the socket.io file
replaced, opened a document converted in the browser; two tabs edited it
together and ended with byte-identical documents; the result went back to
docx with its formatting and its Turkish characters, and the Document Server
received no document, no change and no connection. Two things differ from
CryptPad on purpose: the lock and save rules are the Document Server's (not
a stand-in that always answers "nobody is saving"), and the file stays a
docx, xlsx or pptx - the session's log is temporary.

The design in full - keys, the order, the lease, saving, what the server
sees - is filex's
[E2E-OFFICE.md](https://github.com/BRF-Tech/filex/blob/main/docs/E2E-OFFICE.md).

## Editing together

With filex 0.56 or later and the `files:co-edit` grant, a document opened in
the editor joins its **session** in filex: everyone who has it open in the
editor edits the same document, sees the others in the editor's list of
people, their cursors and their locks, and their changes as they make them -
the editor's own "fast" co-editing, as with a Document Server, but with the
"server" in each browser and filex's relay between them. Nobody sets
anything up, and there is no Document Server.

How it runs (`src/app/together.ts` on the app page, `src/relay-session.ts`
on the editor page, `src/coedit.ts` for what both derive from the log):

- **Joining.** The app page joins (`coedit.join`) before the editor is
  configured: the editor's user id is the member's (`filex-person-<id>-`,
  every member's differs, `coedit.ts editorIdOf`). The person who starts the
  session puts exactly the bytes they opened as its **base**
  (`coedit.blob.put('base')`); everybody after them opens the base
  (`coedit.blob.get`), never the file - the file may already hold a save of
  the session, and the log applies to the base.
- **The log.** filex hands every member the same entries in the same order
  (`coedit.entry`), each one checked by filex (its seal, its place, its
  writer's counter). The app page hands them to the editor page in that
  order, and the editor page's session hands them to the bridge - the
  bridge cannot tell this session from the one-person one. A member's own
  changes, lock requests and releases come back from the log with their
  place, like everybody else's; the bridge starts (answers the editor's
  auth, with every change so far) once it has read its own join and the log
  as far as filex handed it over - which includes the changes filex kept in
  this browser from an earlier opening (a lost connection, a closed tab) and
  sent when the session was joined: they open with the document.
- **The lease.** Changes go into the log only from the one member that holds
  filex's changes lease, and the lease goes only to a member that has seen
  every change - the Document Server's save lock, kept by the relay.
- **Images.** An image a person inserts goes to the session as a blob
  (`m.<its name>`) before the change that shows it is appended; another
  member's app page fetches it before handing that change over (a few tries
  while the upload may still be under way), and the editor page registers it
  under its `media/` name, where the editor looks for it.
- **Saving** (the policy of filex task #189, the same for every member
  because every member folds the same log): while there are unsaved changes,
  a version every ten minutes, written by the **saver** - the writer who
  joined first and is still in; **Save** (the editor's, Ctrl+S, filex's)
  saves at once, by whoever pressed it; the **last writer to leave** saves
  what is not saved yet. A save says how far into the log it reaches
  (`file.save` with `through`), and filex writes that into the log, so
  everybody's "unsaved" follows it. filex is told "unsaved changes" only by
  the last writer: while somebody else who may write is in, closing leaves
  nothing behind, and filex does not ask.
- **Following along.** A person who may only read the document joins as a
  watcher (filex answers `canEdit: false`): the editor opens it to read and
  shows the others' changes as they land - ONLYOFFICE's live viewer, which
  the bridge turns on in its license answer for a reader in a session
  (`liveViewerSupport`); the bridge sends nothing that writes, and filex
  would refuse it. filex does not let a watcher start a session (its
  starter chooses the base): with nobody editing, the document opens as it
  is.
- **On a phone** the reading view follows too (filex 0.76), also for a person
  who may write: it joins with `watch: true`, so nobody leaves the saving to
  a page that never saves. With nobody editing it opens the last save and
  looks for a session every 15 seconds. "Edit" joins as a writer, "Reading
  view" saves and follows again ([On a phone](#on-a-phone)).
- **A lost connection.** The editor stays open and the person goes on
  typing; the app says that what they type is not shared yet. filex drops a
  member whose page was unreachable for 45 s (`coedit.dropped` `gone`): the
  app joins again (`resume`), reads what the others wrote, and only then
  sends what waited - so a change that was placed and only its answer was
  lost is recognised in the log, not sent a second time. The bridge owns the
  repeat: ONLYOFFICE sends a batch again by itself after a minute without an
  answer (`reSave`), which put the same letters into the document twice. If
  others wrote while a sent batch was still on its way, the batch goes on top
  and the document is opened again from the log at a quiet moment.
  Closing without a connection hands the unsent changes to filex, which keeps
  them in this browser (sealed in an encrypted folder) and offers them at the
  next opening (needs filex 0.76). What a crashed or killed tab had typed
  without a connection is lost: until the editor could send it, it is only in
  the editor.
- **A new folder key, a permission taken back** (filex 0.76). Before a
  folder's key changes, the app saves; then the session ends, filex asks for
  the new password and the editor goes on in the new session. A person who
  may no longer change the file is told so, and the editor stops.
- **When an entry
  does not check out** (`broken`), editing together stops for this person:
  the session is left and the document opens again alone, as it was last
  saved, and they are told.
- **An opening that fails** (x2t stops on the document, it does not finish
  in time, the editor's script does not load) stays failed, says why and
  ends the editor, as alone - and leaves the session it joined, so nobody
  waits on a member whose editor never started.
- **Alone, as before**, wherever filex offers no editing together: an older
  filex (`unknown_method`), no `files:co-edit` grant, a vault, a document
  nobody is editing opened by a person who may only read it. In an
  end-to-end encrypted
  folder (filex 0.56, the `encrypted_folders` grant) the session is the
  same, its key sealed with the folder key in the members' browsers.

The e2e harness has a stand-in for filex 0.56's relay
(`e2e/harness/relay.mjs`), and `npm run e2e` opens one document in two
browser contexts - two people - and a third that may only read it, in each
browser
([Measured in the browsers](#measured-in-the-browsers)).

## What filex provides

The half of the protocol filex owns is MIT and lives in filex: the relay
(`backend/internal/e2eoffice`), the session keys and the log reader
(`packages/core/src/lib/e2eoffice.ts`), who saves when
(`e2eofficeSave.ts`). Running the app needs platform features filex 0.55
added for it (0.1.0 uses them); encrypted folders and editing together need
filex 0.56's, and 0.4.0 - the office engine, saving beside, csv, the
dictionaries - filex 0.57's.

| The app needs | filex 0.55 | Used by |
|---|---|---|
| ONLYOFFICE's `DocsAPI.DocEditor` opens the editor page in a frame of its own | `ui.frame_package` → permission `ui:frame-package`: frames from the app's own package only, in the same sandbox | 0.1.0 |
| The editor page may be framed by the app page | a package page carries no `frame-ancestors` (⚠ measured in Chromium before 0.55: `*` never matches an opaque origin, and the editor page was refused) | 0.1.0 |
| The editor loads the document from a `blob:` address | `ui.connect_blob` → `ui:connect-blob`: `connect-src` adds `blob:` | 0.1.0 |
| The plaintext of a document in an encrypted folder | not given in 0.55: every door an app reaches a file through refuses an encrypted one (`403 encrypted`), and the file's row says how it is encrypted (`encrypted: "folder"`, `"vault"`, `"file"`). **filex 0.56:** the manifest's `encrypted_folders: {"open": true}` → the derived permission `files:e2e-plaintext` (a stern sentence in the review): the person's browser decrypts the document for the app (`FileInfo.plaintext`) and encrypts the save, written only over the file as it was opened | 0.2.0 ([In an encrypted folder](#in-an-encrypted-folder)) |
| Editing together | filex 0.55: the SDK's `coedit.*` methods are defined, and answer `unavailable`. **filex 0.56:** they are answered through filex's relay (its routes and WebSocket, its tables, the sealed blob store), with the permission `files:co-edit` | 0.3.0 ([Editing together](#editing-together)); on filex 0.55 the app edits alone |
| The office engine on the server (the conversions apps ask for, office thumbnails) | filex 0.56 sends them to a Document Server. **filex 0.57:** the manifest's `engines.office` (`engine.zip`, by its SHA-256) → the derived permission `office-engine`; filex compiles it after the install and runs it in a process of its own (`filex office-engine`), the editor's scripts and fonts read from the installed bundle | 0.4.0 ([The app on a server](#the-app-on-a-server)) |
| Saving a format x2t cannot write beside the file, a csv in its own dialect, a conflict copy | **filex 0.57:** file.save's `beside`, `csv` and `conflict: 'copy'`, FileInfo's `text_dialect` - the rules filex applies to a Document Server's save | 0.4.0 ([docs/PARITY.md](docs/PARITY.md) A4, A5, A9) |
| The language fixed for editors | **filex 0.57:** `session.editor_lang` | 0.4.0 |
| Dictionaries an administrator adds | **filex 0.57:** `ui.extras` (the kind `dictionaries`, a catalog pinned by SHA-256, its files served under the package's `extra/dictionaries/`); the app's Dictionaries section installs a language of the catalog with one click | 0.4.0 |
| `localStorage` (the editor keeps settings there) | an opaque frame has none; reading it throws | in the app: an in-memory stand-in loaded first in every page (`scripts/editor/storage.js`) - **measured in Chromium, Firefox and WebKit**: none of them gives the sandboxed pages storage, the stand-in takes its place in both pages and the editor's settings land in it ([Measured in the browsers](#measured-in-the-browsers)) |
| The editor's settings from one opening to the next | `state.get` / `state.set`: a small store per person and app, in the person's preferences (8 KiB a value, 16 KiB an app, enforced by the server since 0.54) | used as it is: the app keeps the editor's settings under one key (`src/settings.ts`) |
| Download as | `ui.download` (`ui:download`): filex hands the person a file, on a gesture or after asking | used as it is |
| Print (a sandboxed frame without `allow-modals` may not open the browser's print dialog: measured, in the app's frame `window.print()` does nothing in Chromium - "Ignored call to 'print()'. The document is sandboxed, and the 'allow-modals' keyword is not set" - nor in Firefox) | `ui.print` in the manifest → permission `ui:print`: the app hands filex a PDF (`ui.print {name, data, mime}`), filex asks the person every time, and its own print page (`/_print/`, a frame of a `blob:` PDF) opens the print dialog on their Allow | 0.1.0; without the grant, or on a filex that does not have it (`unknown_method`, `unavailable`), the app hands the PDF over as a download and says so |
| No inline scripts | `script-src` is the package only | 0.1.0: the build moves web-apps' inline scripts into files ([The editor bundle](#the-editor-bundle)) |
| A large package (0.5.0: 114.9 MiB zipped with x2t, the phone apps, the dictionaries of filex's languages and the macro editor, 2,804 files, 347.6 MiB unpacked, 55.8 MiB for `x2t.wasm`; 0.4.0: 119.9 MiB; 0.1.0: 98.2 MiB) | 128 MiB zipped, 512 MiB unpacked, 20,000 files, 64 MiB a file; served uncompressed | a later filex: serving the package's files compressed (`Content-Encoding`), cached by version |

## What is in this repository

| File | What it does |
|---|---|
| `src/bridge.ts` | `OfficeBridge`: answers the editor's Document Server protocol (license, auth, authChanges, documentOpen, getLock, isSaveLock, saveChanges, unLockDocument, cursor, forceSaveStart) and turns what has to be shared into entries of the session's log; applies the log's entries, in order, to its changes, locks and participants |
| `src/locks.ts` | The Document Server's lock rules (text, spreadsheet, presentation) and the spreadsheet's lock recalculation after inserted or deleted rows and columns, kept as Docs 9.4 has them (unchanged in 10.0) |
| `src/shim.ts` | A `socket.io` stand-in: the editor's socket is plugged into the bridge |
| `src/session.ts` | `LocalSession`: the session's log for one person, in the editor page, with the relay's rules (one order, changes only under the lease, the lease only for a member that has seen every change) |
| `src/relay-session.ts` | `RelaySession`: the session when the document is edited together (filex 0.56), in the editor page - LocalSession's place in front of the bridge, the log filex's, through the app page; images go to the session before the change that shows them |
| `src/coedit.ts` | Editing together: filex's entries and members in the bridge's words, the inserted images a change needs, and who saves (the saver, the last writer, the ten-minute version) |
| `src/x2t.ts` | Drives x2t (WebAssembly) to turn a docx/xlsx/pptx (or odt/ods/odp) into the editor's format and back, and to write the editor's document in another format (Download as, PDF) |
| `src/formats.ts` | What Download as and Print can make here: the formats x2t writes, by the editor's file type, the encodings it writes a txt or csv in, and what was measured to be left out |
| `src/settings.ts` | Which of the editor's settings are kept between openings, and how they fit in filex's store |
| `src/protocol.ts` | The messages and numbers both sides use |
| `src/app/` | The app page (`index.html`'s script): filex's SDK, x2t's worker client, the editor's configuration (`config.ts`: the editor, folded or not, or the phone app), saving, the switch between the phone app and the editor, the legal notice behind "About this editor" (`about.ts`, [The app](#the-app)); editing together: `coedit-client.ts` (filex's `coedit.*`) and `together.ts` (the session, the base, the log to the editor page) |
| `src/frame/` | The editor page's script, served in place of `web-apps/vendor/socketio/socket.io.min.js`: the shim, the bridge and the session, Download as and Print (`export.ts`), the storage watcher (`storage.ts`), the phone app's wait for the kept settings (`hold.ts`), and the few things the editor needs under filex's sandbox ([The app](#the-app)); `sdk.ts` and `requests.ts` find what 10.0's renamed sdkjs no longer names, or take part at the editor's own requests (its font files, an image upload) |
| `src/frame-protocol.ts`, `src/origin.ts` | What the two pages say to each other; the editor's messages under opaque origins |
| `src/worker/x2t-worker.ts` | The converter's worker: loads x2t and converts one document at a time; when x2t stops it says so once, with why, and converts nothing more - the app page's client (`src/app/x2t-client.ts`) then starts a new one, and ends one that does not finish in time ([When x2t stops](#when-x2t-stops)) |
| `app/` | The app page itself: `index.html` and `filex/app.css` |
| `scripts/build-app.mjs` | Builds the app's bundle, `dist/ui/` and `dist/ui.zip`, from the editor files (checked against the lock), x2t (checked against the pin) and the app ([The app](#the-app)) |
| `e2e/` | The browser measurement: a stand-in for filex 0.55 that serves the bundle the way filex serves an app (`e2e/harness/`, with `relay.mjs`, a stand-in for filex 0.56's co-editing relay), and the run in Chromium, Firefox and WebKit (`e2e/run.mjs`) ([Measured in the browsers](#measured-in-the-browsers)) |
| `upstream/onlyoffice.json` | The one place the upstream versions are pinned: the ONLYOFFICE Docs release the editor files are taken from (version, build, image tag and digest, source tag, the date it was pinned) and, under `x2t`, the converter build (release, address, SHA-512, each file's SHA-256) |
| `upstream/editor.lock.json` | What the editor bundle built from that release holds: every file with its SHA-256 and size, what was left out and why, what was changed and why, the zip's size and SHA-256 |
| `scripts/extract-editor.sh` | Builds the editor bundle from the pinned image ([The editor bundle](#the-editor-bundle)); `scripts/editor/` holds its steps: `in-image.sh` (in the image), `rules.mjs` (what is kept, filex's limits), `html.mjs` (no inline code), `storage.js` (the storage stand-in), `bundle.mjs`, `fontnames.mjs`, `config.mjs` |
| `scripts/x2t/` | Builds x2t from ONLYOFFICE core at the editor's tag ([x2t, the converter](#x2t-the-converter)): `build.sh` (the host's side, docker only), `Dockerfile` (the toolchain), `steps.sh` (the build, in its container), `patches/` (the changes to core), `main1.cpp` and `pre-js.js` (x2t's entry for the page) |
| `scripts/fetch-x2t.mjs` | Puts an x2t build made elsewhere in `dist/x2t/` (`--dir`, `--from`), checked against the pin, or downloads the release's `x2t.zip` the pin names; `--pack` writes that zip |
| `scripts/pack-engine.mjs`, `scripts/engine-ds-files.sh` | `engine.zip`, the office engine a release attaches for filex 0.57 (`x2t-server.wasm`, `layout-host.wasm`, the layout's scripts, each checked against its pin), and the two Document Server scripts it takes from the pinned image ([Building a release](#building-a-release)) |
| `scripts/ds-dictionaries.sh`, `scripts/pack-dictionaries.mjs` | The dictionaries a release publishes (the 43 languages of the image the bundle does not carry) and their catalog, `dictionaries.json`, which the manifest pins (`ui.extras`) |
| `scripts/lib/zip.mjs` | A reproducible zip writer and a reader, on `node:zlib` alone |
| `scripts/upstream-watch.mjs` | The weekly check against ONLYOFFICE's newest release ([Keeping up with ONLYOFFICE](#keeping-up-with-onlyoffice)) |
| `scripts/release.sh`, `scripts/release-pins.mjs` | A release in one command: `prepare` builds and pins the release files, `publish` builds them again from the signed tag, holds each to its pin and publishes the GitHub Release with every asset checked ([Building a release](#building-a-release)) |
| `tests/` | Unit tests for all of the above (vitest, in Node); `tests/x2t-wasm.test.ts` runs the real x2t build |
| `server/` | The app on a server, in Go with wazero ([The app on a server](#the-app-on-a-server)): `x2t/` runs the server build of x2t, `layout/` lays a document out into pages with sdkjs in QuickJS (`worker.js` plays the Document Server's doctrenderer), `cmd/` the measurement commands (`x2t-run`, `office-convert`, `wasi-run`); Go tests of its own (`cd server && go test ./...`) |
| `scripts/x2t/server/` | What the server build of x2t adds to the page's: file calls over WASI (`wasi-fs.c`) and the module's own indirect calls for setjmp/longjmp (`dyncalls.py`) |
| `docs/` | [PARITY.md](docs/PARITY.md): what a Document Server gives filex, row by row, against this app; [SERVER.md](docs/SERVER.md): the server build, the layout without a browser, the measurements |
| `filex-app.json` | The app's manifest: what filex installs ([Installing](#installing)); `tests/app-bundle.test.ts` holds it to filex 0.57's fields and permissions |

```bash
npm install
npm test              # vitest run (the x2t round trips are skipped without the build)
npm run typecheck     # tsc
npm run x2t:build     # bash scripts/x2t/build.sh: x2t from ONLYOFFICE core (needs docker, about 20 minutes);
                      #   --server adds x2t-server.wasm, the build a server runs (docs/SERVER.md)
npm run test:x2t      # the x2t in dist/x2t (checked against the pin), then its round trips
npm run editor        # bash scripts/extract-editor.sh: the editor bundle (needs docker)
npm run build         # node scripts/build-app.mjs: the app's bundle, dist/ui.zip
npm run e2e           # node e2e/run.mjs: the bundle in Chromium, Firefox and WebKit
node scripts/editor/scan-modules.mjs   # dist/editor: modules that use another without declaring it
node e2e/late-modules.mjs              # the bundle with the editors' modules arriving in the worst order
node e2e/paste.mjs                     # pasting from another page: formatting, pictures, hostile HTML
```

## The editor bundle

`bash scripts/extract-editor.sh` builds the editor part of the app's
bundle - `dist/editor/`, `dist/editor.zip` and `dist/editor.lock.json` -
from ONLYOFFICE's official Document Server image, pulled by the digest in
`upstream/onlyoffice.json`. It needs bash and docker, nothing else, and runs
in three containers, none of them with network access after the pull:

1. **In the image** (`scripts/editor/in-image.sh`), as a throwaway
   container that never starts the server: it does what the image does on
   its first start - the font list (`AllFonts.js`), the web fonts, the font
   and theme thumbnails, the presentation themes - from ONLYOFFICE's own
   [core-fonts](https://github.com/ONLYOFFICE/core-fonts), and copies the
   editor's files out. The system fonts are not used: the image carries
   Microsoft's core fonts, whose license does not allow handing them on;
   core-fonts has the metric-compatible stand-ins (Liberation for Arial,
   Times New Roman and Courier New, Carlito for Calibri, Caladea for
   Cambria).
2. **The bundle** (`scripts/editor/bundle.mjs`, in a Node image pinned by
   its digest) keeps what the three editors need (`scripts/editor/rules.mjs`):
   web-apps' document, spreadsheet and presentation editors - each with its
   phone app (`mobile`, see [On a phone](#on-a-phone)) - sdkjs, the
   fonts, ONLYOFFICE's license files. It leaves out the help pages (533 MiB),
   the PDF and Visio editors and engines, the embedded and forms
   apps, the macro editor's Internet Explorer build, example page and
   TypeScript declarations (the macro editor itself stays: macros run), the
   server's script snapshots, the theme sources, the asm.js builds for
   browsers without WebAssembly, the large CJK fonts (a fallback for
   Chinese and Japanese stays, and two families for [Korean](#korean)) and pre-compressed copies; of the dictionaries, those of filex's
   interface languages are copied (en_US, tr_TR, de_DE, es_ES, fr_FR, ar -
   18.4 MB zipped, their `.aff` and `.dic` as `.txt`), and a release
   publishes the other 43 for an administrator to add
   ([Building a release](#building-a-release)). Every HTML page loses its
   inline code (`scripts/editor/html.mjs`, below).
3. **The checks**: every file is one filex serves (its extension, a clean
   path, no two names that differ only in case), no HTML page holds inline
   code, and the zip is within filex's limits for an app's bundle. Then the
   lock file is compared with the committed `upstream/editor.lock.json`; a
   difference fails the build, and `--update` writes it.

The build is **reproducible**: two complete runs, from the image to the
zip, gave the same `editor.zip` (the first measurement, SHA-256
`e8f8b2e1...0404771`; the lock file records the current one). The image is
pulled by digest, the generators give the same bytes every time, and the
zip is written sorted, with one date and no extra fields, by
`scripts/lib/zip.mjs` in the pinned Node image (deflate's bytes depend on
the zlib that makes them).

Measured with ONLYOFFICE Docs 10.0.0 (build 10.0.0.169), on an x86-64 PC
(WSL2) and an x86-64 Linux machine, the same `editor.zip` on both (about
two and five minutes, most of it the font and theme generators); 9.4.0's
numbers, where they differ, in brackets. 10.0's sdkjs is minified much
further (property renaming, [The app](#the-app)): its six scripts are a
third of 9.4's.

| Part | Files | Unpacked (MiB) | Zipped (MiB) |
|---|---:|---:|---:|
| Web fonts (generated from core-fonts; 157, 38.5 and 19.4 before the Korean ones) | 160 | 51.0 | 25.5 |
| sdkjs `sdk-all.js` + `sdk-all-min.js` (word, cell, slide) | 6 | 31.5 (94.7) | 8.5 (15.7) |
| Presentation themes (36) | 144 | 20.7 | 13.8 |
| sdkjs images (font and theme thumbnails, cursors, icons) | 217 | 14.0 | 11.9 |
| web-apps: the three editors, common, vendor, the interface templates | 979 (969) | 35.2 (34.9) | 10.0 |
| web-apps locales (46 languages, three editors) | 138 | 44.3 (43.8) | 8.4 (8.3) |
| sdkjs common (font, zlib, hash, spell engines; SmartArt; charts) | 170 | 16.2 (16.3) | 3.4 |
| Licenses, notices, `filex/`, the three blank documents | 80 (79) | 0.4 | 0.1 |
| The three phone apps (`web-apps/apps/*/mobile`, with their pages' moved inline scripts) | 742 (743) | 23.2 (22.9) | 5.6 (5.5) |
| The dictionaries of filex's six interface languages (`.aff`, `.dic`, `hyph_` patterns, their licences) | 46 | 52.0 | 17.6 |
| The macro editor (`web-apps/vendor/monaco`) | 117 | 15.3 | 3.3 |
| **The editor bundle** | **2,799** (2,786) | **304.0** (353.5) | **108.6** (109.4) |
| **The app's bundle** (`ui.zip` with the Korean fonts: with x2t, 56.0 MiB unpacked, and the app; 0.5.0's to 0.5.4's was 114.9 MiB, 0.4.0's was 119.9 MiB, 0.3.1's, 0.3.0's, 0.2.0's and 0.1.1's 98.3 MiB, 0.1.0's 98.2 MiB) | **2,809** (2,796) | **360.2** (391.9) | **121.0** (119.9) |

filex's limits are 128 MiB zipped, 512 MiB unpacked, 20,000 files and
64 MiB a file; the largest files are `x2t.wasm` (55.8 MiB; 38.1 MiB in
0.4.0), the Turkish dictionary (`tr_TR.dic`, 34.5 MiB) and
`sdkjs/cell/sdk-all.js` (10.0 MiB; 30.9 MiB with 9.4). The editor part is
113.9 MB in 2,799 files (9.4's: 114.7 MB in 2,786), within the 120 MB
and 3,000 files the build aims for (`BUDGET`, `scripts/editor/rules.mjs`;
what grows next goes to the files an administrator adds) - filex's limits
are what refuse.

#### Korean

Until 0.5.4 the bundle's only Korean font was the fallback, Droid Sans
Fallback, which has 3 of the 11,172 Hangul syllables: Korean text was empty
boxes in the editor and blank in PDFs, prints and thumbnails. From 0.5.5
the bundle carries NanumGothic (regular and bold) and NanumMyeongjo, from
core-fonts, under the SIL Open Font License 1.1, each pinned by its SHA-256
(`KOREAN_FILES`, `scripts/editor/rules.mjs`):

- NanumGothic draws the Hangul of any text whose own font has none.
- The Korean fonts a document names, by the English or the Korean name, have
  a bundled one in their place (`KOREAN_FONTS`). Batang, Gungsuh and other
  serif ones: NanumMyeongjo. Malgun Gothic, Gulim, Dotum and other
  sans-serif ones: Open Sans, with NanumGothic for the Hangul - NanumGothic
  has no ğ, ş or İ, and would leave a Turkish word in two fonts. Widths are
  close to the real fonts', not the same, so a line may break elsewhere than
  in Word.
- Text that names no Korean font changes in nothing but its Hangul:
  `scripts/editor/fontlist.mjs` takes the font of every other character from
  a list generated without the Korean ones, so Chinese and Japanese text
  keeps its shapes. sdkjs also finds a font by a name that contains the one
  asked for, so no name in the list may contain another font's ("Noto Sans
  KR" would catch "Noto Sans"), nor begin it ("Ami R", "Amiri").
- Not covered in full: Hanja in the serif fonts come from Droid Sans
  Fallback, accented Latin letters in them from Open Sans, and old Hangul
  (Jamo outside today's syllables) has few glyphs.

Measured 2026-12-25 on a GitHub-hosted runner against 0.5.4, in Chromium
and on the server's engine: documents, workbooks and presentations naming
eight Korean fonts (or none), with syllables, both kinds of Jamo and Hanja,
are drawn and their PDFs hold the text (ko.docx: 6 syllables before, 1,464
after). Turkish and German in Malgun Gothic and Gulim is drawn whole, each
word in Open Sans alone, as before; in Batang the letters NanumMyeongjo
lacks (ğ, ş, İ, ö, ü, ...) stand out from the rest of their word and its ı
and ß are set wide, where 0.5.4 drew the word in one sans-serif font. The
PDFs of the Turkish, Arabic, Hebrew, Chinese and Japanese documents that
name no Korean font are the same size, text and pixels, their thumbnails
(and the browser's screenshots, taken of all but the Hebrew ones) the same
bytes, and 520 other font names (sdkjs's dictionary and common ones, plain
"Noto Sans" and "Noto Serif" among them) find the font they found.

Two corrections came from the browser measurement (2026-10-08):

- **The interface templates are not built into the apps.** The editor
  pages load 93 of them while they run (RequireJS's `text!`
  `.../template/ParagraphSettings.template`) and stopped with "HTTP status:
  404" without them. filex serves no `.template` file, so they are carried
  as `.template.txt` and the editor page's script asks for that name
  (`src/frame/text.ts`, through the text plugin's own `createXhr` setting).
- **The per-theme thumbnails are never asked for** (396 files at 11
  scales): opening a presentation and its Design tab fetches one sprite,
  `sdkjs/common/Images/themes_thumbnail.png`, and no code in web-apps or
  sdkjs names the per-theme files. They are left out.

**What the bundle changes in ONLYOFFICE's files**, every change listed in
the lock file (`changed`, `added`) and in the bundle itself
(`editor/filex/CHANGES.txt`):

- **Inline code moves into files.** filex serves an app's pages without
  `'unsafe-inline'`, so an inline `<script>` would not run. Each one (the
  three editors' pages have ten each) moves byte for byte into a file next
  to its page - `index.inline-1.js` ... - loaded from the same place, so
  the order and `document.write` stay as they were. The one inline handler
  web-apps uses, a stylesheet loaded as `media="print"` and switched to
  `all` on load, becomes a plain `media="all"` stylesheet. Any other inline
  code (a handler, a `javascript:` address) stops the build.
- **One line of `api.js` is left out** (`scripts/editor/rules.mjs`,
  `EDITS`): `createIframe()` gives the editor's iframe an empty inline
  `onmousewheel` handler, "for Safari on Mac". filex's policy refuses it in
  every deployment - Chromium reported the violation on each opening - and
  an empty handler does nothing where it runs; wheel scrolling over the
  document measured the same without it (WebKit 27.2, Chromium 158). An
  edit names its line by a pattern that must match exactly once, so a
  release that moves it stops the build. The browser run fails on any
  Content Security Policy violation in the app's pages.
- **Modules declare what they load after** (`UNDECLARED` and `EDITS`,
  `scripts/editor/rules.mjs`). The editors load about 190 scripts one by
  one, and nine used another while loading without naming it in `define()`:
  when that one arrived later the editor stopped, and the page stayed at
  "Opening ..." (0.5.4 and before: ColorPaletteExt without BaseView, 3 of 60
  openings of a presentation). Another 13 add to `Common.Views` or
  `Common.Controllers` and counted on another module to have made it; each
  editor's `app.js` now makes both first. `scripts/editor/scan-modules.mjs`
  finds such uses (run it on a new ONLYOFFICE release), and
  `e2e/late-modules.mjs` holds each such module back until all others are in
  and opens a document, then shuffles the order.
- **The font list** (`sdkjs/common/AllFonts.js`) uses the Korean fonts for
  Korean alone ([Korean](#korean)).
- **The storage stand-in** (`filex/storage.js`) is the first script of
  every page: in filex's sandboxed frame the browser refuses
  `localStorage`, where the editor keeps its settings; the page gets an
  in-memory one instead. It also takes `navigator.serviceWorker` away where
  reading it throws (Chromium, in a sandboxed page): ONLYOFFICE's phone
  apps read it while Framework7 starts, and the throw stopped them before
  anything showed (measured 2026-10-08); the editors ask
  `'serviceWorker' in navigator` first and now go on without one.
- `web-apps/apps/api/documents/api.js` is `api.js.tpl`, as the Document
  Server's first start makes it, with the cache tag left as a placeholder so
  the editor's paths are not rewritten; ONLYOFFICE's `.license` files, the
  interface templates and the dictionaries' files get a `.txt` extension,
  and the Document Server's
  three blank documents (`document-templates/new/default/new.docx` ...,
  what filex's New menu copies) a `.bin` one, so filex serves them. Their
  content is unchanged.
- `core-fonts-licenses/` carries each font family's license files and, in
  `FONTS.txt`, the copyright and license each font states in its own name
  table (several families ship without a license file).

The app's build ([The app](#the-app)) then makes one more change, and only
in the app's bundle: `web-apps/vendor/socketio/socket.io.min.js`, ONLYOFFICE's
copy of the socket.io client, is replaced by the editor page's script, and
an empty `themes.json` (the Document Server's list of custom themes, which
the editor asks for on every opening) and an empty `plugins.json` (the
phone apps ask for it) are added. `editor/filex/CHANGES.txt` in the bundle
says so, and dates the changes 2026-10-16.

## x2t, the converter

x2t is ONLYOFFICE's converter: a Document Server runs it as a program to
turn a docx, xlsx or pptx into the editor's format and back, and to write
the other formats of Download as. Here it is the same program, from
ONLYOFFICE core, compiled to WebAssembly and run in a worker (`src/x2t.ts`
drives it). It is **this project's own build, from ONLYOFFICE core at the
editor files' tag** - `v10.0.0.169`, commit `76af764f` - released here as
**`v10.0.0.169+1`** (0.4.0: `v9.4.0.129+4`, from core `v9.4.0.129`) and
pinned under `x2t` in
[`upstream/onlyoffice.json`](upstream/onlyoffice.json): how it is built,
every source by its commit, and the SHA-256 of `x2t.js` and `x2t.wasm`.
Release 0.1.0 carried CryptPad's build
([onlyoffice-x2t-wasm](https://github.com/cryptpad/onlyoffice-x2t-wasm)
`v9.3.2+3`, whose core came from Euro-Office's copy of ONLYOFFICE core at
9.3.2).

### Building it

```bash
bash scripts/x2t/build.sh     # or: npm run x2t:build - needs bash and docker only
#   --cpus N --memory SIZE    the build container's share (default 8 and 16g)
#   --work DIR                the build tree (default .x2t-build/, about 4.5 GB)
#   --out DIR                 where x2t.js and x2t.wasm go (default dist/x2t)
#   --server                  the server build too, x2t-server.wasm (docs/SERVER.md)
#   --diag                    a page build with names and checks, to find where x2t stops
```

`build.sh` builds the toolchain image (`scripts/x2t/Dockerfile`:
emscripten's own image, `emscripten/emsdk:4.0.11`, pinned by digest, with
qmake and autotools from Ubuntu's snapshot of 2026-10-01, so the same
packages come every time) and runs the build in a container of it
(`scripts/x2t/steps.sh`) with the CPUs and memory it is given. It then
checks the two files against the sums pinned in `upstream/onlyoffice.json`
and puts them in `dist/x2t/`; a build that gives other bytes fails and
says so. Every step leaves a stamp, so a build that stopped goes on from
where it stopped; an empty `--work` builds everything. In the container:

1. every source is fetched by the commit pinned in `x2t.build.sources` -
   ONLYOFFICE core and build_tools at `v10.0.0.169`, hyphen, OpenSSL
   1.1.1f (its headers only) - and Boost 1.84.0 by its tarball's SHA-256;
   core's own fetch scripts bring the rest of its third-party code
   (harfbuzz, brotli, gumbo, katana, md4c, the iWork readers and, from
   10.0, libxml2, which up to 9.4 was in core's tree), each at the commit
   it names;
2. the patches in `scripts/x2t/patches/` are applied to core (below);
3. Boost's date_time and regex and emscripten's ICU port are compiled, and
   ICU's conversion tables written as an object (below);
4. the 28 libraries x2t links - core's qmake projects, from
   UnicodeConverter and the kernel to the OOXML, Microsoft binary, ODF,
   RTF, txt, PDF, HTML, EPUB, XPS, DjVu, iWork and HWP readers and writers -
   are built one after another with `emcc -Os` and CryptPad's flags;
5. x2t is linked: `main1` exported (the page calls it with the path of a
   `params.xml`, as the Document Server calls x2t), `ccall` and the
   in-memory file system, CryptPad's `pre-js.js`. The documents it writes
   name their application `ONLYOFFICE/10.0.0.169`, as the Document Server's
   do (CryptPad's build wrote `ONLYOFFICE/2.5.565.0`).

The recipe is CryptPad's - its Dockerfile and `embuild.sh` at commit
`7debf5e6` (`v9.3.2+3`) - carried over to 9.4 and then 10.0, with the
libraries built in one container instead of a Docker stage each. CryptPad's
`v9.3.2+4` (commit `17bd0351`, 2026-11-03) was read for this release and
changes nothing here: podman support in its build script, an ATTRIBUTION
file (its tree is based on Euro-Office's copy of ONLYOFFICE core, now said
in [NOTICE](NOTICE) too), and UnicodeConverter built with `DISABLE_ICU` for
its issue 2432 (an exported PDF's links pointed at the file itself: x2t
runs a link's address through ICU's SASLprep, which fails without its data,
and writes `/URI ()`). This build keeps ICU, for its conversion tables
(below), which `DISABLE_ICU` would take away, and carries SASLprep's data
with them: a PDF of a document with a link keeps the link's address (0.4.0's
did not; measured on the server's conversion, `office-convert` on a docx
with a link, 2026-11-08). The patches, each saying what it changes and why:

- `01-cryptpad-wasm.patch`: CryptPad's changes to ONLYOFFICE core for
  WebAssembly - its `core/` at tag `v9.3.0+0` against core `v9.3.0.140`,
  the commit it was pulled from - applied to `v9.4.0.129` three-way, and
  that to `v10.0.0.169` three-way (10.0 changed three places it touches:
  doctrenderer.pri's drawingfile block and x2t's memory limit are
  commented out as before, X2tConverter.pri keeps 10.0's block for macOS
  and iOS). Kept:
  the build files of the libraries (emscripten's ICU instead of core's, no
  second zlib, no library linked into another twice, the text shaper on),
  doctrenderer without a JavaScript engine (CryptPad's stand-ins), two
  functions of HtmlFile2 renamed, no FB2 converter, no memory limit,
  `pdf.bin` read from beside the document. Left out, as 9.4 does not need
  them: CryptPad's older copy of `Common/base.pri`, a binary reader moved
  into its header, boost_regex unlinked (it is built here), a list of
  headers, a renamed test file.
- `02-wasm-link-flags.patch`: two linker flags emscripten's linker does not
  know, and no HEIF pictures (libheif is not built for WebAssembly).
- `03-unicode-utf32.patch`: the Turkish letters of a txt or csv
  ([below](#txt-and-csv)).
- `04-starmath.patch`: ONLYOFFICE's StarMath converter linked. CryptPad's
  build leaves it out, and the ODF reader converts every formula LibreOffice
  writes with it: an odt, ods or odp with a formula stopped the module
  ("Aborted(missing function: ...CStarMathConverter...)", measured on
  CryptPad's `v9.3.2+3`, the x2t of release 0.1.0). Now the formula comes in
  as OOXML math.
- `05-frame-anchor.patch`: a frame's anchor (`text:anchor-type`) is read
  from the frame whether or not it has a graphic style. The ODF reader read
  it only from inside the style's block, so a frame without
  `draw:style-name` - valid OpenDocument, written by producers other than
  LibreOffice - lost its anchor and became a floating shape at the top left
  of the page's margin: a formula "as-char" at the end of a sentence was
  drawn in front of it (#220, measured on `v9.4.0.129+1`). LibreOffice gives
  every frame a style (a formula's has the parent "Formula"), and its files
  kept their place.
- `06-svg-css-namespace.patch`: the SVG engine's copy of ONLYOFFICE's CSS
  calculator gets a namespace of its own. Core builds the calculator into
  two libraries - the graphics library (for SVG) and HtmlFile2 (with
  `CSS_CALCULATOR_WITH_XHTML`, which lays its classes out differently:
  `NSCSS::CNode` 60 and 64 bytes here, `CCssCalculator_Private` 76 and
  100). Natively each library keeps its own copy; CryptPad's recipe dropped
  graphics' copy so the two would not clash at the link, and in one module
  the SVG engine then ran HtmlFile2's code for the larger layout while
  HtmlFile2 got graphics' `std::vector<NSCSS::CNode>` code for the smaller.
  Every metafile x2t opened wrote past its block: a .doc or docx with an
  EMF or WMF picture did not open, a PDF of a document with SVG pictures
  (and of the Document Server's sample.xlsx) stopped, and HTML to md
  stopped or looped on any HTML - in `v9.4.0.129+2` and CryptPad's builds
  alike ([docs/PARITY.md](docs/PARITY.md) A14, found with `build.sh --diag`).
- `07-doc-word95-upstream.patch` (0.4.0 only; core `v10.0.0.169` carries
  both fixes, and the patch is gone): two of ONLYOFFICE core's own fixes to
  its Word 97-2003 reader, made after `v9.4.0.129` (commits `507f0ae0`,
  "fix bug #82318", and `9848afc4`, "fix bug #82612"), carried back
  unchanged. Core
  read a Word 95 document's paragraph table as Word 97's whenever the file
  says it was saved "complex", and the paragraphs came from the wrong
  places: a 96-page Word 95 document came out as one paragraph with a third
  of its text. With them it comes in as the Document Server reads it - 3,123
  of its 3,124 paragraphs, the same 515,791 characters (measured).
- `08-cximage-png-rows.patch`: the per-pixel loops of CxImage's PNG writer
  and reader for a picture with an alpha channel move, unchanged, out of the
  two functions that call setjmp. Built with emscripten, every call made
  from such a function goes through an `invoke_*` wrapper (a JavaScript
  try/catch in the page, a call out to the host and back on a server), so a
  picture of N pixels made about 2N of them: a .doc with 509 pictures made
  145 million (measured), and 375,000 now - 37 s on a server before, 19 s
  now (the page's x2t in Node 12.5 s, 10 s now; the Document Server 10.4 s),
  the same Editor.bin and pictures.
- `09-wasm-no-network.patch` (`v9.4.0.129+4`): a download or an upload
  ends at once, as one the converter is not allowed to make. x2t fetches
  what a document names elsewhere - a .docx's linked picture, an HTML
  page's `<img>` or style sheet, a picture of a pptx, xlsx, ppt or PDF -
  on a thread of core's file transporter, and waits while that thread
  runs, in a loop of 10 ms sleeps. WebAssembly has no threads: the thread
  never started, nothing ended the wait, and such a document never
  finished - on a server not in 200 s (the same .docx without the link:
  13 ms), the page's x2t in Node not in 40 s; counted on a server, 3
  million calls to the clock in half a second, every one from that loop.
  Under `__EMSCRIPTEN__` the transporter runs the transfer on the
  caller's thread and takes the branch it takes when the process
  environment says `allowNetworkRequest` is false: nothing is fetched, the
  caller gets a download that failed and leaves the picture out (an HTML
  page's picture stays a link to its address, with its alternative text),
  as a Document Server without a network does - its own x2t under
  docker's `--network none` draws the linked .docx's thumbnail as the same
  picture as the .docx without it, and writes an HTML page with a picture
  elsewhere into the same document.xml as this x2t.
- `10-wasm-no-localipc.patch` (`v10.0.0.169+1`): the local IPC core 10.0
  adds to kernel_network (`Common/Network/network.pro`, a loopback
  request-response over asio sockets and `std::thread`) is left out under
  `core_wasm`. Nothing in x2t calls it, WebAssembly here has neither its
  sockets nor its threads, and its asio headers come from
  socket.io-client-cpp, which only build_tools fetches.
- `11-cfloat.patch` (`v10.0.0.169+1`): `<cfloat>` in the spreadsheet
  reader's `SheetData.cpp`, which compares a cell's value with `DBL_MAX`;
  with glibc another header brings it in, with emscripten's libc++ at
  10.0 none does and DocxFormatLib stopped (measured).
- `12-wasm-no-cmap-folder.patch` (`v10.0.0.169+1`): from 10.0
  doctrenderer's `editors.cpp` tells the PDF editor's drawing file its CMap
  folder, a static member of `drawingfile.cpp` - which patch 01 leaves out
  with the JavaScript engine, so x2t's link stopped on
  `CDrawingFile::m_sCMapFolder`. Under `__EMSCRIPTEN__` the call is left
  out: this doctrenderer runs no scripts.

And **ICU's conversion tables** (`v9.4.0.129+3`): emscripten's ICU port
links ICU's empty data stub, so ICU converted only UTF-8, UTF-16, UTF-32 and
ISO-8859-1 - a windows-1254 csv came in as an empty sheet and a Word 95
document without its text. `scripts/x2t/icu-data.py` takes the converter
alias table and the 53 tables core's UnicodeConverter reaches
(`scripts/x2t/icu-converters.txt`: every encoding of its list, by name, and
the code pages it opens by number - windows-125x, ISO-8859-x, KOI8, the DOS
code pages, Shift_JIS, EUC-JP, GBK, GB18030, Big5, the Korean ones, and the
tables those extend) out of the data package of the ICU release the port is
built from (ICU 68.2), and writes them as ICU's data entry point, linked
into both builds in place of the stub. Measured against ICU's whole data:
each of them opens and decodes the same. From `v10.0.0.169+1` the list also
names the data of ICU's SASLprep (`rfc4013.spp` and the NFKC table it runs
on, `nfkc.nrm`): x2t's PDF writer runs each link's address (and a PDF's
password) through it, and without them every link of a PDF x2t wrote had an
empty address. 1,342,064 bytes in all (1,274,128 before).

`bash scripts/x2t/build.sh --diag` also links a page build with function
names, emscripten's assertions and checked memory access (`SAFE_HEAP`) into
`dist/x2t/diag/`, never pinned or shipped: run in Node like the page's (the
round-trip tests take `X2T_DIR`), a trap's stack names the C++ functions.
`SAFE_HEAP` also stops at an unaligned load or store, which WebAssembly
allows and core's Word 97-2003 reader makes (measured: a Word 95 .doc stops
in `COfficeDocFile::LoadFromFile`, "alignment fault", and converts fine
without the check). The release links are stripped of the names (core's
`base.pri` adds `-Wl,-s`), so a trap there names functions by number.

What x2t still does without, as CryptPad's build does: the link lists 86
functions it does not have, and a conversion that reached one would stop
the module - OpenSSL's (signing a document, checking a signature), the
JavaScript engine's (doctrenderer runs none here; html, md and the images,
which need it, end with x2t's error 80, measured, not with a stop) and the
OFD reader's (an OFD package, whatever its name: x2t knows a file by what it
holds). FB2 and HEIF are not built. The app tells the person when x2t
stops, and starts it again for the next conversion ([When x2t
stops](#when-x2t-stops)).

**Measured** (2026-10-10, an x86-64 Linux machine, `--cpus 6 --memory 7g`):
two builds from empty trees, each from a fresh clone, the
second with the toolchain image built again without Docker's cache (another
image id), gave the same `x2t.js` (133,782 bytes, SHA-256 `9f2f65ac...`)
and `x2t.wasm` (38,763,076 bytes, `8f643075...`) of `v9.4.0.129+1`; so did
the build the recipe was written with, resumed from its stamps again and
again. About 20 minutes each - fetching the sources 3 minutes, Boost and
emscripten's ICU 3, the graphics library 4.5, the link 2 - and a 4.5 GB
build tree. `v9.4.0.129+2` (patch 05; 2026-10-10, an x86-64 Linux
machine, `--cpus 6 --memory 7g`): two builds from empty trees gave the
same `x2t.js` (133,782 bytes, SHA-256 `9f2f65ac...`, the same as
`v9.4.0.129+1`'s: only the module changed) and `x2t.wasm` (38,763,027
bytes, `cabaa6e3...`), the sums pinned; 18.6 and 17.4 minutes.
`v9.4.0.129+3` (patches 06 to 08, the ICU data; 2026-10-16, an x86-64
Linux machine, `--cpus 8 --memory 12g --server`): a build from an empty
tree gave the same three files as the tree the fixes were made in, resumed
from its stamps - `x2t.js` (133,983 bytes, `f6551a61...`: patch 08 leaves
the module fewer `invoke_*` imports, so the glue changes too), `x2t.wasm`
(39,972,378 bytes, `a4add9f6...`) and `x2t-server.wasm` (41,427,723 bytes,
`7aacc87f...`), the sums pinned; 45.6 minutes (patches 06 and 07
alone gave `3d2b46ae...` and `ef492165...` from an empty tree too).
`v9.4.0.129+4` (patch 09; 2026-10-16, an x86-64 PC, WSL2,
`--cpus 10 --memory 12g --server`): a build from an empty tree gave the
same three files as the tree of `+3` with the patch applied and its
stamps reset for `kernel_network` and the links - `x2t.js` unchanged
(`f6551a61...`), `x2t.wasm` (39,972,372 bytes, `15e094d1...`) and
`x2t-server.wasm` (41,427,742 bytes, `36474a79...`), the sums pinned;
50.6 minutes. Release 0.4.0 attaches it as `x2t.zip` (10,977,184
bytes, SHA-512 `851d27f1...54fa1766`, pinned under `x2t`).

`v10.0.0.169+1` (core and build_tools `v10.0.0.169`, 2026-11-08): an
x86-64 Linux machine, `--cpus 4 --jobs 4 --memory 12g --server`, from a
tree that started empty that day, and an x86-64 PC (WSL2, `--server`), in
a tree resumed from its stamps through each fix, gave the same three files - `x2t.js` (134,197 bytes, `68296e8d...`),
`x2t.wasm` (58,534,243 bytes, `21eb135e...`) and `x2t-server.wasm`
(62,254,457 bytes, `d394b5c4...`), the sums pinned (the ICU data and the
two links were built again in both trees after the SASLprep data was
added). From the empty tree: the libraries 44 minutes, the links 8 with
binaryen's one-caller inlining capped (`INLINE_CAP` in `steps.sh`;
uncapped, `wasm-opt -Os` was still on the page build after two hours), the
build container 3.5 GiB of memory at most, the tree 5.4 GB. Release 0.5.0
attaches it as `x2t.zip` (12,919,278 bytes, SHA-512
`f47796bb...4c263d884b`, pinned under `x2t`).

### txt and csv

CryptPad's build wrote a txt or csv with **every letter outside ASCII cut
to its low byte** - "Şifreli belge" came out as `^ifreli belge` (Ş is
U+015E, `^` is 0x5E) - so 0.1.0 left both out of Download as. The cause,
measured, is UnicodeConverter, the part of core that writes text in an
encoding: it hands the text (C++ `wchar_t`, UTF-32 on Linux and in
WebAssembly) to ICU with `u_strFromWCS`. ICU knows that `wchar_t` is UTF-32
on Linux, but not on emscripten: there it goes through the C library's
`wcstombs` in the current locale, and in the "C" locale every letter outside
ASCII fails (`U_ILLEGAL_ARGUMENT_ERROR`, measured with a small program
against emscripten 4.0.11's ICU, which converts the same text with
`u_strFromUTF32`). On the failure UnicodeConverter keeps each character's
low byte. `03-unicode-utf32.patch` has it use ICU's UTF-32 functions
wherever `wchar_t` holds more than 16 bits (Windows keeps `u_strFromWCS`).

Download as offers **txt** for a document and **csv** for a workbook again.
Both go through the editor's own dialog (the encoding; for a csv the
delimiter too), and its choice reaches x2t as a Document Server passes it
(`m_nCsvTxtEncoding`, `m_nCsvDelimiter`, `m_nCsvDelimiterChar`). The dialog
lists only what x2t writes right here, measured code page by code page
(`src/formats.ts`, `TEXT_ENCODINGS`):

| | Offered | Not offered, measured |
|---|---|---|
| csv | every code page of the editor's list, as a Document Server's dialog offers them: the Arabic, Baltic, Celtic, Cyrillic, Central European, Chinese, Greek, Hebrew, Japanese, Korean, Nordic, Thai, Turkish, Western European and Vietnamese ones, UTF-7, UTF-8 and UTF-16 (with a byte order mark), UTF-32 (without one) - each measured writing its own script byte for byte | - (up to x2t `v9.4.0.129+2` only the Unicode ones: emscripten's ICU port carries no conversion tables, and windows-1254 came out `^ehir`) |
| txt | UTF-8 | x2t's txt writer writes UTF-8 for any code page but its "Unicode" (50) and "big endian" (51), and those as UTF-16 with the text left out wherever `wchar_t` is 32 bits - ONLYOFFICE's own, not this build's |

An encoding outside the list that reaches the app anyway is refused, and
the person is told. `tests/x2t-wasm.test.ts` writes the Turkish document as
txt and the workbook as csv in each Unicode encoding and with each
delimiter (red on CryptPad's build), and a workbook with a sample of each
code page's own script as csv in that code page, compared byte for byte with
what Python's codec writes (`CSV_SAMPLES`; red up to `v9.4.0.129+2`).

### The round trips

`npm run test:x2t` drives the build with `src/x2t.ts`, in Node, through
three documents built in the test with Turkish text (ğ Ğ ı İ ş Ş ç ö ü): a
Word document with bold and italic runs and a table, a workbook with a
sheet named in Turkish, numbers and a formula, a presentation; and two odts
with a LibreOffice formula at the end of a sentence and between two words,
one with the frame style LibreOffice gives a formula, one without
(`tests/fixtures/office.ts` `odtWithFormula`). Measured on `v9.4.0.129+2`:

| | In | Editor.bin | Back | Same Editor.bin twice | Second save changes |
|---|---:|---:|---:|---|---|
| docx | 1,425 B | 1,612 B (`DOCY;v10`) | 8,811 B | yes | `word/theme/theme1.xml` once, then nothing |
| xlsx | 2,477 B | 1,328 B (`XLSY;v10`) | 6,827 B | not always (below) | nothing |
| pptx | 4,598 B | 2,076 B (`PPTY;v10`) | 10,902 B | yes | nothing |

Every text comes back exactly, with its bold and italic, the table's four
cells, the sheet's name, its numbers and its `SUM` formula; each odt's
formula (`a + b`, MathML with its StarMath annotation) comes back in a docx
as OOXML math (`<m:oMath>`) in the line where its frame is - "Iğdır: a+b",
"Önce a+b sonra metin." - and not as a floating shape (Editor.bin 1,515 B
either way; without the style `v9.4.0.129+1` made both formulas shapes at
the top left of the margin). Each conversion
takes 12-40 ms; the module starts in about 180 ms. The first save adds what
x2t always writes (styles, settings, a theme, document properties); from
the second save on, opening and saving again changes nothing. As in
CryptPad's build, the **workbook's Editor.bin is not byte-for-byte the
same** from one conversion to the next - x2t writes a block of it from
memory it never cleared (609 bytes differed between two conversions of one
workbook here) - while the workbook made from any of them is the same. The
test checks the workbooks, not those bytes; editing together does not
depend on it either (everyone opens the one sealed Editor.bin its first
editor made).

**Download as** (`src/formats.ts`, `x2tExport`): from the editor's document
the same test writes every format the app offers, each as its own type
(x2t needs the type, `m_nFormatTo`: by the file name alone it writes a
plain docx for a .dotx), with the Turkish text whole - docx, docm, dotx,
odt, ott, rtf, txt; xlsx, xlsm, xltx, ods, ots, csv; pptx, pptm, potx,
ppsx, odp, otp, in 4-51 ms each. PDF is made in the browser from the pages
as the editor lays them out (its renderer's drawing, `pdf.bin` beside the
document) and the fonts it drew them with: x2t has no layout of its own,
and without them it writes nothing. Left out, measured again on this
build: html, md, mht, fb2 and the images (jpg, png), which need the
Document Server's renderer; and epub, which stops the module.

### When x2t stops

x2t can stop - emscripten's `abort()`, for a document that needs one of the
functions the build leaves out (an OFD package under a .docx name does,
measured), or a trap, or the stack or the memory running out - and the
module cannot be used again. The worker (`src/worker/x2t-worker.ts`) says
so once, with why in a line (`x2tStopReason` in `src/x2t.ts`, the C++ name
made readable: "missing function: COFDFile::COFDFile"), and converts
nothing more. The page (`src/app/x2t-client.ts`) fails what waits, ends
the worker and starts a new one for the next conversion, so a save after a
Download as that stopped x2t still converts; a conversion that does not
finish in time (a minute, and five seconds more per MiB) and a worker that
dies (its `error` or `messageerror`) are handled the same way. The person
reads it in their language: "The document could not be opened: the
converter stopped on this document (missing function: COFDFile::COFDFile)",
"Belge açılamadı: dönüştürücü bu belgede durdu (...)"; a save or a Download
as says it in filex's toast.

Measured (2026-10-10, #220): the abort reaches the worker the same way in
Chromium, Firefox and WebKit - `Module.onAbort`, then a
`WebAssembly.RuntimeError` out of `ccall`. What looked like Chromium
hanging on a document 0.1.0's x2t stopped on ([Measured in filex
0.55](#measured-in-filex-055)) was the page's phase (`data-fx-phase`): the
error was on the screen, but the editor, loading beside the conversion,
said it was ready after the conversion had failed and took the page out of
"failed" - x2t is ready before the editor in Chromium nearly always, in
Firefox often - so anything watching the phase waited for an opening that
had ended, and the editor went on loading behind the message. "failed" now
stays until the editor is started again, and an opening that failed ends
the editor. `npm run e2e` opens such a document in each browser
(`stops.docx`) and reads the page six seconds after it failed: still
"failed", the Turkish message, no editor (red on the 0.1.1 bundle in all
three browsers, green now).

## The app

`npm run build` (`node scripts/build-app.mjs`) makes the bundle filex
installs, `dist/ui.zip` (and the tree, `dist/ui/`): the editor files from
`dist/editor/`, each checked against `upstream/editor.lock.json`; x2t from
`dist/x2t/`, checked against the pin; this project's three scripts, bundled
with esbuild (pinned in `package-lock.json`); the app page; `LICENSE` and
`NOTICE`. It checks filex's limits, that the app page has no inline code
and that every file `filex-app.json` names is in it.

### Building a release

**One command does all of what follows** (from 0.5.0), with no person in
it - `scripts/release.sh`:

```bash
bash scripts/release.sh prepare 0.5.0 [--x2t DIR]
#   in this checkout: every release file built into dist/ and pinned for the
#   version (filex-app.json ui.bundle, engines.office, the dictionaries'
#   catalog; upstream/onlyoffice.json x2t's url and SHA-512), then checked.
#   Then, outside the script: commit, a signed tag v0.5.0, push both.
bash scripts/release.sh publish 0.5.0 [--x2t DIR] [--work DIR] [--dry-run]
#   a fresh clone of the tag: every file built again and held to the tag's
#   pins - one mismatch and it stops, with nothing on GitHub - then a draft
#   GitHub Release (title "filex-office-editor 0.5.0", the CHANGELOG
#   section as its notes), the 163 assets uploaded, every asset read back
#   at the SHA-256 of the file built, and only then the release published.
```

`--x2t DIR` takes `x2t.js`, `x2t.wasm` and `x2t-server.wasm` from a build
made elsewhere (checked against the pins like the rest) instead of building
x2t again (`X2T_BUILD_ARGS` passes `build.sh` its options, as `--cpus 4
--jobs 4 --memory 12g`). The script never signs: the tag must be there,
annotated, signed, on GitHub at the same object, and verify (`git
verify-tag`; `--skip-tag-verify` on a machine without the signer's public
key, the signature still required). publish needs `GH_TOKEN` with
`contents: write` (or a logged-in `gh`, whose token it uses; it is never
printed), bash, git, docker, curl and python3. The pins and the checks are
`scripts/release-pins.mjs` (`write`, `check`, `assets`, `notes`;
`tests/release-pins.test.ts`). 0.4.0 and the releases before it were
uploaded by hand; 0.5.0 is the first published by the script.

**On a GitHub-hosted runner** (4 vCPUs, 16 GB, about 14 GB of free disk),
measured for 0.5.0 on a Linux machine with the same share: x2t from an
empty tree with `--cpus 4 --jobs 4 --memory 12g --server` took 52 minutes
(the libraries 44, the two links 8), its container 3.5 GiB of memory at
most, its tree 5.4 GB and the toolchain image 3.5 GB - a runner holds that.
The whole release in one job does not fit its disk: x2t's 9 GB, the
Document Server image's 3.1 GB and the release files' 1.3 GB, and
Playwright's image (3.6 GB) for the browser run. So x2t is built in a job
of its own and handed on with `--x2t DIR` (its three files, 121 MB), and
the browser run is a job of its own too.

The steps, one by one: a release's `ui.zip` is built from its tag with docker alone, every step
pinned - the Document Server image and the Node image by digest, the npm
packages by `package-lock.json`, x2t by its hashes - so anyone can make the
same bytes and compare them with `ui.bundle.sha256` in `filex-app.json`:

```bash
git clone --branch v0.5.0 https://github.com/BRF-Tech/filex-office-editor
cd filex-office-editor
bash scripts/extract-editor.sh        # the editor files, checked against upstream/editor.lock.json
docker run --rm -v "$PWD:/src" -w /src \
  docker.io/library/node:22.23.4-bookworm-slim@sha256:5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d \
  sh -c 'npm ci && node scripts/fetch-x2t.mjs && node scripts/build-app.mjs'
sha256sum dist/ui.zip                 # the value in filex-app.json
```

`fetch-x2t.mjs` takes x2t from the release's `x2t.zip`, checked by the
SHA-512 and the two SHA-256 sums in `upstream/onlyoffice.json`. To make x2t
too rather than take it, run `bash scripts/x2t/build.sh` first (about 20
minutes, [x2t, the converter](#x2t-the-converter)): it puts the same two
files in `dist/x2t/`, and `fetch-x2t.mjs` then finds them in place. The
release's `x2t.zip` is `node scripts/fetch-x2t.mjs --pack dist/x2t.zip`,
run in the same Node image.

From 0.4.0 a release attaches **`engine.zip`** too - the office engine filex
runs on the server without a browser (filex 0.57's `engines.office`,
[docs/SERVER.md](docs/SERVER.md) "How filex runs it"): `x2t-server.wasm`,
`layout-host.wasm` and the page layout's scripts, every file checked
against `upstream/onlyoffice.json` (`x2t.files`, `engine.files`):

```bash
bash scripts/x2t/build.sh --server    # dist/x2t/, the page's x2t and x2t-server.wasm
bash server/layout/host/build.sh      # dist/layout/layout-host.wasm (wasi-sdk by its digest)
bash scripts/engine-ds-files.sh       # dist/layout/fonts_ie.js, xregexp-all-min.js, from the pinned image
docker run --rm -v "$PWD:/src" -w /src <the Node image above> node scripts/pack-engine.mjs --manifest
```

`pack-engine.mjs` writes `dist/engine.zip` the way the bundle is written
(the same bytes in the pinned Node image and under Node 22.22 elsewhere,
measured: 13,615,254 bytes) and, with `--manifest`, its SHA-256 into
`filex-app.json` (`engines.office.sha256`; the url names the release by
`{tag}`).

And the **dictionaries** of every language the bundle does not carry (43 of
the image's 49, 174 MB), for filex 0.57 to install with one click
(`ui.extras` in `filex-app.json`; filex's docs/APP-PLUGINS-API.md, "Files an
administrator adds to an app"):

```bash
bash scripts/ds-dictionaries.sh             # dist/ds-dictionaries/, the image's dictionaries/ by its digest
node scripts/pack-dictionaries.mjs --manifest
```

`pack-dictionaries.mjs` writes `dist/dictionaries/`: each language's
Hunspell files and hyphenation patterns unchanged (`dict-pl_PL.aff`,
`dict-pl_PL.dic`, `dict-hyph_pl_PL.dic`), its licence and notice files one
after another (`dict-pl_PL.LICENSE.txt`), and `dictionaries.json`, the
catalog (`filex-extras/1`: one item a language, each file with the path the
editor reads it from under the package's `extra/dictionaries/`, its address
beside the catalog, size and SHA-256). The release attaches all of them;
`--manifest` writes the catalog's SHA-256 into `ui.extras.dictionaries`.
The same image gives the same files and catalog (no dates, no compression;
measured: 0.4.0's `1fce1671...`, 37,522 bytes, from Docs 9.4; 0.5.0's
`d2abe58e...`, 37,523 bytes, from Docs 10.0 - the same Hunspell and
hyphenation files, each licence file one byte longer, as it names the
release it comes from).

Measured for 0.5.5 (2026-12-25, a GitHub-hosted runner): `bash
scripts/release.sh prepare 0.5.5 --x2t DIR` with x2t's three files taken
from 0.5.4's own `x2t.zip` and `engine.zip` (at the pinned sums), 2 minutes
with the Document Server image already there: `ui.zip` 126,867,969 bytes,
2,809 files, SHA-256
`9e096c40f1a90f176e694d4e0cd776faabfe1ea8d525e5b66a03b5e0338d2612`;
`engine.zip`, with quickjs-ng 0.19.0, 15,446,697 bytes; `x2t.zip`, the
dictionaries and their catalog the same bytes as 0.5.4's.

Measured for 0.5.4 (2026-12-04, an x86-64 Linux machine): `bash
scripts/release.sh prepare 0.5.4 --x2t DIR` with x2t's three files taken
from an earlier release's own `x2t.zip` and `engine.zip` (at the pinned
sums), 9 minutes, the Document Server image pulled again: `ui.zip`
120,445,321 bytes, 2,804 files, SHA-256
`261d403c25081819fc29388528977b5d045a7e4d452fa7bcdb8114dd375d79a6`;
`x2t.zip`, `engine.zip`, the dictionaries and their catalog the same bytes
as 0.5.1's.

Measured for 0.5.1 (2026-11-08, the same machine): `bash scripts/release.sh
prepare 0.5.1 --x2t DIR` with x2t's three files taken from 0.5.0's own
`x2t.zip` and `engine.zip` (at the pinned sums), 4.3 minutes: `ui.zip`
120,440,087 bytes, SHA-256
`27e7234975c41f88c57bc7ac3948ddb8fab5276e2075ad25fe78ead128fe2dc7`;
`x2t.zip`, `engine.zip`, the dictionaries and their catalog the same bytes
as 0.5.0's.

Measured for 0.5.0 (2026-11-08, an x86-64 Linux machine): `bash
scripts/release.sh prepare 0.5.0 --x2t DIR` in a fresh clone of the
release's version commit, with the PC's x2t (its three files at the pinned
sums, [x2t, the converter](#x2t-the-converter)), building
`layout-host.wasm`, the image's files, the editor files and the
dictionaries again: `ui.zip` 120,439,888 bytes, 2,804 files, SHA-256
`c0e94a12c5e7e476fdee0c9a1c065597a03b8fdd7a2d18255d18a0c6a9dca4f1`;
`x2t.zip` 12,919,278 bytes, SHA-512 `f47796bb...4c263d884b`; `engine.zip`
15,441,434 bytes, SHA-256 `164dc7d2...4d0b6b`; the 159 dictionary files
and their catalog (`d2abe58e...`); `editor.zip` the same as the lock file
(`283b3a1b...`, the same as the PC's and the same machine's earlier that
day): 7.7 minutes, the clone and its files 1.5 GB. `layout-host.wasm`
came out at its pin on both machines (`f461115f...`). Then, after the
signed tag, `bash scripts/release.sh publish 0.5.0 --x2t DIR
--skip-tag-verify` on the same machine (which has no copy of the signer's
key) built every file again from `v0.5.0` in a fresh clone, with this
machine's own x2t (from the tree that started empty): all 163 at their
pins, uploaded, read back on GitHub at the SHA-256 of the files built, and
the release published - 10.3 minutes, 4 of them the build.

Measured for 0.4.0 (2026-10-16, an x86-64 PC, WSL2 with docker-ce): two
complete builds in two fresh clones of the release commit, from the image
to the last file, each taking x2t `v9.4.0.129+4` (its three files at the
pinned sums, one clone from the tree the patch was made in, the other
from the build from an empty tree, [x2t, the converter](#x2t-the-converter))
and building `layout-host.wasm` again, gave the same `ui.zip` -
125,771,178 bytes, 2,796 files, SHA-256
`ef36750f8234290d7aad071a60508c31bc61d33a190fc5bcda15b14f295dd94c` - the
same `x2t.zip` (10,977,184 bytes, SHA-512 `851d27f1...54fa1766`), the same
`engine.zip` (13,615,146 bytes, SHA-256 `a50931b0...a79d6a`) and the same
`editor.zip` as the lock file; six minutes each. The 159 dictionary
files and their catalog (`1fce1671...`) are the ones built before patch
09 the same way, nothing they are made from having changed. filex 0.57's own
checks then passed on them (`wasmplugin.ParseManifest` and `Validate`, the
bundle's index, `checkEngineZip`, the catalog's rules, every dictionary
file at its size and SHA-256): 64 permissions, `office-engine` among them.

Measured again for 0.4.0 on the day of the release (2026-10-28, the same
PC, a fresh clone of the release commit and an empty x2t build tree, 30
minutes for x2t's two builds, 33 from the clone to the last file): the same
three x2t files, the same `ui.zip`, `x2t.zip`, `engine.zip` and
dictionaries catalog, byte for byte - the files the release attaches.

Measured for 0.3.1 (2026-10-10, an x86-64 Linux machine), the same way as
0.2.0: the same `ui.zip` from both builds - 103,098,008 bytes, 2,633
files, SHA-256
`cd3bc0741f97e471ec26d639da65835fccff2605fc255974ecb5f21d2b179baf` - and
0.2.0's `x2t.zip`; three to four minutes each from the image to the zip.

Measured for 0.3.0 (2026-10-10, an x86-64 Linux machine), the same way as
0.2.0: the same `ui.zip` from both builds - 103,097,729 bytes,
2,633 files, SHA-256
`028e24765531f6183bf7527ab2eaf5c7b1b52d78882a7371a69037bbab001c00` - and
0.2.0's `x2t.zip`; three to four minutes each from the image to the zip.

Measured for 0.2.0 (2026-10-10, an x86-64 Linux machine): two complete
builds in two fresh checkouts, from the image to the zip, each taking x2t
`v9.4.0.129+2` from the zip of its two builds
([x2t, the converter](#x2t-the-converter)), gave the same `ui.zip` -
103,090,031 bytes, 2,633 files, SHA-256
`2768d10a6227710f4b9e616da683749fd11e1258eedd7420d78fb9e5e0c0d156` - the
same `x2t.zip` - 10,221,362 bytes, SHA-512 `9bc03d75...46a7fb5c` - and the
same `editor.zip` as the lock file; about five minutes each from the image
to the zip.

Measured for 0.1.1 (2026-10-10, an x86-64 Linux machine): two complete
builds in two fresh checkouts, from the image to the zip, each with its own
build of x2t (the two of [x2t, the converter](#x2t-the-converter)), gave the
same `ui.zip` - 103,087,642 bytes, 2,633 files, SHA-256
`7cd9c42c00e839f6970a7bc55f0fd76c180cb0b9c714d130fbaa911633aea06b` - the
same `x2t.zip` - 10,221,381 bytes, SHA-512 `4a5ba87a...f9f77335` (and so
did `--pack` under Node 22.12 on Windows) - and the same `editor.zip` as
the lock file; about four minutes each from the image to the zip.

Measured for 0.1.0 (2026-10-09, an x86-64 Linux machine): two complete
builds in two fresh checkouts, from the image to the zip, gave the same
`ui.zip` - 102,979,682 bytes, 2,633 files, SHA-256
`61a1a9db840c8ab0adad07760f190796ababecbff0fda0fe8c7c8aa0d6986ef6` - and the
same `editor.zip` as the lock file (`ce74fb00...e3be116`); about two minutes
each. The app's build alone, run again on the final tree, gave the same
bytes in the pinned Node image (22.23.3) and in Playwright's image (Node
24.14.1, the same zlib, 1.3.1-e00f703); deflate's bytes follow the zlib. The release attaches that `ui.zip`; the repository does not carry it.
The bundle names its version in the legal notice (behind "About this
editor" in the corner of the editor), so a release's source is the tag the
notice links to.

Under filex both pages of the app are sandboxed, each an opaque origin of
its own (`sandbox allow-scripts`): neither can reach into the other, a
`blob:` address one makes the other may not read, and neither has storage.

**The app page** (`index.html`, `src/app/`) is what filex opens:

1. It connects to filex with filex's SDK (`@brftech/filex-app-ui`) and reads
   the file. An empty file opens as the blank document of its kind.
2. It starts x2t in a worker - from a `blob:` address whose one line imports
   the worker from the package, the only way an opaque origin may start one
   - and converts the file to the editor's format while the editor loads.
3. It loads ONLYOFFICE's `api.js` from the package and starts
   `DocsAPI.DocEditor`, which frames the editor page. The configuration
   (`src/app/config.ts`) follows filex: the person's language and region,
   filex's light or dark theme (ONLYOFFICE's `theme-white` /
   `theme-night`), a file that cannot be saved opens to read, a frame
   narrower than 600 px starts the editor folded and, on a touch screen,
   opens ONLYOFFICE's phone app instead ([On a phone](#on-a-phone)).
   Everything that
   would reach a Document Server is off: plugins, chat, help, "suggest a
   feature" (macros run after the editor's question, and the spell
   checker has its dictionaries). Download as and Print are on when
   filex can hand a file over (the app's `ui:download` grant).
4. It hands the editor page the converted document over a `MessagePort`,
   as bytes (transferred, not copied).
5. It saves: the editor's Save (its button, Ctrl+S in the editor), filex's
   Save (and Ctrl+S outside the editor, through the SDK), and every ten
   minutes while there are changes. A save asks the editor page for the
   document as the editor holds it (`asc_nativeGetFile`, with its images),
   converts it back to the file's own format with x2t and writes it as a
   new version (`file.save`). filex is told "unsaved changes" while there
   are and asks before the person leaves them.
6. **Download as and Print.** The editor page hands over what the editor
   asked for (below); x2t writes it in the worker - the formats in
   `src/formats.ts`, and PDF from the pages as the editor laid them out
   with the fonts it drew them with - and filex hands the file to the
   person (`ui.download`, named after the document) or prints the PDF
   (`ui.print`, filex 0.55, with the `ui:print` grant: a sandboxed frame may
   not open the browser's print dialog, so filex prints it from its own
   page). Without that grant, or on a filex without `ui.print`, the PDF goes
   to the person as a download, and they are told so.
7. **The editor's settings** (units, zoom, the ribbon folded or not, the
   "New" hints the person closed...) are kept in filex's store for this app
   (`state.set`, under one key, at most 8 KiB, `src/settings.ts`) a moment
   after the editor writes them, and given back at the next opening. The
   theme is not kept: filex decides it.
8. **"About this editor"** (ⓘ, `src/app/about.ts`): a small round button
   in the corner of the editor's frame - bottom left, over the empty foot
   of ONLYOFFICE's left menu above the status bar, in all three editors,
   folded or not; on a phone at the right end of the footer, beside "Edit" -
   there at every opening, in both themes, never hidden and never put away.
   It is the first thing Tab reaches in the app's page; a click, Enter or
   Space opens a panel with the notice ONLYOFFICE's terms ask for, whole:
   based on ONLYOFFICE Docs by Ascensio System SIA, this version may have
   been modified, the Docs version and ONLYOFFICE's source tag, the AGPL and
   the address of this repository at the app's tag, the trademark line.
   Escape or the panel's close button closes it. The address is plain text,
   not a link: filex's sandbox lets the app's page open no tab, so it is
   set apart in a monospace face for the person to select, copy and open
   where they like, and a click on it does nothing (0.5.2 put it on the
   clipboard through filex instead). Until 0.5.1 the notice was a line
   under the editor. The editor's own About is not touched
   ([the panel, open](docs/screenshots/about.png)).

**The editor page** is ONLYOFFICE's, as it ships. Its script
(`src/frame/main.ts`) is served at the address the editor page loads
socket.io from, so it is the editor's socket: the shim, the bridge and, for
one person, the session (`src/session.ts`) - a Document Server answered in
the page. It makes the editor's `blob:` addresses itself, from the bytes it
was handed. It also does what the editor needs under filex's sandbox, each
measured in the browser before it was written:

| What | Why | How |
|---|---|---|
| The two pages hear each other | `api.js` and the editor's Gateway take a message only from the origin of the other's address; a sandboxed page's messages carry the origin `"null"`, so the editor never got its configuration | `src/origin.ts`: a message that comes from the one window it should come from is handed on with the origin they expect (the window is a stronger check than the origin was); everything else is left as it is |
| The interface templates | served as `.template.txt` (above) | `src/frame/text.ts`: the text plugin's `createXhr` setting |
| The spell checker | an opaque origin may not start a worker from an address; the exception came inside the editor's answer to the server's auth and stopped the document from opening | `src/frame/workers.ts`: every worker from the package starts from a `blob:` address; the spell engine's with spell.wasm's place and its dictionaries' addresses - the bundle's `editor/dictionaries/`, or `extra/dictionaries/` for a language an administrator added - and the editor page's hyphenation requests go the same way |
| The presentation themes | the editor loads `sdkjs/slide/themes//themes.js`; nginx merges the two slashes, filex refuses an empty path segment | `src/frame/themes-path.ts`: the editor is given its themes folder without the trailing slash |
| Save while the editor hands over its changes | the editor's Save does nothing while a hand-over runs, and keeps nothing for later (sdkjs `asc_Save`); a Ctrl+S right after typing was lost | `src/frame/save-retry.ts`: the Save is kept until the editor has started it, and asked again when the editor is free; from 10.0 under each key the editor has it by (`asc_Save` and its renamed one, which the editor's own Ctrl+S calls) |
| Writing on without a connection (editing together) | the editor puts a lock request aside while a batch of its changes has no answer, and drops every key typed while it waits for a lock; a cut in the middle of a batch left it deaf until the connection was back | `src/frame/ask-lock.ts`: while there is no connection the requests go to the bridge at once, which answers from its own table; the batch goes on waiting, so what is typed stays with the editor, which moves it past the others' changes later |
| A reader following the others' changes (editing together) | the Document Server's license turns on the live viewer, which applies the changes as they land in fast co-editing; ONLYOFFICE 10.0's text editor turns fast co-editing off when it sets view mode (the review display "Original") | `src/frame/live-viewer.ts`: after the editor sets view mode, web-apps' choice of fast co-editing is made again - for a reader, web-apps makes it only for the live viewer. The phone apps choose the live viewer only where they can edit, which the open-source build never can: they turn fast co-editing off and leave the timer the viewer applies changes on at 0. While the document is open in a session, both stay on (`followOnPhone`) |
| Inserting a picture from the computer | the editor uploads it to the Document Server | `src/frame/images.ts`: the picture stays in the page as a `blob:` address under a new `media/` name, and goes into the next save like every other picture; from 10.0 the upload request itself is answered as the Document Server answers it (`src/frame/requests.ts`), and the editor registers the picture |
| Download as and Print | the editor posts the document to the Document Server, which converts it and answers with an address | `src/frame/export.ts`: the editor's last step (`_downloadAsUsingServer`) goes to the app page instead, with the document, its pictures and - for PDF - the pages the editor drew and the font files it holds (read through `getFontStream`: a font the engine has taken in is only a pointer into its memory in `g_fonts_streams`, and a PDF made from those came out in a single face); the editor waits as it would for the server. The File menu's Download as lists only what x2t writes here. From 10.0 the step is found by what `downloadAs` does, and the fonts are the font files the editor fetched, read again from the package (`src/frame/requests.ts`) |
| sdkjs's renamed internals (10.0) | ONLYOFFICE Docs 10.0 builds sdkjs with property renaming: only what it exports by a quoted name keeps its name (word's `sdk-all.js` went from 28.9 MB to 9.4 MB). `baseEditorsApi`, `_downloadAsUsingServer`, `g_oDocumentUrls`, `UploadImageFiles`, `c_oAscEncodings` and `g_font_files`, which the rows above used, are in none of 10.0.0.169's files | `src/frame/sdk.ts`: each is found by its 9.4 name first, then by what it is - the server step as the last call of the method that builds the `{c: "save"}` command (at the end of the method, or of the block word runs it in), the end of the editor's wait (`sync_EndAction`, renamed in the spreadsheet and presentation builds) as the method that sends `asc_onEndAction`, the register of the document's files by a file this page handed the editor, the encodings by their shape; what is not found is refused and said, not guessed at |
| The editor's settings between openings | the stand-in forgets them with the page, so the "New" hints showed at every opening | `src/frame/storage.ts` watches the stand-in and reports what the editor writes; the kept settings are the app page's first word, and the editor's start waits for them (a RequireJS loader plugin holds the `socketio` module the editor's code depends on, at most 5 s) |
| The phone app's start waits for the kept settings | the phone apps have no RequireJS, so the hold above does not reach them; they load their scripts one after another and create the editor when sdkjs has loaded | `src/frame/hold.ts`: sdkjs's scripts appended to the phone app's page wait until the kept settings are in (at most the same 5 s), then go in, in order; the page's `appendChild` is put back |
| One person counts one | the bridge's keeper is a participant (it keeps the editor sending its changes as it makes them: an editor that thinks it is alone does not), and the editor showed "2" | the keeper's name carries a group of its own (the editor's `group<NBSP>name` form) and the editor shows only people without a group (`permissions.userInfoGroups: [""]`) |

### On a phone

A phone - a frame narrower than 600 px on a touch screen (`isPhone`,
`src/app/config.ts`) - opens the document in **ONLYOFFICE's phone app**,
the `mobile` app each of the three editors has (Framework7, its own pages
under `web-apps/apps/<editor>/mobile/`, on the same sdkjs and loading
socket.io from the same address, so the same editor-page script answers
it). It is made for a phone: touch-sized, with its own search, navigation,
settings, Download and Print, which go through x2t to filex like the
editor's (a format it lists that x2t does not write here is refused, and
the person is told).

**It reads; it does not edit.** The phone apps in ONLYOFFICE's Document
Server image are the open-source build, whose editing controller is a stub
(`isSupportEditFeature()` returns false in all three bundles of 9.4.0.129 and of 10.0.0.169).
In edit mode they show "Using the free Community version, you can open
documents for viewing only. To access mobile web editors, a commercial
license is required." and stay read-only: editing in the phone apps is a
commercial ONLYOFFICE feature, not in the open-source code. So the app
opens them in view mode, and for editing:

- **"Edit"**, under the phone app (the app page's own button, in the footer
  with "About this editor" at its other end), replaces it with the editor - the desktop one, folded as on
  any narrow screen: the ribbon shows its tabs only (a tap opens one), no
  rulers, the side panel closed, at the person's zoom (measured at 390 px
  before the phone apps came in: a page fitted to the width is drawn at
  32 % and the tab names disappear in the compact header, so neither is
  used). The document goes over as it is; nothing was changed in the phone
  app.
- **The reading view follows** a session somebody else is in (filex 0.76):
  what they write shows as it lands, in documents, workbooks and
  presentations, and a new folder key takes the open document into the new
  session once the person typed the folder's new password.
- **"Reading view"** goes back: changes are saved first (a new version, as
  with Save), then the editor's document is converted through x2t again and
  the phone app opens it.

The switch is decided at the opening (a phone turned sideways keeps what it
opened with), and it is the app's: the phone app's own "switch to desktop"
choice is off (`customization.mobile.disableForceDesktop`). The phone app's
theme follows filex's at the opening (it knows `theme-light` and
`theme-dark` only); a change of filex's theme while it is open shows at the
next opening. Its settings, all under `mobile-` in its storage, are kept
with the editor's in the one value (`src/settings.ts`), and its start waits
for them like the editor's (`src/frame/hold.ts`).

## In an encrypted folder

0.2.0 (filex **0.56.0** or later). The manifest
says `"encrypted_folders": {"open": true}`, and filex derives the permission
`files:e2e-plaintext` from it - the install review says what it means: the
app sees every document opened with it in an encrypted folder; the server
still holds only encrypted data. The app's reason is in `filex-app.json`
(English and Turkish).

With the folder unlocked in the person's browser, filex offers the editor on
a document there. filex does both halves of the encryption, in the browser
(the CryptPad model):

- **Opening:** filex reads the ciphertext the server holds through the app's
  own door, decrypts it with the folder key and hands the app the plaintext
  (`FileInfo` says `encrypted: "folder"`, `plaintext: true`). The app reads it
  through the SDK as it reads any document - `fx.open(0).bytes()` - and x2t
  converts it in the app's worker, inside the sandbox.
- **Saving:** the editor's Save, filex's Save and the ten-minute save hand
  the document to the SDK's `save()` as always; filex encrypts it with the
  folder key before anything leaves the browser and writes it as a new
  version, only over the file as the editor opened it.
- **Download as and Print** still hand the person a copy on their click, as
  filex's own decrypted download does.
- **In a vault** (filex 0.56): the same - `FileInfo` says `encrypted:
  "vault"`, `plaintext: true`; filex reads the document from the vault and
  writes the save as the vault's next generation. One person writes a vault
  at a time: a save filex refuses because somebody else is writing it
  (`vault_locked`), because the vault's write lock ended before the save
  finished (`vault_lock_lost`), or because somebody saved the document since
  it was opened (`changed`, in a folder too) writes nothing, and the app says
  so in a person's words (`src/app/config.ts` `saveRefusal`, `saveRefused`
  in `src/app/strings.ts`) - the changes stay in the editor.
- **Not here:** a single encrypted file (`.fxe`), or filex 0.55 and older -
  filex does not hand the document over (`encrypted` without `plaintext`),
  and the app says so instead of asking for it (`src/app/config.ts`
  `encryptedNotHanded`).
- **Lock** in filex closes the editor with the folder (save first).

The measurement imitates filex 0.56 (`e2e/harness/host.js`, `enc=folder`):
the harness holds the document as filex's explorer encrypts it (the
`filexe2e` one-shot format), decrypts it for the app and encrypts the save;
`npm run e2e` then checks, in each engine, that the server receives only
ciphertext, that no request carries a document in the clear, and that what
the server holds decrypts to a document with the typed text - and that on
filex 0.55 (`enc=055`) the app says the document is encrypted
(`encryptedRun`).

Measured on 2026-10-10 in Chromium 147, Firefox 148 and WebKit 26.4 (Linux,
Playwright 1.59's image, Node 24.14.1, headless; on a Windows PC's docker;
x2t `v9.4.0.129+2`), in each browser: the document of the encrypted folder
opened (2.1 s, 3.4 s, 5.7 s), the typed text saved, the server received
only `filexe2e` ciphertext (25,831 / 25,870 / 25,832 bytes) and no request
the pages sent carried a document in the clear; what the server holds,
decrypted with the folder key, holds the typed text and the Turkish
document's own; on filex 0.55 the app said, in the run's Turkish, that the
document is encrypted and that filex does not hand it to this app there,
asked for nothing, and nothing was saved. In the same run the rest passed
again: 36 of 36, no request outside the package, no failed request, 63
screenshots ([Measured in the browsers](#measured-in-the-browsers)). In a
filex built from 0.56's code: [Measured in filex 0.56](#measured-in-filex-056).

## The app on a server

What filex does with an office file on the server - a conversion for an
app (`engines:office`: the Convert app, MCP's `file_convert`), an office
thumbnail - went to a Document Server up to filex 0.56. With filex 0.57 and
0.4.0 it runs on this app's office engine, without a browser and without a
Document Server, all of it WebAssembly under wazero, the runtime filex runs
its apps with ([docs/SERVER.md](docs/SERVER.md); what a Document Server
gives filex, row by row: [docs/PARITY.md](docs/PARITY.md)):

- **x2t for a server** (`bash scripts/x2t/build.sh --server`): the same
  libraries as the page's x2t, linked as a WASI command - files through
  WASI (`scripts/x2t/server/wasi-fs.c`), x2t's own `main` with a
  `params.xml`, as a Document Server runs it. `server/x2t` runs it from Go,
  a new instance per conversion.
- **The pages without a browser**: sdkjs, the editor's own layout, in
  QuickJS compiled to WebAssembly (`server/layout`), where a Document Server
  runs it in V8; `worker.js` answers what doctrenderer's native objects
  answer, and x2t turns the drawing into a PDF or a thumbnail. Measured: the
  same pages as the Document Server's, letter.docx's PDF pixel for pixel.
- **Pictures and HTML to md**: x2t `v9.4.0.129+3` opens the .doc files
  with EMF/WMF pictures, draws SVG pictures into a PDF and writes md, in the
  page's x2t as in the server's - x2t's picture code stopped in WebAssembly
  until `06-svg-css-namespace.patch` ([docs/PARITY.md](docs/PARITY.md), row
  A14) - and reads the legacy code pages (ICU's conversion tables).
- **Nothing from another server**: neither module has a socket, and since
  x2t `v9.4.0.129+4` (`09-wasm-no-network.patch`) a document that names a
  picture or a style sheet elsewhere - a .docx's linked picture, an HTML
  page's `<img>` - converts and gets its thumbnail in the time the same
  document takes without it, the picture left out as a Document Server
  without a network leaves it ([docs/PARITY.md](docs/PARITY.md), row A15).
- **How filex runs it** ([docs/SERVER.md](docs/SERVER.md), "How filex
  runs it"): the release attaches `engine.zip` - `x2t-server.wasm`,
  `layout-host.wasm` and the layout's scripts, 14.7 MiB - named in the
  manifest by its SHA-256 (`engines.office`, granted as `office-engine`).
  filex 0.57 installs it beside the app, compiles it once in the background
  (a few minutes; **Default apps → Office engine** says "Being prepared")
  and runs it in a process of its own (`filex office-engine`, a job a line),
  the editor's scripts and fonts read from the installed bundle; by default
  the app's engine takes the work before a Document Server filex is
  connected to.
- **Measured in filex 0.57** (2026-10-16, its `fix/057-engine-linked-images`
  at `16461e8d4`, an x86-64 PC, WSL2 and Windows): filex's own tests of the
  engine (`backend/internal/officeengine`) with this release's `engine.zip`
  and `ui.zip` passed on both. `TestEngine_TheRealModules` (WSL2, an x2t
  build running beside it): letter.docx to PDF in 10.9 s (the layout
  worker's first start included) and to odt in 0.3 s, report.xlsx to csv
  in 0.09 s, four office thumbnails at the Document Server's sizes in 13.0,
  10.3, 6.6 and 4.2 s from one warm worker, a password-protected docx
  answered as a password error (x2t 90), a deadline the conversion could
  not meet ending its process and the next job running on a new one
  (1.6 s); at most 808 MiB in a process (Windows: 12.7 s, 0.5, 0.5, 12.9 to
  6.1 s, at most 734 MiB). `TestEngine_NoRemoteFetch`: a .docx with a
  linked picture to PDF in 2.2 s and to a thumbnail in 3.2 s (Windows 2.3
  and 1.8 s; the same .docx without the link first, with the workers'
  start, 8.1 and 7.3 s), the thumbnail the same pixels as that one's; an
  HTML page with a picture and a style sheet elsewhere 2.7 s, an EPUB
  chapter naming them 1.9 s; the server those things are on asked
  nothing. With `+3` the .docx ran to the 2-minute deadline.

## Measured in the browsers

The run below imitates filex 0.55 and 0.56 and last measured 0.5.3; what
0.4.0 adds for filex 0.57 (saving beside, csv, passwords, the dictionaries,
conflict copies, the fixed editor language) is measured by the unit tests
and x2t's round trips, not by this run yet.

`npm run e2e` (`node e2e/run.mjs`, `--shots` for screenshots) serves the
built bundle the way filex 0.55 serves an app's interface - the address
shape, the headers and the policy built from the grant
(`backend/internal/wasmplugin/uipolicy.go`, as filex 0.55 has it), filex's
bootstrap first in every page - with a
host page that draws the sandboxed frame and answers the app's bridge the
way filex's `AppFrame` does (`e2e/harness/`: `state.get/set` with filex
0.54's limits, `ui.download`, and `ui.print` as filex 0.55 checks it - the
`ui:print` grant, a PDF - recording the PDF instead of printing it).
Then, headless, in Chromium, Firefox and WebKit: it opens a blank docx, xlsx
and pptx (the ones filex's New menu makes) and the Turkish documents of the
x2t smoke test, types `Merhaba dünya: ğüşıöç İĞÜŞÖÇ` into each, saves with
the editor's Ctrl+S and with filex's Save, and reads the written files back.
For the Turkish documents it then opens File → Download as, checks what is
offered, downloads the OpenDocument copy and the PDF, and prints. Once per
browser, in one browser context, it closes the editor's "New" hint, reopens
the document, and prints where filex has no print (`print=none`) and,
reopened, where the app has no `ui:print` grant. Once per browser it also
opens the two odts with a formula and reads, in the editor's own document,
that each formula is in its line (`formulaRun`), and opens a document x2t
stops on (`stopRun`, [When x2t stops](#when-x2t-stops)). And once per
browser, two people - two browser contexts - open the same document through
the relay stand-in (`?co=<room>`, filex 0.56's `coedit.*`): both editors
join and count two people, what one types reaches the other's bridge, both
bridges hold the same locks, the other one's save holds the typed text and
is written into the log with how far it reaches, neither is asked about
unsaved changes while the other may save, and when one leaves the other
counts one again. A third person who may only read joins as a watcher: her
editor is ONLYOFFICE's live viewer, and the run reads from her editor's own
document that it shows the typed text before anybody saves. A page that
closes leaves the session; the relay stand-in also drops a member whose
page went away (its event stream closed and not opened again within 5 s),
as filex drops one it has not heard from for 45 s. Last, a document x2t
stops on is opened together: the opening stays "failed" with the app's
message and no editor, and its member leaves the session it started.
At every opening of the documents and the phone app it also finds
"About this editor" (from 0.5.2): shown and named in the person's language,
nothing over it, its icon 3:1 or more from its ground, and over no control
of the editor's - the elements of the editor's page under five points of
it are none of the editor's buttons, inputs or document (in all three
editors: the empty foot of the left menu) - on a phone in the footer, off
the frame; and no line under the editor. Once per browser (`aboutRun`), on
a computer and on a phone, in light and dark: the first Tab from filex's
page reaches the button, Enter (a tap on a phone) opens the panel with the
notice whole - the Turkish words of `strings.ts` with this build's Docs
version, build, source tag and the address of the source at the version's
tag - its text and the address 4.5:1 or more from their ground; the address
plain text (from 0.5.3): no link anywhere in the panel, set apart in a
monospace face, no hand pointer and no underline, selectable on it and
around it; a click on it opens no page and asks filex for nothing, and a
drag across it with the mouse selects it, whole; Escape closes it and gives
the focus back to the button, Space opens it again, the close button closes
it; on a phone, after "Edit", the button is still in the footer.

**0.5.0, with ONLYOFFICE Docs 10.0** (2026-11-08; the branch's bundle
built in the pinned Node image with x2t `v10.0.0.169+1`, run on Linux in
Playwright 1.65.0's image, headless: Chromium 158.0.8127.18, Firefox 159.0,
WebKit 27.2): `node e2e/run.mjs` 39 of 39 - the six documents, the settings
and print run, the phone run, the two formula odts, the document x2t stops
on, the encrypted folder and the two people with a watcher, in each
browser - in 387 seconds, with no failed request and none outside the
package. Openings 0.9-1.3 s in Chromium, 1.5-2.6 s in Firefox, 2.3-2.6 s in
WebKit; the watcher's editor showed the typed text 264-279 ms after it was
typed. What 10.0 changed for the run itself: the document is read through
its builder API (`AscBuilder.Word.Api`), the live viewer's modes from
web-apps; ONLYOFFICE 10.0 shows one person no "New" hint, so the settings
run keeps a setting the editor writes in its place; the csv dialog offers
the editor's whole list (53 code pages, since `v9.4.0.129+3`). The console
holds what the browsers say about the sandbox and its policy - Chromium:
one inline event handler the policy refuses and the permissions policy's
`unload` and `focus-without-user-activation`; Firefox: the host page's
`favicon.ico` and a service worker it may not register; WebKit: two
viewport keys - none of it a failed request or a step of the run.

**0.5.1** (2026-11-08, the same machine and browsers, the release's tree
after `prepare`): 39 of 39 twice in a row, each run checking the 21
openings of the six documents and the phone app for Content Security
Policy violations in the app's pages - none (0.5.0's bundle: one at each
opening, api.js's empty `onmousewheel`). Print now waits for the editor to
end the download before it (`exportsSettled`): once, Firefox printed in
that moment and the editor refused it without a word.

**0.5.2, "About this editor"** (2026-11-11, before the release: 0.5.1's
`ui.zip` with this tree's app page built over it, on Linux in Playwright
1.65.0's image, Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2): 42 of
42 in 450 seconds - the 39 above and `aboutRun` in each browser. In all
three editors the elements under the button were the left menu's
(`#view-left-menu .tool-menu-btns`), none of its buttons; the first Tab
from filex's page reached the button in each browser; the icon was 5.25:1
from its ground in light and 5.97:1 in dark, the panel's text 15.8:1 and
15.2:1, its link 5.2:1 and 5.8:1. The same run against 0.5.1's page: 0 of
3 (no button). The release's own run repeats it on the release's build.

**0.5.3, the source address as plain text** (2026-11-11, before the
release: 0.5.2's `ui.zip` with this tree's app page built over it - the
same build of 0.5.2's own tree gives 0.5.2's `filex/app.js` but for one
path comment - on Linux in Playwright 1.65.0's image, the same browsers;
`--docs tr.docx`, the opening and `aboutRun` in each browser): in all
twelve views the panel held no link, the address was a monospace run of
its own with user-select `text` (none on it or around it), a text cursor
and no underline, 13.49:1 from its ground in light and 12.81:1 in dark
(the panel's text 15.8:1 and 15.16:1); a click on it asked filex for
nothing and opened no page, and a drag across it selected exactly the
address, on the phone views as well. The same run against 0.5.2's page
fails in every view (a link in the panel, and a click on it asks for
`clipboard.write`). In that short run, on both pages alike, WebKit's first
Tab from the host page landed on no element of the app page on a
computer; the release's full run (0.5.2: 42 of 42) has it reach the
button. In a throwaway filex 0.59.1 the panel shows the address as text
and a drag selects it (the README's picture).

**0.5.4, pictures in Print and a csv's dates** (2026-12-04, the release's
tree after `prepare`, on Linux in Playwright 1.65.2's image, Chromium
159.0.8154.6, Firefox 159.0, WebKit 27.2): 63 of 63 in 12 minutes - the
42 above, `picturesRun` (a document, a workbook and a presentation with a
picture, each printed, and the PDF holds the picture as an image) and
`csvDatesRun` (a csv of dates saved in Brazilian Portuguese, English,
Turkish and German) in each browser. The same 21 runs against 0.5.3's
`ui.zip`: 0 of 21.

**0.5.5, the modules' order and Korean** (2026-12-25, the release's tree
after `prepare`, on a GitHub-hosted runner with Playwright 1.66.1's
browsers): 63 of 63 again, 21 in each browser. `e2e/late-modules.mjs`, in
Chromium: 33 of 33 orders of the editors' modules opened the document; the
same orders with 0.5.4's `ui.zip`: 12 of 33, each failure a module that used
one not there yet. A presentation opened 60 times and a document and a
workbook 20 times each, a new browser each time: all opened, and no page
threw an error.

Measured on 2026-10-08 (Playwright 1.59: Chromium 147.0.7727.15, Firefox
148.0.2, WebKit 26.4; Windows, headless; the harness's own page and file
reads aside), 21 of 21:

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| Opens (from the host page's load to the document on screen) | 1.5-2.0 s | 3.2-4.9 s | 3.5-4.0 s |
| docx, xlsx, pptx: typed text in both saves, the Turkish documents' text kept | 6/6 | 6/6 | 6/6 |
| "Unsaved changes" on typing, off after the save | yes | yes | yes |
| People the editor counts (one person editing) / the header's "2" | 1 / gone | 1 / gone | 1 / gone |
| Download as offers (docx · xlsx · pptx) | DOCX PDF ODT DOTX PDF/A OTT RTF · XLSX ODS PDF XLTX OTS PDF/A · PPTX PPSX PDF ODP POTX PDF/A OTP | the same | the same |
| The OpenDocument copy: its type, the typed text in it | odt, ods, odp: yes | yes | yes |
| The PDF: pages, embedded fonts (docx · xlsx · pptx) | 1, 3 · 1, 1 · 1, 2 | the same | the same |
| Print: a PDF handed to filex to print | 3/3 | 3/3 | 3/3 |
| A closed "New" hint, next opening: kept, not shown | yes | yes | yes |
| Print where filex has no print: the PDF downloaded, the person told | yes | yes | yes |
| Requests outside the package (and its own `blob:` addresses) | 0 | 0 | 0 |
| Package files missing (404) | 0 | 0 | 0 |
| Storage given to the sandboxed pages | none: the stand-in takes its place in both pages and holds the editor's settings; the app keeps them in filex's store | the same | the same |
| Screenshots, 1280 and 390 px, light and dark | 4/4 | 4/4 | 4/4 |

**The release, 0.1.0** (its `ui.zip`, run on 2026-10-09 on Linux in
Playwright 1.59's image, Node 24.14.1): `npm run e2e -- --shots` 24 of 24 -
the 21 above and the phone run below in each browser - with no request
outside the package and no failed request; openings 1.1-1.4 s in Chromium,
1.7-2.1 s in Firefox, 2.6-3.4 s in WebKit; 54 screenshots. In the same
run: `npm test` 212 of 212, `npm run typecheck` clean, `npm run test:x2t`
9 of 9.

**With this project's x2t** (`v9.4.0.129+1`, 2026-10-10; Windows,
headless; the Turkish documents, `--no-settings --no-phone`), 9 of 9 in
Chromium 147, Firefox 148 and WebKit 26.4: Download as offers TXT after RTF
for a document and CSV after ODS for a workbook; the editor's own dialog
offers UTF-8 alone for a txt and UTF-8, UTF-16 and UTF-32 for a csv; the
txt (382 B) and the csv (106 B) come to filex in UTF-8 with every Turkish
letter and the typed text; the OpenDocument copy, the PDF and Print as
before; no request outside the package.

**The release, 0.1.1** (its `ui.zip`, run on 2026-10-10; Windows,
headless, Playwright 1.59): `npm run e2e -- --shots` 24 of 24 - the 21
and the phone run in each browser - with no request outside the package
and no failed request; the txt (382 B) and the csv (106 B) in each engine;
openings 1.6-2.3 s in Chromium, 3.3-4.7 s in Firefox, 3.4-4.1 s in WebKit;
54 screenshots. In the same run: `npm test` 221 of 221 (the one test of a
built `dist/editor` skipped there), `npm run typecheck` clean, `npm run
test:x2t` 11 of 11.

**x2t stopping and the formula's place** (#220; x2t `v9.4.0.129+2`,
2026-10-10; Windows, headless, Playwright 1.59): `npm run e2e` 33 of 33 -
the 24 and, in each browser, the two odts with a formula (each formula in
its line in the editor's own document, nothing floating) and `stops.docx`
(still "failed" six seconds on, the Turkish message, no editor left);
openings 1.5-1.9 s in Chromium, 3.2-3.8 s in Firefox, 3.3-4.0 s in
WebKit. On the 0.1.1 bundle `stops.docx` fails in all three (Chromium and Firefox: the phase back to the editor's;
all three: emscripten's raw text, the editor still loading) and, with
x2t `v9.4.0.129+1`, `formula-nostyle.odt` in all three (two floating
shapes). In the same tree: `npm test` 237 of 237, `npm run typecheck`
clean, `npm run test:x2t` 13 of 13.

**Encrypted folders** (release 0.2.0, on the tree above with x2t
`v9.4.0.129+2`; run on 2026-10-10 on Linux in Playwright 1.59's image,
Node 24.14.1, on a Windows PC's docker): `npm run e2e -- --shots` 36 of
36 - the 33 above and, in each browser, a document of an encrypted folder
through a stand-in for filex 0.56
([In an encrypted folder](#in-an-encrypted-folder)) - with no request
outside the package and no failed request; openings 2.0-2.6 s in Chromium,
3.4-3.8 s in Firefox, 4.8-5.5 s in WebKit; 63 screenshots. In the same
tree on Windows: `npm test` 245 of 245 (the `dist/editor` and `dist/ui`
tests included), `npm run typecheck` clean, `npm run test:x2t` 13 of 13.

**Editing together, with encrypted folders** (release 0.3.0; run on
2026-10-10, the same image, machine and x2t): `npm run e2e -- --shots` 39
of 39 - the 33 above, the encrypted folder and two people in each browser -
with no request outside the package and no failed request; openings
1.9-3.3 s in Chromium, 3.1-4.6 s in Firefox, 4.9-5.5 s in WebKit; 66
screenshots (the watcher's editor in each browser among them). In the same
tree on Windows: `npm test` 296 of 296, `npm run typecheck` clean, `npm
run test:x2t` 13 of 13.

| Two people and a watcher, one document (`togetherRun`) | Chromium | Firefox | WebKit |
|---|---|---|---|
| Ayşe starts the session and puts the base, Mehmet joins; each editor counts two people, no two share an editor user id | yes | yes | yes |
| Zeynep, who may only read, follows: a member that may not write, her editor in view mode and ONLYOFFICE's live viewer | yes | yes | yes |
| What Ayşe types reaches every bridge: the same change batches in all three | yes (73) | yes (116) | yes (73) |
| ... and shows in Zeynep's editor, read from its own document, before anybody saves (the check polls every 0.25 s) | 0.26 s after the typing | 0.27 s | 0.26 s |
| Zeynep writes nothing into the log; her page closes and the log says she left | yes | yes | yes |
| Ayşe's and Mehmet's bridges hold the same locks | yes | yes | yes |
| Mehmet's Save holds Ayşe's text and is written into the log past the last change (`through`) | yes (39) | yes (39) | yes (35) |
| Neither is told "unsaved changes"; Mehmet leaves and Ayşe counts one again | yes | yes | yes |
| A reader alone: no session to follow, the document opens as it is | yes | yes | yes |
| A document x2t stops on, opened together: still "failed" 6 s on, the app's message, no editor; its member left the session it started (its own leave, not a drop) | yes | yes | yes |

The first run of it was red in Firefox and WebKit ("timed out (20 s)
waiting for the log to say Zeynep left"), and it was the measurement's,
not the app's: the leave a closing page sends on `pagehide` (a keepalive
request, as filex's own page sends it) did not always get out of a tab
Playwright closes - Firefox let it out now and then, WebKit not at all -
and Playwright 1.59's WebKit leaves a page open after `close({
runBeforeUnload: true })`, even a page with no handler. filex covers the
first with its 45-second drop, which the relay stand-in now does too (in
5 s); the run closes a WebKit page that stays open without its
beforeunload. In the run above Firefox's watcher was dropped that way
(her page's leave did not get out) and every other page's leave got out;
on Windows, Firefox's and WebKit's members were dropped, 5 s after their
pages closed.

The PDFs were also read with MuPDF: the Turkish text is whole, the docx's
title bold, its body regular, its italic line italic (Liberation Serif in
three faces), the workbook's total `39,5` as the Turkish locale writes it.
Firefox splits a typed line into one run per letter outside ASCII in the
saved docx (the text is whole; Playwright types those letters as text
input). Every page logged one error that is the editor's own and harmless:
its service worker cannot register in a sandboxed page. Since the phone
apps, the storage stand-in takes the service worker away where reading it
throws (Chromium), so there the editor no longer tries and logs nothing;
Firefox, where reading it does not throw, still logs the failed
registration. WebKit adds, for a presentation, that fullscreen is not
allowed (filex's policy turns it off).
At 390 px on a computer (a mouse, no touch) the editor is ONLYOFFICE's
desktop one, folded (the ribbon's tabs only, no rulers, at 100 %): usable,
not made for a phone.

**On a phone** (measured 2026-10-08 on Linux, in Playwright 1.59's image:
Chromium 147, Firefox 148, WebKit 26.4; 390 x 844, a phone's user agent,
touch; [On a phone](#on-a-phone)), 3 of 3, in a run that passed the 21
above again as well (24 of 24):

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| The Turkish docx opens in the phone app, to read, with "Edit" (from the host page's load) | 1.1 s | 1.7 s | 2.2 s |
| The phone app's "commercial license" message | not shown | not shown | not shown |
| Its Download (PDF) and Print reach filex; FB2, which x2t does not write here, is refused and the person told | yes | yes | yes |
| "Edit": the folded editor with the document; typed text saved (Ctrl+S) and in the file | yes | yes | yes |
| "Reading view": back in the phone app, nothing left unsaved | yes | yes | yes |
| The xlsx and pptx open in their phone apps | yes | yes | yes |
| Requests outside the package / failed requests | 0 / 0 | 0 / 0 | 0 / 0 |
| Screenshots: the phone app light and dark, the editor, the way back, xlsx, pptx | 7/7 | 7/7 | 7/7 |

Two things the browsers showed before it passed, both fixed in this
project's own files: Chromium refuses even to read `navigator.serviceWorker`
in a sandboxed page, and Framework7 reads it while it starts, so the phone
app stopped before showing anything (the storage stand-in now takes the
attribute away there); and filex's bootstrap makes
`Node.prototype.appendChild` read-only, so the phone app's held start
(`src/frame/hold.ts`) defines its `appendChild` on `<body>` instead of
assigning it. The phone app draws the page fitted to the screen; the
editor after "Edit" shows its "New" hints to a person who has not closed
them yet, as on a computer. Like filex 0.55, the harness sends no
`frame-ancestors` on a package page (see
[What filex provides](#what-filex-provides); `FX_FRAME_ANCESTORS=star`
puts back the `frame-ancestors *` filex sent before, and Chromium refuses the
editor page).

## Measured in filex 0.55

The release, measured in the real thing (2026-10-09): filex 0.55.0's own
image (`ghcr.io/brf-tech/filex:v0.55.0`) in a throwaway container on an
x86-64 Linux machine, a local storage, the app installed with the
administrator's API exactly as the wizard does it (`POST
/api/admin/app-plugins` with the release's `filex-app.json` and `ui.zip`, a
dry run first, then the install granting what the review listed), and
English documents - a report with a table, a budget with formulas, a
roadmap slide - opened from the explorer by a double-click in Playwright
1.59 (Chromium 147, Firefox 148, WebKit 26.4; headless, 1440 x 900, English
interface).

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| The install: dry run, review, install | 200, 19 rows (`files:read`, `files:write` and the 17 the `ui` block, the viewers and the New rows derive), `compat` ok for 0.55.0; installed `running`, its `ui.zip` SHA-256 checked against the manifest's | - | - |
| docx, xlsx, pptx open in the editor in place of the preview (from the explorer's load, a 0.7 s pause before the double-click included) | 2.1-2.4 s | 3.4-3.9 s | 4.6-5.0 s |
| Typed text, Ctrl+S in the editor: filex's save answers 200, the file on disk holds the text and what it held, the bytes it replaced are a version (`.versions/<node>/<n>`) | 3/3 | 3/3 | 3/3 |
| The legal line under the editor names the source at `/tree/v0.1.0` | yes | yes | yes |
| Download as (File menu, ODT): the file comes to the person | filex opens Chromium's save dialog (`showSaveFilePicker`), which a headless run cannot answer: not measured | `Quarterly report.odt` | `Quarterly report.odt` |
| Print (the editor's Print): filex asks ("Office editor (office-editor) wants to print “Quarterly report.pdf”."), Allow, the question goes | yes | yes | yes |
| The "New" hints closed in one opening do not show in the next (the settings kept in filex's store) | yes | yes | yes |
| New document: the dialog's Apps group offers Document (.docx), Spreadsheet (.xlsx), Presentation (.pptx); the new docx opens in the editor, typed text saves (200) | yes | not measured | not measured |
| A phone (390 x 844, touch, Chromium's Pixel 7): the phone app opens the docx to read, with "Edit"; "Edit" opens the folded editor, a save answers 200; "Reading view" goes back with the saved text | yes | not measured | not measured |
| Requests outside filex / failed requests | 0 / 0 | 0 / 0 | 0 / 1: filex's print page's `blob:` PDF frame ("Frame load interrupted", headless WebKit hands the PDF over as a download) |

The manifest drafted before 0.1.0 is what filex 0.55 refuses, measured the
same way: `400 manifest_invalid`, `json: unknown field "encrypted_folders"`;
without that block, `unknown permission "files:e2e-plaintext"`. 0.1.0 asks
for neither. On a phone, filex's viewer keeps its previous and next buttons
beside the app, so the app's frame is about 306 px wide at 390 px.

**0.1.1 in filex 0.55** (2026-10-10, the same filex image, a throwaway
container on the loopback with its data and its files in memory;
Playwright 1.59 on Windows, headless, 1440 x 900): 0.1.0 installed from its
release, then 0.1.1 over it with filex's upgrade (`POST
/api/admin/app-plugins/{id}/upgrade`, a dry run first: the same 19 rows,
`compat` ok for 0.55.0; installed `running`, its `ui.zip` SHA-256 checked
against the manifest's; the viewer says "Office editor was updated to
0.1.1."):

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| An odt with a LibreOffice formula, with 0.1.0 | never opens (nothing for 2 minutes) | "The document could not be opened: Aborted(missing function: _ZN8StarMath18CStarMathConverterC1Ev)" | the same |
| The same odt, with 0.1.1 | opens in 2.8 s, the formula on the page | 6.2 s | 5.3 s |
| The Turkish document as txt, through the editor's dialog (it offers UTF-8 alone) | filex opens Chromium's save dialog (`showSaveFilePicker`), which a headless run cannot answer: not measured | 339 B, UTF-8, every Turkish letter | the same |
| The Turkish workbook as csv (the dialog offers UTF-8, UTF-16 and UTF-32) | not measured, as above | 59 B, UTF-8, `Şehir,Sıcaklık` | the same |
| Requests outside filex / failed requests | 0 / 0 | 0 / 0 | 0 / 0 |

Chromium's "never opens" was not a hang: its error was on the screen (the
screenshot shows it), while the page's phase, which the measurement read,
had gone back to the editor's - fixed since ([When x2t
stops](#when-x2t-stops)).

## Measured in filex 0.56

2026-10-10, in a filex built from `main` (commit `065ac845c`, the code
that becomes filex 0.56.0): a throwaway container on the loopback,
SQLite, its files in a local storage with per-item permissions - Ayşe and
Mehmet editors there, Zeynep a viewer, all three in Turkish - reached
through an SSH tunnel by Playwright 1.59 on Windows (headless, 1440 x 900).
Each release from its GitHub release's own files (**Upload files**): 0.2.0
installed, 0.3.0 and 0.3.1 over it as updates - the dry runs `compat` ok
for `>=0.56.0`, the review adding `files:e2e-plaintext` (0.2.0) and
`files:co-edit` (0.3.0).

| 0.3.1 | Chromium | Firefox | WebKit |
|---|---|---|---|
| (a) An ordinary folder: a docx opened, a line typed, Ctrl+S - the file on disk a docx with the line | yes | yes | yes |
| (b) An encrypted folder (contents only): created, unlocked, a docx uploaded (on disk it starts `filexe2e`), opened, a line typed, saved - on disk still `filexe2e`, no zip inside, the line in no request the page sent; the folder locked by the reload, unlocked, the document opens with the line | yes | yes | yes |
| (c) Two people and a watcher: Ayşe's and Mehmet's editors count two; Zeynep's opens in view mode as ONLYOFFICE's live viewer | yes | yes | yes |
| ... Ayşe's line in Mehmet's and in Zeynep's editor, read from each editor's own document, before anybody saves (from her first keystroke, the typing included) | 4.1 s | 5.6 s | 4.8 s |
| ... Mehmet's Save writes the file with her line | yes | yes | yes |
| (d) A document x2t stops on (`stops.docx`): "Belge açılamadı: dönüştürücü bu belgede durdu (missing function: COFDFile::COFDFile)", still "failed" six seconds on, no editor | yes | yes | yes |
| (e) Two people in an encrypted folder: Mehmet unlocks the folder Ayşe made and opens her document; both editors count two, her line shows in his (3.9 s from her first keystroke), his Save writes the file still `filexe2e`, the line in no request either page sent | yes | not measured | not measured |
| Requests outside filex / failed requests | 0 / 0 | 0 / 0 | 0 / 0 |

The same four, (a) to (d), ran again in the three browsers on a fresh
install from v0.3.1's release files (the same `ui.zip`, byte for byte):
all twelve green, her line in the other two editors 4.5 s, 4.6 s and 4.8 s
from her first keystroke.

The relay answered Chromium's (c) twice `409 coedit_conflict` ("somebody
else's entry came first"), which filex's SDK answers by sealing the entry
again for its new place: the protocol, not a failure. 0.2.0 passed (a), (b)
and (d) in Chromium the same way. **0.3.0 did not pass (b)**: in two fresh
encrypted folders of two the save stayed "saving" - a lease release had
reached the relay after the next acquire, and the next batch was refused
(`409 coedit_no_lease`); 0.3.1 sends the lease calls one after another
(CHANGELOG [0.3.1]), and passed (b) three times in a row in Chromium with
no refusal, then in Firefox and WebKit.

filex's side, seen here: its pages tell an app's interface no name yet
(`session.user.name` is empty), so the editor names its own person
"filex" - its avatar, and the author on its comments and tracked changes -
while the names of the others, which the relay knows, are right. The fix
belongs to filex.

## Measured in filex 0.57

2026-10-28, in filex **0.57.6** (the released image,
`ghcr.io/brf-tech/filex:v0.57.6`): a throwaway container on the loopback,
SQLite, a local storage, no Document Server, reached by Playwright's
Chromium on Windows. 0.3.1 installed from its GitHub release, then 0.4.0
over it from this release's own files (**Upload files**: `filex-app.json`,
`ui.zip`, `engine.zip`), as an update.

| 0.4.0 in filex 0.57.6 | |
|---|---|
| The update's review: `compat` ok for `>=0.57.0`; added `office-engine`, the 39 kinds 0.3.1 did not open (`.doc`, `.xls`, `.ppt`, `.rtf`, `.csv`, the templates...) and the three OpenDocument rows of New document; the File types question offered each new kind with the app first | yes |
| The office engine prepared in the background - **Default apps → Office engine** "Being prepared", then "Ready" (WSL2, 12 cores; the cache 207.5 MB in the data directory) | 82 s |
| Office thumbnails drawn by the app's engine for `letter.docx`, `report.xlsx`, `slides.pptx`, `notes.odt` and `budget.ods`, from the engine being ready; `password.docx` marked as protected | 11 to 36 s |
| The Convert app (0.2.0, `engines:office`): `report.xlsx` to PDF, the job running on the app's engine | 5 s, a PDF |
| A csv in `;`, CRLF and UTF-8 with Turkish letters (`Şehir;Sıcaklık;Nem`, `18,5`) opened in the spreadsheet editor, one cell changed, Ctrl+S: on disk still `;`, CRLF, the Turkish letters and `18,5` as they were, the changed cell new | yes |
| `letter.docx` opened (2.1 s from the double click to the document in the editor), a line typed, Ctrl+S: the line in the file's `document.xml` | yes |
| New document: six rows under Apps - a document, a spreadsheet and a presentation, as OOXML and as OpenDocument | yes |

## Keeping up with ONLYOFFICE

The editor files come from one ONLYOFFICE Docs release, written down in
[`upstream/onlyoffice.json`](upstream/onlyoffice.json): the version and
build, the official image's tag and its digest (`docker pull
onlyoffice/documentserver@<digest>` gets exactly those files), and the
source tag of ONLYOFFICE's repositories that matches them.

Once a week the [upstream watch](.github/workflows/upstream-watch.yml)
compares that with the newest release on Docker Hub. When ONLYOFFICE has
published a newer one, it opens an issue with what changed and what an
update involves (the lock rules in `src/locks.ts` and the protocol in
`src/bridge.ts` are compared with the new server and sdkjs, the phone
apps are checked - how they load sdkjs, and that they still only read -
and so are the editor page's hooks into sdkjs, which 10.0's renamed build
showed can fail without a word, and the page layout's scripts). It
opens one
issue per version and never a second one, even after the first is closed;
a version announced on GitHub whose image is not out yet waits for the
image. The workflow uses only its own `GITHUB_TOKEN`, with permission to
write issues. Run it by hand from the Actions tab (with "dry run" to only
look), or on your machine:

```bash
node scripts/upstream-watch.mjs --dry-run
```

The pin changes only together with a bundle built from the new release:
put the new release in `upstream/onlyoffice.json`, run
`bash scripts/extract-editor.sh --update` and commit the pin with the new
`upstream/editor.lock.json`, whose diff shows every file that changed.

## Roadmap

**0.1.0** (2026-10-09) and **0.1.1** (2026-10-10, this project's own x2t),
for filex 0.55.0 or later, **0.2.0** (2026-10-10, encrypted folders)
and **0.3.0** and **0.3.1** (2026-10-10, editing together), for filex
0.56.0 or later, and **0.4.0** (2026-10-28, the app on a server) and
**0.5.0** and **0.5.1** (2026-11-08, ONLYOFFICE Docs 10.0.0), **0.5.2** and
**0.5.3** (2026-11-11), **0.5.4** (2026-12-04), **0.5.5** (2026-12-25),
**0.5.6** (2026-12-30, editing together over a lost connection) and
**0.5.7** (2027-01-01, pasting from other programs), for filex 0.57.0 or later, are what works today:

1. The editor bundle from ONLYOFFICE's official Document Server image
   (`upstream/onlyoffice.json`), the three editors and their phone apps,
   inline scripts moved to files ([The editor bundle](#the-editor-bundle)).
2. x2t in a worker: in 0.1.0 CryptPad's WebAssembly build, since 0.1.1
   this project's own, from ONLYOFFICE core at the editor's tag - with txt
   and csv back in Download as and ODF formulas read
   ([x2t, the converter](#x2t-the-converter)).
3. The app: one person editing a document in a folder that is not
   encrypted, saving it as a new version; Download as and Print through
   filex; the editor's settings kept between openings; New document rows;
   on a phone, ONLYOFFICE's phone app to read with "Edit" to the folded
   editor; the legal notice ([The app](#the-app)).
4. A release bundle anyone can rebuild to the same SHA-256
   ([Building a release](#building-a-release)), measured in the three
   browsers against a stand-in for filex
   ([Measured in the browsers](#measured-in-the-browsers)) and in filex
   itself ([Measured in filex 0.55](#measured-in-filex-055),
   [Measured in filex 0.56](#measured-in-filex-056)).
5. Documents in encrypted folders and vaults, with filex 0.56's
   `encrypted_folders` / `files:e2e-plaintext`: filex decrypts the document
   for the app in the person's browser and encrypts what it saves
   ([In an encrypted folder](#in-an-encrypted-folder)); a save filex
   refuses is said in the person's words.
6. Editing together, with filex 0.56's relay and `files:co-edit`: several
   people in one document, in an encrypted folder or a plain one, with the
   Document Server's lock rules in every bridge; a person who may only read
   follows it live; no Document Server
   ([Editing together](#editing-together)).
7. With filex 0.57: the app's office engine on the server - the
   conversions apps ask for and office thumbnails, without a browser and
   without a Document Server ([The app on a server](#the-app-on-a-server));
   in the browser, every kind a Document Server edits for filex, a format
   x2t cannot write saved beside the file, a csv in its own dialect,
   password-protected documents, spell checking and hyphenation with the
   dictionaries of filex's languages and 43 more an administrator adds,
   macros, conflict copies and the fixed editor language
   ([docs/PARITY.md](docs/PARITY.md)).

Next - the numbers are a plan, and each waits for what filex has to give it
([What filex provides](#what-filex-provides)):

- **In a next release**: the browser run for 0.4.0's paths against a
  stand-in for filex 0.57, and the measurement in a real filex 0.57; a
  corpus of real documents compared with what a Document Server makes of
  them; the rows of [docs/PARITY.md](docs/PARITY.md) still marked **part**
  or **no**; and, when filex serves an app's package compressed, a lighter
  download for the browser.

## License

**AGPL-3.0-or-later** ([LICENSE](LICENSE)), unlike filex itself (MIT). The
app runs inside ONLYOFFICE's editor and carries over the Document Server's
lock rules (`src/locks.ts`, a modified version of ONLYOFFICE Docs and
therefore AGPL-3.0-only, as ONLYOFFICE licenses it). It is kept apart from
filex on purpose: filex talks to it only through messages, and it is
installed as an app, never built into the filex binary or image.

Whoever serves this app serves its source with it: the editor's "About"
stays as ONLYOFFICE wrote it, and the app shows a legal notice that names
ONLYOFFICE as the original developer, says this version may have been
modified, and links to this repository at the exact tag it was built from -
behind "About this editor", a button in the corner of the editor at every
opening ([The app](#the-app), [NOTICE](NOTICE)).

The ONLYOFFICE code is Copyright © Ascensio System SIA, licensed under the
GNU AGPL version 3 with the additional terms of its section 7. ONLYOFFICE®
and ONLYOFFICE Docs™ are registered trademarks or trademarks of Ascensio
System SIA. This project is not affiliated with, endorsed by or sponsored
by Ascensio System SIA.
